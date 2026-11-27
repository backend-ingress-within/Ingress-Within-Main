import { NextRequest, NextResponse } from 'next/server';
import { requireAuthorizedAdmin } from '../../../../../../lib/auth/adminAuthHelper';
import { DiscountService } from '../../../../../../lib/discounts/discountService';

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireAuthorizedAdmin(request);
    const { id } = await params;
    const body = await request.json();
    const action = body?.action;

    if (!['activate', 'pause', 'resume', 'expire', 'archive'].includes(action)) {
      return NextResponse.json(
        { error: { code: 'INVALID_ACTION', message: 'Valid action (activate, pause, resume, expire, archive) is required.' } },
        { status: 400 }
      );
    }

    const campaign = await DiscountService.transitionCampaignStatus(id, action, {
      adminId: admin.adminId,
      email: admin.email,
    });

    return NextResponse.json({ success: true, campaign });
  } catch (err: any) {
    return NextResponse.json(
      { error: { code: err.code || 'STATUS_UPDATE_FAILED', message: err.message || 'Failed to update campaign status.' } },
      { status: err.status || 400 }
    );
  }
}
