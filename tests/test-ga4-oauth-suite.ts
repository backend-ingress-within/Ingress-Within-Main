import assert from 'node:assert/strict';
import crypto from 'crypto';
import { NextRequest } from 'next/server';
import { Ga4OAuthService } from '../src/lib/analytics/ga4OAuthService';
import { Ga4DataService } from '../src/lib/analytics/ga4DataService';
import { encryptGa4Token, decryptGa4Token } from '../src/lib/analytics/ga4Crypto';
import { requireAuthorizedAdmin } from '../src/lib/auth/adminAuthHelper';

let passed = 0;
let failed = 0;

async function test(name: string, fn: () => Promise<void> | void) {
  try {
    await fn();
    console.log(`  ✓ [PASS] ${name}`);
    passed++;
  } catch (err: any) {
    console.error(`  ✗ [FAIL] ${name} -> ${err.message}`);
    failed++;
  }
}

function setTestGa4Env(enabled = true) {
  process.env.GA4_ENABLED = enabled ? 'true' : 'false';
  process.env.GA4_PROPERTY_ID = '123456789';
  process.env.GOOGLE_OAUTH_CLIENT_ID = 'test-client-id.apps.googleusercontent.com';
  process.env.GOOGLE_OAUTH_CLIENT_SECRET = 'test-client-secret-xyz';
  process.env.GA4_TOKEN_ENCRYPTION_KEY = crypto.randomBytes(32).toString('hex');
}

