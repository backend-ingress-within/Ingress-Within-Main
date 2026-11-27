import { NextRequest, NextResponse } from 'next/server';
import { requireAuthorizedAdmin } from '../../../../../../lib/auth/adminAuthHelper';
import { Ga4OAuthService } from '../../../../../../lib/analytics/ga4OAuthService';

/**
 * POST /api/admin/analytics/google/disconnect
 * Disconnects Google Analytics and wipes stored tokens (super_admin / admin only).
 */
export async function POST(request: NextRequest) {
  try {
    const admin = await requireAuthorizedAdmin(request);
    if (admin.role !== 'super_admin' && admin.role !== 'admin') {
      return NextResponse.json(
        { error: { code: 'SUPER_ADMIN_REQUIRED', message: 'Super-admin authorization is required to disconnect Google Analytics.' } },
        { status: 403 }
      );
    }

    await Ga4OAuthService.disconnect(admin.adminId);
    return NextResponse.json({ success: true, message: 'Google Analytics disconnected.' });
  } catch (err: any) {
    return NextResponse.json(
      { error: { code: err.code || 'DISCONNECT_FAILED', message: err.message || 'Failed to disconnect Google Analytics.' } },
      { status: err.status || 500 }
    );
  }
}
