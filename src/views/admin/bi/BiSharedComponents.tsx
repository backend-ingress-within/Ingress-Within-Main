import React, { useState } from 'react';
import { HelpCircle, AlertCircle, Database, BarChart2, Activity, ArrowUpRight, ArrowDownRight } from 'lucide-react';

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

  return (
    <div className="bg-white border border-stone-200/80 rounded-2xl p-4 shadow-2xs hover:border-stone-300/90 transition-all flex flex-col justify-between relative">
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

      <div className="my-2">
        <div className="text-xl font-serif font-semibold text-[#132A24] tracking-tight">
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
            const pts = data.map((d, i) => `${getX(i)},${getY(Number(d[s.key] || 0))}`).join(' ');
            return (
              <polyline
                key={s.key}
                fill="none"
                stroke={s.color}
                strokeWidth="2.2"
                strokeLinejoin="round"
                strokeLinecap="round"
                points={pts}
              />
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
                  <line x1={x} y1={padT} x2={x} y2={padT + plotH} stroke="#132A24" strokeOpacity="0.25" />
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
            <div className="h-1.5 w-full bg-stone-100 rounded-full overflow-hidden">
              <div className="h-full bg-[#2D5A46] rounded-full transition-all" style={{ width: `${pct}%` }} />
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
  return (
    <div className="bg-amber-50/90 border border-amber-200 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs text-amber-950">
      <div className="flex items-start gap-3">
        <AlertCircle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <strong className="block text-sm font-medium">
            {ga4Status?.connected ? 'GA4 Report Temporarily Unavailable' : 'Google Analytics 4 Not Connected'}
          </strong>
          <p className="text-amber-900/80">
            {ga4Error ||
              ga4Status?.lastError ||
              'Connect your GA4 property in Data Quality & Integrations to populate website traffic, acquisition, and page reports.'}
          </p>
        </div>
      </div>
      {onGoToIntegrations && (
        <button
          type="button"
          onClick={onGoToIntegrations}
          className="px-4 py-2 rounded-xl bg-[#132A24] text-white text-xs font-semibold hover:bg-[#1E3F36] shrink-0 cursor-pointer"
        >
          Manage GA4 Connection
        </button>
      )}
    </div>
  );
}
