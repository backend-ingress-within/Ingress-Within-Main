import { NextRequest, NextResponse } from 'next/server';
import { Ga4OAuthService } from '../../../../../../lib/analytics/ga4OAuthService';

function getRedirectBase(request: NextRequest): string {
  if (process.env.NODE_ENV === 'production') {
    return 'https://ingresswithin.com';
  }
  if (process.env.NEXT_PUBLIC_APP_URL) {
    return process.env.NEXT_PUBLIC_APP_URL.replace(/\/+$/, '');
  }
  const host = request.headers.get('x-forwarded-host') || request.headers.get('host') || 'localhost:3000';
  const isLocal = host.includes('localhost') || host.includes('127.0.0.1');
  const proto = request.headers.get('x-forwarded-proto') || (isLocal ? 'http' : 'https');
  return `${proto}://${host}`;
}

/**
 * GET /api/admin/analytics/google/callback
 * Handles Google OAuth 2.0 callback, validates CSRF state, exchanges code, verifies GA4 property,
 * and stores encrypted refresh token server-side.
 */
export async function GET(request: NextRequest) {
  const base = getRedirectBase(request);
  const searchParams = request.nextUrl.searchParams;
  const code = searchParams.get('code');
  const state = searchParams.get('state');
  const oauthError = searchParams.get('error');

  if (oauthError) {
    const dest = new URL('/admin/analytics', base);
    dest.searchParams.set('ga4_error', oauthError === 'access_denied' ? 'OAuth consent was cancelled.' : oauthError);
    return NextResponse.redirect(dest);
  }

  if (!code || !state) {
    const dest = new URL('/admin/analytics', base);
    dest.searchParams.set('ga4_error', 'Missing authorization code or state parameter.');
    return NextResponse.redirect(dest);
  }

  try {
    const result = await Ga4OAuthService.handleOAuthCallback({
      code,
      state,
      requestOrigin: base,
    });

    const dest = new URL(result.returnTo || '/admin/analytics', base);
    dest.searchParams.set('ga4_connected', 'true');
    return NextResponse.redirect(dest);
  } catch (err: any) {
    const dest = new URL('/admin/analytics', base);
    dest.searchParams.set('ga4_error', err.message || 'Google Analytics connection failed.');
    return NextResponse.redirect(dest);
  }
}
