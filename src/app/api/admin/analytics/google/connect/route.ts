import { NextRequest, NextResponse } from 'next/server';
import { requireAuthorizedAdmin } from '../../../../../../lib/auth/adminAuthHelper';
import { Ga4OAuthService } from '../../../../../../lib/analytics/ga4OAuthService';

function getRequestOrigin(request: NextRequest): string {
  const host = request.headers.get('x-forwarded-host') || request.headers.get('host') || 'localhost:3000';
  const isLocal = host.includes('localhost') || host.includes('127.0.0.1');
  const proto = request.headers.get('x-forwarded-proto') || (isLocal ? 'http' : 'https');
  return `${proto}://${host}`;
}

/**
 * GET /api/admin/analytics/google/connect
 * Initiates Google Analytics OAuth 2.0 authorization code flow (super_admin / admin only).
 */
export async function GET(request: NextRequest) {
  try {
    const admin = await requireAuthorizedAdmin(request);
    if (admin.role !== 'super_admin' && admin.role !== 'admin') {
      return NextResponse.json(
        { error: { code: 'SUPER_ADMIN_REQUIRED', message: 'Super-admin authorization is required to connect Google Analytics.' } },
        { status: 403 }
      );
    }

    const origin = getRequestOrigin(request);
    const returnTo = request.nextUrl.searchParams.get('returnTo') || '/admin/analytics';
    const format = request.nextUrl.searchParams.get('format');

    const { authUrl, callbackUrl } = await Ga4OAuthService.createAuthorizationUrl({
      adminId: admin.adminId,
      returnTo,
      requestOrigin: origin,
    });

    if (format === 'json') {
      return NextResponse.json({ success: true, authUrl, callbackUrl });
    }

    return NextResponse.redirect(authUrl);
  } catch (err: any) {
    return NextResponse.json(
      {
        error: {
          code: err.code || 'GA4_CONNECT_FAILED',
          message: err.message || 'Unable to initiate Google Analytics OAuth.',
          missingEnvVars: err.missingEnvVars,
        },
      },
      { status: err.status || 500 }
    );
  }
}
