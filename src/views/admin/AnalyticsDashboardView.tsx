'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  LayoutDashboard,
  Radio,
  Users,
  Activity,
  Compass,
  Globe,
  FileText,
  Sparkles,
  Layers,
  Repeat,
  TrendingUp,
  CreditCard,
  DollarSign,
  Tag,
  Terminal,
  ShieldCheck,
  RefreshCw,
  Calendar,
  Clock,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import {
  LiveUsersSection,
  WebsiteTrafficSection,
  PagePerformanceSection,
  TrafficAcquisitionSection,
  GeographicSection,
  EngagementBehaviourSection,
} from './bi/Ga4Sections';
import {
  ExecutiveOverviewSection,
  AudienceUsersSection,
  ProductAnalyticsSection,
  RetentionCohortsSection,
  GrowthMarketingSection,
  PaidNonPaidSection,
  RevenueConversionSection,
  CampaignDiscountSection,
  EventsTelemetrySection,
  DataQualityIntegrationsSection,
} from './bi/ProductAndBusinessSections';

export type AnalyticsTab =
  | 'overview'
  | 'live'
  | 'audience'
  | 'traffic'
  | 'acquisition'
  | 'geography'
  | 'pages'
  | 'engagement'
  | 'product'
  | 'retention'
  | 'growth'
  | 'paid-status'
  | 'revenue'
  | 'discounts'
  | 'telemetry'
  | 'data-quality';

type RangeKey = '15m' | '1h' | '24h' | '7d' | '30d' | '90d' | '12m' | 'custom';
type CompareMode = 'previous_period' | 'previous_year' | 'none';

interface NavGroup {
  group: string;
  items: Array<{ id: AnalyticsTab; label: string; icon: React.ComponentType<{ className?: string }> }>;
}

const NAV_GROUPS: NavGroup[] = [
  {
    group: 'Executive',
    items: [
      { id: 'overview', label: 'Executive Overview', icon: LayoutDashboard },
      { id: 'live', label: 'Live Users', icon: Radio },
    ],
  },
  {
    group: 'Traffic & Audience',
    items: [
      { id: 'audience', label: 'Audience & Users', icon: Users },
      { id: 'traffic', label: 'Website Traffic', icon: Activity },
      { id: 'acquisition', label: 'Traffic Acquisition', icon: Compass },
      { id: 'geography', label: 'Geographic', icon: Globe },
      { id: 'pages', label: 'Page Performance', icon: FileText },
      { id: 'engagement', label: 'Engagement', icon: Sparkles },
    ],
  },
  {
    group: 'Product & Retention',
    items: [
      { id: 'product', label: 'Product Analytics', icon: Layers },
      { id: 'retention', label: 'Retention & Cohorts', icon: Repeat },
    ],
  },
  {
    group: 'Growth & Revenue',
    items: [
      { id: 'growth', label: 'Growth & Marketing', icon: TrendingUp },
      { id: 'paid-status', label: 'Paid & Non-Paid', icon: CreditCard },
      { id: 'revenue', label: 'Revenue & Conversion', icon: DollarSign },
      { id: 'discounts', label: 'Discounts & Campaigns', icon: Tag },
    ],
  },
  {
    group: 'Observability',
    items: [
      { id: 'telemetry', label: 'Events & Telemetry', icon: Terminal },
      { id: 'data-quality', label: 'Data Quality & GA4', icon: ShieldCheck },
    ],
  },
];

const RANGE_OPTIONS: Array<{ key: RangeKey; label: string }> = [
  { key: '15m', label: '15m' },
  { key: '1h', label: '1h' },
  { key: '24h', label: '24h' },
  { key: '7d', label: '7d' },
  { key: '30d', label: '30d' },
  { key: '90d', label: '90d' },
  { key: '12m', label: '12m' },
  { key: 'custom', label: 'Custom' },
];

