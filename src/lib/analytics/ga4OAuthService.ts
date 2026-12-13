import crypto from 'crypto';
import { supabase } from '../db';
import { AdminAuditService } from '../admin/adminAuditService';
import { encryptGa4Token, decryptGa4Token } from './ga4Crypto';

export const GA4_REQUIRED_SCOPES = [
  'https://www.googleapis.com/auth/analytics.readonly',
  'https://www.googleapis.com/auth/userinfo.email',
].join(' ');

export const GA4_CANONICAL_CALLBACK_PATH = '/api/admin/analytics/google/callback';

export interface Ga4ConfigStatus {
  enabled: boolean;
  configured: boolean;
  propertyId: string;
  clientIdConfigured: boolean;
  clientSecretConfigured: boolean;
  encryptionKeyConfigured: boolean;
  missingEnvVars: string[];
  callbackUrl: string;
}

export interface Ga4ConnectionRecord {
  id: string;
  property_id: string;
  google_email: string | null;
  refresh_token_encrypted: string;
  access_token_encrypted: string | null;
  token_expires_at: string | null;
  scope: string;
  status: 'connected' | 'disconnected' | 'error';
  connected_by_admin_id: string | null;
  last_synced_at: string | null;
  last_error: string | null;
  created_at: string;
  updated_at: string;
}

export class Ga4OAuthService {
  // In-memory store for deterministic unit/integration tests
  private static useMemoryStore = false;
  private static memStates = new Map<string, any>();
  private static memConnection: Ga4ConnectionRecord | null = null;
  private static fetchImpl: typeof fetch = fetch;

  public static _enableTestMode(enabled: boolean = true, customFetch?: typeof fetch) {
    this.useMemoryStore = enabled;
    if (enabled) {
      this.memStates.clear();
      this.memConnection = null;
    }
    this.fetchImpl = customFetch || fetch;
  }

  public static _getTestConnectionRaw(): Ga4ConnectionRecord | null {
    return this.memConnection;
  }

  public static getCanonicalCallbackUrl(requestOrigin?: string): string {
    if (process.env.NODE_ENV === 'production') {
      return `https://ingresswithin.com${GA4_CANONICAL_CALLBACK_PATH}`;
    }
    if (process.env.NEXT_PUBLIC_APP_URL) {
      return `${process.env.NEXT_PUBLIC_APP_URL.replace(/\/+$/, '')}${GA4_CANONICAL_CALLBACK_PATH}`;
    }
    if (requestOrigin) {
      return `${requestOrigin.replace(/\/+$/, '')}${GA4_CANONICAL_CALLBACK_PATH}`;
    }
    return `https://ingresswithin.com${GA4_CANONICAL_CALLBACK_PATH}`;
  }

  private static async fetchWithTimeout(
    url: string,
    init: RequestInit = {},
    timeoutMs: number = 12_000
  ): Promise<Response> {
    const signal =
      init.signal ||
      (typeof AbortSignal !== 'undefined' && typeof (AbortSignal as any).timeout === 'function'
        ? (AbortSignal as any).timeout(timeoutMs)
        : undefined);
    return this.fetchImpl(url, signal ? { ...init, signal } : init);
  }

