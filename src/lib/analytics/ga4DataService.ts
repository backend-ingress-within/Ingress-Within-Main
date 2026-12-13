import { Ga4OAuthService } from './ga4OAuthService';

export interface Ga4DateRangeInput {
  startDate: string;
  endDate: string;
}

export type Ga4TimeRangeKey = '15m' | '1h' | '24h' | '7d' | '30d' | '90d' | '12m' | 'custom';
export type Ga4ComparisonMode = 'previous_period' | 'previous_year' | 'none';

export interface Ga4SummaryMetrics {
  activeUsers: number;
  newUsers: number;
  returningUsers: number;
  sessions: number;
  views: number;
  viewsPerSession: number;
  sessionsPerUser: number;
  avgSessionDurationSec: number;
  engagementRate: number;
  bounceRate: number;
}

export interface Ga4ReportResult {
  propertyId: string;
  rangeKey: Ga4TimeRangeKey;
  range: Ga4DateRangeInput;
  previousRange: Ga4DateRangeInput | null;
  comparisonMode: Ga4ComparisonMode;
  summary: Ga4SummaryMetrics;
  previousSummary: Ga4SummaryMetrics | null;
  dailyTrend: Array<{
    date: string;
    activeUsers: number;
    newUsers: number;
    sessions: number;
    views: number;
    engagementRate: number;
  }>;
  channels: Array<{
    channel: string;
    activeUsers: number;
    sessions: number;
    views: number;
    engagementRate: number;
  }>;
  trafficSources: Array<{
    source: string;
    medium: string;
    sessions: number;
    activeUsers: number;
    views: number;
    engagementRate: number;
  }>;
  utmCampaigns: Array<{
    campaign: string;
    source: string;
    medium: string;
    content: string;
    term: string;
    sessions: number;
    activeUsers: number;
    views: number;
  }>;
  landingPages: Array<{
    landingPage: string;
    sessions: number;
    activeUsers: number;
    engagementRate: number;
    avgSessionDurationSec: number;
  }>;
  locations: Array<{
    country: string;
    region: string;
    city: string;
    activeUsers: number;
    newUsers: number;
    sessions: number;
    views: number;
    engagementRate: number;
  }>;
  pages: Array<{
    pagePath: string;
    pageTitle: string;
    views: number;
    activeUsers: number;
    sessions: number;
    viewsPerUser: number;
    avgEngagementTimeSec: number;
    engagementRate: number;
    isInternalPortal: boolean;
  }>;
  devices: Array<{
    deviceCategory: string;
    activeUsers: number;
    sessions: number;
    views: number;
    engagementRate: number;
  }>;
  browsers: Array<{
    browser: string;
    operatingSystem: string;
    activeUsers: number;
    sessions: number;
  }>;
  realtime: {
    activeUsers: number;
    byMinute: Array<{ minutesAgo: number; activeUsers: number }>;
    topPages: Array<{ screenName: string; activeUsers: number }>;
    countries: Array<{ country: string; activeUsers: number }>;
    devices: Array<{ deviceCategory: string; activeUsers: number }>;
  };
  syncedAt: string;
  fromCache: boolean;
}

const SENSITIVE_QUERY_KEYS = new Set([
  'token',
  'code',
  'state',
  'access_token',
  'refresh_token',
  'password',
  'otp',
  'secret',
  'key',
  'email',
  'phone',
]);

/**
 * Strips irrelevant tracking / sensitive query parameters from GA4 page paths.
 */
export function normalizeGa4PagePath(rawPath: string): string {
  if (!rawPath) return '/';
  const [pathname, query] = rawPath.split('?');
  const cleanPath = pathname || '/';
  if (!query) return cleanPath;

  const kept = new URLSearchParams();
  const params = new URLSearchParams(query);
  for (const [k, v] of params.entries()) {
    const lower = k.toLowerCase();
    if (
      SENSITIVE_QUERY_KEYS.has(lower) ||
      lower.startsWith('utm_') ||
      lower === 'fbclid' ||
      lower === 'gclid' ||
      lower === '_r' ||
      lower === '_cb'
    ) {
      continue;
    }
    kept.set(k, v);
  }
  const qs = kept.toString();
  return qs ? `${cleanPath}?${qs}` : cleanPath;
}

/**
 * Computes mathematically valid percentage change.
 * Returns null if previous is 0, null, or undefined (never emits misleading percentages).
 */
