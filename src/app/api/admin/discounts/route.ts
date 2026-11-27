import { NextRequest, NextResponse } from 'next/server';
import { requireAuthorizedAdmin } from '../../../../lib/auth/adminAuthHelper';
import { DiscountService } from '../../../../lib/discounts/discountService';

export async function GET(request: NextRequest) {
  try {
    await requireAuthorizedAdmin(request);

    const { searchParams } = new URL(request.url);
    const category = (searchParams.get('category') || 'all') as 'therapy' | 'self_help' | 'both' | 'all';
    const status = searchParams.get('status') || 'all';
    const search = searchParams.get('search') || '';

    const campaigns = await DiscountService.listCampaigns({ category, status, search });

    const computeOverview = (list: any[]) => ({
      totalCampaigns: list.length,
      activeCampaigns: list.filter((c) => c.effective_status === 'active').length,
      scheduledCampaigns: list.filter((c) => c.effective_status === 'scheduled').length,
      expiredCampaigns: list.filter((c) => c.effective_status === 'expired').length,
      pausedCampaigns: list.filter((c) => c.effective_status === 'paused').length,
      draftCampaigns: list.filter((c) => c.effective_status === 'draft').length,
      exhaustedCampaigns: list.filter((c) => c.effective_status === 'exhausted').length,
      totalRedemptions: list.reduce((s, c) => s + Number(c.current_redemptions || 0), 0),
      totalDiscountGrantedPaise: list.reduce((s, c) => s + Number(c.total_discount_granted_paise || 0), 0),
    });

    const allCampaigns = await DiscountService.listCampaigns({ category: 'all' });

    return NextResponse.json({
      success: true,
      campaigns,
      overview: {
        therapy: computeOverview(allCampaigns.filter((c) => c.category === 'therapy' || c.category === 'both')),
        selfHelp: computeOverview(allCampaigns.filter((c) => c.category === 'self_help' || c.category === 'both')),
      },
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: { code: err.code || 'INTERNAL_ERROR', message: err.message || 'Failed to load discount campaigns.' } },
      { status: err.status || 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const admin = await requireAuthorizedAdmin(request);
    const body = await request.json();

    const campaign = await DiscountService.createCampaign(body, {
      adminId: admin.adminId,
      email: admin.email,
    });

    return NextResponse.json({ success: true, campaign }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json(
      { error: { code: err.code || 'CAMPAIGN_CREATE_FAILED', message: err.message || 'Failed to create campaign.' } },
      { status: err.status || 400 }
    );
  }
}
