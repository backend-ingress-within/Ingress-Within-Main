import React, { useState, useEffect, useCallback } from 'react';
import {
  BarChart2,
  CheckCircle2,
  XCircle,
  AlertCircle,
  RefreshCw,
  Link2,
  Unlink,
  Globe,
  Monitor,
  FileText,
  Compass,
  Radio,
  Users,
  Eye,
  Clock,
} from 'lucide-react';

interface Ga4PanelProps {
  timeRange: string;
  customStart?: string;
  customEnd?: string;
}

export default function Ga4AnalyticsPanel({ timeRange, customStart, customEnd }: Ga4PanelProps) {
  const [status, setStatus] = useState<any>(null);
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [report, setReport] = useState<any>(null);
  const [loadingReport, setLoadingReport] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [disconnecting, setDisconnecting] = useState(false);
  const [connecting, setConnecting] = useState(false);

  const loadStatus = useCallback(async () => {
    setLoadingStatus(true);
    try {
      const res = await fetch('/api/admin/analytics/google/status');
      const json = await res.json();
      if (!res.ok) throw new Error(json.error?.message || 'Unable to fetch GA4 status.');
      setStatus(json);
      return json;
    } catch (err: any) {
      setErrorMsg(err.message || 'Unable to load Google Analytics status.');
      return null;
    } finally {
      setLoadingStatus(false);
    }
  }, []);

  const loadReports = useCallback(async () => {
    setLoadingReport(true);
    setErrorMsg(null);
    try {
      let url = `/api/admin/analytics/google/reports?range=${encodeURIComponent(timeRange)}`;
      if (timeRange === 'custom' && customStart) {
        url += `&startDate=${encodeURIComponent(customStart)}`;
        if (customEnd) url += `&endDate=${encodeURIComponent(customEnd)}`;
      }
      const res = await fetch(url);
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error?.message || 'Unable to load GA4 reports.');
      }
      setReport(json.data);
      await loadStatus();
    } catch (err: any) {
      setErrorMsg(err.message || 'Unable to load GA4 reports.');
    } finally {
      setLoadingReport(false);
    }
  }, [timeRange, customStart, customEnd, loadStatus]);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const ga4Err = params.get('ga4_error');
      if (ga4Err) {
        setErrorMsg(ga4Err);
      }
    }
    loadStatus().then((st) => {
      if (st?.connected) {
        loadReports();
      }
    });
  }, []);

  useEffect(() => {
    if (status?.connected) {
      loadReports();
    }
  }, [timeRange, customStart, customEnd]);

  const handleConnect = async () => {
    setConnecting(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/admin/analytics/google/connect?format=json&returnTo=/admin/analytics');
      const json = await res.json();
      if (!res.ok || !json.authUrl) {
        throw new Error(json.error?.message || 'Unable to start Google Analytics OAuth.');
      }
      window.location.href = json.authUrl;
    } catch (err: any) {
      setErrorMsg(err.message || 'Unable to start Google Analytics OAuth.');
      setConnecting(false);
    }
  };

  const handleDisconnect = async () => {
    setDisconnecting(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/admin/analytics/google/disconnect', { method: 'POST' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error?.message || 'Failed to disconnect.');
      setReport(null);
      await loadStatus();
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to disconnect.');
    } finally {
      setDisconnecting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Connection Status & Controls Card */}
      <div className="bg-white border border-stone-200/80 rounded-2xl p-6 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2.5">
              <BarChart2 className="w-5 h-5 text-[#132A24]" />
              <h2 className="font-serif text-lg font-medium text-[#132A24]">
                Google Analytics 4 (GA4) Integration
              </h2>
              {status?.connected ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-50 text-emerald-800 border border-emerald-200">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Connected
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-stone-100 text-stone-700 border border-stone-200">
                  <XCircle className="w-3.5 h-3.5" /> Disconnected
                </span>
              )}
            </div>
            <p className="text-xs text-stone-500">
              Read-only GA4 Data API metrics kept strictly separate from Ingress Within first-party telemetry and financial ledgers.
            </p>
          </div>

          <div className="flex items-center gap-2">
            {status?.connected && (
              <button
                type="button"
                onClick={loadReports}
                disabled={loadingReport}
                className="px-3.5 py-2 rounded-xl border border-stone-200 text-xs font-medium text-stone-700 hover:bg-stone-50 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingReport ? 'animate-spin' : ''}`} />
                Sync GA4
              </button>
            )}
            {status?.connected ? (
              <button
                type="button"
                onClick={handleDisconnect}
                disabled={disconnecting}
                className="px-4 py-2 rounded-xl border border-rose-200 bg-rose-50 text-rose-800 text-xs font-semibold hover:bg-rose-100 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Unlink className="w-3.5 h-3.5" />
                {disconnecting ? 'Disconnecting...' : 'Disconnect'}
              </button>
            ) : (
              <button
                type="button"
                onClick={handleConnect}
                disabled={connecting || loadingStatus || !status?.configured}
                className="px-4 py-2 rounded-xl bg-[#132A24] text-white text-xs font-semibold hover:bg-[#1E3F36] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Link2 className="w-3.5 h-3.5" />
                {connecting ? 'Redirecting...' : 'Connect Google Analytics'}
              </button>
            )}
          </div>
        </div>

        {/* Metadata Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-stone-100 text-xs">
          <div className="p-3 rounded-xl bg-[#FAF9F5] border border-stone-200/60">
            <span className="text-[10px] uppercase tracking-wider text-stone-500 block">GA4 Property ID</span>
            <strong className="text-[#132A24] font-mono mt-0.5 block">
              {status?.propertyId || 'Not configured'}
            </strong>
          </div>
          <div className="p-3 rounded-xl bg-[#FAF9F5] border border-stone-200/60">
            <span className="text-[10px] uppercase tracking-wider text-stone-500 block">Authorized Account</span>
            <strong className="text-[#132A24] mt-0.5 block truncate">
              {status?.googleEmail || '—'}
            </strong>
          </div>
          <div className="p-3 rounded-xl bg-[#FAF9F5] border border-stone-200/60">
            <span className="text-[10px] uppercase tracking-wider text-stone-500 block">Last Successful Sync</span>
            <strong className="text-[#132A24] mt-0.5 block">
              {status?.lastSyncedAt ? new Date(status.lastSyncedAt).toLocaleString() : 'Never'}
            </strong>
          </div>
          <div className="p-3 rounded-xl bg-[#FAF9F5] border border-stone-200/60">
            <span className="text-[10px] uppercase tracking-wider text-stone-500 block">OAuth Callback URI</span>
            <strong className="text-[#132A24] font-mono text-[10px] mt-0.5 block truncate" title={status?.callbackUrl}>
              {status?.callbackUrl || '—'}
            </strong>
          </div>
        </div>

        {/* Missing Env Vars Notice */}
        {status && !status.configured && (
          <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <div>
              <strong>Server Configuration Required:</strong> Set the following environment variables on the server before connecting:{' '}
              <span className="font-mono">{(status.missingEnvVars || []).join(', ')}</span>
            </div>
          </div>
        )}

        {/* Actionable Error Display */}
        {(errorMsg || status?.lastError) && (
          <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-900 flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <div>
              <strong>Connection / Sync Notice:</strong> {errorMsg || status?.lastError}
            </div>
          </div>
        )}
      </div>

      {/* GA4 Metrics Section (Only shown when connected & report loaded) */}
      {status?.connected && loadingReport && !report && (
        <div className="bg-white border border-stone-200/80 rounded-2xl p-10 text-center text-xs text-stone-500">
          Loading Google Analytics 4 historical and realtime reports...
        </div>
      )}

      {status?.connected && report && (
        <div className="space-y-6">
          {/* Summary KPIs + Realtime */}
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
            <div className="bg-emerald-950 text-white rounded-2xl p-4 space-y-1">
              <div className="flex items-center gap-1.5 text-[11px] text-emerald-200">
                <Radio className="w-3.5 h-3.5 animate-pulse" />
                <span>Realtime Users</span>
              </div>
              <div className="text-2xl font-serif font-semibold">{report.realtime?.activeUsers ?? 0}</div>
            </div>
            {[
              { label: 'Active Users', value: report.summary?.activeUsers ?? 0, icon: Users },
              { label: 'New Users', value: report.summary?.newUsers ?? 0, icon: Users },
              { label: 'Sessions', value: report.summary?.sessions ?? 0, icon: Compass },
              { label: 'Views', value: report.summary?.views ?? 0, icon: Eye },
              { label: 'Engagement Rate', value: `${report.summary?.engagementRate ?? 0}%`, icon: BarChart2 },
              { label: 'Avg Duration', value: `${report.summary?.avgSessionDurationSec ?? 0}s`, icon: Clock },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.label} className="bg-white border border-stone-200/80 rounded-2xl p-4 space-y-1">
                  <div className="flex items-center gap-1.5 text-[11px] text-stone-500">
                    <Icon className="w-3.5 h-3.5 text-stone-400" />
                    <span>{item.label}</span>
                  </div>
                  <div className="text-xl font-serif font-semibold text-[#132A24]">
                    {typeof item.value === 'number' ? item.value.toLocaleString('en-IN') : item.value}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Breakdown Tables */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Top Pages */}
            <div className="bg-white border border-stone-200/80 rounded-2xl p-5 space-y-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#132A24]">
                <FileText className="w-4 h-4 text-[#4E7A66]" />
                <span>Top Pages &amp; Titles</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-stone-200 text-[10px] uppercase text-stone-500">
                    <tr>
                      <th className="py-2 pr-3">Page</th>
                      <th className="py-2 px-2 text-right">Views</th>
                      <th className="py-2 pl-2 text-right">Users</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {(report.pages || []).slice(0, 8).map((p: any, idx: number) => (
                      <tr key={idx}>
                        <td className="py-2 pr-3 max-w-[240px] truncate">
                          <div className="font-medium text-[#132A24] truncate">{p.pagePath}</div>
                          <div className="text-[10px] text-stone-400 truncate">{p.pageTitle}</div>
                        </td>
                        <td className="py-2 px-2 text-right font-medium">{p.views}</td>
                        <td className="py-2 pl-2 text-right text-stone-600">{p.activeUsers}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Traffic Sources & Mediums */}
            <div className="bg-white border border-stone-200/80 rounded-2xl p-5 space-y-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#132A24]">
                <Compass className="w-4 h-4 text-[#4E7A66]" />
                <span>Traffic Sources &amp; Mediums</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-stone-200 text-[10px] uppercase text-stone-500">
                    <tr>
                      <th className="py-2 pr-3">Source / Medium</th>
                      <th className="py-2 px-2 text-right">Sessions</th>
                      <th className="py-2 pl-2 text-right">Users</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {(report.trafficSources || []).slice(0, 8).map((s: any, idx: number) => (
                      <tr key={idx}>
                        <td className="py-2 pr-3 font-medium text-[#132A24]">
                          {s.source} / <span className="text-stone-500">{s.medium}</span>
                        </td>
                        <td className="py-2 px-2 text-right font-medium">{s.sessions}</td>
                        <td className="py-2 pl-2 text-right text-stone-600">{s.activeUsers}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Countries & Cities */}
            <div className="bg-white border border-stone-200/80 rounded-2xl p-5 space-y-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#132A24]">
                <Globe className="w-4 h-4 text-[#4E7A66]" />
                <span>Countries &amp; Cities</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-stone-200 text-[10px] uppercase text-stone-500">
                    <tr>
                      <th className="py-2 pr-3">Location</th>
                      <th className="py-2 px-2 text-right">Users</th>
                      <th className="py-2 pl-2 text-right">Sessions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {(report.locations || []).slice(0, 8).map((loc: any, idx: number) => (
                      <tr key={idx}>
                        <td className="py-2 pr-3 font-medium text-[#132A24]">
                          {loc.city !== '(not set)' ? `${loc.city}, ` : ''}{loc.country}
                        </td>
                        <td className="py-2 px-2 text-right font-medium">{loc.activeUsers}</td>
                        <td className="py-2 pl-2 text-right text-stone-600">{loc.sessions}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Device Categories */}
            <div className="bg-white border border-stone-200/80 rounded-2xl p-5 space-y-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#132A24]">
                <Monitor className="w-4 h-4 text-[#4E7A66]" />
                <span>Device Categories</span>
              </div>
              <div className="space-y-2.5">
                {(report.devices || []).map((d: any, idx: number) => (
                  <div key={idx} className="flex items-center justify-between p-2.5 rounded-xl bg-[#FAF9F5] border border-stone-200/60 text-xs">
                    <span className="capitalize font-medium text-[#132A24]">{d.deviceCategory}</span>
                    <span className="text-stone-600">
                      <strong className="text-[#132A24]">{d.activeUsers}</strong> users &bull; {d.sessions} sessions
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
