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
 * GET /api/admin/analytics/google/status
 * Returns safe GA4 connection status (never exposes tokens or secrets).
 */
export async function GET(request: NextRequest) {
  try {
    await requireAuthorizedAdmin(request);
    const status = await Ga4OAuthService.getSafeStatus(getRequestOrigin(request));
    return NextResponse.json({ success: true, ...status });
  } catch (err: any) {
    return NextResponse.json(
      { error: { code: err.code || 'STATUS_ERROR', message: err.message || 'Unable to load GA4 status.' } },
      { status: err.status || 500 }
    );
  }
}
