import { NextRequest, NextResponse } from 'next/server';
import { requireAuthorizedAdmin } from '../../../../../../lib/auth/adminAuthHelper';
import { Ga4DataService, Ga4ComparisonMode } from '../../../../../../lib/analytics/ga4DataService';

/**
 * GET /api/admin/analytics/google/reports
 * Fetches GA4 historical and realtime reports for the connected property.
 * Kept strictly separate from first-party telemetry and financial DB metrics.
 */
export async function GET(request: NextRequest) {
  try {
    await requireAuthorizedAdmin(request);

    const { searchParams } = new URL(request.url);
    const range = searchParams.get('range') || '30d';
    const startDate = searchParams.get('startDate') || undefined;
    const endDate = searchParams.get('endDate') || undefined;
    const compare = (searchParams.get('compare') || 'previous_period') as Ga4ComparisonMode;
    const forceRefresh = searchParams.get('refresh') === 'true';

    const data = await Ga4DataService.getAnalyticsReport(range, startDate, endDate, compare, forceRefresh);
    return NextResponse.json({ success: true, data });
  } catch (err: any) {
    return NextResponse.json(
      {
        error: {
          code: err.code || 'GA4_REPORT_FAILED',
          message: err.message || 'Unable to load Google Analytics reports.',
        },
      },
      { status: err.status || 500 }
    );
  }
}
