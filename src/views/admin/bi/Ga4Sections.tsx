import React, { useState, useMemo } from 'react';
import {
  Radio,
  Activity,
  Globe,
  Monitor,
  FileText,
  Compass,
  Filter,
  ArrowUpDown,
  X,
  Shield,
} from 'lucide-react';
import {
  KpiCard,
  SimpleLineChart,
  SimpleBarList,
  SectionHeader,
  Ga4UnavailableBanner,
  computeValidPctChange,
} from './BiSharedComponents';

export function LiveUsersSection({
  ga4Report,
  ga4Status,
  ga4Error,
  liveTelemetry,
  onGoToIntegrations,
}: {
  ga4Report: any;
  ga4Status: any;
  ga4Error?: string | null;
  liveTelemetry: any;
  onGoToIntegrations: () => void;
}) {
  return (
    <div className="space-y-6">
      <SectionHeader
        title="Live Users & Active Sessions"
        description="GA4 Realtime (~30-minute rolling window) and First-Party Heartbeat Sessions (5-minute window) are tracked and displayed separately."
      />

      {!ga4Report && (
        <Ga4UnavailableBanner
          ga4Status={ga4Status}
          ga4Error={ga4Error}
          onGoToIntegrations={onGoToIntegrations}
        />
      )}

      {/* Strictly Separated Live Sources */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* GA4 Realtime Card */}
        <div className="bg-white border border-stone-200/80 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Radio className="w-4 h-4 text-sky-700 animate-pulse" />
              <h3 className="text-sm font-semibold text-[#132A24]">GA4 Realtime Visitors (~30 min window)</h3>
            </div>
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-sky-50 text-sky-800 border border-sky-200 font-medium">
              GA4 Approximate Window
            </span>
          </div>
          <div className="text-3xl font-serif font-semibold text-[#132A24]">
            {ga4Report ? ga4Report.realtime?.activeUsers ?? 0 : '—'}
          </div>
          <p className="text-[11px] text-stone-500">
            Approximate active website visitors reported by Google Analytics Realtime API over the last 30 minutes.
          </p>

          {ga4Report?.realtime?.byMinute?.length > 0 && (
            <SimpleLineChart
              data={ga4Report.realtime.byMinute.map((m: any) => ({
                min: `-${m.minutesAgo}m`,
                users: m.activeUsers,
              }))}
              xKey="min"
              series={[{ key: 'users', label: 'Active Users / Min', color: '#0369A1' }]}
              height={160}
            />
          )}
        </div>

        {/* First-Party Heartbeat Live Sessions */}
        <div className="bg-white border border-stone-200/80 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-violet-700" />
              <h3 className="text-sm font-semibold text-[#132A24]">First-Party Live App Sessions (5 min window)</h3>
            </div>
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-violet-50 text-violet-800 border border-violet-200 font-medium">
              First-Party Telemetry
            </span>
          </div>
          <div className="text-3xl font-serif font-semibold text-[#132A24]">
            {liveTelemetry?.totalLive ?? 0}
          </div>
          <div className="grid grid-cols-4 gap-2 text-center text-xs">
            {[
              { label: 'Clients', val: liveTelemetry?.clients ?? 0 },
              { label: 'Therapists', val: liveTelemetry?.therapists ?? 0 },
              { label: 'Admins', val: liveTelemetry?.admins ?? 0 },
              { label: 'Guests', val: liveTelemetry?.guests ?? 0 },
            ].map((r) => (
              <div key={r.label} className="p-2.5 rounded-xl bg-stone-50 border border-stone-200/70">
                <div className="text-[10px] text-stone-500">{r.label}</div>
                <div className="text-base font-semibold text-[#132A24]">{r.val}</div>
              </div>
            ))}
          </div>
          <div>
            <div className="text-[11px] font-semibold text-stone-600 mb-2">Active Internal Routes</div>
            <SimpleBarList
              items={(liveTelemetry?.liveByRoute || []).slice(0, 5).map((r: any) => ({
                label: r.route,
                value: r.activeUsers,
              }))}
              valueLabel="sessions"
              emptyText="No active first-party heartbeats in the last 5 minutes."
            />
          </div>
        </div>
      </div>

      {/* GA4 Realtime Breakdowns */}
      {ga4Report && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-white border border-stone-200/80 rounded-2xl p-5 space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-stone-500">
              GA4 Active Pages (Last 30m)
            </h3>
            <SimpleBarList
              items={(ga4Report.realtime?.topPages || []).map((p: any) => ({
                label: p.screenName,
                value: p.activeUsers,
              }))}
              valueLabel="users"
            />
          </div>
          <div className="bg-white border border-stone-200/80 rounded-2xl p-5 space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-stone-500">
              GA4 Realtime Countries
            </h3>
            <SimpleBarList
              items={(ga4Report.realtime?.countries || []).map((c: any) => ({
                label: c.country,
                value: c.activeUsers,
              }))}
              valueLabel="users"
            />
          </div>
          <div className="bg-white border border-stone-200/80 rounded-2xl p-5 space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-stone-500">
              GA4 Realtime Devices
            </h3>
            <SimpleBarList
              items={(ga4Report.realtime?.devices || []).map((d: any) => ({
                label: d.deviceCategory,
                value: d.activeUsers,
              }))}
              valueLabel="users"
            />
          </div>
        </div>
      )}
    </div>
  );
}