export function computeSafePercentChange(current: number, previous?: number | null): number | null {
  if (previous == null || previous <= 0) return null;
  return Math.round(((current - previous) / previous) * 1000) / 10;
}

export class Ga4DataService {
  private static fetchImpl: typeof fetch = fetch;
  private static reportCache = new Map<string, { data: Ga4ReportResult; expiresAt: number }>();
  private static inFlight = new Map<string, Promise<Ga4ReportResult>>();
  private static readonly CACHE_TTL_MS = 45 * 1000; // 45s cache for fast tab switching & quota safety
  private static lastHealth = {
    historicalOk: null as boolean | null,
    realtimeOk: null as boolean | null,
    lastHistoricalAt: null as string | null,
    lastRealtimeAt: null as string | null,
    lastError: null as string | null,
  };

  public static _setFetchImpl(customFetch?: typeof fetch) {
    this.fetchImpl = customFetch || fetch;
    this.reportCache.clear();
    this.inFlight.clear();
  }

  public static getHealthSnapshot() {
    return { ...this.lastHealth };
  }

  private static formatYmd(d: Date): string {
    return d.toISOString().slice(0, 10);
  }

  public static resolveDateRanges(
    rangeKey: Ga4TimeRangeKey = '30d',
    customStart?: string,
    customEnd?: string,
    comparisonMode: Ga4ComparisonMode = 'previous_period'
  ): { current: Ga4DateRangeInput; previous: Ga4DateRangeInput | null } {
    const now = new Date();
    let start: Date;
    let end: Date = new Date(now);

    if (rangeKey === 'custom' && customStart) {
      start = new Date(customStart);
      if (customEnd) end = new Date(customEnd);
      if (isNaN(start.getTime())) start = new Date(now.getTime() - 30 * 86400000);
      if (isNaN(end.getTime())) end = new Date(now);
      if (start > end) [start, end] = [end, start];
    } else {
      const daysMap: Record<string, number> = {
        '15m': 1,
        '1h': 1,
        '24h': 1,
        '7d': 7,
        '30d': 30,
        '90d': 90,
        '12m': 365,
      };
      const days = daysMap[rangeKey] || 30;
      start = new Date(now.getTime() - days * 86400000);
    }

    const current: Ga4DateRangeInput = {
      startDate: this.formatYmd(start),
      endDate: this.formatYmd(end),
    };

    if (comparisonMode === 'none') {
      return { current, previous: null };
    }

    if (comparisonMode === 'previous_year') {
      const prevStart = new Date(start);
      prevStart.setFullYear(prevStart.getFullYear() - 1);
      const prevEnd = new Date(end);
      prevEnd.setFullYear(prevEnd.getFullYear() - 1);
      return {
        current,
        previous: { startDate: this.formatYmd(prevStart), endDate: this.formatYmd(prevEnd) },
      };
    }

    // previous_period
    const spanMs = Math.max(86400000, end.getTime() - start.getTime());
    const prevEnd = new Date(start.getTime() - 86400000);
    const prevStart = new Date(prevEnd.getTime() - spanMs);
    return {
      current,
      previous: { startDate: this.formatYmd(prevStart), endDate: this.formatYmd(prevEnd) },
    };
  }

  private static async callGa4Endpoint(
    propertyId: string,
    accessToken: string,
    endpoint: 'runReport' | 'runRealtimeReport',
    body: Record<string, any>
  ) {
    const url = `https://analyticsdata.googleapis.com/v1beta/properties/${encodeURIComponent(propertyId)}:${endpoint}`;
    let res: Response;
    try {
      const signal =
        typeof AbortSignal !== 'undefined' && typeof (AbortSignal as any).timeout === 'function'
          ? (AbortSignal as any).timeout(12_000)
          : undefined;
      res = await this.fetchImpl(url, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
        ...(signal ? { signal } : {}),
      });
    } catch {
      const err: any = new Error('Network error communicating with Google Analytics Data API.');
      err.code = 'GA4_NETWORK_ERROR';
      err.status = 502;
      this.lastHealth.lastError = err.message;
      if (endpoint === 'runReport') this.lastHealth.historicalOk = false;
      else this.lastHealth.realtimeOk = false;
      throw err;
    }

