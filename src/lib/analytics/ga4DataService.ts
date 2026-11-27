import { Ga4OAuthService } from './ga4OAuthService';

export interface Ga4DateRangeInput {
  startDate: string; // e.g. '30daysAgo' or 'YYYY-MM-DD'
  endDate: string;   // e.g. 'today' or 'YYYY-MM-DD'
}

export interface Ga4ReportResult {
  propertyId: string;
  range: Ga4DateRangeInput;
  summary: {
    activeUsers: number;
    newUsers: number;
    sessions: number;
    views: number;
    avgSessionDurationSec: number;
    engagementRate: number;
    bounceRate: number;
  };
  dailyTrend: Array<{
    date: string;
    activeUsers: number;
    sessions: number;
    views: number;
  }>;
  locations: Array<{
    country: string;
    city: string;
    activeUsers: number;
    sessions: number;
  }>;
  pages: Array<{
    pagePath: string;
    pageTitle: string;
    views: number;
    activeUsers: number;
    engagementRate: number;
  }>;
  trafficSources: Array<{
    source: string;
    medium: string;
    sessions: number;
    activeUsers: number;
  }>;
  devices: Array<{
    deviceCategory: string;
    activeUsers: number;
    sessions: number;
  }>;
  realtime: {
    activeUsers: number;
    topPages: Array<{ screenName: string; activeUsers: number }>;
    countries: Array<{ country: string; activeUsers: number }>;
    devices: Array<{ deviceCategory: string; activeUsers: number }>;
  };
  syncedAt: string;
}

export class Ga4DataService {
  private static fetchImpl: typeof fetch = fetch;

  public static _setFetchImpl(customFetch?: typeof fetch) {
    this.fetchImpl = customFetch || fetch;
  }