class SectionErrorBoundary extends React.Component<
  { sectionKey: string; children: React.ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { sectionKey: string; children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error?.message || 'Unexpected rendering error' };
  }
  componentDidUpdate(prevProps: { sectionKey: string }) {
    if (prevProps.sectionKey !== this.props.sectionKey && this.state.hasError) {
      this.setState({ hasError: false, message: '' });
    }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-6 text-xs text-amber-950 space-y-2">
          <div className="font-semibold">Unable to render this analytics section</div>
          <p className="text-amber-800">{this.state.message}</p>
          <button
            type="button"
            onClick={() => this.setState({ hasError: false, message: '' })}
            className="px-3 py-1.5 rounded-lg bg-[#132A24] text-white font-medium cursor-pointer"
          >
            Retry Section
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function AnalyticsDashboardView() {
  const [activeTab, setActiveTab] = useState<AnalyticsTab>('overview');
  const [range, setRange] = useState<RangeKey>('30d');
  const [compare, setCompare] = useState<CompareMode>('previous_period');
  const [customStart, setCustomStart] = useState<string>('');
  const [customEnd, setCustomEnd] = useState<string>('');
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [autoLive, setAutoLive] = useState<boolean>(true);

  // Shared & section datasets
  const [ga4Status, setGa4Status] = useState<any>(null);
  const [ga4Report, setGa4Report] = useState<any>(null);
  const [ga4Error, setGa4Error] = useState<string | null>(null);
  const [oauthBanner, setOauthBanner] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const [overviewData, setOverviewData] = useState<any>(null);
  const [usersData, setUsersData] = useState<any>(null);
  const [paidStatusData, setPaidStatusData] = useState<any>(null);
  const [retentionData, setRetentionData] = useState<any>(null);
  const [growthData, setGrowthData] = useState<any>(null);
  const [revenueData, setRevenueData] = useState<any>(null);

  const [liveTelemetry, setLiveTelemetry] = useState<any>(null);
  const [productData, setProductData] = useState<any>(null);
  const [discountsData, setDiscountsData] = useState<any>(null);
  const [telemetryData, setTelemetryData] = useState<any>(null);
  const [dataQuality, setDataQuality] = useState<any>(null);

  const buildQueryParams = useCallback(
    (extra?: Record<string, string>) => {
      const params = new URLSearchParams();
      params.set('range', range);
      if (range === 'custom' && customStart && customEnd) {
        params.set('startDate', customStart);
        params.set('endDate', customEnd);
      }
      if (extra) {
        Object.entries(extra).forEach(([k, v]) => params.set(k, v));
      }
      return params.toString();
    },
    [range, customStart, customEnd]
  );

  const fetchJson = async (url: string) => {
    const res = await fetch(url);
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      const errMsg =
        typeof json?.error === 'string'
          ? json.error
          : json?.error?.message || `Request failed: ${res.status}`;
      throw new Error(errMsg);
    }
    return json;
  };

  const loadGa4 = useCallback(
    async (forceRefresh = false) => {
      try {
        const statusRes = await fetchJson('/api/admin/analytics/google/status');
        setGa4Status(statusRes);
        if (statusRes?.connected) {
          const qs = buildQueryParams({
            compare,
            ...(forceRefresh ? { refresh: 'true' } : {}),
          });
          const rep = await fetchJson(`/api/admin/analytics/google/reports?${qs}`);
          setGa4Report(rep?.data || rep);
          setGa4Error(null);
        } else {
          setGa4Report(null);
          setGa4Error(null);
        }
      } catch (e: any) {
        setGa4Error(e?.message || 'Unable to load GA4 report.');
      }
    },
    [buildQueryParams, compare]
  );

  const loadSectionData = useCallback(
    async (tab: AnalyticsTab, forceRefresh = false, silent = false) => {
      if (range === 'custom' && (!customStart || !customEnd)) return;
      if (!silent) setLoading(true);
      try {
        const qs = buildQueryParams();
        const tasks: Promise<void>[] = [];

        // Always keep GA4 warm for overview & GA4-backed tabs
        const ga4Tabs: AnalyticsTab[] = [
          'overview',
          'live',
          'audience',
          'traffic',
          'acquisition',
          'geography',
          'pages',
          'engagement',
          'growth',
        ];
        if (ga4Tabs.includes(tab) || forceRefresh) {
          tasks.push(loadGa4(forceRefresh && !silent));
        }

        if (tab === 'overview') {
          tasks.push(
            fetchJson(`/api/admin/analytics/overview?${qs}`).then((r) => setOverviewData(r.data || r)),
            fetchJson(`/api/admin/analytics/bi?section=product&${qs}`).then((r) => setProductData(r.data || r)),
            fetchJson(`/api/admin/analytics/revenue?${qs}`).then((r) => setRevenueData(r.data || r))
          );
        } else if (tab === 'live') {
          tasks.push(
            fetchJson(`/api/admin/analytics/bi?section=live&${qs}`).then((r) => setLiveTelemetry(r.data || r))
          );
        } else if (tab === 'audience') {
          tasks.push(
            fetchJson(`/api/admin/analytics/users?${qs}`).then((r) => setUsersData(r.data || r)),
            fetchJson(`/api/admin/analytics/overview?${qs}`).then((r) => setOverviewData(r.data || r))
          );
        } else if (tab === 'product') {
          tasks.push(
            fetchJson(`/api/admin/analytics/bi?section=product&${qs}`).then((r) => setProductData(r.data || r))
          );
        } else if (tab === 'retention') {
          tasks.push(
            fetchJson(`/api/admin/analytics/retention?${qs}`).then((r) => setRetentionData(r.data || r))
          );
        } else if (tab === 'growth') {
          tasks.push(
            fetchJson(`/api/admin/analytics/growth?${qs}`).then((r) => setGrowthData(r.data || r))
          );
        } else if (tab === 'paid-status') {
          tasks.push(
            fetchJson(`/api/admin/analytics/paid-status?${qs}`).then((r) => setPaidStatusData(r.data || r))
          );
        } else if (tab === 'revenue') {
          tasks.push(
            fetchJson(`/api/admin/analytics/revenue?${qs}`).then((r) => setRevenueData(r.data || r))
          );
        } else if (tab === 'discounts') {
          tasks.push(
            fetchJson(`/api/admin/analytics/bi?section=discounts&${qs}`).then((r) => setDiscountsData(r.data || r))
          );
        } else if (tab === 'telemetry') {
          tasks.push(
            fetchJson(`/api/admin/analytics/bi?section=telemetry&${qs}`).then((r) => setTelemetryData(r.data || r))
          );
        } else if (tab === 'data-quality') {
          tasks.push(
            fetchJson(`/api/admin/analytics/bi?section=data-quality&${qs}`).then((r) => setDataQuality(r.data || r))
          );
        }

        await Promise.allSettled(tasks);
        setLastUpdated(new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [buildQueryParams, customEnd, customStart, loadGa4, range]
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const ga4Err = params.get('ga4_error');
    const ga4Ok = params.get('ga4_connected');
    if (ga4Err) {
      setOauthBanner({ type: 'error', message: ga4Err });
      setGa4Error(ga4Err);
      params.delete('ga4_error');
      const next = params.toString();
      window.history.replaceState({}, '', `${window.location.pathname}${next ? `?${next}` : ''}`);
    } else if (ga4Ok === 'true') {
      setOauthBanner({ type: 'success', message: 'Google Analytics 4 connected and verified.' });
      params.delete('ga4_connected');
      const next = params.toString();
      window.history.replaceState({}, '', `${window.location.pathname}${next ? `?${next}` : ''}`);
    }
  }, []);

  useEffect(() => {
    loadSectionData(activeTab, false, false);
  }, [activeTab, loadSectionData]);

  // Auto-realtime background polling (no manual sync needed)
  useEffect(() => {
    if (!autoLive) return;
    const intervalMs = activeTab === 'live' || activeTab === 'overview' ? 10_000 : 15_000;
    const timer = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        loadSectionData(activeTab, true, true);
      }
    }, intervalMs);

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        loadSectionData(activeTab, true, true);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [activeTab, autoLive, loadSectionData]);

  return (
    <div className="space-y-5">
      {oauthBanner && (
        <div
          className={`rounded-2xl px-4 py-3 border text-xs flex items-center justify-between gap-3 ${
            oauthBanner.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-rose-50 border-rose-200 text-rose-900'
          }`}
        >
          <div className="flex items-center gap-2 font-medium">
            {oauthBanner.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
            )}
            <span>{oauthBanner.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setOauthBanner(null)}
            className="text-[11px] font-semibold underline cursor-pointer shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Top Control & Status Bar */}
      <div className="bg-white border border-stone-200/80 rounded-2xl p-4 shadow-2xs space-y-3">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div>
            <h1 className="font-serif text-xl font-semibold text-[#132A24]">
              Platform Analytics & Business Intelligence
            </h1>
            <p className="text-xs text-stone-500">
              GA4 website telemetry, first-party application monitoring, and verified Razorpay/Supabase ledgers.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Date Range Pills */}
            <div className="inline-flex items-center bg-stone-100 p-1 rounded-xl gap-0.5">
              <Calendar className="w-3.5 h-3.5 text-stone-400 mx-1.5" />
              {RANGE_OPTIONS.map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setRange(opt.key)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                    range === opt.key ? 'bg-white text-[#132A24] shadow-2xs' : 'text-stone-500 hover:text-stone-800'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {/* Comparison Selector */}
            <select
              value={compare}
              onChange={(e) => setCompare(e.target.value as CompareMode)}
              aria-label="Comparison period"
              className="text-xs bg-white border border-stone-200 rounded-xl px-2.5 py-1.5 text-stone-700 focus:outline-none focus:border-[#2D5A46]"
            >
              <option value="previous_period">Compare: Previous Period</option>
              <option value="previous_year">Compare: Previous Year</option>
              <option value="none">No Comparison</option>
            </select>

            {/* Auto-Realtime Toggle */}
            <button
              type="button"
              onClick={() => setAutoLive((v) => !v)}
              title="Automatically streams fresh data every 10–15 seconds without manual sync"
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-medium cursor-pointer transition-colors ${
                autoLive
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-white border-stone-200 text-stone-600'
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  autoLive ? 'bg-emerald-500 animate-pulse' : 'bg-stone-300'
                }`}
              />
              {autoLive ? 'Auto-Live' : 'Paused'}
            </button>

            {/* Refresh Button */}
            <button
              type="button"
              onClick={() => loadSectionData(activeTab, true, false)}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#132A24] text-white text-xs font-medium hover:bg-[#1E3F36] cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>
        </div>

        {/* Custom Date Range Inputs */}
        {range === 'custom' && (
          <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
            <span className="text-stone-500">Custom range:</span>
            <input
              type="date"
              value={customStart}
              onChange={(e) => setCustomStart(e.target.value)}
              className="border border-stone-200 rounded-lg px-2 py-1 text-xs"
            />
            <span className="text-stone-400">to</span>
            <input
              type="date"
              value={customEnd}
              onChange={(e) => setCustomEnd(e.target.value)}
              className="border border-stone-200 rounded-lg px-2 py-1 text-xs"
            />
          </div>
        )}

        {/* Data Source Status Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-stone-100 text-[11px] text-stone-500">
          <div className="flex flex-wrap items-center gap-4">
            <span className="inline-flex items-center gap-1.5">
              {ga4Status?.connected ? (
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
              )}
              GA4 OAuth: <strong className="text-stone-700">{ga4Status?.connected ? 'Connected' : 'Not Connected'}</strong>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
              First-Party Telemetry: <strong className="text-stone-700">Active</strong>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
              Supabase & Razorpay Ledgers: <strong className="text-stone-700">Authoritative</strong>
            </span>
          </div>
          {lastUpdated && (
            <span className="inline-flex items-center gap-1 text-stone-400">
              <Clock className="w-3 h-3" /> Last updated {lastUpdated}
            </span>
          )}
        </div>
      </div>

      {/* Main Layout: Grouped Left Nav + Active Section */}
      <div className="flex flex-col lg:flex-row gap-5 items-start">
        <aside className="w-full lg:w-60 shrink-0 bg-white border border-stone-200/80 rounded-2xl p-3 space-y-4">
          {NAV_GROUPS.map((g) => (
            <div key={g.group} className="space-y-1">
              <div className="px-2.5 text-[10px] font-semibold uppercase tracking-wider text-stone-400">
                {g.group}
              </div>
              <div className="space-y-0.5">
                {g.items.map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setActiveTab(item.id)}
                      className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-medium transition-colors cursor-pointer text-left ${
                        active
                          ? 'bg-[#132A24] text-white'
                          : 'text-stone-600 hover:bg-stone-100 hover:text-[#132A24]'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </aside>

        <main className="flex-1 min-w-0 w-full">
          <SectionErrorBoundary sectionKey={activeTab}>
          {activeTab === 'overview' && (
            <ExecutiveOverviewSection
              ga4Data={ga4Report}
              ga4Status={ga4Status}
              ga4Error={ga4Error}
              overviewData={overviewData}
              productData={productData}
              revenueData={revenueData}
              onNavigate={(sec) => setActiveTab(sec as AnalyticsTab)}
              onGoToIntegrations={() => setActiveTab('data-quality')}
            />
          )}
          {activeTab === 'live' && (
            <LiveUsersSection
              ga4Report={ga4Report}
              ga4Status={ga4Status}
              ga4Error={ga4Error}
              liveTelemetry={liveTelemetry}
              onGoToIntegrations={() => setActiveTab('data-quality')}
            />
          )}
          {activeTab === 'audience' && (
            <AudienceUsersSection
              ga4Data={ga4Report}
              usersData={usersData}
              overviewData={overviewData}
            />
          )}
          {activeTab === 'traffic' && (
            <WebsiteTrafficSection
              ga4Report={ga4Report}
              ga4Status={ga4Status}
              ga4Error={ga4Error}
              onGoToIntegrations={() => setActiveTab('data-quality')}
            />
          )}
          {activeTab === 'acquisition' && (
            <TrafficAcquisitionSection
              ga4Report={ga4Report}
              ga4Status={ga4Status}
              ga4Error={ga4Error}
              onGoToIntegrations={() => setActiveTab('data-quality')}
            />
          )}
          {activeTab === 'geography' && (
            <GeographicSection
              ga4Report={ga4Report}
              ga4Status={ga4Status}
              ga4Error={ga4Error}
              onGoToIntegrations={() => setActiveTab('data-quality')}
            />
          )}
          {activeTab === 'pages' && (
            <PagePerformanceSection
              ga4Report={ga4Report}
              ga4Status={ga4Status}
              ga4Error={ga4Error}
              onGoToIntegrations={() => setActiveTab('data-quality')}
            />
          )}
          {activeTab === 'engagement' && (
            <EngagementBehaviourSection
              ga4Report={ga4Report}
              ga4Status={ga4Status}
              ga4Error={ga4Error}
              onGoToIntegrations={() => setActiveTab('data-quality')}
            />
          )}
          {activeTab === 'product' && <ProductAnalyticsSection productData={productData} />}
          {activeTab === 'retention' && <RetentionCohortsSection retentionData={retentionData} />}
          {activeTab === 'growth' && (
            <GrowthMarketingSection ga4Data={ga4Report} growthData={growthData} />
          )}
          {activeTab === 'paid-status' && <PaidNonPaidSection paidStatusData={paidStatusData} />}
          {activeTab === 'revenue' && <RevenueConversionSection revenueData={revenueData} />}
          {activeTab === 'discounts' && <CampaignDiscountSection discountsData={discountsData} />}
          {activeTab === 'telemetry' && <EventsTelemetrySection telemetryData={telemetryData} />}
          {activeTab === 'data-quality' && (
            <DataQualityIntegrationsSection
              dataQuality={dataQuality}
              ga4Status={ga4Status}
              onRefresh={() => loadSectionData('data-quality', true)}
              onStatusChanged={() => loadSectionData('data-quality', true)}
            />
          )}
          </SectionErrorBoundary>
        </main>
      </div>
    </div>
  );
}
