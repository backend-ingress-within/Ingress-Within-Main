import { NextRequest, NextResponse } from 'next/server';
import { requireAuthorizedAdmin } from '../../../../../lib/auth/adminAuthHelper';
import { DiscountService } from '../../../../../lib/discounts/discountService';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireAuthorizedAdmin(request);
    const { id } = await params;

    const analytics = await DiscountService.getCampaignAnalytics(id);
    if (!analytics) {
      return NextResponse.json(
        { error: { code: 'NOT_FOUND', message: 'Campaign not found.' } },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true, ...analytics });
  } catch (err: any) {
    return NextResponse.json(
      { error: { code: err.code || 'INTERNAL_ERROR', message: err.message || 'Failed to load campaign analytics.' } },
      { status: err.status || 500 }
    );
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireAuthorizedAdmin(request);
    const { id } = await params;
    const body = await request.json();

    const campaign = await DiscountService.updateCampaign(id, body, {
      adminId: admin.adminId,
      email: admin.email,
    });

    return NextResponse.json({ success: true, campaign });
  } catch (err: any) {
    return NextResponse.json(
      { error: { code: err.code || 'CAMPAIGN_UPDATE_FAILED', message: err.message || 'Failed to update campaign.' } },
      { status: err.status || 400 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireAuthorizedAdmin(request);
    const { id } = await params;

    const campaign = await DiscountService.transitionCampaignStatus(id, 'archive', {
      adminId: admin.adminId,
      email: admin.email,
    });

    return NextResponse.json({ success: true, campaign });
  } catch (err: any) {
    return NextResponse.json(
      { error: { code: err.code || 'CAMPAIGN_ARCHIVE_FAILED', message: err.message || 'Failed to archive campaign.' } },
      { status: err.status || 400 }
    );
  }
}