  public static resolveDateRange(range: string = '30d', customStart?: string, customEnd?: string): Ga4DateRangeInput {
    if (range === 'custom' && customStart) {
      return { startDate: customStart, endDate: customEnd || 'today' };
    }
    switch (range) {
      case '24h':
        return { startDate: '1daysAgo', endDate: 'today' };
      case '7d':
        return { startDate: '7daysAgo', endDate: 'today' };
      case '90d':
        return { startDate: '90daysAgo', endDate: 'today' };
      case '12m':
        return { startDate: '365daysAgo', endDate: 'today' };
      case '30d':
      default:
        return { startDate: '30daysAgo', endDate: 'today' };
    }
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
      res = await this.fetchImpl(url, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
      });
    } catch (netErr: any) {
      const err: any = new Error('Network error communicating with Google Analytics Data API.');
      err.code = 'GA4_NETWORK_ERROR';
      err.status = 502;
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

      const conn = await Ga4OAuthService.getActiveConnectionRecord();
      await Ga4OAuthService.recordConnectionError(conn?.id || null, msg);

      const err: any = new Error(msg);
      err.code = code;
      err.status = res.status;
      throw err;
    }

    return json;
  }

  /**
   * Fetches comprehensive GA4 historical & realtime analytics for the connected property.
   */
  public static async getAnalyticsReport(
    rangeStr: string = '30d',
    customStart?: string,
    customEnd?: string
  ): Promise<Ga4ReportResult> {
    const { accessToken, propertyId } = await Ga4OAuthService.getValidAccessToken();
    const range = this.resolveDateRange(rangeStr, customStart, customEnd);
    const dateRanges = [range];

    const [
      summaryRaw,
      dailyRaw,
      locationsRaw,
      pagesRaw,
      sourcesRaw,
      devicesRaw,
      rtTotalRaw,
      rtPagesRaw,
      rtCountriesRaw,
      rtDevicesRaw,
    ] = await Promise.all([
      this.callGa4Endpoint(propertyId, accessToken, 'runReport', {
        dateRanges,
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
        dateRanges,
        dimensions: [{ name: 'date' }],
        metrics: [{ name: 'activeUsers' }, { name: 'sessions' }, { name: 'screenPageViews' }],
        orderBys: [{ dimension: { dimensionName: 'date' } }],
        limit: 90,
      }),
      this.callGa4Endpoint(propertyId, accessToken, 'runReport', {
        dateRanges,
        dimensions: [{ name: 'country' }, { name: 'city' }],
        metrics: [{ name: 'activeUsers' }, { name: 'sessions' }],
        orderBys: [{ metric: { metricName: 'activeUsers' }, desc: true }],
        limit: 15,
      }),
      this.callGa4Endpoint(propertyId, accessToken, 'runReport', {
        dateRanges,
        dimensions: [{ name: 'pagePath' }, { name: 'pageTitle' }],
        metrics: [{ name: 'screenPageViews' }, { name: 'activeUsers' }, { name: 'engagementRate' }],
        orderBys: [{ metric: { metricName: 'screenPageViews' }, desc: true }],
        limit: 15,
      }),
      this.callGa4Endpoint(propertyId, accessToken, 'runReport', {
        dateRanges,
        dimensions: [{ name: 'sessionSource' }, { name: 'sessionMedium' }],
        metrics: [{ name: 'sessions' }, { name: 'activeUsers' }],
        orderBys: [{ metric: { metricName: 'sessions' }, desc: true }],
        limit: 15,
      }),
      this.callGa4Endpoint(propertyId, accessToken, 'runReport', {
        dateRanges,
        dimensions: [{ name: 'deviceCategory' }],
        metrics: [{ name: 'activeUsers' }, { name: 'sessions' }],
        orderBys: [{ metric: { metricName: 'activeUsers' }, desc: true }],
      }),
      this.callGa4Endpoint(propertyId, accessToken, 'runRealtimeReport', {
        metrics: [{ name: 'activeUsers' }],
      }),
      this.callGa4Endpoint(propertyId, accessToken, 'runRealtimeReport', {
        dimensions: [{ name: 'unifiedScreenName' }],
        metrics: [{ name: 'activeUsers' }],
        limit: 10,
      }),
      this.callGa4Endpoint(propertyId, accessToken, 'runRealtimeReport', {
        dimensions: [{ name: 'country' }],
        metrics: [{ name: 'activeUsers' }],
        limit: 10,
      }),
      this.callGa4Endpoint(propertyId, accessToken, 'runRealtimeReport', {
        dimensions: [{ name: 'deviceCategory' }],
        metrics: [{ name: 'activeUsers' }],
      }),
    ]);

    const num = (v: any) => Number(v?.value || 0);
    const dim = (row: any, idx: number) => row?.dimensionValues?.[idx]?.value || '(not set)';

    const sRow = summaryRaw?.rows?.[0]?.metricValues || [];
    const summary = {
      activeUsers: num(sRow[0]),
      newUsers: num(sRow[1]),
      sessions: num(sRow[2]),
      views: num(sRow[3]),
      avgSessionDurationSec: Math.round(num(sRow[4])),
      engagementRate: Math.round(num(sRow[5]) * 1000) / 10,
      bounceRate: Math.round(num(sRow[6]) * 1000) / 10,
    };

    const dailyTrend = (dailyRaw?.rows || []).map((r: any) => ({
      date: dim(r, 0),
      activeUsers: num(r.metricValues?.[0]),
      sessions: num(r.metricValues?.[1]),
      views: num(r.metricValues?.[2]),
    }));

    const locations = (locationsRaw?.rows || []).map((r: any) => ({
      country: dim(r, 0),
      city: dim(r, 1),
      activeUsers: num(r.metricValues?.[0]),
      sessions: num(r.metricValues?.[1]),
    }));

    const pages = (pagesRaw?.rows || []).map((r: any) => ({
      pagePath: dim(r, 0),
      pageTitle: dim(r, 1),
      views: num(r.metricValues?.[0]),
      activeUsers: num(r.metricValues?.[1]),
      engagementRate: Math.round(num(r.metricValues?.[2]) * 1000) / 10,
    }));

    const trafficSources = (sourcesRaw?.rows || []).map((r: any) => ({
      source: dim(r, 0),
      medium: dim(r, 1),
      sessions: num(r.metricValues?.[0]),
      activeUsers: num(r.metricValues?.[1]),
    }));

    const devices = (devicesRaw?.rows || []).map((r: any) => ({
      deviceCategory: dim(r, 0),
      activeUsers: num(r.metricValues?.[0]),
      sessions: num(r.metricValues?.[1]),
    }));

    const realtime = {
      activeUsers: num(rtTotalRaw?.rows?.[0]?.metricValues?.[0]),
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
      range,
      summary,
      dailyTrend,
      locations,
      pages,
      trafficSources,
      devices,
      realtime,
      syncedAt: new Date().toISOString(),
    };
  }
}
