import React, { useState } from 'react';
import { HelpCircle, AlertCircle, Database, BarChart2, Activity, ArrowUpRight, ArrowDownRight, PlugZap, Loader2, Settings2 } from 'lucide-react';

export type DataSourceType = 'GA4' | 'First-Party Telemetry' | 'Verified DB & Ledger';

export function SourceBadge({ source }: { source: DataSourceType }) {
  const styles: Record<DataSourceType, string> = {
    GA4: 'bg-sky-50 text-sky-800 border-sky-200/80',
    'First-Party Telemetry': 'bg-violet-50 text-violet-800 border-violet-200/80',
    'Verified DB & Ledger': 'bg-emerald-50 text-emerald-800 border-emerald-200/80',
  };
  const Icon = source === 'GA4' ? BarChart2 : source === 'First-Party Telemetry' ? Activity : Database;
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium border ${styles[source]}`}>
      <Icon className="w-2.5 h-2.5" />
      {source}
    </span>
  );
}

export function formatInrFromPaise(paise: number, isRupees = false): string {
  const rupees = isRupees ? Number(paise || 0) : Number(paise || 0) / 100;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(rupees);
}

export function computeValidPctChange(current: number, previous?: number | null): number | null {
  if (previous == null || previous <= 0) return null;
  return Math.round(((current - previous) / previous) * 1000) / 10;
}

export interface KpiCardProps {
  label: string;
  value: string | number;
  previousValue?: string | number | null;
  pctChange?: number | null;
  source: DataSourceType;
  periodLabel?: string;
  tooltip: string;
  subtext?: string;
}

export function KpiCard({
  label,
  value,
  previousValue,
  pctChange,
  source,
  periodLabel,
  tooltip,
  subtext,
}: KpiCardProps) {
  const [showTip, setShowTip] = useState(false);
  const isPlaceholder = value === '—';

  return (
    <div className="bg-white border border-stone-200/80 rounded-2xl p-4 shadow-2xs hover:shadow-sm hover:border-[#132A24]/25 hover:-translate-y-[1px] transition-all flex flex-col justify-between relative">
      <div className="flex items-start justify-between gap-2">
        <span className="text-[11px] font-medium text-stone-500 leading-snug">{label}</span>
        <div
          className="relative"
          onMouseEnter={() => setShowTip(true)}
          onMouseLeave={() => setShowTip(false)}
        >
          <button
            type="button"
            onClick={() => setShowTip((s) => !s)}
            className="text-stone-400 hover:text-stone-600 cursor-pointer"
            aria-label={`About ${label}`}
          >
            <HelpCircle className="w-3.5 h-3.5" />
          </button>
          {showTip && (
            <div className="absolute right-0 top-5 z-30 w-56 p-2.5 rounded-xl bg-[#132A24] text-white text-[11px] leading-relaxed shadow-lg">
              {tooltip}
            </div>
          )}
        </div>
      </div>

      <div className="my-2.5">
        <div
          className={`text-2xl font-serif font-semibold tracking-tight ${
            isPlaceholder ? 'text-stone-300' : 'text-[#132A24]'
          }`}
        >
          {typeof value === 'number' ? value.toLocaleString('en-IN') : value}
        </div>
        {subtext && <div className="text-[10px] text-stone-400 mt-0.5">{subtext}</div>}
      </div>

      <div className="flex items-center justify-between gap-2 pt-2 border-t border-stone-100">
        <SourceBadge source={source} />
        <div className="text-right">
          {pctChange !== undefined && pctChange !== null ? (
            <span
              className={`inline-flex items-center gap-0.5 text-[11px] font-semibold ${
                pctChange >= 0 ? 'text-emerald-700' : 'text-rose-700'
              }`}
            >
              {pctChange >= 0 ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3" />}
              {pctChange >= 0 ? '+' : ''}{pctChange}%
            </span>
          ) : previousValue !== undefined && previousValue !== null ? (
            <span className="text-[10px] text-stone-400">Prev: {previousValue}</span>
          ) : periodLabel ? (
            <span className="text-[10px] text-stone-400">{periodLabel}</span>
          ) : null}
        </div>
      </div>
    </div>
  );
}

export function SimpleLineChart({
  data,
  xKey,
  series,
  height = 220,
  emptyText = 'No time-series data available for this period.',
}: {
  data: Array<Record<string, any>>;
  xKey: string;
  series: Array<{ key: string; label: string; color: string }>;
  height?: number;
  emptyText?: string;
}) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  if (!data || data.length === 0) {
    return (
      <div className="h-[180px] flex items-center justify-center text-xs text-stone-400 bg-stone-50/60 rounded-xl border border-dashed border-stone-200">
        {emptyText}
      </div>
    );
  }

  const width = 760;
  const padL = 44;
  const padR = 16;
  const padT = 16;
  const padB = 28;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const allVals = data.flatMap((d) => series.map((s) => Number(d[s.key] || 0)));
  const maxVal = Math.max(1, ...allVals);

  const getX = (i: number) =>
    data.length === 1 ? padL + plotW / 2 : padL + (i / (data.length - 1)) * plotW;
  const getY = (val: number) => padT + plotH - (val / maxVal) * plotH;

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => Math.round(maxVal * t));
  const stepX = Math.max(1, Math.floor(data.length / 6));

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-4 text-xs">
          {series.map((s) => (
            <div key={s.key} className="flex items-center gap-1.5 text-stone-600">
              <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: s.color }} />
              <span>{s.label}</span>
            </div>
          ))}
        </div>
        {hoverIdx !== null && data[hoverIdx] && (
          <div className="text-[11px] bg-[#132A24] text-white px-2.5 py-1 rounded-lg flex items-center gap-3">
            <span className="font-mono text-emerald-200">{String(data[hoverIdx][xKey])}</span>
            {series.map((s) => (
              <span key={s.key}>
                {s.label}: <strong>{Number(data[hoverIdx][s.key] || 0).toLocaleString('en-IN')}</strong>
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="w-full overflow-x-auto">
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full min-w-[460px] h-auto select-none">
          <defs>
            {series.map((s) => (
              <linearGradient key={`grad-${s.key}`} id={`area-grad-${s.key}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={s.color} stopOpacity="0.18" />
                <stop offset="100%" stopColor={s.color} stopOpacity="0.01" />
              </linearGradient>
            ))}
          </defs>

          {yTicks.map((tick, idx) => {
            const y = getY(tick);
            return (
              <g key={idx}>
                <line x1={padL} y1={y} x2={width - padR} y2={y} stroke="#E7E5E4" strokeDasharray="3 3" />
                <text x={padL - 8} y={y + 3} textAnchor="end" fontSize="10" fill="#78716C">
                  {tick.toLocaleString('en-IN')}
                </text>
              </g>
            );
          })}

          {series.map((s) => {
            const linePts = data.map((d, i) => `${getX(i)},${getY(Number(d[s.key] || 0))}`).join(' ');
            const firstX = getX(0);
            const lastX = getX(data.length - 1);
            const baseY = padT + plotH;
            const areaPts = `${firstX},${baseY} ${linePts} ${lastX},${baseY}`;
            return (
              <g key={s.key}>
                <polygon points={areaPts} fill={`url(#area-grad-${s.key})`} />
                <polyline
                  fill="none"
                  stroke={s.color}
                  strokeWidth="2.4"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  points={linePts}
                />
              </g>
            );
          })}

          {data.map((d, i) => {
            const x = getX(i);
            const showLabel = i % stepX === 0 || i === data.length - 1;
            return (
              <g key={i}>
                {showLabel && (
                  <text x={x} y={height - 6} textAnchor="middle" fontSize="10" fill="#78716C">
                    {String(d[xKey]).slice(-5)}
                  </text>
                )}
                <rect
                  x={x - plotW / Math.max(2, data.length * 2)}
                  y={padT}
                  width={plotW / Math.max(1, data.length)}
                  height={plotH}
                  fill="transparent"
                  onMouseEnter={() => setHoverIdx(i)}
                  onMouseLeave={() => setHoverIdx(null)}
                />
                {hoverIdx === i && (
                  <g>
                    <line x1={x} y1={padT} x2={x} y2={padT + plotH} stroke="#132A24" strokeOpacity="0.25" strokeDasharray="2 2" />
                    {series.map((s) => (
                      <circle
                        key={`dot-${s.key}`}
                        cx={x}
                        cy={getY(Number(d[s.key] || 0))}
                        r="4"
                        fill={s.color}
                        stroke="#FFFFFF"
                        strokeWidth="1.5"
                      />
                    ))}
                  </g>
                )}
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}

export function SimpleBarList({
  items,
  valueLabel = 'count',
  emptyText = 'No breakdown data available.',
}: {
  items: Array<{ label: string; sublabel?: string; value: number }>;
  valueLabel?: string;
  emptyText?: string;
}) {
  if (!items || items.length === 0) {
    return <p className="text-xs text-stone-400 py-4 text-center">{emptyText}</p>;
  }
  const max = Math.max(1, ...items.map((i) => Number(i.value ?? 0)));
  return (
    <div className="space-y-2.5">
      {items.map((item, idx) => {
        const val = Number(item.value ?? 0);
        const pct = Math.round((val / max) * 100);
        return (
          <div key={idx} className="space-y-1">
            <div className="flex items-center justify-between text-xs gap-2">
              <span className="font-medium text-[#132A24] truncate">
                {item.label}
                {item.sublabel && <span className="text-stone-400 font-normal ml-1.5">{item.sublabel}</span>}
              </span>
              <span className="font-semibold text-stone-700 shrink-0">
                {val.toLocaleString('en-IN')} <span className="text-[10px] font-normal text-stone-400">{valueLabel}</span>
              </span>
            </div>
            <div className="h-2 w-full bg-stone-100 rounded-full overflow-hidden">
              <div className="h-full bg-gradient-to-r from-[#132A24] to-[#2D5A46] rounded-full transition-all duration-300" style={{ width: `${pct}%` }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function SectionHeader({
  title,
  description,
  source,
}: {
  title: string;
  description: string;
  source?: DataSourceType;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-1">
      <div>
        <div className="flex items-center gap-2.5">
          <h2 className="font-serif text-lg font-medium text-[#132A24]">{title}</h2>
          {source && <SourceBadge source={source} />}
        </div>
        <p className="text-xs text-stone-500 mt-0.5">{description}</p>
      </div>
    </div>
  );
}

export function Ga4UnavailableBanner({
  ga4Status,
  ga4Error,
  onGoToIntegrations,
}: {
  ga4Status: any;
  ga4Error?: string | null;
  onGoToIntegrations?: () => void;
}) {
  const [connecting, setConnecting] = useState(false);
  const [connectError, setConnectError] = useState<string | null>(null);

  const errorText = connectError || ga4Error || ga4Status?.lastError || null;
  const isConnected = Boolean(ga4Status?.connected);
  const propertyId = ga4Status?.propertyId;

  const handleDirectConnect = async () => {
    setConnecting(true);
    setConnectError(null);
    try {
      const res = await fetch('/api/admin/analytics/google/connect?format=json&returnTo=/admin/analytics');
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.authUrl) {
        const msg =
          typeof data?.error === 'string'
            ? data.error
            : data?.error?.message || `Unable to initiate Google Analytics OAuth (${res.status}).`;
        throw new Error(msg);
      }
      window.location.href = data.authUrl;
    } catch (e: any) {
      setConnectError(e?.message || 'Unable to connect Google Analytics.');
      setConnecting(false);
    }
  };

  return (
    <div
      className={`rounded-2xl p-5 md:p-6 border shadow-sm transition-all ${
        errorText
          ? 'bg-gradient-to-r from-rose-50 via-white to-amber-50/70 border-rose-200/90 text-rose-950'
          : 'bg-gradient-to-br from-[#132A24] via-[#1B3A32] to-[#0F241E] border-[#132A24] text-white'
      }`}
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="flex items-start gap-4">
          <div
            className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 border ${
              errorText
                ? 'bg-rose-100/90 border-rose-200 text-rose-700'
                : 'bg-white/10 border-white/15 text-emerald-200'
            }`}
          >
            {errorText ? <AlertCircle className="w-5 h-5" /> : <BarChart2 className="w-5 h-5" />}
          </div>

          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <strong className={`text-base font-serif font-semibold ${errorText ? 'text-[#132A24]' : 'text-white'}`}>
                {isConnected
                  ? 'GA4 Report Temporarily Unavailable'
                  : 'Connect Google Analytics 4'}
              </strong>
              {propertyId && (
                <span
                  className={`text-[10px] font-mono px-2 py-0.5 rounded-full border ${
                    errorText
                      ? 'bg-white border-stone-200 text-stone-600'
                      : 'bg-white/10 border-white/15 text-emerald-100'
                  }`}
                >
                  Property #{propertyId}
                </span>
              )}
              <span
                className={`text-[10px] font-semibold px-2.5 py-0.5 rounded-full border ${
                  errorText
                    ? 'bg-rose-100 text-rose-800 border-rose-200'
                    : 'bg-emerald-400/15 text-emerald-200 border-emerald-300/25'
                }`}
              >
                {errorText ? 'Attention Needed' : isConnected ? 'Syncing' : 'Ready to Link'}
              </span>
            </div>

            <p className={`text-xs leading-relaxed max-w-2xl ${errorText ? 'text-stone-600' : 'text-emerald-100/80'}`}>
              {errorText
                ? errorText
                : 'Authorize your Google Analytics 4 property with one click to stream live visitors, acquisition channels, geography, and page performance.'}
            </p>

            {!errorText && !isConnected && (
              <div className="flex flex-wrap items-center gap-2 pt-0.5 text-[11px] text-emerald-100/90">
                <span className="px-2.5 py-0.5 rounded-full bg-white/10 border border-white/10">Live Visitors (30m)</span>
                <span className="px-2.5 py-0.5 rounded-full bg-white/10 border border-white/10">Acquisition &amp; UTMs</span>
                <span className="px-2.5 py-0.5 rounded-full bg-white/10 border border-white/10">Geo, Pages &amp; Devices</span>
              </div>
            )}

            {Array.isArray(ga4Status?.missingEnvVars) && ga4Status.missingEnvVars.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                <span className="text-[10px] font-medium text-rose-700">Missing server config:</span>
                {ga4Status.missingEnvVars.map((v: string) => (
                  <span key={v} className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-rose-100/80 text-rose-800">
                    {v}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {!isConnected && (
            <button
              type="button"
              disabled={connecting}
              onClick={handleDirectConnect}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-60 shadow-sm transition-all ${
                errorText
                  ? 'bg-[#132A24] text-white hover:bg-[#1E3F36]'
                  : 'bg-white text-[#132A24] hover:bg-emerald-50'
              }`}
            >
              {connecting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <PlugZap className="w-3.5 h-3.5" />}
              {connecting ? 'Connecting to Google...' : 'Connect Google Analytics'}
            </button>
          )}
          {onGoToIntegrations && (
            <button
              type="button"
              onClick={onGoToIntegrations}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-medium cursor-pointer transition-all ${
                errorText
                  ? 'bg-white border border-stone-200 text-stone-700 hover:bg-stone-50'
                  : 'bg-white/10 border border-white/15 text-white hover:bg-white/20'
              }`}
            >
              <Settings2 className="w-3.5 h-3.5" />
              Manage Connection
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
