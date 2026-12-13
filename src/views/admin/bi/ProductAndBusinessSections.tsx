'use client';

import React, { useState } from 'react';
import {
  KpiCard,
  SimpleLineChart,
  SimpleBarList,
  SectionHeader,
  Ga4UnavailableBanner,
  SourceBadge,
  formatInrFromPaise,
  computeValidPctChange,
} from './BiSharedComponents';
import {
  CheckCircle2,
  XCircle,
  AlertTriangle,
  RefreshCw,
  PlugZap,
  Unplug,
  ShieldCheck,
} from 'lucide-react';

// 1. EXECUTIVE OVERVIEW SECTION
export function ExecutiveOverviewSection({
  ga4Data,
  ga4Status,
  ga4Error,
  overviewData,
  productData,
  revenueData,
  onNavigate,
  onGoToIntegrations,
}: {
  ga4Data: any;
  ga4Status: any;
  ga4Error: string | null;
  overviewData: any;
  productData: any;
  revenueData: any;
  onNavigate: (section: string) => void;
  onGoToIntegrations: () => void;
}) {
  const [trendMetric, setTrendMetric] = useState<'traffic' | 'revenue'>('traffic');
  const s = ga4Data?.summary || {};
  const prev = ga4Data?.previousSummary || null;
  const rt = ga4Data?.realtime || {};
  const u = overviewData?.users || {};
  const rev = overviewData?.revenue || {};
  const paid = overviewData?.paid || {};
  const funnel = productData?.funnel || {};

  const pct = (cur: number, prevVal?: number | null) =>
    prev ? computeValidPctChange(cur, prevVal) : null;

  const avgDuration = s.avgSessionDurationSec
    ? `${Math.floor(s.avgSessionDurationSec / 60)}m ${Math.round(s.avgSessionDurationSec % 60)}s`
    : '0s';

  const engagementPct = `${s.engagementRate ?? 0}%`;

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Executive Overview"
        description="Unified business intelligence separating website behaviour (GA4) from verified accounts, bookings, and financial ledgers (Supabase)."
      />

      {!ga4Data && (
        <Ga4UnavailableBanner
          ga4Status={ga4Status}
          ga4Error={ga4Error}
          onGoToIntegrations={onGoToIntegrations}
        />
      )}

      {/* Website & Marketing KPIs (GA4) */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-stone-500">
            Website &amp; Acquisition KPIs
          </h3>
          <div className="flex items-center gap-2">
            {ga4Data && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200/80 text-[10px] font-medium text-emerald-800">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                Property #{ga4Data.propertyId || ga4Status?.propertyId} &bull; {ga4Data.fromCache ? 'Cached' : 'Live'}
              </span>
            )}
            <SourceBadge source="GA4" />
          </div>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
          <KpiCard
            label="Realtime Active Users"
            value={ga4Data ? rt.activeUsers ?? 0 : '—'}
            source="GA4"
            tooltip="Website visitors active in the last 30 minutes from GA4 Realtime API."
            subtext={ga4Data ? 'Last 30 min' : 'Connect GA4'}
          />
          <KpiCard
            label="Active Users"
            value={ga4Data ? s.activeUsers ?? 0 : '—'}
            previousValue={prev?.activeUsers}
            pctChange={ga4Data ? pct(s.activeUsers ?? 0, prev?.activeUsers) : null}
            source="GA4"
            tooltip="Distinct visitors who engaged with the website in the selected period."
            subtext={!ga4Data ? 'Connect GA4' : undefined}
          />
          <KpiCard
            label="New Users"
            value={ga4Data ? s.newUsers ?? 0 : '—'}
            previousValue={prev?.newUsers}
            pctChange={ga4Data ? pct(s.newUsers ?? 0, prev?.newUsers) : null}
            source="GA4"
            tooltip="First-time website visitors tracked by GA4."
            subtext={!ga4Data ? 'Connect GA4' : undefined}
          />
          <KpiCard
            label="Sessions"
            value={ga4Data ? s.sessions ?? 0 : '—'}
            previousValue={prev?.sessions}
            pctChange={ga4Data ? pct(s.sessions ?? 0, prev?.sessions) : null}
            source="GA4"
            tooltip="Total GA4 website sessions started in the selected timeframe."
            subtext={!ga4Data ? 'Connect GA4' : undefined}
          />
          <KpiCard
            label="Views"
            value={ga4Data ? s.views ?? 0 : '—'}
            previousValue={prev?.views}
            pctChange={ga4Data ? pct(s.views ?? 0, prev?.views) : null}
            source="GA4"
            tooltip="Total pageviews recorded across Ingress Within public and portal pages."
            subtext={!ga4Data ? 'Connect GA4' : undefined}
          />
          <KpiCard
            label="Engagement Rate"
            value={ga4Data ? engagementPct : '—'}
            source="GA4"
            tooltip="Share of GA4 sessions lasting >10s, having a key event, or 2+ pageviews."
            subtext={ga4Data ? `Avg ${avgDuration}` : 'Connect GA4'}
          />
        </div>
      </div>

      {/* Platform & Financial KPIs (Verified DB & Ledger) */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-stone-500">
            Accounts, Bookings & Financial Ledger KPIs
          </h3>
          <SourceBadge source="Verified DB & Ledger" />
        </div>
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
          <KpiCard
            label="Registered Users"
            value={u.totalRegisteredUsers ?? 0}
            source="Verified DB & Ledger"
            tooltip="Total verified accounts in Supabase users table."
            subtext={`+${u.newUsers7d ?? 0} in 7d`}
          />
          <KpiCard
            label="Currently Paid Users"
            value={paid.currentlyPaidUsers ?? 0}
            source="Verified DB & Ledger"
            tooltip="Accounts with an active paid subscription or recent paid session."
            subtext={`${paid.complimentaryUsers ?? 0} complimentary`}
          />
          <KpiCard
            label="Confirmed Bookings"
            value={funnel.bookingsConfirmed ?? 0}
            source="Verified DB & Ledger"
            tooltip="Confirmed therapy session bookings in the selected date range."
            subtext={`${funnel.bookingsStarted ?? 0} started`}
          />
          <KpiCard
            label="Paid Conversions"
            value={rev.paidConversionsCount ?? 0}
            source="Verified DB & Ledger"
            tooltip="Successful captured Razorpay payments in the selected period."
          />
          <KpiCard
            label="Gross Revenue"
            value={formatInrFromPaise(rev.grossRevenuePaise ?? 0)}
            source="Verified DB & Ledger"
            tooltip="Total captured INR payments from therapy sessions & self-help orders."
          />
          <KpiCard
            label="Net Platform Revenue"
            value={formatInrFromPaise(rev.netPlatformRevenuePaise ?? 0)}
            source="Verified DB & Ledger"
            tooltip="Platform share after therapist earnings & discounts."
            subtext={`ARPU ${formatInrFromPaise(rev.arpuPaise ?? 0)}`}
          />
        </div>
      </div>

      {/* Primary Switchable Trend Chart */}
      <div className="bg-white border border-stone-200/80 rounded-2xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-serif text-base font-medium text-[#132A24]">
              {trendMetric === 'traffic' ? 'Website Traffic Trend (GA4)' : 'Period Revenue Breakdown (Ledger)'}
            </h3>
            <p className="text-xs text-stone-500">
              {trendMetric === 'traffic'
                ? 'Daily active users, sessions, and pageviews from Google Analytics 4.'
                : 'Verified INR revenue across standard rolling periods.'}
            </p>
          </div>
          <div className="inline-flex bg-stone-100 p-1 rounded-xl text-xs">
            <button
              type="button"
              onClick={() => setTrendMetric('traffic')}
              className={`px-3 py-1 rounded-lg font-medium cursor-pointer transition-colors ${
                trendMetric === 'traffic' ? 'bg-white text-[#132A24] shadow-2xs' : 'text-stone-500'
              }`}
            >
              Website Traffic
            </button>
            <button
              type="button"
              onClick={() => setTrendMetric('revenue')}
              className={`px-3 py-1 rounded-lg font-medium cursor-pointer transition-colors ${
                trendMetric === 'revenue' ? 'bg-white text-[#132A24] shadow-2xs' : 'text-stone-500'
              }`}
            >
              Revenue Periods
            </button>
          </div>
        </div>

        {trendMetric === 'traffic' ? (
          <SimpleLineChart
            data={ga4Data?.dailyTrend || []}
            xKey="date"
            series={[
              { key: 'activeUsers', label: 'Active Users', color: '#132A24' },
              { key: 'sessions', label: 'Sessions', color: '#2D5A46' },
              { key: 'views', label: 'Views', color: '#0284C7' },
            ]}
          />
        ) : (
          <SimpleBarList
            items={(revenueData?.revenuePeriods || []).map((p: any) => ({
              label: p.period,
              sublabel: `${p.transactionCount} txns · Fee ${p.platformFeeFormatted}`,
              value: Math.round((p.grossRevenuePaise || 0) / 100),
            }))}
            valueLabel="INR"
            emptyText="No revenue period records available."
          />
        )}
      </div>

      {/* Breakdown Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-4">
        <div className="bg-white border border-stone-200/80 rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="font-serif text-sm font-medium text-[#132A24]">Top Pages</h4>
            <button
              type="button"
              onClick={() => onNavigate('pages')}
              className="text-[11px] text-[#2D5A46] hover:underline cursor-pointer"
            >
              View all →
            </button>
          </div>
          <SimpleBarList
            items={(ga4Data?.pages || []).slice(0, 6).map((p: any) => ({
              label: p.pagePath,
              sublabel: p.pageTitle,
              value: p.views ?? 0,
            }))}
            valueLabel="views"
          />
        </div>

        <div className="bg-white border border-stone-200/80 rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="font-serif text-sm font-medium text-[#132A24]">Top Acquisition Sources</h4>
            <button
              type="button"
              onClick={() => onNavigate('acquisition')}
              className="text-[11px] text-[#2D5A46] hover:underline cursor-pointer"
            >
              View all →
            </button>
          </div>
          <SimpleBarList
            items={(ga4Data?.trafficSources || []).slice(0, 6).map((src: any) => ({
              label: `${src.source} / ${src.medium}`,
              value: src.sessions,
            }))}
            valueLabel="sessions"
          />
        </div>

        <div className="bg-white border border-stone-200/80 rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="font-serif text-sm font-medium text-[#132A24]">Top Countries</h4>
            <button
              type="button"
              onClick={() => onNavigate('geography')}
              className="text-[11px] text-[#2D5A46] hover:underline cursor-pointer"
            >
              View all →
            </button>
          </div>
          <SimpleBarList
            items={(ga4Data?.locations || []).slice(0, 6).map((c: any) => ({
              label: c.country,
              value: c.activeUsers,
            }))}
            valueLabel="users"
          />
        </div>
      </div>
    </div>
  );
}

// 3. AUDIENCE & USERS SECTION
export function AudienceUsersSection({
  ga4Data,
  usersData,
  overviewData,
}: {
  ga4Data: any;
  usersData: any;
  overviewData: any;
}) {
  const s = ga4Data?.summary || {};
  const summary = usersData?.summary || {};
  const rawRoles = usersData?.roleBreakdown;
  const roles = Array.isArray(rawRoles)
    ? rawRoles
    : rawRoles && typeof rawRoles === 'object'
    ? Object.entries(rawRoles).map(([role, count]) => ({ role, count: Number(count || 0) }))
    : [];
  const paid = overviewData?.paid || {};

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Audience & Users"
        description="Distinguishes anonymous website visitors (GA4) from verified registered accounts in Supabase."
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white border border-stone-200/80 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-serif text-base font-medium text-[#132A24]">Website Audience</h3>
            <SourceBadge source="GA4" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <KpiCard
              label="Active Website Users"
              value={s.activeUsers ?? 0}
              source="GA4"
              tooltip="Distinct visitors recorded by GA4 in the selected date range."
            />
            <KpiCard
              label="New Website Visitors"
              value={s.newUsers ?? 0}
              source="GA4"
              tooltip="Visitors with no prior GA4 client cookie."
            />
          </div>
          <SimpleBarList
            items={(ga4Data?.devices || []).map((d: any) => ({
              label: d.deviceCategory,
              value: d.activeUsers,
            }))}
            valueLabel="users"
          />
        </div>

        <div className="bg-white border border-stone-200/80 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-serif text-base font-medium text-[#132A24]">Registered Platform Accounts</h3>
            <SourceBadge source="Verified DB & Ledger" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <KpiCard
              label="Total Registered Users"
              value={summary.totalUsers ?? 0}
              source="Verified DB & Ledger"
              tooltip="Total verified accounts in the users table."
            />
            <KpiCard
              label="New Accounts in Period"
              value={summary.newUsersInPeriod ?? 0}
              source="Verified DB & Ledger"
              tooltip="Accounts created during the selected date range."
            />
            <KpiCard
              label="Active Users (30d)"
              value={summary.activeUsers30d ?? 0}
              source="Verified DB & Ledger"
              tooltip="Accounts with verified login/activity in the last 30 days."
            />
            <KpiCard
              label="Paid vs Free Accounts"
              value={`${paid.currentlyPaidUsers ?? 0} paid`}
              subtext={`${paid.freeNonPaidUsers ?? 0} free · ${paid.complimentaryUsers ?? 0} comp`}
              source="Verified DB & Ledger"
              tooltip="Current account billing entitlement breakdown."
            />
          </div>
          <SimpleBarList
            items={roles.map((r: any) => ({
              label: String(r.role || r.name || 'user'),
              value: Number(r.count || r.value || 0),
            }))}
            valueLabel="accounts"
            emptyText="No role breakdown available."
          />
        </div>
      </div>
    </div>
  );
}

// 9. PRODUCT ANALYTICS SECTION
export function ProductAnalyticsSection({ productData }: { productData: any }) {
  const f = productData?.funnel || {};
  const sh = productData?.selfHelpEngagement || {};

  const steps = [
    { label: 'Registrations Completed', value: f.registrationsCompleted ?? 0 },
    { label: 'Onboarding Completed', value: f.onboardingCompleted ?? 0 },
    { label: 'Therapy Care Relationships Started', value: f.therapyRelationshipsStarted ?? 0 },
    { label: 'Bookings Started', value: f.bookingsStarted ?? 0 },
    { label: 'Bookings Confirmed', value: f.bookingsConfirmed ?? 0 },
    { label: 'Payments Captured (Total)', value: f.paymentsCaptured ?? 0 },
  ];

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Product Analytics"
        description="Verified clinical onboarding, booking funnel, and self-help module completion metrics. Sensitive clinical content is never accessed."
        source="Verified DB & Ledger"
      />

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <KpiCard
          label="Registrations"
          value={f.registrationsCompleted ?? 0}
          source="Verified DB & Ledger"
          tooltip="New user accounts created in the selected period."
        />
        <KpiCard
          label="Onboarding Completed"
          value={f.onboardingCompleted ?? 0}
          source="Verified DB & Ledger"
          tooltip="Profiles with onboarding_completed = true in the selected period."
        />
        <KpiCard
          label="Therapy Payments"
          value={f.therapyPaymentsCaptured ?? 0}
          source="Verified DB & Ledger"
          tooltip="Paid therapy session bookings captured via Razorpay."
        />
        <KpiCard
          label="Self-Help Orders"
          value={f.selfHelpPaymentsCaptured ?? 0}
          source="Verified DB & Ledger"
          tooltip="Paid self-help product orders captured via Razorpay."
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white border border-stone-200/80 rounded-2xl p-5 space-y-3">
          <h3 className="font-serif text-base font-medium text-[#132A24]">Core Conversion Funnel</h3>
          <SimpleBarList items={steps} valueLabel="records" />
        </div>

        <div className="bg-white border border-stone-200/80 rounded-2xl p-5 space-y-4">
          <h3 className="font-serif text-base font-medium text-[#132A24]">Self-Help Module Engagement</h3>
          <p className="text-xs text-stone-500">
            Aggregated progress counts only; private user reflections and journal entries are excluded.
          </p>
          <div className="grid grid-cols-2 gap-3">
            <KpiCard
              label="Modules Active / Viewed"
              value={sh.modulesViewed ?? 0}
              source="Verified DB & Ledger"
              tooltip="User module progress rows updated in the selected period."
            />
            <KpiCard
              label="Modules Completed"
              value={sh.modulesCompleted ?? 0}
              source="Verified DB & Ledger"
              tooltip="Modules marked status = completed in the selected period."
            />
          </div>
        </div>
      </div>
    </div>
  );
}

// 10. RETENTION & COHORTS SECTION
export function RetentionCohortsSection({ retentionData }: { retentionData: any }) {
  const s = retentionData?.summary || {};
  const rates = retentionData?.repeatPaymentRates || {};
  const cohorts = retentionData?.monthlyCohorts || [];
  const drop = retentionData?.dropOffBreakdown || {};

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Retention & Cohorts"
        description={
          retentionData?.billingModelDescription ||
          'Repeat booking and subscription retention across verified payment cohorts.'
        }
        source="Verified DB & Ledger"
      />

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <KpiCard
          label="7-Day Retention"
          value={`${rates.day7 ?? s.retention7d ?? 0}%`}
          source="Verified DB & Ledger"
          tooltip="Share of paying users returning for a subsequent booking or active period within 7+ days."
        />
        <KpiCard
          label="30-Day Retention"
          value={`${rates.day30 ?? s.retention30d ?? 0}%`}
          source="Verified DB & Ledger"
          tooltip="Share of paying users retained at 30 days."
        />
        <KpiCard
          label="60-Day Retention"
          value={`${rates.day60 ?? s.retention60d ?? 0}%`}
          source="Verified DB & Ledger"
          tooltip="Share of paying users retained at 60 days."
        />
        <KpiCard
          label="90-Day Retention"
          value={`${rates.day90 ?? s.retention90d ?? 0}%`}
          source="Verified DB & Ledger"
          tooltip="Share of paying users retained at 90 days."
        />
      </div>

      <div className="bg-white border border-stone-200/80 rounded-2xl p-5 space-y-3 overflow-x-auto">
        <h3 className="font-serif text-base font-medium text-[#132A24]">Monthly Payment Cohorts</h3>
        <p className="text-xs text-stone-500">
          Qualifying activity: verified repeat payment or active subscription in Month N.
        </p>
        {cohorts.length === 0 ? (
          <p className="text-xs text-stone-400 py-4 text-center">No cohort history available yet.</p>
        ) : (
          <table className="w-full text-xs text-left">
            <thead>
              <tr className="border-b border-stone-200 text-stone-500">
                <th className="py-2 pr-4 font-medium">Cohort</th>
                <th className="py-2 pr-4 font-medium">Size</th>
                <th className="py-2 pr-4 font-medium">M0</th>
                <th className="py-2 pr-4 font-medium">M1</th>
                <th className="py-2 pr-4 font-medium">M2</th>
                <th className="py-2 pr-4 font-medium">M3</th>
                <th className="py-2 font-medium">M6</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {cohorts.map((c: any) => (
                <tr key={c.cohort}>
                  <td className="py-2 pr-4 font-medium text-[#132A24]">{c.cohort}</td>
                  <td className="py-2 pr-4">{c.size}</td>
                  {[c.m0, c.m1, c.m2, c.m3, c.m6].map((val, i) => (
                    <td key={i} className="py-2 pr-4">
                      <span
                        className={`inline-block px-2 py-0.5 rounded-md font-medium ${
                          val >= 50
                            ? 'bg-emerald-100 text-emerald-900'
                            : val >= 20
                            ? 'bg-emerald-50 text-emerald-800'
                            : 'bg-stone-100 text-stone-600'
                        }`}
                      >
                        {val ?? 0}%
                      </span>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="bg-white border border-stone-200/80 rounded-2xl p-5 space-y-3">
        <h3 className="font-serif text-base font-medium text-[#132A24]">Drop-off & Churn Breakdown</h3>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <div className="p-3 rounded-xl bg-stone-50 border border-stone-200/60">
            <div className="text-stone-500">Single Payment Only</div>
            <div className="text-lg font-serif font-semibold text-[#132A24] mt-1">
              {drop.neverReturnedAfterFirstPayment ?? 0}
            </div>
          </div>
          <div className="p-3 rounded-xl bg-stone-50 border border-stone-200/60">
            <div className="text-stone-500">Returned Once, Stopped</div>
            <div className="text-lg font-serif font-semibold text-[#132A24] mt-1">
              {drop.returnedOnceThenStopped ?? 0}
            </div>
          </div>
          <div className="p-3 rounded-xl bg-stone-50 border border-stone-200/60">
            <div className="text-stone-500">Cancelled Subscriptions</div>
            <div className="text-lg font-serif font-semibold text-[#132A24] mt-1">
              {drop.cancelledSubscriptions ?? 0}
            </div>
          </div>
          <div className="p-3 rounded-xl bg-stone-50 border border-stone-200/60">
            <div className="text-stone-500">Expired Subscriptions</div>
            <div className="text-lg font-serif font-semibold text-[#132A24] mt-1">
              {drop.expiredSubscriptions ?? 0}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// 11. GROWTH & MARKETING SECTION
export function GrowthMarketingSection({
  ga4Data,
  growthData,
}: {
  ga4Data: any;
  growthData: any;
}) {
  const channels = Array.isArray(ga4Data?.channels) ? ga4Data.channels : [];
  const cards = Array.isArray(growthData?.growthCards) ? growthData.growthCards : [];
  const timeseries = (Array.isArray(growthData?.timeseries) ? growthData.timeseries : []).map((t: any) => ({
    ...t,
    cumulativeUsers: t.cumulativeUsers ?? t.cumulative ?? 0,
  }));

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Growth & Marketing"
        description="Channel acquisition from GA4 paired with verified account and paid conversion growth from Supabase. Ad spend / ROI is omitted until ad-cost connectors are configured."
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {cards.map((c: any) => {
          const netVal = c.netGrowth ?? c.netIncrease ?? 0;
          const pctVal = c.percentageGrowth ?? c.growthRatePercent ?? null;
          return (
            <KpiCard
              key={c.period || c.label}
              label={`${c.period || c.label} User Growth`}
              value={`+${netVal}`}
              pctChange={pctVal != null && pctVal > 0 ? pctVal : null}
              source="Verified DB & Ledger"
              tooltip={c.formula || 'Net account growth in the period.'}
              subtext={`Total ${c.currentTotal ?? 0}`}
            />
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white border border-stone-200/80 rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-serif text-base font-medium text-[#132A24]">Acquisition Channels</h3>
            <SourceBadge source="GA4" />
          </div>
          <SimpleBarList
            items={channels.map((ch: any) => ({
              label: ch.channel,
              sublabel: `${ch.newUsers} new users`,
              value: ch.sessions,
            }))}
            valueLabel="sessions"
          />
        </div>

        <div className="bg-white border border-stone-200/80 rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-serif text-base font-medium text-[#132A24]">Registration Growth Trend</h3>
            <SourceBadge source="Verified DB & Ledger" />
          </div>
          <SimpleLineChart
            data={timeseries}
            xKey="date"
            series={[
              { key: 'newUsers', label: 'New Registrations', color: '#132A24' },
              { key: 'cumulativeUsers', label: 'Cumulative Users', color: '#2D5A46' },
            ]}
          />
        </div>
      </div>
    </div>
  );
}

// 12. PAID & NON-PAID SECTION
export function PaidNonPaidSection({ paidStatusData }: { paidStatusData: any }) {
  const paid = paidStatusData?.paidUsers || {};
  const nonPaid = paidStatusData?.nonPaidUsers || {};
  const funnelList = paidStatusData?.funnelList || [];

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Paid & Non-Paid Breakdown"
        description="Separates registered users, paid customers, complimentary/internal grants, and expired entitlements."
        source="Verified DB & Ledger"
      />

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
        <KpiCard
          label="Currently Active Paid"
          value={paid.currentlyActivePaidUsers ?? 0}
          source="Verified DB & Ledger"
          tooltip="Users with an active paid subscription or paid clinical entitlement."
        />
        <KpiCard
          label="Paid At Least Once"
          value={paid.paidAtLeastOnce ?? 0}
          source="Verified DB & Ledger"
          tooltip="Unique users who have completed at least one verified Razorpay payment."
        />
        <KpiCard
          label="Free (Never Paid)"
          value={nonPaid.neverPaid ?? 0}
          source="Verified DB & Ledger"
          tooltip="Registered accounts without any captured payment."
        />
        <KpiCard
          label="Complimentary / Internal"
          value={nonPaid.complimentaryInternal ?? 0}
          source="Verified DB & Ledger"
          tooltip="Accounts granted complimentary internal access."
        />
        <KpiCard
          label="Expired / Cancelled"
          value={paid.expiredOrCancelled ?? 0}
          source="Verified DB & Ledger"
          tooltip="Users whose paid subscription has expired or was cancelled."
        />
      </div>

      <div className="bg-white border border-stone-200/80 rounded-2xl p-5 space-y-3">
        <h3 className="font-serif text-base font-medium text-[#132A24]">Billing Lifecycle Funnel</h3>
        <SimpleBarList
          items={funnelList.map((stage: any) => ({
            label: stage.stage || stage.label,
            sublabel: stage.conversionFromPrevious != null ? `${stage.conversionFromPrevious}% from prev` : undefined,
            value: stage.count ?? 0,
          }))}
          valueLabel="users"
        />
      </div>
    </div>
  );
}

// 13. REVENUE & CONVERSION SECTION
export function RevenueConversionSection({ revenueData }: { revenueData: any }) {
  const periods = revenueData?.revenuePeriods || [];
  const conv = revenueData?.conversions || {};
  const txs = revenueData?.recentTransactions || [];

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Revenue & Conversion"
        description="Authoritative INR financial metrics from Razorpay-verified database ledgers. ₹99 platform fee is tracked separately from session/order gross."
        source="Verified DB & Ledger"
      />

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <KpiCard
          label="Registered → Paid Rate"
          value={`${conv.registeredToPaidPercent ?? 0}%`}
          source="Verified DB & Ledger"
          tooltip="Share of total registered accounts that have completed at least one paid booking."
        />
        <KpiCard
          label="Paying Users"
          value={conv.uniquePayingUsersCount ?? 0}
          source="Verified DB & Ledger"
          tooltip="Unique users with captured payments."
        />
        <KpiCard
          label="ARPU"
          value={conv.arpuFormatted ?? '₹0'}
          source="Verified DB & Ledger"
          tooltip="Average gross revenue per unique paying user."
        />
        <KpiCard
          label="Total Registered Base"
          value={conv.totalRegisteredUsersCount ?? 0}
          source="Verified DB & Ledger"
          tooltip="Denominator used for conversion rate calculation."
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white border border-stone-200/80 rounded-2xl p-5 space-y-3">
          <h3 className="font-serif text-base font-medium text-[#132A24]">Revenue & ₹99 Platform Fee by Period</h3>
          <div className="divide-y divide-stone-100 text-xs">
            {periods.map((p: any) => (
              <div key={p.period} className="py-2.5 flex items-center justify-between gap-2">
                <div>
                  <div className="font-medium text-[#132A24]">{p.period}</div>
                  <div className="text-stone-400">{p.transactionCount} transactions</div>
                </div>
                <div className="text-right">
                  <div className="font-semibold text-[#132A24]">{p.grossRevenueFormatted}</div>
                  <div className="text-[11px] text-emerald-700">Platform Fee: {p.platformFeeFormatted}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white border border-stone-200/80 rounded-2xl p-5 space-y-3">
          <h3 className="font-serif text-base font-medium text-[#132A24]">Recent Verified Transactions</h3>
          {txs.length === 0 ? (
            <p className="text-xs text-stone-400 py-4 text-center">No recent verified transactions.</p>
          ) : (
            <div className="divide-y divide-stone-100 text-xs">
              {txs.map((tx: any) => (
                <div key={tx.referenceId} className="py-2 flex items-center justify-between gap-2">
                  <div>
                    <div className="font-mono text-[11px] text-[#132A24]">{tx.referenceId}</div>
                    <div className="text-stone-400">{new Date(tx.date).toLocaleDateString('en-IN')}</div>
                  </div>
                  <div className="font-semibold text-[#132A24]">{formatInrFromPaise(tx.amountPaise)}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// 14. CAMPAIGN & DISCOUNT PERFORMANCE SECTION
export function CampaignDiscountSection({ discountsData }: { discountsData: any }) {
  const s = discountsData?.summary || {};
  const campaigns = discountsData?.perCampaign || [];

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Campaign & Discount Performance"
        description="Dynamic discount campaigns, confirmed redemptions, and net revenue collected after promotional expense."
        source="Verified DB & Ledger"
      />

      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
        <KpiCard
          label="Active Campaigns"
          value={s.activeCampaigns ?? 0}
          subtext={`of ${s.totalCampaigns ?? 0} total`}
          source="Verified DB & Ledger"
          tooltip="Currently active discount campaigns."
        />
        <KpiCard
          label="Confirmed Redemptions"
          value={s.confirmedRedemptions ?? 0}
          source="Verified DB & Ledger"
          tooltip="Redemptions backed by a captured Razorpay payment."
        />
        <KpiCard
          label="Unique Customers"
          value={s.uniqueCustomers ?? 0}
          source="Verified DB & Ledger"
          tooltip="Distinct customers who redeemed a discount."
        />
        <KpiCard
          label="Discount Granted"
          value={formatInrFromPaise(s.totalDiscountGrantedPaise ?? 0)}
          source="Verified DB & Ledger"
          tooltip="Total promotional discount value granted."
        />
        <KpiCard
          label="Net Collected"
          value={formatInrFromPaise(s.totalRevenueAfterDiscountPaise ?? 0)}
          source="Verified DB & Ledger"
          tooltip="Final payable INR collected after applying discounts."
        />
        <KpiCard
          label="Pending / Refunded"
          value={`${s.pendingReservations ?? 0} / ${s.refundedRedemptions ?? 0}`}
          source="Verified DB & Ledger"
          tooltip="Reserved (awaiting payment) vs refunded redemptions."
        />
      </div>

      <div className="bg-white border border-stone-200/80 rounded-2xl p-5 space-y-3 overflow-x-auto">
        <h3 className="font-serif text-base font-medium text-[#132A24]">Campaign Breakdown</h3>
        {campaigns.length === 0 ? (
          <p className="text-xs text-stone-400 py-4 text-center">No discount campaigns found.</p>
        ) : (
          <table className="w-full text-xs text-left">
            <thead>
              <tr className="border-b border-stone-200 text-stone-500">
                <th className="py-2 pr-3 font-medium">Campaign</th>
                <th className="py-2 pr-3 font-medium">Code</th>
                <th className="py-2 pr-3 font-medium">Category</th>
                <th className="py-2 pr-3 font-medium">Status</th>
                <th className="py-2 pr-3 font-medium">Discount</th>
                <th className="py-2 pr-3 font-medium">Redemptions</th>
                <th className="py-2 pr-3 font-medium">Granted</th>
                <th className="py-2 font-medium">Collected</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {campaigns.map((c: any) => (
                <tr key={c.id}>
                  <td className="py-2 pr-3 font-medium text-[#132A24]">{c.name}</td>
                  <td className="py-2 pr-3 font-mono text-[11px]">{c.code}</td>
                  <td className="py-2 pr-3 capitalize">{c.category}</td>
                  <td className="py-2 pr-3 capitalize">{c.status}</td>
                  <td className="py-2 pr-3">{c.discountValue}</td>
                  <td className="py-2 pr-3">{c.confirmedRedemptions}</td>
                  <td className="py-2 pr-3">{formatInrFromPaise(c.discountGrantedPaise)}</td>
                  <td className="py-2 font-medium">{formatInrFromPaise(c.revenueCollectedPaise)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

// 15. EVENTS & TELEMETRY SECTION
export function EventsTelemetrySection({ telemetryData }: { telemetryData: any }) {
  const ov = telemetryData?.overview || {};
  const ts = telemetryData?.timeSeries || [];
  const endpoints = telemetryData?.endpoints || [];
  const events = telemetryData?.recentEvents || [];

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Events & Telemetry"
        description="First-party API observability, latency, error rates, and internal application event logs."
        source="First-Party Telemetry"
      />

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <KpiCard
          label="Total Requests"
          value={ov.totalRequests ?? 0}
          source="First-Party Telemetry"
          tooltip="API requests recorded by first-party telemetry in the selected period."
        />
        <KpiCard
          label="Error Rate"
          value={`${ov.errorRatePercent ?? 0}%`}
          source="First-Party Telemetry"
          tooltip="Percentage of API requests returning 4xx/5xx status."
        />
        <KpiCard
          label="Avg Latency"
          value={`${ov.avgLatencyMs ?? 0} ms`}
          source="First-Party Telemetry"
          tooltip="Average backend API response time."
        />
        <KpiCard
          label="Providers Tracked"
          value={(telemetryData?.providers || []).length}
          source="First-Party Telemetry"
          tooltip="Distinct internal/external API providers monitored."
        />
      </div>

      <div className="bg-white border border-stone-200/80 rounded-2xl p-5 space-y-3">
        <h3 className="font-serif text-base font-medium text-[#132A24]">API Request & Error Volume</h3>
        <SimpleLineChart
          data={ts}
          xKey="bucket"
          series={[
            { key: 'totalRequests', label: 'Requests', color: '#132A24' },
            { key: 'errorCount', label: 'Errors', color: '#DC2626' },
          ]}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white border border-stone-200/80 rounded-2xl p-5 space-y-3">
          <h3 className="font-serif text-base font-medium text-[#132A24]">Top API Endpoints</h3>
          <SimpleBarList
            items={endpoints.slice(0, 10).map((e: any) => ({
              label: e.endpoint || e.path || 'unknown',
              sublabel: `${e.avgLatencyMs ?? 0}ms avg`,
              value: e.totalRequests ?? e.count ?? 0,
            }))}
            valueLabel="reqs"
          />
        </div>

        <div className="bg-white border border-stone-200/80 rounded-2xl p-5 space-y-3">
          <h3 className="font-serif text-base font-medium text-[#132A24]">Recent Telemetry Events</h3>
          {events.length === 0 ? (
            <p className="text-xs text-stone-400 py-4 text-center">No recent telemetry events.</p>
          ) : (
            <div className="divide-y divide-stone-100 text-xs max-h-64 overflow-y-auto">
              {events.slice(0, 15).map((ev: any, idx: number) => (
                <div key={ev.id || idx} className="py-2 flex items-center justify-between gap-2">
                  <div className="truncate">
                    <span className="font-mono text-[11px] text-[#132A24]">{ev.endpoint || ev.provider}</span>
                    <span className="text-stone-400 ml-2">{ev.status_code ?? ev.statusCode}</span>
                  </div>
                  <span className="text-stone-500 shrink-0">{ev.latency_ms ?? ev.latencyMs ?? 0} ms</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// 16. DATA QUALITY & INTEGRATIONS SECTION
export function DataQualityIntegrationsSection({
  dataQuality,
  ga4Status,
  onRefresh,
  onStatusChanged,
}: {
  dataQuality: any;
  ga4Status: any;
  onRefresh: () => void;
  onStatusChanged: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const ga4 = dataQuality?.ga4 || ga4Status || {};
  const db = dataQuality?.database || {};
  const fp = dataQuality?.firstPartyTelemetry || {};

  const handleConnect = async () => {
    setBusy(true);
    setActionError(null);
    try {
      const res = await fetch('/api/admin/analytics/google/connect?format=json&returnTo=/admin/analytics');
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.authUrl) {
        const errMsg =
          typeof data?.error === 'string'
            ? data.error
            : data?.error?.message || `Failed to start GA4 OAuth flow (${res.status})`;
        throw new Error(errMsg);
      }
      window.location.href = data.authUrl;
    } catch (e: any) {
      setActionError(e?.message || 'Unable to connect GA4.');
      setBusy(false);
    }
  };

  const handleDisconnect = async () => {
    setBusy(true);
    setActionError(null);
    try {
      const res = await fetch('/api/admin/analytics/google/disconnect', { method: 'POST' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const errMsg =
          typeof data?.error === 'string'
            ? data.error
            : data?.error?.message || 'Disconnect failed';
        throw new Error(errMsg);
      }
      onStatusChanged();
    } catch (e: any) {
      setActionError(e?.message || 'Unable to disconnect GA4.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Data Quality & Integrations"
        description="Live health of GA4 OAuth 2.0, GTM tag, First-Party Telemetry, and Supabase financial ledgers."
      />

      {actionError && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">{actionError}</div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* GA4 Connection Card */}
        <div className="bg-white border border-stone-200/80 rounded-2xl p-5 space-y-3.5 shadow-2xs flex flex-col justify-between">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-serif text-base font-medium text-[#132A24]">Google Analytics 4</h3>
              {ga4.connected ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-[11px] text-emerald-700 font-semibold">
                  <CheckCircle2 className="w-3 h-3" /> Connected
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-[11px] text-amber-800 font-semibold">
                  <AlertTriangle className="w-3 h-3" /> Disconnected
                </span>
              )}
            </div>
            <div className="text-xs text-stone-600 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-stone-400">Property ID</span>
                <span className="font-mono font-medium text-[#132A24]">{ga4.propertyId || ga4Status?.propertyId || 'Not set'}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-stone-400">Account</span>
                <span className="font-medium text-[#132A24] truncate">{ga4.connectedEmail || ga4Status?.googleEmail || '—'}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-stone-400">Historical API</span>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${ga4.historicalApiHealthy ? 'bg-emerald-50 text-emerald-700' : 'bg-stone-100 text-stone-600'}`}>
                  {ga4.historicalApiHealthy ? 'Healthy' : ga4.connected ? 'Pending Sync' : 'Not Connected'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-stone-400">Realtime API</span>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${ga4.realtimeApiHealthy ? 'bg-emerald-50 text-emerald-700' : 'bg-stone-100 text-stone-600'}`}>
                  {ga4.realtimeApiHealthy ? 'Healthy' : ga4.connected ? 'Pending Sync' : 'Not Connected'}
                </span>
              </div>
              {(ga4.recentApiError || ga4Status?.lastError) && (
                <div className="text-rose-700 bg-rose-50 border border-rose-200 p-2 rounded-lg mt-1 text-[11px] leading-relaxed">
                  {ga4.recentApiError || ga4Status?.lastError}
                </div>
              )}
            </div>
          </div>
          <div className="pt-2 flex flex-wrap gap-2">
            {!ga4.connected ? (
              <button
                type="button"
                disabled={busy}
                onClick={handleConnect}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#132A24] text-white text-xs font-semibold hover:bg-[#1E3F36] cursor-pointer disabled:opacity-50"
              >
                <PlugZap className="w-3.5 h-3.5" /> {busy ? 'Connecting...' : 'Connect Google Analytics'}
              </button>
            ) : (
              <button
                type="button"
                disabled={busy}
                onClick={handleDisconnect}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-stone-300 text-stone-700 text-xs font-medium hover:bg-stone-50 cursor-pointer disabled:opacity-50"
              >
                <Unplug className="w-3.5 h-3.5" /> {busy ? 'Disconnecting...' : 'Disconnect'}
              </button>
            )}
          </div>
        </div>

        {/* First-Party Telemetry Card */}
        <div className="bg-white border border-stone-200/80 rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-serif text-base font-medium text-[#132A24]">First-Party Telemetry</h3>
            <span className="inline-flex items-center gap-1 text-xs text-emerald-700 font-medium">
              <CheckCircle2 className="w-3.5 h-3.5" /> Active
            </span>
          </div>
          <div className="text-xs text-stone-600 space-y-1">
            <div>GTM Container: <span className="font-mono">GTM-MDTNVRQK</span> (Preserved)</div>
            <div>Live Sliding Window: {fp.windowMinutes ?? 5} minutes</div>
            <div>Active Sessions Now: {fp.activeSlidingWindowSessions ?? 0}</div>
            <div className="text-stone-400 pt-1">
              Tracks authenticated API usage & internal product telemetry without exposing clinical notes.
            </div>
          </div>
        </div>

        {/* Supabase & Ledger Card */}
        <div className="bg-white border border-stone-200/80 rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-serif text-base font-medium text-[#132A24]">Supabase & Financial Ledgers</h3>
            {db.healthy !== false ? (
              <span className="inline-flex items-center gap-1 text-xs text-emerald-700 font-medium">
                <CheckCircle2 className="w-3.5 h-3.5" /> Healthy
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-xs text-red-700 font-medium">
                <XCircle className="w-3.5 h-3.5" /> Error
              </span>
            )}
          </div>
          <div className="text-xs text-stone-600 space-y-1">
            <div>Source of Truth: Verified Razorpay & Supabase tables</div>
            <div>₹99 Platform Fee: Separated in ledger queries</div>
            <div>Privacy Boundary: Clinical journals & chats excluded</div>
            {db.error && <div className="text-red-700">{db.error}</div>}
          </div>
          <button
            type="button"
            onClick={onRefresh}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-stone-300 text-stone-700 text-xs font-medium hover:bg-stone-50 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Re-check Health
          </button>
        </div>
      </div>

      <div className="bg-emerald-50/60 border border-emerald-200/80 rounded-2xl p-4 flex items-start gap-3 text-xs text-emerald-950">
        <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
        <div>
          <span className="font-semibold">Data Governance & Separation Active:</span> GA4 OAuth 2.0 remains completely
          isolated from Google Calendar OAuth. Financial KPIs are never sourced from GA4 client events.
        </div>
      </div>
    </div>
  );
}
