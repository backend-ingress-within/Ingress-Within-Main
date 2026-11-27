import { supabase } from '../db';
import { AdminAnalyticsService } from '../admin/adminAnalyticsService';
import { ApiUsageService } from '../admin/apiUsageService';
import { Ga4OAuthService } from './ga4OAuthService';
import { Ga4DataService } from './ga4DataService';
import { DiscountService } from '../discounts/discountService';

export class BiDashboardService {
  static async getLiveTelemetrySection() {
    const firstParty = AdminAnalyticsService.getLiveUsers();
    return {
      source: 'first_party_telemetry',
      windowMinutes: 5,
      note: 'Authenticated and guest sessions active within the last 5 minutes via first-party heartbeat telemetry.',
      ...firstParty,
      fetchedAt: new Date().toISOString(),
    };
  }

  static async getProductFunnelSection(rangeStr: string, customStart?: string | null, customEnd?: string | null) {
    const boundary = AdminAnalyticsService.parseTimeRange(rangeStr, customStart, customEnd);
    const startIso = boundary.startDate.toISOString();
    const endIso = boundary.endDate.toISOString();

    const [
      usersRes,
      onboardedRes,
      intakeRes,
      bookingsAllRes,
      bookingsConfirmedRes,
      paidBookingsRes,
      paidOrdersRes,
      moduleProgressRes,
    ] = await Promise.all([
      supabase.from('users').select('id', { count: 'exact', head: true }).gte('created_at', startIso).lte('created_at', endIso),
      supabase.from('profiles').select('id', { count: 'exact', head: true }).eq('onboarding_completed', true).gte('created_at', startIso).lte('created_at', endIso),
      supabase.from('therapy_care_relationships').select('id', { count: 'exact', head: true }).gte('created_at', startIso).lte('created_at', endIso),
      supabase.from('therapy_session_bookings').select('id', { count: 'exact', head: true }).gte('created_at', startIso).lte('created_at', endIso),
      supabase.from('therapy_session_bookings').select('id', { count: 'exact', head: true }).eq('booking_status', 'confirmed').gte('created_at', startIso).lte('created_at', endIso),
      supabase.from('therapy_session_bookings').select('id', { count: 'exact', head: true }).eq('payment_status', 'paid').gte('created_at', startIso).lte('created_at', endIso),
      supabase.from('orders').select('id', { count: 'exact', head: true }).eq('status', 'paid').gte('created_at', startIso).lte('created_at', endIso),
      supabase.from('user_module_progress').select('id, status').gte('updated_at', startIso).lte('updated_at', endIso),
    ]);

    const moduleRows = moduleProgressRes.data || [];
    const modulesViewed = moduleRows.length;
    const modulesCompleted = moduleRows.filter((m: any) => m.status === 'completed').length;

    return {
      source: 'supabase_verified_records',
      range: { startDate: startIso, endDate: endIso, rangeKey: boundary.range },
      funnel: {
        registrationsCompleted: usersRes.count || 0,
        onboardingCompleted: onboardedRes.count || 0,
        therapyRelationshipsStarted: intakeRes.count || 0,
        bookingsStarted: bookingsAllRes.count || 0,
        bookingsConfirmed: bookingsConfirmedRes.count || 0,
        paymentsCaptured: (paidBookingsRes.count || 0) + (paidOrdersRes.count || 0),
        therapyPaymentsCaptured: paidBookingsRes.count || 0,
        selfHelpPaymentsCaptured: paidOrdersRes.count || 0,
      },
      selfHelpEngagement: {
        modulesViewed,
        modulesCompleted,
      },
      fetchedAt: new Date().toISOString(),
    };
  }