export function WebsiteTrafficSection({
  ga4Report,
  ga4Status,
  ga4Error,
  onGoToIntegrations,
}: {
  ga4Report: any;
  ga4Status: any;
  ga4Error?: string | null;
  onGoToIntegrations: () => void;
}) {
  const [pathFilter, setPathFilter] = useState('');
  const [sourceFilter, setSourceFilter] = useState('all');
  const [deviceFilter, setDeviceFilter] = useState('all');
  const [countryFilter, setCountryFilter] = useState('all');

  if (!ga4Report) {
    return (
      <Ga4UnavailableBanner
        ga4Status={ga4Status}
        ga4Error={ga4Error}
        onGoToIntegrations={onGoToIntegrations}
      />
    );
  }

  const s = ga4Report.summary || {};
  const prev = ga4Report.previousSummary || null;

  const filteredPages = (ga4Report.pages || []).filter((p: any) =>
    pathFilter.trim() ? p.pagePath.toLowerCase().includes(pathFilter.trim().toLowerCase()) : true
  );
  const filteredSources = (ga4Report.trafficSources || []).filter((src: any) =>
    sourceFilter === 'all' ? true : src.source === sourceFilter
  );
  const filteredDevices = (ga4Report.devices || []).filter((d: any) =>
    deviceFilter === 'all' ? true : d.deviceCategory === deviceFilter
  );
  const filteredCountries = (ga4Report.locations || []).filter((l: any) =>
    countryFilter === 'all' ? true : l.country === countryFilter
  );

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Website Traffic"
        description="GA4 website views, users, sessions, engagement, and landing page performance."
        source="GA4"
      />

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <KpiCard
          label="Total Views"
          value={s.views || 0}
          pctChange={computeValidPctChange(s.views || 0, prev?.views)}
          source="GA4"
          tooltip="Total screen/page views recorded by GA4 in the selected date range."
        />
        <KpiCard
          label="Active Users"
          value={s.activeUsers || 0}
          pctChange={computeValidPctChange(s.activeUsers || 0, prev?.activeUsers)}
          source="GA4"
          tooltip="Distinct users who engaged with the website in the selected period."
        />
        <KpiCard
          label="Sessions"
          value={s.sessions || 0}
          pctChange={computeValidPctChange(s.sessions || 0, prev?.sessions)}
          source="GA4"
          tooltip="Total browsing sessions initiated on the website."
        />
        <KpiCard
          label="Views / Session"
          value={s.viewsPerSession || 0}
          source="GA4"
          tooltip="Average page views per session (views / sessions)."
        />
        <KpiCard
          label="Engagement Rate"
          value={`${s.engagementRate || 0}%`}
          source="GA4"
          tooltip="Percentage of engaged sessions (lasting >10s, conversion, or 2+ views)."
        />
        <KpiCard
          label="Avg Engagement Time"
          value={`${s.avgSessionDurationSec || 0}s`}
          source="GA4"
          tooltip="Average session duration in seconds reported by GA4."
        />
      </div>

      {/* Daily Trend Chart */}
      <div className="bg-white border border-stone-200/80 rounded-2xl p-5 space-y-3">
        <h3 className="text-sm font-semibold text-[#132A24]">Daily Views, Active Users &amp; Sessions</h3>
        <SimpleLineChart
          data={ga4Report.dailyTrend || []}
          xKey="date"
          series={[
            { key: 'views', label: 'Views', color: '#132A24' },
            { key: 'sessions', label: 'Sessions', color: '#2D5A46' },
            { key: 'activeUsers', label: 'Active Users', color: '#0369A1' },
          ]}
        />
      </div>

      {/* Filters */}
      <div className="bg-white border border-stone-200/80 rounded-2xl p-4 flex flex-wrap items-center gap-3 text-xs">
        <div className="flex items-center gap-1.5 text-stone-500 font-medium">
          <Filter className="w-3.5 h-3.5" /> Filters:
        </div>
        <input
          type="text"
          value={pathFilter}
          onChange={(e) => setPathFilter(e.target.value)}
          placeholder="Filter page path..."
          className="px-3 py-1.5 rounded-lg border border-stone-200 bg-stone-50"
        />
        <select
          value={sourceFilter}
          onChange={(e) => setSourceFilter(e.target.value)}
          className="px-3 py-1.5 rounded-lg border border-stone-200 bg-white"
        >
          <option value="all">All Sources</option>
          {[...new Set((ga4Report.trafficSources || []).map((x: any) => x.source))].map((src: any) => (
            <option key={src} value={src}>{src}</option>
          ))}
        </select>
        <select
          value={deviceFilter}
          onChange={(e) => setDeviceFilter(e.target.value)}
          className="px-3 py-1.5 rounded-lg border border-stone-200 bg-white"
        >
          <option value="all">All Devices</option>
          {(ga4Report.devices || []).map((d: any) => (
            <option key={d.deviceCategory} value={d.deviceCategory}>{d.deviceCategory}</option>
          ))}
        </select>
        <select
          value={countryFilter}
          onChange={(e) => setCountryFilter(e.target.value)}
          className="px-3 py-1.5 rounded-lg border border-stone-200 bg-white"
        >
          <option value="all">All Countries</option>
          {[...new Set((ga4Report.locations || []).map((l: any) => l.country))].map((c: any) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-stone-200/80 rounded-2xl p-5 space-y-3">
          <h3 className="text-sm font-semibold text-[#132A24]">Views by Page</h3>
          <SimpleBarList
            items={filteredPages.slice(0, 10).map((p: any) => ({
              label: p.pagePath,
              sublabel: p.pageTitle,
              value: p.views,
            }))}
            valueLabel="views"
          />
        </div>

        <div className="bg-white border border-stone-200/80 rounded-2xl p-5 space-y-3">
          <h3 className="text-sm font-semibold text-[#132A24]">Traffic by Landing Page</h3>
          <SimpleBarList
            items={(ga4Report.landingPages || []).slice(0, 10).map((lp: any) => ({
              label: lp.landingPage,
              sublabel: `${lp.engagementRate}% eng.`,
              value: lp.sessions,
            }))}
            valueLabel="sessions"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-white border border-stone-200/80 rounded-2xl p-5 space-y-3">
          <h3 className="text-sm font-semibold text-[#132A24]">By Source</h3>
          <SimpleBarList
            items={filteredSources.slice(0, 8).map((s: any) => ({
              label: `${s.source} / ${s.medium}`,
              value: s.sessions,
            }))}
            valueLabel="sessions"
          />
        </div>
        <div className="bg-white border border-stone-200/80 rounded-2xl p-5 space-y-3">
          <h3 className="text-sm font-semibold text-[#132A24]">By Device</h3>
          <SimpleBarList
            items={filteredDevices.map((d: any) => ({
              label: d.deviceCategory,
              value: d.sessions,
            }))}
            valueLabel="sessions"
          />
        </div>
        <div className="bg-white border border-stone-200/80 rounded-2xl p-5 space-y-3">
          <h3 className="text-sm font-semibold text-[#132A24]">By Country</h3>
          <SimpleBarList
            items={filteredCountries.slice(0, 8).map((c: any) => ({
              label: c.country,
              value: c.sessions,
            }))}
            valueLabel="sessions"
          />
        </div>
      </div>
    </div>
  );
}

export function PagePerformanceSection({
  ga4Report,
  ga4Status,
  ga4Error,
  onGoToIntegrations,
}: {
  ga4Report: any;
  ga4Status: any;
  ga4Error?: string | null;
  onGoToIntegrations: () => void;
}) {
  const [topLimit, setTopLimit] = useState<number>(20);
  const [viewMode, setViewMode] = useState<'all' | 'highest_eng' | 'lowest_eng'>('all');
  const [includePortals, setIncludePortals] = useState(false);
  const [sortCol, setSortCol] = useState<'views' | 'activeUsers' | 'sessions' | 'engagementRate'>('views');
  const [sortAsc, setSortAsc] = useState(false);
  const [selectedPage, setSelectedPage] = useState<any>(null);

  if (!ga4Report) {
    return (
      <Ga4UnavailableBanner
        ga4Status={ga4Status}
        ga4Error={ga4Error}
        onGoToIntegrations={onGoToIntegrations}
      />
    );
  }

  const rows = useMemo(() => {
    let list = (ga4Report.pages || []).filter((p: any) => (includePortals ? true : !p.isInternalPortal));
    if (viewMode === 'highest_eng') {
      list = [...list].sort((a, b) => b.engagementRate - a.engagementRate);
    } else if (viewMode === 'lowest_eng') {
      list = [...list].sort((a, b) => a.engagementRate - b.engagementRate);
    } else {
      list = [...list].sort((a, b) => (sortAsc ? a[sortCol] - b[sortCol] : b[sortCol] - a[sortCol]));
    }
    return list.slice(0, topLimit);
  }, [ga4Report, includePortals, viewMode, sortCol, sortAsc, topLimit]);

  const toggleSort = (col: typeof sortCol) => {
    setViewMode('all');
    if (sortCol === col) setSortAsc(!sortAsc);
    else {
      setSortCol(col);
      setSortAsc(false);
    }
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Page Performance"
        description="Normalized public URLs with sensitive query parameters stripped. Internal admin and therapist portals excluded by default."
        source="GA4"
      />

      <div className="bg-white border border-stone-200/80 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          {[10, 20, 50].map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => setTopLimit(n)}
              className={`px-3 py-1.5 rounded-lg font-medium cursor-pointer ${
                topLimit === n ? 'bg-[#132A24] text-white' : 'bg-stone-100 text-stone-600'
              }`}
            >
              Top {n}
            </button>
          ))}
          <select
            value={viewMode}
            onChange={(e) => setViewMode(e.target.value as any)}
            className="px-3 py-1.5 rounded-lg border border-stone-200 bg-white"
          >
            <option value="all">Sort by Column</option>
            <option value="highest_eng">Highest Engagement</option>
            <option value="lowest_eng">Lowest Engagement</option>
          </select>
        </div>

        <label className="inline-flex items-center gap-2 text-stone-600 cursor-pointer">
          <input
            type="checkbox"
            checked={includePortals}
            onChange={(e) => setIncludePortals(e.target.checked)}
          />
          <span>Include internal /admin &amp; /therapist portals</span>
        </label>
      </div>

      <div className="bg-white border border-stone-200/80 rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-stone-50 border-b border-stone-200 text-[10px] uppercase tracking-wider text-stone-500">
              <tr>
                <th className="py-3 px-4">Page Path &amp; Title</th>
                <th className="py-3 px-3 text-right cursor-pointer" onClick={() => toggleSort('views')}>
                  <span className="inline-flex items-center gap-1">Views <ArrowUpDown className="w-3 h-3" /></span>
                </th>
                <th className="py-3 px-3 text-right cursor-pointer" onClick={() => toggleSort('activeUsers')}>
                  Users
                </th>
                <th className="py-3 px-3 text-right cursor-pointer" onClick={() => toggleSort('sessions')}>
                  Sessions
                </th>
                <th className="py-3 px-3 text-right">Views/User</th>
                <th className="py-3 px-3 text-right">Avg Time</th>
                <th className="py-3 px-4 text-right cursor-pointer" onClick={() => toggleSort('engagementRate')}>
                  Eng. Rate
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {rows.map((p: any, idx: number) => (
                <tr
                  key={idx}
                  onClick={() => setSelectedPage(p)}
                  className="hover:bg-stone-50/80 cursor-pointer"
                >
                  <td className="py-3 px-4 max-w-[300px]">
                    <div className="font-medium text-[#132A24] truncate">{p.pagePath}</div>
                    <div className="text-[10px] text-stone-400 truncate">{p.pageTitle}</div>
                  </td>
                  <td className="py-3 px-3 text-right font-semibold">{p.views.toLocaleString('en-IN')}</td>
                  <td className="py-3 px-3 text-right">{p.activeUsers.toLocaleString('en-IN')}</td>
                  <td className="py-3 px-3 text-right">{p.sessions.toLocaleString('en-IN')}</td>
                  <td className="py-3 px-3 text-right">{p.viewsPerUser}</td>
                  <td className="py-3 px-3 text-right">{p.avgEngagementTimeSec}s</td>
                  <td className="py-3 px-4 text-right font-medium text-emerald-700">{p.engagementRate}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {selectedPage && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-xl border border-stone-200">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-[10px] uppercase tracking-wider text-stone-400">Page Performance Detail</div>
                <h3 className="font-serif text-lg font-medium text-[#132A24] break-all">{selectedPage.pagePath}</h3>
                <p className="text-xs text-stone-500">{selectedPage.pageTitle}</p>
              </div>
              <button onClick={() => setSelectedPage(null)} className="p-1 hover:bg-stone-100 rounded-lg cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-stone-50 border border-stone-200/70">
                <div className="text-stone-400 text-[10px]">Views</div>
                <div className="font-bold text-base">{selectedPage.views}</div>
              </div>
              <div className="p-3 rounded-xl bg-stone-50 border border-stone-200/70">
                <div className="text-stone-400 text-[10px]">Active Users</div>
                <div className="font-bold text-base">{selectedPage.activeUsers}</div>
              </div>
              <div className="p-3 rounded-xl bg-stone-50 border border-stone-200/70">
                <div className="text-stone-400 text-[10px]">Sessions</div>
                <div className="font-bold text-base">{selectedPage.sessions}</div>
              </div>
              <div className="p-3 rounded-xl bg-stone-50 border border-stone-200/70">
                <div className="text-stone-400 text-[10px]">Views / User</div>
                <div className="font-bold text-base">{selectedPage.viewsPerUser}</div>
              </div>
              <div className="p-3 rounded-xl bg-stone-50 border border-stone-200/70">
                <div className="text-stone-400 text-[10px]">Avg Engagement</div>
                <div className="font-bold text-base">{selectedPage.avgEngagementTimeSec}s</div>
              </div>
              <div className="p-3 rounded-xl bg-stone-50 border border-stone-200/70">
                <div className="text-stone-400 text-[10px]">Engagement Rate</div>
                <div className="font-bold text-base text-emerald-700">{selectedPage.engagementRate}%</div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function TrafficAcquisitionSection({
  ga4Report,
  ga4Status,
  ga4Error,
  onGoToIntegrations,
}: {
  ga4Report: any;
  ga4Status: any;
  ga4Error?: string | null;
  onGoToIntegrations: () => void;
}) {
  if (!ga4Report) {
    return (
      <Ga4UnavailableBanner
        ga4Status={ga4Status}
        ga4Error={ga4Error}
        onGoToIntegrations={onGoToIntegrations}
      />
    );
  }

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Traffic Acquisition & UTM Attribution"
        description="Channel groups, source/medium breakdown, UTM campaign reporting, and landing pages from GA4."
        source="GA4"
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-stone-200/80 rounded-2xl p-5 space-y-3">
          <h3 className="text-sm font-semibold text-[#132A24]">Acquisition Channels</h3>
          <SimpleBarList
            items={(ga4Report.channels || []).map((c: any) => ({
              label: c.channel,
              sublabel: `${c.engagementRate}% eng.`,
              value: c.sessions,
            }))}
            valueLabel="sessions"
          />
        </div>
        <div className="bg-white border border-stone-200/80 rounded-2xl p-5 space-y-3">
          <h3 className="text-sm font-semibold text-[#132A24]">Top Landing Pages</h3>
          <SimpleBarList
            items={(ga4Report.landingPages || []).slice(0, 8).map((lp: any) => ({
              label: lp.landingPage,
              sublabel: `${lp.activeUsers} users`,
              value: lp.sessions,
            }))}
            valueLabel="sessions"
          />
        </div>
      </div>

      {/* Source / Medium Table */}
      <div className="bg-white border border-stone-200/80 rounded-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-stone-100 text-sm font-semibold text-[#132A24]">
          Source / Medium Breakdown
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-stone-50 border-b border-stone-200 text-[10px] uppercase text-stone-500">
              <tr>
                <th className="py-2.5 px-4">Source / Medium</th>
                <th className="py-2.5 px-3 text-right">Sessions</th>
                <th className="py-2.5 px-3 text-right">Users</th>
                <th className="py-2.5 px-3 text-right">Views</th>
                <th className="py-2.5 px-4 text-right">Eng. Rate</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {(ga4Report.trafficSources || []).map((s: any, idx: number) => (
                <tr key={idx}>
                  <td className="py-2.5 px-4 font-medium text-[#132A24]">
                    {s.source} <span className="text-stone-400">/ {s.medium}</span>
                  </td>
                  <td className="py-2.5 px-3 text-right font-semibold">{s.sessions}</td>
                  <td className="py-2.5 px-3 text-right">{s.activeUsers}</td>
                  <td className="py-2.5 px-3 text-right">{s.views}</td>
                  <td className="py-2.5 px-4 text-right text-emerald-700">{s.engagementRate}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* UTM Campaigns Table */}
      <div className="bg-white border border-stone-200/80 rounded-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-stone-100 text-sm font-semibold text-[#132A24]">
          UTM Campaign Performance (utm_campaign, utm_source, utm_medium, utm_content, utm_term)
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-stone-50 border-b border-stone-200 text-[10px] uppercase text-stone-500">
              <tr>
                <th className="py-2.5 px-4">Campaign</th>
                <th className="py-2.5 px-3">Source / Medium</th>
                <th className="py-2.5 px-3">Content / Term</th>
                <th className="py-2.5 px-3 text-right">Sessions</th>
                <th className="py-2.5 px-4 text-right">Users</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {(ga4Report.utmCampaigns || []).length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-stone-400">
                    No UTM-tagged campaign traffic recorded in this period.
                  </td>
                </tr>
              ) : (
                ga4Report.utmCampaigns.map((u: any, idx: number) => (
                  <tr key={idx}>
                    <td className="py-2.5 px-4 font-medium text-[#132A24]">{u.campaign}</td>
                    <td className="py-2.5 px-3 text-stone-600">{u.source} / {u.medium}</td>
                    <td className="py-2.5 px-3 text-stone-500">{u.content} / {u.term}</td>
                    <td className="py-2.5 px-3 text-right font-semibold">{u.sessions}</td>
                    <td className="py-2.5 px-4 text-right">{u.activeUsers}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export function GeographicSection({
  ga4Report,
  ga4Status,
  ga4Error,
  onGoToIntegrations,
}: {
  ga4Report: any;
  ga4Status: any;
  ga4Error?: string | null;
  onGoToIntegrations: () => void;
}) {
  if (!ga4Report) {
    return (
      <Ga4UnavailableBanner
        ga4Status={ga4Status}
        ga4Error={ga4Error}
        onGoToIntegrations={onGoToIntegrations}
      />
    );
  }

  const byCountry = new Map<string, { country: string; activeUsers: number; newUsers: number; sessions: number; views: number }>();
  for (const loc of ga4Report.locations || []) {
    const cur = byCountry.get(loc.country) || {
      country: loc.country,
      activeUsers: 0,
      newUsers: 0,
      sessions: 0,
      views: 0,
    };
    cur.activeUsers += loc.activeUsers;
    cur.newUsers += loc.newUsers;
    cur.sessions += loc.sessions;
    cur.views += loc.views;
    byCountry.set(loc.country, cur);
  }
  const countries = Array.from(byCountry.values()).sort((a, b) => b.activeUsers - a.activeUsers);

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Geographic Analytics"
        description="Approximate visitor locations reported by GA4 (countries, regions/states, and cities)."
        source="GA4"
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-stone-200/80 rounded-2xl p-5 space-y-3">
          <h3 className="text-sm font-semibold text-[#132A24]">Top Countries by Active Users</h3>
          <SimpleBarList
            items={countries.slice(0, 10).map((c) => ({
              label: c.country,
              sublabel: `${c.newUsers} new`,
              value: c.activeUsers,
            }))}
            valueLabel="users"
          />
        </div>
        <div className="bg-white border border-stone-200/80 rounded-2xl p-5 space-y-3">
          <h3 className="text-sm font-semibold text-[#132A24]">Top Cities &amp; Regions</h3>
          <SimpleBarList
            items={(ga4Report.locations || []).slice(0, 10).map((l: any) => ({
              label: `${l.city === '(not set)' ? 'Unknown City' : l.city}, ${l.region === '(not set)' ? '' : l.region}`,
              sublabel: l.country,
              value: l.activeUsers,
            }))}
            valueLabel="users"
          />
        </div>
      </div>

      <div className="bg-white border border-stone-200/80 rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-stone-50 border-b border-stone-200 text-[10px] uppercase text-stone-500">
              <tr>
                <th className="py-2.5 px-4">Country</th>
                <th className="py-2.5 px-3">Region / State</th>
                <th className="py-2.5 px-3">City</th>
                <th className="py-2.5 px-3 text-right">Active Users</th>
                <th className="py-2.5 px-3 text-right">New Users</th>
                <th className="py-2.5 px-3 text-right">Sessions</th>
                <th className="py-2.5 px-3 text-right">Views</th>
                <th className="py-2.5 px-4 text-right">Eng. Rate</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {(ga4Report.locations || []).map((l: any, idx: number) => (
                <tr key={idx}>
                  <td className="py-2.5 px-4 font-medium text-[#132A24]">{l.country}</td>
                  <td className="py-2.5 px-3 text-stone-600">{l.region}</td>
                  <td className="py-2.5 px-3 text-stone-600">{l.city}</td>
                  <td className="py-2.5 px-3 text-right font-semibold">{l.activeUsers}</td>
                  <td className="py-2.5 px-3 text-right">{l.newUsers}</td>
                  <td className="py-2.5 px-3 text-right">{l.sessions}</td>
                  <td className="py-2.5 px-3 text-right">{l.views}</td>
                  <td className="py-2.5 px-4 text-right text-emerald-700">{l.engagementRate}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export function EngagementBehaviourSection({
  ga4Report,
  ga4Status,
  ga4Error,
  onGoToIntegrations,
}: {
  ga4Report: any;
  ga4Status: any;
  ga4Error?: string | null;
  onGoToIntegrations: () => void;
}) {
  if (!ga4Report) {
    return (
      <Ga4UnavailableBanner
        ga4Status={ga4Status}
        ga4Error={ga4Error}
        onGoToIntegrations={onGoToIntegrations}
      />
    );
  }

  const s = ga4Report.summary || {};
  const mostEngaged = [...(ga4Report.pages || [])]
    .filter((p: any) => !p.isInternalPortal && p.views >= 2)
    .sort((a: any, b: any) => b.engagementRate - a.engagementRate)
    .slice(0, 8);

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Engagement & Behaviour"
        description="Aggregate website engagement metrics from GA4. Private journal entries, AI reflections, therapy chats, and SOAP notes are never collected."
        source="GA4"
      />

      <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200 text-xs text-emerald-950 flex items-center gap-2.5">
        <Shield className="w-4 h-4 text-emerald-700 shrink-0" />
        <span>
          Privacy Boundary Enforced: Behavioural analytics reflect aggregate page engagement only — no heatmaps, session recordings, or clinical content are collected.
        </span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <KpiCard
          label="Engagement Rate"
          value={`${s.engagementRate || 0}%`}
          source="GA4"
          tooltip="Percentage of sessions that were engaged."
        />
        <KpiCard
          label="Avg Engagement Time"
          value={`${s.avgSessionDurationSec || 0}s`}
          source="GA4"
          tooltip="Average active engagement duration per session."
        />
        <KpiCard
          label="Sessions / User"
          value={s.sessionsPerUser || 0}
          source="GA4"
          tooltip="Average number of sessions per active user."
        />
        <KpiCard
          label="Views / Session"
          value={s.viewsPerSession || 0}
          source="GA4"
          tooltip="Average page views per session."
        />
        <KpiCard
          label="Returning Users"
          value={s.returningUsers || 0}
          source="GA4"
          tooltip="Active website users who are not new users in the period."
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-stone-200/80 rounded-2xl p-5 space-y-3">
          <h3 className="text-sm font-semibold text-[#132A24]">Most Engaged Public Pages</h3>
          <SimpleBarList
            items={mostEngaged.map((p: any) => ({
              label: p.pagePath,
              sublabel: `${p.avgEngagementTimeSec}s avg`,
              value: p.engagementRate,
            }))}
            valueLabel="% eng."
          />
        </div>
        <div className="bg-white border border-stone-200/80 rounded-2xl p-5 space-y-3">
          <h3 className="text-sm font-semibold text-[#132A24]">Browsers &amp; Operating Systems</h3>
          <SimpleBarList
            items={(ga4Report.browsers || []).slice(0, 8).map((b: any) => ({
              label: `${b.browser} (${b.operatingSystem})`,
              value: b.activeUsers,
            }))}
            valueLabel="users"
          />
        </div>
      </div>
    </div>
  );
}