    const json: any = await res.json().catch(() => ({}));
    if (!res.ok) {
      let code = 'GA4_API_ERROR';
      let msg = json?.error?.message || 'Google Analytics Data API request failed.';

      if (res.status === 401) {
        code = 'GA4_UNAUTHORIZED';
        msg = 'Google Analytics authorization expired or was revoked. Please reconnect.';
      } else if (res.status === 403) {
        code = 'INSUFFICIENT_GA4_PERMISSIONS';
        msg = `Insufficient permissions to read GA4 Property ${propertyId}.`;
      } else if (res.status === 404) {
        code = 'INVALID_GA4_PROPERTY_ID';
        msg = `GA4 Property ID ${propertyId} was not found.`;
      } else if (res.status === 429) {
        code = 'GA4_QUOTA_EXCEEDED';
        msg = 'Google Analytics API quota limit reached. Please retry in a few minutes.';
      }

      this.lastHealth.lastError = msg;
      if (endpoint === 'runReport') this.lastHealth.historicalOk = false;
      else this.lastHealth.realtimeOk = false;

      const conn = await Ga4OAuthService.getActiveConnectionRecord();
      await Ga4OAuthService.recordConnectionError(conn?.id || null, msg);

      const err: any = new Error(msg);
      err.code = code;
      err.status = res.status;
      throw err;
    }