  static async getDiscountsPerformanceSection(rangeStr: string, customStart?: string | null, customEnd?: string | null) {
    const boundary = AdminAnalyticsService.parseTimeRange(rangeStr, customStart, customEnd);
    const startIso = boundary.startDate.toISOString();
    const endIso = boundary.endDate.toISOString();

    const campaigns = await DiscountService.listCampaigns({ category: 'all' });

    const { data: redemptions } = await supabase
      .from('discount_redemptions')
      .select(
        'id, campaign_id, coupon_code, category, customer_key, original_eligible_amount_paise, discount_amount_paise, final_payable_paise, platform_fee_paise, promotional_expense_paise, redemption_status, payment_status, redeemed_at, reserved_at'
      )
      .gte('reserved_at', startIso)
      .lte('reserved_at', endIso)
      .order('reserved_at', { ascending: false })
      .limit(500);

    const rows = redemptions || [];
    const confirmed = rows.filter((r: any) => r.redemption_status === 'redeemed' && r.payment_status === 'paid');
    const reservedPending = rows.filter((r: any) => r.redemption_status === 'reserved');
    const refunded = rows.filter((r: any) => r.redemption_status === 'refunded');

    const totalDiscountGrantedPaise = confirmed.reduce((s: number, r: any) => s + Number(r.discount_amount_paise || 0), 0);
    const totalRevenueAfterDiscountPaise = confirmed.reduce((s: number, r: any) => s + Number(r.final_payable_paise || 0), 0);
    const uniqueCustomers = new Set(confirmed.map((r: any) => r.customer_key)).size;

    const therapyConfirmed = confirmed.filter((r: any) => r.category === 'therapy');
    const selfHelpConfirmed = confirmed.filter((r: any) => r.category === 'self_help');

    const perCampaign = campaigns.map((c: any) => {
      const cRows = rows.filter((r: any) => r.campaign_id === c.id);
      const cConf = cRows.filter((r: any) => r.redemption_status === 'redeemed');
      const cUnique = new Set(cConf.map((r: any) => r.customer_key)).size;
      const attempts = cRows.length;
      return {
        id: c.id,
        name: c.name,
        code: c.code || 'AUTO',
        category: c.category,
        status: c.effective_status || c.status,
        discountType: c.discount_type,
        discountValue: c.discount_type === 'percentage' ? `${c.discount_percentage}%` : `₹${(c.discount_amount_paise || 0) / 100}`,
        confirmedRedemptions: cConf.length,
        pendingReservations: cRows.filter((r: any) => r.redemption_status === 'reserved').length,
        uniqueCustomers: cUnique,
        discountGrantedPaise: cConf.reduce((s: number, r: any) => s + Number(r.discount_amount_paise || 0), 0),
        revenueCollectedPaise: cConf.reduce((s: number, r: any) => s + Number(r.final_payable_paise || 0), 0),
        conversionRatePct: attempts > 0 ? Math.round((cConf.length / attempts) * 1000) / 10 : null,
      };
    });

    return {
      source: 'supabase_discount_ledgers',
      range: { startDate: startIso, endDate: endIso, rangeKey: boundary.range },
      summary: {
        totalCampaigns: campaigns.length,
        activeCampaigns: campaigns.filter((c: any) => c.effective_status === 'active').length,
        confirmedRedemptions: confirmed.length,
        pendingReservations: reservedPending.length,
        refundedRedemptions: refunded.length,
        uniqueCustomers,
        totalDiscountGrantedPaise,
        totalRevenueAfterDiscountPaise,
        therapyRedemptions: therapyConfirmed.length,
        therapyDiscountPaise: therapyConfirmed.reduce((s: number, r: any) => s + Number(r.discount_amount_paise || 0), 0),
        selfHelpRedemptions: selfHelpConfirmed.length,
        selfHelpDiscountPaise: selfHelpConfirmed.reduce((s: number, r: any) => s + Number(r.discount_amount_paise || 0), 0),
      },
      perCampaign,
      fetchedAt: new Date().toISOString(),
    };
  }

  static async getTelemetrySection(rangeStr: string, customStart?: string | null, customEnd?: string | null) {
    const boundary = AdminAnalyticsService.parseTimeRange(rangeStr, customStart, customEnd);
    const [overview, timeSeries, providers, endpoints, recentEvents] = await Promise.all([
      ApiUsageService.getOverviewMetrics(boundary.startDate),
      ApiUsageService.getTimeSeries(boundary.startDate, boundary.bucketIntervalMinutes),
      ApiUsageService.getUsageSummary(boundary.startDate),
      ApiUsageService.getEndpointMetrics(boundary.startDate),
      ApiUsageService.getRecentEvents(40),
    ]);

    return {
      source: 'first_party_api_telemetry',
      overview,
      timeSeries,
      providers,
      endpoints: endpoints.slice(0, 20),
      recentEvents,
      fetchedAt: new Date().toISOString(),
    };
  }

  static async getDataQualitySection(requestOrigin?: string) {
    const [ga4Status, dbPing] = await Promise.all([
      Ga4OAuthService.getSafeStatus(requestOrigin),
      supabase.from('users').select('id', { count: 'exact', head: true }).limit(1),
    ]);
    const ga4Health = Ga4DataService.getHealthSnapshot();
    const firstPartyLive = AdminAnalyticsService.getLiveUsers();

    return {
      ga4: {
        ...ga4Status,
        historicalApiHealthy: ga4Health.historicalOk,
        realtimeApiHealthy: ga4Health.realtimeOk,
        lastHistoricalAt: ga4Health.lastHistoricalAt,
        lastRealtimeAt: ga4Health.lastRealtimeAt,
        recentApiError: ga4Health.lastError,
      },
      firstPartyTelemetry: {
        healthy: true,
        activeSlidingWindowSessions: firstPartyLive.totalLive,
        windowMinutes: 5,
      },
      database: {
        healthy: !dbPing.error,
        error: dbPing.error?.message || null,
      },
      checkedAt: new Date().toISOString(),
    };
  }
}