async function run() {
  console.log('================================================================');
  console.log('      INGRESS WITHIN — GA4 OAUTH 2.0 & DATA API TEST SUITE      ');
  console.log('================================================================\n');

  // 1. Missing configuration check
  await test('1. Missing configuration is detected cleanly without hardcoded secrets', async () => {
    delete process.env.GA4_ENABLED;
    delete process.env.GA4_PROPERTY_ID;
    delete process.env.GOOGLE_OAUTH_CLIENT_ID;
    delete process.env.GOOGLE_OAUTH_CLIENT_SECRET;
    delete process.env.GA4_TOKEN_ENCRYPTION_KEY;

    const status = Ga4OAuthService.getConfigStatus('https://ingresswithin.com');
    assert.equal(status.configured, false);
    assert.ok(status.missingEnvVars.includes('GA4_ENABLED=true'));
    assert.ok(status.missingEnvVars.includes('GA4_PROPERTY_ID'));
    assert.ok(status.missingEnvVars.includes('GOOGLE_OAUTH_CLIENT_ID'));
    assert.ok(status.missingEnvVars.includes('GOOGLE_OAUTH_CLIENT_SECRET'));
    assert.ok(status.missingEnvVars.includes('GA4_TOKEN_ENCRYPTION_KEY'));
    assert.equal(status.callbackUrl, 'https://ingresswithin.com/api/admin/analytics/google/callback');

    assert.throws(() => encryptGa4Token('secret_refresh_token'), /GA4_TOKEN_ENCRYPTION_KEY/);
  });

  setTestGa4Env(true);

  // 2. AES-256-GCM Token Encryption
  await test('2. Refresh token encryption/decryption uses AES-256-GCM and hides plaintext', async () => {
    const plain = '1//0gTestRefreshTokenValueXYZ';
    const cipher = encryptGa4Token(plain);
    assert.notEqual(cipher, plain);
    assert.equal(cipher.includes(plain), false);
    assert.equal(cipher.split(':').length, 3);
    assert.equal(decryptGa4Token(cipher), plain);
  });

  // 3. OAuth state generation & CSRF validation
  await test('3. OAuth authorization URL uses analytics.readonly scope and validates CSRF state', async () => {
    Ga4OAuthService._enableTestMode(true);
    const { authUrl } = await Ga4OAuthService.createAuthorizationUrl({
      adminId: 'super_admin_1',
      returnTo: '/admin/analytics',
      requestOrigin: 'https://ingresswithin.com',
    });

    const parsed = new URL(authUrl);
    assert.equal(parsed.origin, 'https://accounts.google.com');
    assert.equal(parsed.searchParams.get('access_type'), 'offline');
    assert.equal(parsed.searchParams.get('prompt'), 'consent');
    assert.ok(parsed.searchParams.get('scope')?.includes('https://www.googleapis.com/auth/analytics.readonly'));
    assert.equal(
      parsed.searchParams.get('redirect_uri'),
      'https://ingresswithin.com/api/admin/analytics/google/callback'
    );
    const state = parsed.searchParams.get('state')!;
    assert.ok(state.length >= 64);

    // Invalid state rejected
    await assert.rejects(
      () =>
        Ga4OAuthService.handleOAuthCallback({
          code: 'auth_code_1',
          state: 'invalid_forged_state_00000000000000000000000000',
        }),
      /invalid, expired, or already used/i
    );
  });

  // 4. Successful authorization callback + real property check + encrypted storage + replay protection
  await test('4. Successful OAuth callback verifies property, encrypts tokens, and prevents state replay', async () => {
    const mockFetch: typeof fetch = async (input: any) => {
      const url = String(input);
      if (url.includes('oauth2.googleapis.com/token')) {
        return new Response(
          JSON.stringify({
            access_token: 'ya29.test_access_token',
            refresh_token: '1//0gTestRefreshToken',
            expires_in: 3600,
            scope: 'https://www.googleapis.com/auth/analytics.readonly https://www.googleapis.com/auth/userinfo.email',
          }),
          { status: 200 }
        );
      }
      if (url.includes('oauth2/v2/userinfo')) {
        return new Response(JSON.stringify({ email: 'analytics@ingresswithin.com' }), { status: 200 });
      }
      if (url.includes(':runReport')) {
        return new Response(JSON.stringify({ rows: [{ metricValues: [{ value: '12' }] }] }), { status: 200 });
      }
      return new Response('{}', { status: 404 });
    };

    Ga4OAuthService._enableTestMode(true, mockFetch);
    const { authUrl } = await Ga4OAuthService.createAuthorizationUrl({
      adminId: 'super_admin_1',
      requestOrigin: 'https://ingresswithin.com',
    });
    const state = new URL(authUrl).searchParams.get('state')!;

    const cbResult = await Ga4OAuthService.handleOAuthCallback({
      code: 'valid_code_123',
      state,
      requestOrigin: 'https://ingresswithin.com',
    });
    assert.equal(cbResult.propertyId, '123456789');
    assert.equal(cbResult.googleEmail, 'analytics@ingresswithin.com');

    // Verify stored token is encrypted & safe status never exposes tokens
    const rawConn = Ga4OAuthService._getTestConnectionRaw()!;
    assert.equal(rawConn.refresh_token_encrypted.includes('1//0gTestRefreshToken'), false);
    const safeStatus = await Ga4OAuthService.getSafeStatus('https://ingresswithin.com');
    assert.equal(safeStatus.connected, true);
    assert.equal(safeStatus.googleEmail, 'analytics@ingresswithin.com');
    assert.equal(JSON.stringify(safeStatus).includes('1//0gTestRefreshToken'), false);
    assert.equal(JSON.stringify(safeStatus).includes('ya29.test_access_token'), false);

    // State replay rejected
    await assert.rejects(
      () => Ga4OAuthService.handleOAuthCallback({ code: 'valid_code_123', state }),
      /invalid, expired, or already used/i
    );
  });

  // 5. Invalid callback (insufficient property permissions 403)
  await test('5. Callback fails cleanly when Google account lacks GA4 property permissions (403)', async () => {
    const mockFetch403: typeof fetch = async (input: any) => {
      const url = String(input);
      if (url.includes('oauth2.googleapis.com/token')) {
        return new Response(
          JSON.stringify({ access_token: 'ya29.a', refresh_token: '1//0gR', expires_in: 3600 }),
          { status: 200 }
        );
      }
      if (url.includes('oauth2/v2/userinfo')) {
        return new Response(JSON.stringify({ email: 'wrong@gmail.com' }), { status: 200 });
      }
      if (url.includes(':runReport')) {
        return new Response(JSON.stringify({ error: { message: 'User does not have sufficient permissions' } }), {
          status: 403,
        });
      }
      return new Response('{}', { status: 404 });
    };

    Ga4OAuthService._enableTestMode(true, mockFetch403);
    const { authUrl } = await Ga4OAuthService.createAuthorizationUrl({ adminId: 'super_admin_1' });
    const state = new URL(authUrl).searchParams.get('state')!;

    await assert.rejects(
      () => Ga4OAuthService.handleOAuthCallback({ code: 'c1', state }),
      (err: any) => err.code === 'INSUFFICIENT_GA4_PERMISSIONS' && err.status === 403
    );
    assert.equal(Ga4OAuthService._getTestConnectionRaw(), null);
  });

  // 6. Token refresh + Revoked authorization (invalid_grant)
  await test('6. Expired access token refreshes automatically; revoked refresh token marks error', async () => {
    let refreshMode: 'ok' | 'revoked' = 'ok';
    const mockFetchRefresh: typeof fetch = async (input: any) => {
      const url = String(input);
      if (url.includes('oauth2.googleapis.com/token')) {
        if (refreshMode === 'revoked') {
          return new Response(JSON.stringify({ error: 'invalid_grant' }), { status: 400 });
        }
        return new Response(
          JSON.stringify({ access_token: 'ya29.refreshed_token', refresh_token: '1//0gR', expires_in: 3600 }),
          { status: 200 }
        );
      }
      if (url.includes('oauth2/v2/userinfo')) {
        return new Response(JSON.stringify({ email: 'analytics@ingresswithin.com' }), { status: 200 });
      }
      if (url.includes(':runReport')) {
        return new Response(JSON.stringify({ rows: [] }), { status: 200 });
      }
      return new Response('{}', { status: 404 });
    };

    Ga4OAuthService._enableTestMode(true, mockFetchRefresh);
    const { authUrl } = await Ga4OAuthService.createAuthorizationUrl({ adminId: 'super_admin_1' });
    const state = new URL(authUrl).searchParams.get('state')!;
    await Ga4OAuthService.handleOAuthCallback({ code: 'c2', state });

    // Force expiry
    Ga4OAuthService._getTestConnectionRaw()!.token_expires_at = new Date(Date.now() - 60000).toISOString();
    const refreshed = await Ga4OAuthService.getValidAccessToken();
    assert.equal(refreshed.accessToken, 'ya29.refreshed_token');

    // Now simulate revoked token
    Ga4OAuthService._getTestConnectionRaw()!.token_expires_at = new Date(Date.now() - 60000).toISOString();
    refreshMode = 'revoked';
    await assert.rejects(
      () => Ga4OAuthService.getValidAccessToken(),
      (err: any) => err.code === 'GA4_TOKEN_REVOKED'
    );
    const st = await Ga4OAuthService.getSafeStatus();
    assert.equal(st.connected, false);
    assert.equal(st.status, 'error');
    assert.ok(st.lastError?.includes('revoked'));
  });

  // 7. Successful GA4 historical & realtime reports + Google API failure handling
  await test('7. GA4 historical and realtime reports parse metrics cleanly and handle API quota errors', async () => {
    let failMode: 'none' | '429' = 'none';
    const mockFetchData: typeof fetch = async (input: any, init?: any) => {
      const url = String(input);
      if (url.includes('oauth2.googleapis.com/token')) {
        return new Response(
          JSON.stringify({ access_token: 'ya29.data_token', refresh_token: '1//0gR', expires_in: 3600 }),
          { status: 200 }
        );
      }
      if (url.includes('oauth2/v2/userinfo')) {
        return new Response(JSON.stringify({ email: 'analytics@ingresswithin.com' }), { status: 200 });
      }
      if (failMode === '429') {
        return new Response(JSON.stringify({ error: { message: 'Quota exceeded' } }), { status: 429 });
      }
      if (url.includes(':runRealtimeReport')) {
        const body = JSON.parse(String(init?.body || '{}'));
        if (!body.dimensions) {
          return new Response(JSON.stringify({ rows: [{ metricValues: [{ value: '7' }] }] }), { status: 200 });
        }
        return new Response(
          JSON.stringify({
            rows: [{ dimensionValues: [{ value: 'India' }], metricValues: [{ value: '7' }] }],
          }),
          { status: 200 }
        );
      }
      if (url.includes(':runReport')) {
        const body = JSON.parse(String(init?.body || '{}'));
        if (!body.dimensions) {
          return new Response(
            JSON.stringify({
              rows: [
                {
                  metricValues: [
                    { value: '140' },
                    { value: '95' },
                    { value: '210' },
                    { value: '520' },
                    { value: '185.4' },
                    { value: '0.682' },
                    { value: '0.318' },
                  ],
                },
              ],
            }),
            { status: 200 }
          );
        }
        return new Response(
          JSON.stringify({
            rows: [
              {
                dimensionValues: [{ value: 'India' }, { value: 'Ahmedabad' }],
                metricValues: [{ value: '100' }, { value: '150' }, { value: '300' }],
              },
            ],
          }),
          { status: 200 }
        );
      }
      return new Response('{}', { status: 404 });
    };

    Ga4OAuthService._enableTestMode(true, mockFetchData);
    Ga4DataService._setFetchImpl(mockFetchData);

    const { authUrl } = await Ga4OAuthService.createAuthorizationUrl({ adminId: 'super_admin_1' });
    await Ga4OAuthService.handleOAuthCallback({
      code: 'c3',
      state: new URL(authUrl).searchParams.get('state')!,
    });

    const report = await Ga4DataService.getAnalyticsReport('30d');
    assert.equal(report.summary.activeUsers, 140);
    assert.equal(report.summary.newUsers, 95);
    assert.equal(report.summary.sessions, 210);
    assert.equal(report.summary.views, 520);
    assert.equal(report.summary.engagementRate, 68.2);
    assert.equal(report.realtime.activeUsers, 7);
    assert.ok(report.locations.length > 0);

    // Simulate 429 quota exceeded (bypass 60s cache with forceRefresh=true)
    failMode = '429';
    await assert.rejects(
      () => Ga4DataService.getAnalyticsReport('30d', undefined, undefined, 'previous_period', true),
      (err: any) => err.code === 'GA4_QUOTA_EXCEEDED' && err.status === 429
    );
  });

  // 8. Unauthorized admin access rejected
  await test('8. Unauthorized request to GA4 admin guard throws 403 ADMIN_UNAUTHORIZED', async () => {
    const req = new NextRequest('https://ingresswithin.com/api/admin/analytics/google/status');
    await assert.rejects(
      () => requireAuthorizedAdmin(req),
      (err: any) => err.status === 403 && err.code === 'ADMIN_UNAUTHORIZED'
    );
  });

  // 9. Detect Client ID accidentally pasted into GOOGLE_OAUTH_CLIENT_SECRET
  await test('9. Detects when GOOGLE_OAUTH_CLIENT_SECRET mistakenly holds a Client ID', async () => {
    setTestGa4Env(true);
    process.env.GOOGLE_OAUTH_CLIENT_SECRET = process.env.GOOGLE_OAUTH_CLIENT_ID;
    assert.throws(
      () => Ga4OAuthService.assertConfigured('https://ingresswithin.com'),
      (err: any) => err.code === 'GA4_INVALID_CLIENT_SECRET_FORMAT'
    );
  });

  console.log('\n================================================================');
  console.log(`GA4 OAUTH SUITE RESULT: ${passed}/${passed + failed} passed`);
  console.log('================================================================');
  if (failed > 0) process.exit(1);
}

run();