    const nowIso = new Date().toISOString();
    if (endpoint === 'runReport') {
      this.lastHealth.historicalOk = true;
      this.lastHealth.lastHistoricalAt = nowIso;
    } else {
      this.lastHealth.realtimeOk = true;
      this.lastHealth.lastRealtimeAt = nowIso;
    }
    this.lastHealth.lastError = null;
    return json;
  }

  private static parseSummaryMetrics(metricValues: any[] = []): Ga4SummaryMetrics {
    const num = (v: any) => Number(v?.value || 0);
    const activeUsers = num(metricValues[0]);
    const newUsers = num(metricValues[1]);
    const sessions = num(metricValues[2]);
    const views = num(metricValues[3]);
    const avgSessionDurationSec = Math.round(num(metricValues[4]));
    const engagementRate = Math.round(num(metricValues[5]) * 1000) / 10;
    const bounceRate = Math.round(num(metricValues[6]) * 1000) / 10;

    return {
      activeUsers,
      newUsers,
      returningUsers: Math.max(0, activeUsers - newUsers),
      sessions,
      views,
      viewsPerSession: sessions > 0 ? Math.round((views / sessions) * 100) / 100 : 0,
      sessionsPerUser: activeUsers > 0 ? Math.round((sessions / activeUsers) * 100) / 100 : 0,
      avgSessionDurationSec,
      engagementRate,
      bounceRate,
    };
  }

  /**
   * Fetches comprehensive GA4 historical & realtime analytics with 60s cache + request deduplication.
   */
  public static async getAnalyticsReport(
    rangeStr: string = '30d',
    customStart?: string,
    customEnd?: string,
    comparisonMode: Ga4ComparisonMode = 'previous_period',
    forceRefresh: boolean = false
  ): Promise<Ga4ReportResult> {
    const rangeKey = (['15m', '1h', '24h', '7d', '30d', '90d', '12m', 'custom'].includes(rangeStr)
      ? rangeStr
      : '30d') as Ga4TimeRangeKey;

    const cacheKey = `${rangeKey}:${customStart || ''}:${customEnd || ''}:${comparisonMode}`;

    if (!forceRefresh) {
      const cached = this.reportCache.get(cacheKey);
      if (cached && cached.expiresAt > Date.now()) {
        return { ...cached.data, fromCache: true };
      }
      const existingPromise = this.inFlight.get(cacheKey);
      if (existingPromise) {
        return existingPromise;
      }
    }

    const work = this.executeReportFetch(rangeKey, customStart, customEnd, comparisonMode)
      .then((result) => {
        this.reportCache.set(cacheKey, {
          data: result,
          expiresAt: Date.now() + this.CACHE_TTL_MS,
        });
        return result;
      })
      .finally(() => {
        this.inFlight.delete(cacheKey);
      });

    this.inFlight.set(cacheKey, work);
    return work;
  }

  private static async executeReportFetch(
    rangeKey: Ga4TimeRangeKey,
    customStart?: string,
    customEnd?: string,
    comparisonMode: Ga4ComparisonMode = 'previous_period'
  ): Promise<Ga4ReportResult> {
    const { accessToken, propertyId } = await Ga4OAuthService.getValidAccessToken();
    const { current, previous } = this.resolveDateRanges(rangeKey, customStart, customEnd, comparisonMode);
    const summaryDateRanges = previous ? [current, previous] : [current];
    const currentOnly = [current];

    const [
      summaryRaw,
      dailyRaw,
      channelsRaw,
      sourcesRaw,
      utmRaw,
      landingRaw,
      locationsRaw,
      pagesRaw,
      devicesRaw,
      browsersRaw,
      rtTotalRaw,
      rtMinutesRaw,
      rtPagesRaw,
      rtCountriesRaw,
      rtDevicesRaw,
    ] = await Promise.all([
      this.callGa4Endpoint(propertyId, accessToken, 'runReport', {
        dateRanges: summaryDateRanges,
        metrics: [
          { name: 'activeUsers' },
          { name: 'newUsers' },
          { name: 'sessions' },
          { name: 'screenPageViews' },
          { name: 'averageSessionDuration' },
          { name: 'engagementRate' },
          { name: 'bounceRate' },
        ],
      }),
      this.callGa4Endpoint(propertyId, accessToken, 'runReport', {
        dateRanges: currentOnly,
        dimensions: [{ name: 'date' }],
        metrics: [
          { name: 'activeUsers' },
          { name: 'newUsers' },
          { name: 'sessions' },
          { name: 'screenPageViews' },
          { name: 'engagementRate' },
        ],
        orderBys: [{ dimension: { dimensionName: 'date' } }],
        limit: 366,
      }),
      this.callGa4Endpoint(propertyId, accessToken, 'runReport', {
        dateRanges: currentOnly,
        dimensions: [{ name: 'sessionDefaultChannelGroup' }],
        metrics: [
          { name: 'activeUsers' },
          { name: 'sessions' },
          { name: 'screenPageViews' },
          { name: 'engagementRate' },
        ],
        orderBys: [{ metric: { metricName: 'sessions' }, desc: true }],
        limit: 15,
      }),
      this.callGa4Endpoint(propertyId, accessToken, 'runReport', {
        dateRanges: currentOnly,
        dimensions: [{ name: 'sessionSource' }, { name: 'sessionMedium' }],
        metrics: [
          { name: 'sessions' },
          { name: 'activeUsers' },
          { name: 'screenPageViews' },
          { name: 'engagementRate' },
        ],
        orderBys: [{ metric: { metricName: 'sessions' }, desc: true }],
        limit: 25,
      }),
      this.callGa4Endpoint(propertyId, accessToken, 'runReport', {
        dateRanges: currentOnly,
        dimensions: [
          { name: 'sessionCampaignName' },
          { name: 'sessionSource' },
          { name: 'sessionMedium' },
          { name: 'sessionManualAdContent' },
          { name: 'sessionManualTerm' },
        ],
        metrics: [{ name: 'sessions' }, { name: 'activeUsers' }, { name: 'screenPageViews' }],
        orderBys: [{ metric: { metricName: 'sessions' }, desc: true }],
        limit: 25,
      }).catch(() => ({ rows: [] })),
      this.callGa4Endpoint(propertyId, accessToken, 'runReport', {
        dateRanges: currentOnly,
        dimensions: [{ name: 'landingPagePlusQueryString' }],
        metrics: [
          { name: 'sessions' },
          { name: 'activeUsers' },
          { name: 'engagementRate' },
          { name: 'averageSessionDuration' },
        ],
        orderBys: [{ metric: { metricName: 'sessions' }, desc: true }],
        limit: 20,
      }).catch(() => ({ rows: [] })),
      this.callGa4Endpoint(propertyId, accessToken, 'runReport', {
        dateRanges: currentOnly,
        dimensions: [{ name: 'country' }, { name: 'region' }, { name: 'city' }],
        metrics: [
          { name: 'activeUsers' },
          { name: 'newUsers' },
          { name: 'sessions' },
          { name: 'screenPageViews' },
          { name: 'engagementRate' },
        ],
        orderBys: [{ metric: { metricName: 'activeUsers' }, desc: true }],
        limit: 30,
      }),
      this.callGa4Endpoint(propertyId, accessToken, 'runReport', {
        dateRanges: currentOnly,
        dimensions: [{ name: 'pagePath' }, { name: 'pageTitle' }],
        metrics: [
          { name: 'screenPageViews' },
          { name: 'activeUsers' },
          { name: 'sessions' },
          { name: 'averageSessionDuration' },
          { name: 'engagementRate' },
        ],
        orderBys: [{ metric: { metricName: 'screenPageViews' }, desc: true }],
        limit: 60,
      }),
      this.callGa4Endpoint(propertyId, accessToken, 'runReport', {
        dateRanges: currentOnly,
        dimensions: [{ name: 'deviceCategory' }],
        metrics: [
          { name: 'activeUsers' },
          { name: 'sessions' },
          { name: 'screenPageViews' },
          { name: 'engagementRate' },
        ],
        orderBys: [{ metric: { metricName: 'activeUsers' }, desc: true }],
      }),
      this.callGa4Endpoint(propertyId, accessToken, 'runReport', {
        dateRanges: currentOnly,
        dimensions: [{ name: 'browser' }, { name: 'operatingSystem' }],
        metrics: [{ name: 'activeUsers' }, { name: 'sessions' }],
        orderBys: [{ metric: { metricName: 'activeUsers' }, desc: true }],
        limit: 15,
      }).catch(() => ({ rows: [] })),
      this.callGa4Endpoint(propertyId, accessToken, 'runRealtimeReport', {
        metrics: [{ name: 'activeUsers' }],
      }),
      this.callGa4Endpoint(propertyId, accessToken, 'runRealtimeReport', {
        dimensions: [{ name: 'minutesAgo' }],
        metrics: [{ name: 'activeUsers' }],
        limit: 30,
      }).catch(() => ({ rows: [] })),
      this.callGa4Endpoint(propertyId, accessToken, 'runRealtimeReport', {
        dimensions: [{ name: 'unifiedScreenName' }],
        metrics: [{ name: 'activeUsers' }],
        limit: 12,
      }),
      this.callGa4Endpoint(propertyId, accessToken, 'runRealtimeReport', {
        dimensions: [{ name: 'country' }],
        metrics: [{ name: 'activeUsers' }],
        limit: 12,
      }),
      this.callGa4Endpoint(propertyId, accessToken, 'runRealtimeReport', {
        dimensions: [{ name: 'deviceCategory' }],
        metrics: [{ name: 'activeUsers' }],
      }),
    ]);

    const num = (v: any) => Number(v?.value || 0);
    const dim = (row: any, idx: number) => row?.dimensionValues?.[idx]?.value || '(not set)';

    // Parse summary with optional dateRangeIndex comparison
    const summaryRows = summaryRaw?.rows || [];
    const currentRow =
      summaryRows.find((r: any) => !r.dimensionValues?.length || r.dimensionValues[0]?.value === 'date_range_0') ||
      summaryRows[0];
    const prevRow = previous
      ? summaryRows.find((r: any) => r.dimensionValues?.[0]?.value === 'date_range_1') || summaryRows[1]
      : null;

    const summary = this.parseSummaryMetrics(currentRow?.metricValues || []);
    const previousSummary = previous && prevRow ? this.parseSummaryMetrics(prevRow.metricValues || []) : null;

    const dailyTrend = (dailyRaw?.rows || []).map((r: any) => ({
      date: dim(r, 0),
      activeUsers: num(r.metricValues?.[0]),
      newUsers: num(r.metricValues?.[1]),
      sessions: num(r.metricValues?.[2]),
      views: num(r.metricValues?.[3]),
      engagementRate: Math.round(num(r.metricValues?.[4]) * 1000) / 10,
    }));

    const channels = (channelsRaw?.rows || []).map((r: any) => ({
      channel: dim(r, 0),
      activeUsers: num(r.metricValues?.[0]),
      sessions: num(r.metricValues?.[1]),
      views: num(r.metricValues?.[2]),
      engagementRate: Math.round(num(r.metricValues?.[3]) * 1000) / 10,
    }));

    const trafficSources = (sourcesRaw?.rows || []).map((r: any) => ({
      source: dim(r, 0),
      medium: dim(r, 1),
      sessions: num(r.metricValues?.[0]),
      activeUsers: num(r.metricValues?.[1]),
      views: num(r.metricValues?.[2]),
      engagementRate: Math.round(num(r.metricValues?.[3]) * 1000) / 10,
    }));

    const utmCampaigns = (utmRaw?.rows || []).map((r: any) => ({
      campaign: dim(r, 0),
      source: dim(r, 1),
      medium: dim(r, 2),
      content: dim(r, 3),
      term: dim(r, 4),
      sessions: num(r.metricValues?.[0]),
      activeUsers: num(r.metricValues?.[1]),
      views: num(r.metricValues?.[2]),
    }));

    const landingPages = (landingRaw?.rows || []).map((r: any) => ({
      landingPage: normalizeGa4PagePath(dim(r, 0)),
      sessions: num(r.metricValues?.[0]),
      activeUsers: num(r.metricValues?.[1]),
      engagementRate: Math.round(num(r.metricValues?.[2]) * 1000) / 10,
      avgSessionDurationSec: Math.round(num(r.metricValues?.[3])),
    }));

    const locations = (locationsRaw?.rows || []).map((r: any) => ({
      country: dim(r, 0),
      region: dim(r, 1),
      city: dim(r, 2),
      activeUsers: num(r.metricValues?.[0]),
      newUsers: num(r.metricValues?.[1]),
      sessions: num(r.metricValues?.[2]),
      views: num(r.metricValues?.[3]),
      engagementRate: Math.round(num(r.metricValues?.[4]) * 1000) / 10,
    }));

    // Merge duplicate normalized page paths cleanly
    const pageMap = new Map<string, any>();
    for (const r of pagesRaw?.rows || []) {
      const normalized = normalizeGa4PagePath(dim(r, 0));
      const title = dim(r, 1);
      const views = num(r.metricValues?.[0]);
      const activeUsers = num(r.metricValues?.[1]);
      const sessions = num(r.metricValues?.[2]);
      const avgTime = Math.round(num(r.metricValues?.[3]));
      const engRate = Math.round(num(r.metricValues?.[4]) * 1000) / 10;
      const isInternalPortal =
        normalized.startsWith('/admin') || normalized.startsWith('/therapist');

      const existing = pageMap.get(normalized);
      if (existing) {
        existing.views += views;
        existing.activeUsers += activeUsers;
        existing.sessions += sessions;
      } else {
        pageMap.set(normalized, {
          pagePath: normalized,
          pageTitle: title,
          views,
          activeUsers,
          sessions,
          viewsPerUser: activeUsers > 0 ? Math.round((views / activeUsers) * 100) / 100 : 0,
          avgEngagementTimeSec: avgTime,
          engagementRate: engRate,
          isInternalPortal,
        });
      }
    }
    const pages = Array.from(pageMap.values()).sort((a, b) => b.views - a.views);

    const devices = (devicesRaw?.rows || []).map((r: any) => ({
      deviceCategory: dim(r, 0),
      activeUsers: num(r.metricValues?.[0]),
      sessions: num(r.metricValues?.[1]),
      views: num(r.metricValues?.[2]),
      engagementRate: Math.round(num(r.metricValues?.[3]) * 1000) / 10,
    }));

    const browsers = (browsersRaw?.rows || []).map((r: any) => ({
      browser: dim(r, 0),
      operatingSystem: dim(r, 1),
      activeUsers: num(r.metricValues?.[0]),
      sessions: num(r.metricValues?.[1]),
    }));

    const byMinute = (rtMinutesRaw?.rows || [])
      .map((r: any) => ({
        minutesAgo: Number(dim(r, 0)) || 0,
        activeUsers: num(r.metricValues?.[0]),
      }))
      .sort((a: any, b: any) => b.minutesAgo - a.minutesAgo);

    const realtime = {
      activeUsers: num(rtTotalRaw?.rows?.[0]?.metricValues?.[0]),
      byMinute,
      topPages: (rtPagesRaw?.rows || []).map((r: any) => ({
        screenName: dim(r, 0),
        activeUsers: num(r.metricValues?.[0]),
      })),
      countries: (rtCountriesRaw?.rows || []).map((r: any) => ({
        country: dim(r, 0),
        activeUsers: num(r.metricValues?.[0]),
      })),
      devices: (rtDevicesRaw?.rows || []).map((r: any) => ({
        deviceCategory: dim(r, 0),
        activeUsers: num(r.metricValues?.[0]),
      })),
    };

    await Ga4OAuthService.recordSyncSuccess(propertyId);

    return {
      propertyId,
      rangeKey,
      range: current,
      previousRange: previous,
      comparisonMode,
      summary,
      previousSummary,
      dailyTrend,
      channels,
      trafficSources,
      utmCampaigns,
      landingPages,
      locations,
      pages,
      devices,
      browsers,
      realtime,
      syncedAt: new Date().toISOString(),
      fromCache: false,
    };
  }
}
