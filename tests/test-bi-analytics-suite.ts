import assert from 'node:assert/strict';
import { Ga4OAuthService } from '../src/lib/analytics/ga4OAuthService';
import {
  Ga4DataService,
  normalizeGa4PagePath,
  computeSafePercentChange,
} from '../src/lib/analytics/ga4DataService';
import { BiDashboardService } from '../src/lib/analytics/biDashboardService';
import { computeValidPctChange, formatInrFromPaise } from '../src/views/admin/bi/BiSharedComponents';

async function run() {
  console.log('Running BI & Analytics Suite...');

  // 1. Safe percent change rules: omit when previous <= 0 or null
  assert.equal(computeSafePercentChange(100, 0), null);
  assert.equal(computeSafePercentChange(100, null), null);
  assert.equal(computeSafePercentChange(100, undefined), null);
  assert.equal(computeSafePercentChange(150, 100), 50);
  assert.equal(computeSafePercentChange(75, 100), -25);

  assert.equal(computeValidPctChange(100, 0), null);
  assert.equal(computeValidPctChange(120, 100), 20);
  assert.equal(formatInrFromPaise(9900), '₹99');

  // 2. URL normalization strips sensitive query parameters & hash
  assert.equal(
    normalizeGa4PagePath('/booking/guest?token=secret123&code=OAUTH#frag'),
    '/booking/guest'
  );
  assert.equal(normalizeGa4PagePath('/therapists/?utm_source=ig'), '/therapists/');
  assert.equal(normalizeGa4PagePath('/'), '/');

  // 3. Date range resolution (15m, 1h, 24h, 7d, 30d, 90d, 12m, custom + comparisons)
  const r30 = Ga4DataService.resolveDateRanges('30d', undefined, undefined, 'previous_period');
  assert.ok(r30.current.startDate <= r30.current.endDate);
  assert.ok(r30.previous && r30.previous.startDate && r30.previous.endDate);
  assert.ok(r30.previous.endDate < r30.current.startDate);

  const rCustom = Ga4DataService.resolveDateRanges('custom', '2026-10-01', '2026-10-15', 'previous_year');
  assert.equal(rCustom.current.startDate, '2026-10-01');
  assert.equal(rCustom.current.endDate, '2026-10-15');
  assert.equal(rCustom.previous?.startDate, '2025-10-01');
  assert.equal(rCustom.previous?.endDate, '2025-10-15');

  const rNone = Ga4DataService.resolveDateRanges('7d', undefined, undefined, 'none');
  assert.equal(rNone.previous, null);

  // 4. Caching & in-flight deduplication in Ga4DataService
  let fetchCallCount = 0;
  const mockFetch = (async (url: string) => {
    fetchCallCount += 1;
    const isOAuth = String(url).includes('oauth2.googleapis.com') || String(url).includes('googleapis.com/oauth2') || String(url).includes('analyticsadmin.googleapis.com');
    if (isOAuth) {
      if (String(url).includes('oauth2.googleapis.com/token')) {
        return new Response(JSON.stringify({ access_token: 'mock-access', refresh_token: 'mock-refresh', expires_in: 3600 }), { status: 200 });
      }
      if (String(url).includes('userinfo')) {
        return new Response(JSON.stringify({ email: 'analytics@ingresswithin.com' }), { status: 200 });
      }
      return new Response(JSON.stringify({ name: 'properties/999999' }), { status: 200 });
    }
    const isRealtime = String(url).includes(':runRealtimeReport');
    return new Response(
      JSON.stringify(
        isRealtime
          ? {
              rows: [
                {
                  dimensionValues: [{ value: '/home' }, { value: 'India' }, { value: 'mobile' }, { value: '02' }],
                  metricValues: [{ value: '7' }],
                },
              ],
            }
          : {
              rows: [
                {
                  dimensionValues: [{ value: '20261120' }],
                  metricValues: [
                    { value: '12' },
                    { value: '5' },
                    { value: '15' },
                    { value: '34' },
                    { value: '110' },
                    { value: '0.65' },
                    { value: '0.35' },
                  ],
                },
              ],
            }
      ),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  }) as typeof fetch;

  process.env.GA4_ENABLED = 'true';
  process.env.GOOGLE_OAUTH_CLIENT_ID = 'mock-ga4-client-id.apps.googleusercontent.com';
  process.env.GOOGLE_OAUTH_CLIENT_SECRET = 'GOCSPX-mock-secret';
  process.env.GA4_PROPERTY_ID = '999999';
  process.env.GA4_TOKEN_ENCRYPTION_KEY = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';

  Ga4OAuthService._enableTestMode(true, mockFetch);
  Ga4DataService._setFetchImpl(mockFetch);

  try {
    const { authUrl } = await Ga4OAuthService.createAuthorizationUrl({ adminId: 'admin_1' });
    await Ga4OAuthService.handleOAuthCallback({
      code: 'mock_code',
      state: new URL(authUrl).searchParams.get('state')!,
    });

    const first = await Ga4DataService.getAnalyticsReport('7d', undefined, undefined, 'none', true);
    assert.ok(first.summary.activeUsers >= 0);
    const callsAfterFirst = fetchCallCount;
    assert.ok(callsAfterFirst > 0);

    // Second call within 60s without forceRefresh should hit cache (0 additional fetch calls)
    const second = await Ga4DataService.getAnalyticsReport('7d', undefined, undefined, 'none', false);
    assert.equal(fetchCallCount, callsAfterFirst);
    assert.equal(second.summary.activeUsers, first.summary.activeUsers);
    assert.equal(second.fromCache, true);

    const health = Ga4DataService.getHealthSnapshot();
    assert.equal(health.historicalOk, true);
    assert.equal(health.realtimeOk, true);
  } finally {
    Ga4DataService._setFetchImpl(undefined);
    Ga4OAuthService._enableTestMode(false);
  }

  // 5. BiDashboardService live telemetry returns first-party sliding window
  const live = await BiDashboardService.getLiveTelemetrySection();
  assert.equal(live.source, 'first_party_telemetry');
  assert.equal(live.windowMinutes, 5);
  assert.ok(typeof live.totalLive === 'number');

  console.log('All BI & Analytics Suite assertions passed!');
}

run().catch((err) => {
  console.error('BI & Analytics Suite failed:', err);
  process.exit(1);
});