  private static sanitizeEnv(val?: string): string {
    if (!val) return '';
    return val.trim().replace(/^["']|["']$/g, '').trim();
  }

  public static getConfigStatus(requestOrigin?: string): Ga4ConfigStatus {
    const enabled = this.sanitizeEnv(process.env.GA4_ENABLED) === 'true';
    const propertyId = this.sanitizeEnv(process.env.GA4_PROPERTY_ID).replace(/^properties\//, '');
    const clientId = this.sanitizeEnv(process.env.GOOGLE_OAUTH_CLIENT_ID);
    const clientSecret = this.sanitizeEnv(process.env.GOOGLE_OAUTH_CLIENT_SECRET);
    const encKey = this.sanitizeEnv(process.env.GA4_TOKEN_ENCRYPTION_KEY);

    const missingEnvVars: string[] = [];
    if (!enabled) missingEnvVars.push('GA4_ENABLED=true');
    if (!propertyId) missingEnvVars.push('GA4_PROPERTY_ID');
    if (!clientId) missingEnvVars.push('GOOGLE_OAUTH_CLIENT_ID');
    if (!clientSecret) missingEnvVars.push('GOOGLE_OAUTH_CLIENT_SECRET');
    if (!encKey || encKey.length < 32) missingEnvVars.push('GA4_TOKEN_ENCRYPTION_KEY');

    return {
      enabled,
      configured: missingEnvVars.length === 0,
      propertyId,
      clientIdConfigured: Boolean(clientId),
      clientSecretConfigured: Boolean(clientSecret),
      encryptionKeyConfigured: Boolean(encKey && encKey.length >= 32),
      missingEnvVars,
      callbackUrl: this.getCanonicalCallbackUrl(requestOrigin),
    };
  }

  public static assertConfigured(requestOrigin?: string) {
    const cfg = this.getConfigStatus(requestOrigin);
    if (!cfg.configured) {
      const err: any = new Error(
        `Google Analytics OAuth is not fully configured. Missing: ${cfg.missingEnvVars.join(', ')}`
      );
      err.code = 'GA4_NOT_CONFIGURED';
      err.status = 503;
      err.missingEnvVars = cfg.missingEnvVars;
      throw err;
    }

    const clientId = this.sanitizeEnv(process.env.GOOGLE_OAUTH_CLIENT_ID);
    const clientSecret = this.sanitizeEnv(process.env.GOOGLE_OAUTH_CLIENT_SECRET);

    if (clientSecret === clientId || clientSecret.endsWith('.apps.googleusercontent.com')) {
      const err: any = new Error(
        'GOOGLE_OAUTH_CLIENT_SECRET appears to contain a Google OAuth Client ID instead of the Client Secret. Please replace it in your server environment with the matching GA4 OAuth Client Secret (starting with GOCSPX-).'
      );
      err.code = 'GA4_INVALID_CLIENT_SECRET_FORMAT';
      err.status = 500;
      throw err;
    }

    return {
      ...cfg,
      clientId,
      clientSecret,
    };
  }

  /**
   * Generates a CSRF-protected OAuth 2.0 authorization URL.
   */
  public static async createAuthorizationUrl(params: {
    adminId: string;
    returnTo?: string;
    requestOrigin?: string;
  }): Promise<{ authUrl: string; callbackUrl: string }> {
    const cfg = this.assertConfigured(params.requestOrigin);
    const rawState = crypto.randomBytes(32).toString('hex');
    const stateHash = crypto.createHash('sha256').update(rawState).digest('hex');
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();
    const safeReturnTo =
      params.returnTo && params.returnTo.startsWith('/admin') ? params.returnTo : '/admin/analytics';

    const stateRecord = {
      id: crypto.randomUUID(),
      state_hash: stateHash,
      admin_id: params.adminId,
      return_to: safeReturnTo,
      expires_at: expiresAt,
      used_at: null,
      created_at: new Date().toISOString(),
    };

    if (this.useMemoryStore) {
      this.memStates.set(stateHash, stateRecord);
    } else {
      const { error } = await supabase.from('ga4_oauth_states').insert(stateRecord);
      if (error) {
        throw new Error(`Failed to persist OAuth state: ${error.message}`);
      }
    }

    const authUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
    authUrl.searchParams.set('client_id', cfg.clientId);
    authUrl.searchParams.set('redirect_uri', cfg.callbackUrl);
    authUrl.searchParams.set('response_type', 'code');
    authUrl.searchParams.set('scope', GA4_REQUIRED_SCOPES);
    authUrl.searchParams.set('access_type', 'offline');
    authUrl.searchParams.set('prompt', 'consent');
    authUrl.searchParams.set('include_granted_scopes', 'true');
    authUrl.searchParams.set('state', rawState);

    return { authUrl: authUrl.toString(), callbackUrl: cfg.callbackUrl };
  }

  /**
   * Validates & atomically consumes the OAuth state, exchanges code for tokens,
   * verifies real GA4 property access, and stores encrypted refresh token.
   */
  public static async handleOAuthCallback(params: {
    code: string;
    state: string;
    requestOrigin?: string;
  }): Promise<{
    propertyId: string;
    googleEmail: string | null;
    returnTo: string;
  }> {
    const cfg = this.assertConfigured(params.requestOrigin);

    if (!params.state || typeof params.state !== 'string' || params.state.length < 32) {
      const err: any = new Error('Invalid or malformed OAuth state parameter.');
      err.code = 'INVALID_OAUTH_STATE';
      err.status = 400;
      throw err;
    }

    const stateHash = crypto.createHash('sha256').update(params.state).digest('hex');
    const nowIso = new Date().toISOString();
    let stateRow: any = null;

    if (this.useMemoryStore) {
      const found = this.memStates.get(stateHash);
      if (!found || found.used_at || new Date(found.expires_at).getTime() <= Date.now()) {
        const err: any = new Error('OAuth state is invalid, expired, or already used.');
        err.code = 'INVALID_OAUTH_STATE';
        err.status = 400;
        throw err;
      }
      found.used_at = nowIso;
      stateRow = found;
    } else {
      const { data: consumed, error: stateErr } = await supabase
        .from('ga4_oauth_states')
        .update({ used_at: nowIso })
        .eq('state_hash', stateHash)
        .is('used_at', null)
        .gt('expires_at', nowIso)
        .select('*')
        .maybeSingle();

      if (stateErr || !consumed) {
        const err: any = new Error('OAuth state is invalid, expired, or already used.');
        err.code = 'INVALID_OAUTH_STATE';
        err.status = 400;
        throw err;
      }
      stateRow = consumed;
    }

    // Exchange authorization code for tokens
    let tokenRes: Response;
    try {
      tokenRes = await this.fetchWithTimeout('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          code: params.code,
          client_id: cfg.clientId,
          client_secret: cfg.clientSecret,
          redirect_uri: cfg.callbackUrl,
          grant_type: 'authorization_code',
        }).toString(),
      });
    } catch {
      const err: any = new Error('Timed out or network error while exchanging Google OAuth code.');
      err.code = 'OAUTH_TOKEN_EXCHANGE_TIMEOUT';
      err.status = 504;
      throw err;
    }

    const tokenJson: any = await tokenRes.json().catch(() => ({}));
    if (!tokenRes.ok || !tokenJson.access_token) {
      const err: any = new Error(
        tokenJson.error_description || tokenJson.error || 'Failed to exchange Google authorization code.'
      );
      err.code = 'OAUTH_TOKEN_EXCHANGE_FAILED';
      err.status = 400;
      throw err;
    }

    const accessToken: string = tokenJson.access_token;
    const refreshToken: string | undefined = tokenJson.refresh_token;
    const expiresIn: number = Number(tokenJson.expires_in) || 3600;
    const grantedScope: string = tokenJson.scope || GA4_REQUIRED_SCOPES;

    if (!refreshToken) {
      const err: any = new Error(
        'Google did not return a refresh token. Please revoke app access in Google Account and reconnect with consent.'
      );
      err.code = 'MISSING_REFRESH_TOKEN';
      err.status = 400;
      throw err;
    }

    // Fetch authorized Google account email & verify GA4 property access in parallel
    const [userResResult, verifyResResult] = await Promise.allSettled([
      this.fetchWithTimeout('https://www.googleapis.com/oauth2/v2/userinfo', {
        headers: { Authorization: `Bearer ${accessToken}` },
      }),
      this.fetchWithTimeout(
        `https://analyticsdata.googleapis.com/v1beta/properties/${encodeURIComponent(cfg.propertyId)}:runReport`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            dateRanges: [{ startDate: '7daysAgo', endDate: 'today' }],
            metrics: [{ name: 'activeUsers' }],
            limit: 1,
          }),
        }
      ),
    ]);

    let googleEmail: string | null = null;
    if (userResResult.status === 'fulfilled' && userResResult.value.ok) {
      try {
        const userJson: any = await userResResult.value.json();
        googleEmail = userJson.email || null;
      } catch {
        // Non-fatal
      }
    }

    if (verifyResResult.status === 'rejected') {
      const err: any = new Error('Timed out while verifying GA4 property access with Google.');
      err.code = 'GA4_PROPERTY_VERIFICATION_TIMEOUT';
      err.status = 504;
      throw err;
    }

    const verifyRes = verifyResResult.value;

    if (!verifyRes.ok) {
      const errBody: any = await verifyRes.json().catch(() => ({}));
      const status = verifyRes.status;
      let code = 'GA4_PROPERTY_VERIFICATION_FAILED';
      let msg = errBody?.error?.message || 'Unable to query configured GA4 property.';

      if (status === 403) {
        code = 'INSUFFICIENT_GA4_PERMISSIONS';
        msg = `Google account (${googleEmail || 'authorized user'}) does not have Viewer/Analyst permission on GA4 Property ${cfg.propertyId}.`;
      } else if (status === 404) {
        code = 'INVALID_GA4_PROPERTY_ID';
        msg = `GA4 Property ID ${cfg.propertyId} was not found.`;
      } else if (status === 429) {
        code = 'GA4_QUOTA_EXCEEDED';
        msg = 'Google Analytics API quota exceeded. Please try again shortly.';
      }

      const err: any = new Error(msg);
      err.code = code;
      err.status = status >= 400 && status < 600 ? status : 400;
      throw err;
    }

    // Encrypt tokens at rest
    const encryptedRefresh = encryptGa4Token(refreshToken);
    const encryptedAccess = encryptGa4Token(accessToken);
    const tokenExpiresAt = new Date(Date.now() + expiresIn * 1000).toISOString();

    const connectionRecord: Ga4ConnectionRecord = {
      id: crypto.randomUUID(),
      property_id: cfg.propertyId,
      google_email: googleEmail,
      refresh_token_encrypted: encryptedRefresh,
      access_token_encrypted: encryptedAccess,
      token_expires_at: tokenExpiresAt,
      scope: grantedScope,
      status: 'connected',
      connected_by_admin_id: stateRow.admin_id,
      last_synced_at: nowIso,
      last_error: null,
      created_at: nowIso,
      updated_at: nowIso,
    };

    if (this.useMemoryStore) {
      this.memConnection = connectionRecord;
    } else {
      // Mark any prior connections disconnected and insert the new verified connection
      await supabase
        .from('ga4_oauth_connections')
        .update({ status: 'disconnected', updated_at: nowIso })
        .eq('status', 'connected');

      const { error: insErr } = await supabase.from('ga4_oauth_connections').insert(connectionRecord);
      if (insErr) {
        throw new Error(`Failed to save encrypted GA4 connection: ${insErr.message}`);
      }
    }

    try {
      await AdminAuditService.logAction({
        action: 'ga4_oauth_connected',
        resourceType: 'ga4_analytics',
        resourceId: cfg.propertyId,
        actorType: 'admin',
        actorId: stateRow.admin_id,
        metadata: { propertyId: cfg.propertyId, googleEmail },
      });
    } catch {}

    return {
      propertyId: cfg.propertyId,
      googleEmail,
      returnTo: stateRow.return_to || '/admin/analytics',
    };
  }

  /**
   * Returns a valid decrypted access token, refreshing automatically when expired.
   */
  public static async getValidAccessToken(): Promise<{ accessToken: string; propertyId: string }> {
    const cfg = this.assertConfigured();
    const conn = await this.getActiveConnectionRecord();

    if (!conn || conn.status === 'disconnected' || !conn.refresh_token_encrypted) {
      const err: any = new Error('Google Analytics is not connected.');
      err.code = 'GA4_NOT_CONNECTED';
      err.status = 400;
      throw err;
    }

    // Check if cached access token is still valid (with 60s buffer)
    if (conn.access_token_encrypted && conn.token_expires_at) {
      const expiresMs = new Date(conn.token_expires_at).getTime();
      if (expiresMs - 60 * 1000 > Date.now()) {
        const cachedAccess = decryptGa4Token(conn.access_token_encrypted);
        if (cachedAccess) {
          return { accessToken: cachedAccess, propertyId: conn.property_id || cfg.propertyId };
        }
      }
    }

    // Refresh using encrypted refresh token
    const refreshToken = decryptGa4Token(conn.refresh_token_encrypted);
    if (!refreshToken) {
      await this.recordConnectionError(conn.id, 'Failed to decrypt refresh token.');
      const err: any = new Error('Stored Google Analytics credentials could not be decrypted.');
      err.code = 'GA4_TOKEN_DECRYPT_FAILED';
      err.status = 500;
      throw err;
    }

    const refreshRes = await this.fetchWithTimeout('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: cfg.clientId,
        client_secret: cfg.clientSecret,
        refresh_token: refreshToken,
        grant_type: 'refresh_token',
      }).toString(),
    });

    const refreshJson: any = await refreshRes.json().catch(() => ({}));
    if (!refreshRes.ok || !refreshJson.access_token) {
      const isRevoked = refreshJson.error === 'invalid_grant';
      const errMsg = isRevoked
        ? 'Google Analytics authorization was expired or revoked. Please reconnect Google Analytics.'
        : refreshJson.error_description || 'Failed to refresh Google Analytics access token.';
      await this.recordConnectionError(conn.id, errMsg);

      const err: any = new Error(errMsg);
      err.code = isRevoked ? 'GA4_TOKEN_REVOKED' : 'GA4_TOKEN_REFRESH_FAILED';
      err.status = 401;
      throw err;
    }

    const newAccessToken: string = refreshJson.access_token;
    const expiresIn: number = Number(refreshJson.expires_in) || 3600;
    const newExpiresAt = new Date(Date.now() + expiresIn * 1000).toISOString();
    const encryptedAccess = encryptGa4Token(newAccessToken);
    const encryptedRefresh = refreshJson.refresh_token
      ? encryptGa4Token(refreshJson.refresh_token)
      : conn.refresh_token_encrypted;

    const nowIso = new Date().toISOString();
    if (this.useMemoryStore && this.memConnection) {
      this.memConnection.access_token_encrypted = encryptedAccess;
      this.memConnection.refresh_token_encrypted = encryptedRefresh;
      this.memConnection.token_expires_at = newExpiresAt;
      this.memConnection.status = 'connected';
      this.memConnection.last_error = null;
      this.memConnection.updated_at = nowIso;
    } else {
      await supabase
        .from('ga4_oauth_connections')
        .update({
          access_token_encrypted: encryptedAccess,
          refresh_token_encrypted: encryptedRefresh,
          token_expires_at: newExpiresAt,
          status: 'connected',
          last_error: null,
          updated_at: nowIso,
        })
        .eq('id', conn.id);
    }

    return { accessToken: newAccessToken, propertyId: conn.property_id || cfg.propertyId };
  }

  public static async getActiveConnectionRecord(): Promise<Ga4ConnectionRecord | null> {
    if (this.useMemoryStore) {
      return this.memConnection;
    }
    const { data, error } = await supabase
      .from('ga4_oauth_connections')
      .select('*')
      .in('status', ['connected', 'error'])
      .order('updated_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error) {
      return this.memConnection;
    }

    return (data as Ga4ConnectionRecord) || null;
  }

  /**
   * Returns safe connection status without ever exposing tokens or secrets.
   */
  public static async getSafeStatus(requestOrigin?: string) {
    const cfg = this.getConfigStatus(requestOrigin);
    const conn = await this.getActiveConnectionRecord();

    return {
      enabled: cfg.enabled,
      configured: cfg.configured,
      missingEnvVars: cfg.missingEnvVars,
      callbackUrl: cfg.callbackUrl,
      propertyId: conn?.property_id || cfg.propertyId || null,
      connected: Boolean(conn && conn.status === 'connected'),
      status: conn?.status || 'disconnected',
      googleEmail: conn?.google_email || null,
      lastSyncedAt: conn?.last_synced_at || null,
      lastError: conn?.last_error || null,
    };
  }

  public static async recordSyncSuccess(propertyId: string) {
    const nowIso = new Date().toISOString();
    if (this.useMemoryStore && this.memConnection) {
      this.memConnection.last_synced_at = nowIso;
      this.memConnection.last_error = null;
      this.memConnection.status = 'connected';
      return;
    }
    await supabase
      .from('ga4_oauth_connections')
      .update({ last_synced_at: nowIso, last_error: null, status: 'connected', updated_at: nowIso })
      .eq('property_id', propertyId)
      .in('status', ['connected', 'error']);
  }

  public static async recordConnectionError(connectionId: string | null, errorMessage: string) {
    const nowIso = new Date().toISOString();
    if (this.useMemoryStore && this.memConnection) {
      this.memConnection.status = 'error';
      this.memConnection.last_error = errorMessage;
      this.memConnection.updated_at = nowIso;
      return;
    }
    if (!connectionId) return;
    await supabase
      .from('ga4_oauth_connections')
      .update({ status: 'error', last_error: errorMessage, updated_at: nowIso })
      .eq('id', connectionId);
  }

  /**
   * Disconnects Google Analytics, revokes token with Google best-effort, and wipes stored tokens.
   */
  public static async disconnect(adminId: string) {
    const conn = await this.getActiveConnectionRecord();
    if (conn?.refresh_token_encrypted) {
      try {
        const token = decryptGa4Token(conn.refresh_token_encrypted);
        if (token) {
          await this.fetchImpl(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(token)}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          });
        }
      } catch {
        // Best-effort revocation
      }
    }

    const nowIso = new Date().toISOString();
    if (this.useMemoryStore) {
      this.memConnection = null;
    } else if (conn) {
      await supabase
        .from('ga4_oauth_connections')
        .update({
          status: 'disconnected',
          refresh_token_encrypted: '',
          access_token_encrypted: null,
          token_expires_at: null,
          last_error: null,
          updated_at: nowIso,
        })
        .eq('id', conn.id);
    }

    try {
      await AdminAuditService.logAction({
        action: 'ga4_oauth_disconnected',
        resourceType: 'ga4_analytics',
        resourceId: conn?.property_id || 'ga4',
        actorType: 'admin',
        actorId: adminId,
        metadata: { propertyId: conn?.property_id || null },
      });
    } catch {}

    return { success: true };
  }
}
