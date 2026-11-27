import { NextRequest, NextResponse } from 'next/server';
import { requireAuthorizedAdmin } from '../../../../../lib/auth/adminAuthHelper';
import { BiDashboardService } from '../../../../../lib/analytics/biDashboardService';

function getRequestOrigin(request: NextRequest): string {
  const host = request.headers.get('x-forwarded-host') || request.headers.get('host') || 'localhost:3000';
  const isLocal = host.includes('localhost') || host.includes('127.0.0.1');
  const proto = request.headers.get('x-forwarded-proto') || (isLocal ? 'http' : 'https');
  return `${proto}://${host}`;
}

export async function GET(request: NextRequest) {
  try {
    await requireAuthorizedAdmin(request);

    const { searchParams } = new URL(request.url);
    const section = searchParams.get('section') || 'live';
    const range = searchParams.get('range') || '30d';
    const startDate = searchParams.get('startDate');
    const endDate = searchParams.get('endDate');

    let data: any = null;
    if (section === 'live') {
      data = await BiDashboardService.getLiveTelemetrySection();
    } else if (section === 'product') {
      data = await BiDashboardService.getProductFunnelSection(range, startDate, endDate);
    } else if (section === 'discounts') {
      data = await BiDashboardService.getDiscountsPerformanceSection(range, startDate, endDate);
    } else if (section === 'telemetry') {
      data = await BiDashboardService.getTelemetrySection(range, startDate, endDate);
    } else if (section === 'data-quality') {
      data = await BiDashboardService.getDataQualitySection(getRequestOrigin(request));
    } else {
      return NextResponse.json(
        { error: { code: 'INVALID_SECTION', message: `Unsupported BI section: ${section}` } },
        { status: 400 }
      );
    }

    return NextResponse.json({ success: true, section, data });
  } catch (err: any) {
    return NextResponse.json(
      { error: { code: err.code || 'BI_ANALYTICS_ERROR', message: err.message || 'Failed to load BI section.' } },
      { status: err.status || 500 }
    );
  }
}
