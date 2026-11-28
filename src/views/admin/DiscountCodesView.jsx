import React, { useState, useEffect, useMemo } from 'react';
import {
  Tag,
  Plus,
  Search,
  Pause,
  Play,
  Archive,
  BarChart3,
  Pencil,
  Clock,
  CheckCircle2,
  XCircle,
  AlertCircle,
  RefreshCw,
  X,
  Sparkles,
  ShieldCheck,
} from 'lucide-react';

const STATUS_BADGES = {
  active: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  scheduled: 'bg-sky-50 text-sky-800 border-sky-200',
  draft: 'bg-slate-100 text-slate-700 border-slate-200',
  paused: 'bg-amber-50 text-amber-800 border-amber-200',
  expired: 'bg-rose-50 text-rose-700 border-rose-200',
  exhausted: 'bg-purple-50 text-purple-800 border-purple-200',
  archived: 'bg-gray-100 text-gray-500 border-gray-200',
};

const EMPTY_FORM = {
  name: '',
  internal_description: '',
  customer_description: '',
  code: '',
  category: 'therapy',
  status: 'draft',
  is_automatic: false,
  priority: 100,
  discount_type: 'percentage',
  discount_percentage: 15,
  discount_amount_inr: 0,
  max_discount_inr: '',
  min_order_amount_inr: '',
  funding_source: 'PLATFORM_FUNDED',
  starts_at: '',
  expires_at: '',
  timezone: 'Asia/Kolkata',
  max_total_redemptions: '',
  max_per_customer: '',
  max_per_customer_per_day: '',
  max_eligible_sessions_per_customer: '',
  customer_eligibility: 'all',
  applicable_session_types: [],
  applicable_product_ids: [],
  allow_stacking: false,
  allow_stack_with_auto: false,
  allow_stack_global_and_product: false,
};

function formatInrFromPaise(paise) {
  return `₹${((Number(paise) || 0) / 100).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
}

function toDatetimeLocal(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function DiscountCodesView({ showToast }) {
  const [section, setSection] = useState('therapy'); // 'therapy' | 'self_help'
  const [campaigns, setCampaigns] = useState([]);
  const [overview, setOverview] = useState({ therapy: {}, selfHelp: {} });
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [autoFilter, setAutoFilter] = useState('all'); // 'all' | 'enabled' | 'disabled'
  const [sortBy, setSortBy] = useState('newest');

  // Create / Edit modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  // Analytics modal
  const [analyticsModal, setAnalyticsModal] = useState(null);
  const [loadingAnalytics, setLoadingAnalytics] = useState(false);

  const fetchCampaigns = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/discounts?category=all');
      const data = await res.json();
      if (res.ok && data.success) {
        setCampaigns(data.campaigns || []);
        setOverview(data.overview || { therapy: {}, selfHelp: {} });
      }
    } catch (err) {
      if (showToast) showToast('Failed to load discount campaigns', true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCampaigns();
  }, []);

  const activeOverview = section === 'therapy' ? overview.therapy : overview.selfHelp;

  const filteredCampaigns = useMemo(() => {
    const list = campaigns.filter((c) => {
      if (c.category !== section && c.category !== 'both') return false;
      if (statusFilter !== 'all' && c.effective_status !== statusFilter && c.status !== statusFilter) {
        return false;
      }
      if (autoFilter === 'enabled' && !c.is_automatic) return false;
      if (autoFilter === 'disabled' && c.is_automatic) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        const match =
          c.name.toLowerCase().includes(q) ||
          (c.code || '').toLowerCase().includes(q) ||
          (c.internal_description || '').toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });

    if (sortBy === 'redemptions') {
      return [...list].sort((a, b) => (b.current_redemptions || 0) - (a.current_redemptions || 0));
    }
    if (sortBy === 'discount_granted') {
      return [...list].sort(
        (a, b) => (b.total_discount_granted_paise || 0) - (a.total_discount_granted_paise || 0)
      );
    }
    return [...list].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  }, [campaigns, section, statusFilter, autoFilter, search, sortBy]);

  const autoApplySummary = useMemo(() => {
    const autoList = campaigns.filter(
      (c) => (c.category === section || c.category === 'both') && c.is_automatic
    );
    const activeAuto = autoList.filter((c) => (c.effective_status || c.status) === 'active');
    const totalAutoRedemptions = autoList.reduce((s, c) => s + Number(c.current_redemptions || 0), 0);
    const hasUnlimited = autoList.some((c) => !c.max_total_redemptions);
    const remainingAuto = autoList.reduce((s, c) => {
      if (!c.max_total_redemptions) return s;
      return s + Math.max(0, Number(c.max_total_redemptions) - Number(c.current_redemptions || 0));
    }, 0);
    const totalAutoGranted = autoList.reduce(
      (s, c) => s + Number(c.total_discount_granted_paise || 0),
      0
    );
    return {
      activeCount: activeAuto.length,
      totalAutoRedemptions,
      remainingLabel: hasUnlimited && remainingAuto === 0 ? '∞' : hasUnlimited ? `${remainingAuto}+` : String(remainingAuto),
      totalAutoGranted,
    };
  }, [campaigns, section]);

  const openCreateModal = () => {
    setEditingId(null);
    setForm({
      ...EMPTY_FORM,
      category: section,
    });
    setModalOpen(true);
  };

  const openEditModal = (c) => {
    setEditingId(c.id);
    setForm({
      name: c.name || '',
      internal_description: c.internal_description || '',
      customer_description: c.customer_description || '',
      code: c.code || '',
      category: c.category || section,
      status: c.status || 'draft',
      is_automatic: Boolean(c.is_automatic),
      priority: c.priority ?? 100,
      discount_type: c.discount_type || 'percentage',
      discount_percentage: c.discount_percentage ?? 0,
      discount_amount_inr: c.discount_amount_paise ? c.discount_amount_paise / 100 : 0,
      max_discount_inr: c.max_discount_paise ? c.max_discount_paise / 100 : '',
      min_order_amount_inr: c.min_order_amount_paise ? c.min_order_amount_paise / 100 : '',
      funding_source: c.funding_source || 'PLATFORM_FUNDED',
      starts_at: toDatetimeLocal(c.starts_at),
      expires_at: toDatetimeLocal(c.expires_at),
      timezone: c.timezone || 'Asia/Kolkata',
      max_total_redemptions: c.max_total_redemptions ?? '',
      max_per_customer: c.max_per_customer ?? '',
      max_per_customer_per_day: c.max_per_customer_per_day ?? '',
      max_eligible_sessions_per_customer: c.max_eligible_sessions_per_customer ?? '',
      customer_eligibility: c.customer_eligibility || 'all',
      applicable_session_types: c.applicable_session_types || [],
      applicable_product_ids: c.applicable_product_ids || [],
      allow_stacking: Boolean(c.allow_stacking),
      allow_stack_with_auto: Boolean(c.allow_stack_with_auto),
      allow_stack_global_and_product: Boolean(c.allow_stack_global_and_product),
    });
    setModalOpen(true);
  };

  const generateCode = () => {
    const prefix = section === 'therapy' ? 'TH' : 'SH';
    const rand = Math.random().toString(36).substring(2, 7).toUpperCase();
    setForm((prev) => ({ ...prev, code: `${prefix}${rand}` }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        internal_description: form.internal_description.trim() || null,
        customer_description: form.customer_description.trim() || null,
        code: form.code.trim().toUpperCase(),
        category: form.category,
        status: form.status,
        is_automatic: form.is_automatic,
        priority: form.priority !== '' ? Number(form.priority) : 100,
        discount_type: form.discount_type,
        discount_percentage: form.discount_type === 'percentage' ? Number(form.discount_percentage) || 0 : 0,
        discount_amount_paise:
          form.discount_type === 'fixed_amount' ? Math.round((Number(form.discount_amount_inr) || 0) * 100) : 0,
        max_discount_paise:
          form.max_discount_inr !== '' ? Math.round(Number(form.max_discount_inr) * 100) : null,
        min_order_amount_paise:
          form.min_order_amount_inr !== '' ? Math.round(Number(form.min_order_amount_inr) * 100) : 0,
        funding_source: 'PLATFORM_FUNDED',
        starts_at: form.starts_at ? new Date(form.starts_at).toISOString() : null,
        expires_at: form.expires_at ? new Date(form.expires_at).toISOString() : null,
        timezone: form.timezone || 'Asia/Kolkata',
        max_total_redemptions:
          form.max_total_redemptions !== '' ? Number(form.max_total_redemptions) : null,
        max_per_customer: form.max_per_customer !== '' ? Number(form.max_per_customer) : null,
        max_per_customer_per_day:
          form.max_per_customer_per_day !== '' ? Number(form.max_per_customer_per_day) : null,
        max_eligible_sessions_per_customer:
          form.max_eligible_sessions_per_customer !== ''
            ? Number(form.max_eligible_sessions_per_customer)
            : null,
        customer_eligibility: form.customer_eligibility,
        allow_stacking: form.allow_stacking,
        allow_stack_with_auto: form.allow_stack_with_auto,
        allow_stack_global_and_product: form.allow_stack_global_and_product,
      };

      const url = editingId ? `/api/admin/discounts/${editingId}` : '/api/admin/discounts';
      const method = editingId ? 'PATCH' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error?.message || 'Failed to save campaign');
      }

      if (showToast) showToast(editingId ? 'Campaign updated.' : 'Campaign created.');
      setModalOpen(false);
      await fetchCampaigns();
    } catch (err) {
      if (showToast) showToast(err.message, true);
    } finally {
      setSaving(false);
    }
  };

  const handleToggleAutoApply = async (campaign) => {
    try {
      const nextVal = !campaign.is_automatic;
      const res = await fetch(`/api/admin/discounts/${campaign.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_automatic: nextVal }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error?.message || 'Failed to update Auto Apply');
      if (showToast) {
        showToast(`Auto Apply ${nextVal ? 'enabled' : 'disabled'} for ${campaign.name}.`);
      }
      await fetchCampaigns();
    } catch (err) {
      if (showToast) showToast(err.message, true);
    }
  };

  const handleStatusAction = async (id, action) => {
    try {
      const res = await fetch(`/api/admin/discounts/${id}/status`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error?.message || 'Status update failed');
      if (showToast) showToast(`Campaign ${action}d successfully.`);
      await fetchCampaigns();
    } catch (err) {
      if (showToast) showToast(err.message, true);
    }
  };

  const openAnalytics = async (id) => {
    setLoadingAnalytics(true);
    setAnalyticsModal({ loading: true });
    try {
      const res = await fetch(`/api/admin/discounts/${id}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error?.message || 'Failed to load analytics');
      setAnalyticsModal(data);
    } catch (err) {
      if (showToast) showToast(err.message, true);
      setAnalyticsModal(null);
    } finally {
      setLoadingAnalytics(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Section Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white border border-[#132A24]/10 rounded-2xl p-5">
        <div>
          <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-[#4E7A66]">
            <Tag className="w-3.5 h-3.5" />
            <span>Discount Codes</span>
          </div>
          <h2 className="font-serif text-xl font-semibold text-[#132A24] mt-1">
            Promotions &amp; Campaign Manager
          </h2>
          <p className="text-xs text-[#132A24]/60 mt-0.5">
            Platform-funded promotions. The ₹99 platform fee is strictly protected and never discounted.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={fetchCampaigns}
            className="px-3 py-2 rounded-xl border border-[#132A24]/15 text-xs font-medium text-[#132A24]/80 hover:bg-[#132A24]/5 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            type="button"
            onClick={openCreateModal}
            className="px-4 py-2 rounded-xl bg-[#132A24] text-white text-xs font-semibold hover:bg-[#1E3F36] inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
          >
            <Plus className="w-4 h-4" />
            New Campaign
          </button>
        </div>
      </div>

      {/* Distinct Therapy vs Self-Help Section Tabs */}
      <div className="flex items-center gap-2 border-b border-[#132A24]/10 pb-3">
        <button
          type="button"
          onClick={() => setSection('therapy')}
          className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
            section === 'therapy'
              ? 'bg-[#132A24] text-white shadow-xs'
              : 'bg-white border border-[#132A24]/10 text-[#132A24]/70 hover:text-[#132A24]'
          }`}
        >
          A. Therapy Discounts
        </button>
        <button
          type="button"
          onClick={() => setSection('self_help')}
          className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
            section === 'self_help'
              ? 'bg-[#132A24] text-white shadow-xs'
              : 'bg-white border border-[#132A24]/10 text-[#132A24]/70 hover:text-[#132A24]'
          }`}
        >
          B. Self-Help Discounts
        </button>
      </div>

      {/* Overview KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { label: 'Total Campaigns', value: activeOverview?.totalCampaigns || 0 },
          { label: 'Active', value: activeOverview?.activeCampaigns || 0, tone: 'text-emerald-700' },
          { label: 'Scheduled', value: activeOverview?.scheduledCampaigns || 0, tone: 'text-sky-700' },
          { label: 'Expired', value: activeOverview?.expiredCampaigns || 0, tone: 'text-rose-700' },
          { label: 'Redemptions', value: activeOverview?.totalRedemptions || 0 },
          {
            label: 'Discount Granted',
            value: formatInrFromPaise(activeOverview?.totalDiscountGrantedPaise || 0),
          },
        ].map((card) => (
          <div
            key={card.label}
            className="bg-white border border-[#132A24]/10 rounded-2xl p-4 space-y-1"
          >
            <div className="text-[11px] font-medium text-[#132A24]/60">{card.label}</div>
            <div className={`text-lg font-serif font-semibold ${card.tone || 'text-[#132A24]'}`}>
              {card.value}
            </div>
          </div>
        ))}
      </div>

      {/* Auto-Apply Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: 'Active Auto-Apply Campaigns', value: autoApplySummary.activeCount, tone: 'text-emerald-700' },
          { label: 'Total Automatic Redemptions', value: autoApplySummary.totalAutoRedemptions },
          { label: 'Remaining Auto Redemptions', value: autoApplySummary.remainingLabel },
          { label: 'Auto Discounts Granted', value: formatInrFromPaise(autoApplySummary.totalAutoGranted) },
        ].map((card) => (
          <div
            key={card.label}
            className="bg-emerald-50/50 border border-emerald-200/80 rounded-2xl p-4 space-y-1"
          >
            <div className="text-[11px] font-medium text-emerald-900/70">{card.label}</div>
            <div className={`text-lg font-serif font-semibold ${card.tone || 'text-[#132A24]'}`}>
              {card.value}
            </div>
          </div>
        ))}
      </div>

      {/* Search, Status Filter, Auto-Apply Filter & Sort */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 bg-white border border-[#132A24]/10 rounded-2xl p-4">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#132A24]/40 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by campaign name or coupon code..."
            className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-[#132A24]/15 focus:outline-hidden focus:ring-1 focus:ring-[#4E7A66]"
          />
        </div>
        <select
          value={autoFilter}
          onChange={(e) => setAutoFilter(e.target.value)}
          className="px-3 py-2 text-xs rounded-xl border border-[#132A24]/15 bg-white"
        >
          <option value="all">Auto Apply: All</option>
          <option value="enabled">Auto Apply: Enabled</option>
          <option value="disabled">Auto Apply: Disabled</option>
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 text-xs rounded-xl border border-[#132A24]/15 bg-white"
        >
          <option value="all">All Statuses</option>
          <option value="active">Active</option>
          <option value="scheduled">Scheduled</option>
          <option value="draft">Draft</option>
          <option value="paused">Paused</option>
          <option value="expired">Expired</option>
          <option value="exhausted">Exhausted</option>
        </select>
        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value)}
          className="px-3 py-2 text-xs rounded-xl border border-[#132A24]/15 bg-white"
        >
          <option value="newest">Sort: Newest</option>
          <option value="redemptions">Sort: Most Redeemed</option>
          <option value="discount_granted">Sort: Highest Discount Granted</option>
        </select>
      </div>

      {/* Campaigns Table */}
      <div className="bg-white border border-[#132A24]/10 rounded-2xl overflow-hidden">
        {loading ? (
          <div className="p-10 text-center text-xs text-[#132A24]/60">Loading campaigns...</div>
        ) : filteredCampaigns.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <Tag className="w-7 h-7 mx-auto text-[#132A24]/25" />
            <p className="text-xs font-medium text-[#132A24]/70">
              No {section === 'therapy' ? 'Therapy' : 'Self-Help'} campaigns match your filters.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#132A24]/10 bg-[#FAFAF8] text-[11px] uppercase tracking-wider text-[#132A24]/60">
                  <th className="py-3 px-4">Campaign / Code</th>
                  <th className="py-3 px-4">Discount</th>
                  <th className="py-3 px-4">Eligibility &amp; Limits</th>
                  <th className="py-3 px-4">Schedule</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Performance</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#132A24]/10">
                {filteredCampaigns.map((c) => {
                  const effStatus = c.effective_status || c.status;
                  const badgeCls = STATUS_BADGES[effStatus] || STATUS_BADGES.draft;
                  return (
                    <tr key={c.id} className="hover:bg-[#FAFAF8]/60">
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-[#132A24]">{c.name}</div>
                        <div className="flex flex-wrap items-center gap-1.5 mt-1">
                          <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded bg-[#132A24]/5 text-[#132A24]">
                            {c.code || 'AUTO'}
                          </span>
                          <span
                            className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${
                              c.is_automatic
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {c.is_automatic ? 'Auto Apply: Enabled' : 'Auto Apply: Disabled'}
                          </span>
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-stone-100 text-stone-600">
                            Priority: {c.priority ?? 100}
                          </span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-[#132A24]">
                          {c.discount_type === 'percentage'
                            ? `${c.discount_percentage}% OFF`
                            : `${formatInrFromPaise(c.discount_amount_paise)} OFF`}
                        </div>
                        {c.max_discount_paise && (
                          <div className="text-[10px] text-[#132A24]/55">
                            Max {formatInrFromPaise(c.max_discount_paise)}
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-[11px] text-[#132A24]/75 space-y-0.5">
                        <div>Scope: {c.customer_eligibility.replace(/_/g, ' ')}</div>
                        <div>
                          Limits: {c.max_total_redemptions ? `${c.max_total_redemptions} total` : '∞ total'} &bull;{' '}
                          {c.max_per_customer ? `${c.max_per_customer}/user` : '∞/user'}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-[11px] text-[#132A24]/70">
                        <div>Start: {c.starts_at ? new Date(c.starts_at).toLocaleDateString() : 'Immediate'}</div>
                        <div>End: {c.expires_at ? new Date(c.expires_at).toLocaleDateString() : 'No expiry'}</div>
                      </td>
                      <td className="py-3.5 px-4">
                        <span className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-semibold uppercase border ${badgeCls}`}>
                          {effStatus}
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-[#132A24]">
                          {c.current_redemptions || 0}
                          {c.max_total_redemptions ? ` / ${c.max_total_redemptions}` : ''} redeemed
                        </div>
                        <div className="text-[10px] text-[#132A24]/60">
                          {c.max_total_redemptions
                            ? `${Math.max(0, Number(c.max_total_redemptions) - Number(c.current_redemptions || 0))} remaining · `
                            : '∞ remaining · '}
                          {formatInrFromPaise(c.total_discount_granted_paise)} granted
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openAnalytics(c.id)}
                            title="Analytics & Redemptions"
                            className="p-1.5 rounded-lg border border-[#132A24]/15 hover:bg-[#132A24]/5 cursor-pointer"
                          >
                            <BarChart3 className="w-3.5 h-3.5 text-[#132A24]" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleAutoApply(c)}
                            title={c.is_automatic ? 'Disable Auto Apply' : 'Enable Auto Apply'}
                            className={`p-1.5 rounded-lg border cursor-pointer ${
                              c.is_automatic
                                ? 'border-emerald-200 bg-emerald-50 hover:bg-emerald-100'
                                : 'border-[#132A24]/15 hover:bg-[#132A24]/5'
                            }`}
                          >
                            <Sparkles className={`w-3.5 h-3.5 ${c.is_automatic ? 'text-emerald-700' : 'text-[#132A24]/60'}`} />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(c)}
                            title="Edit Campaign"
                            className="p-1.5 rounded-lg border border-[#132A24]/15 hover:bg-[#132A24]/5 cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5 text-[#132A24]" />
                          </button>
                          {effStatus === 'active' || effStatus === 'scheduled' ? (
                            <button
                              type="button"
                              onClick={() => handleStatusAction(c.id, 'pause')}
                              title="Pause Campaign"
                              className="p-1.5 rounded-lg border border-amber-200 bg-amber-50 hover:bg-amber-100 cursor-pointer"
                            >
                              <Pause className="w-3.5 h-3.5 text-amber-800" />
                            </button>
                          ) : (
                            effStatus !== 'expired' &&
                            effStatus !== 'exhausted' && (
                              <button
                                type="button"
                                onClick={() =>
                                  handleStatusAction(c.id, effStatus === 'paused' ? 'resume' : 'activate')
                                }
                                title="Activate / Resume Campaign"
                                className="p-1.5 rounded-lg border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 cursor-pointer"
                              >
                                <Play className="w-3.5 h-3.5 text-emerald-800" />
                              </button>
                            )
                          )}
                          <button
                            type="button"
                            onClick={() => handleStatusAction(c.id, 'archive')}
                            title="Archive Campaign"
                            className="p-1.5 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 cursor-pointer"
                          >
                            <Archive className="w-3.5 h-3.5 text-rose-700" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create / Edit Campaign Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl border border-[#132A24]/10">
            <div className="sticky top-0 bg-white px-6 py-4 border-b border-[#132A24]/10 flex items-center justify-between z-10">
              <h3 className="font-serif text-lg font-semibold text-[#132A24]">
                {editingId ? 'Edit Discount Campaign' : 'Create Discount Campaign'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-gray-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-6 space-y-5 text-xs">
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 flex items-start gap-2 text-[11px]">
                <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                <span>
                  <strong>Platform-Funded &amp; ₹99 Fee Protected:</strong> Discounts apply strictly to the therapy session or self-help product price. Therapist earnings and the ₹99 platform fee remain untouched.
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold text-[#132A24]/80 mb-1">Campaign Name *</label>
                  <input
                    required
                    type="text"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="e.g. Welcome Therapy Offer"
                    className="w-full px-3 py-2 rounded-xl border border-[#132A24]/15"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#132A24]/80 mb-1">Category *</label>
                  <select
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#132A24]/15 bg-white"
                  >
                    <option value="therapy">Therapy</option>
                    <option value="self_help">Self-Help</option>
                    <option value="both">Both</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold text-[#132A24]/80 mb-1">Coupon Code *</label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      required={!form.is_automatic}
                      value={form.code}
                      onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
                      placeholder="WELCOME15"
                      className="flex-1 px-3 py-2 rounded-xl border border-[#132A24]/15 font-mono uppercase"
                    />
                    <button
                      type="button"
                      onClick={generateCode}
                      className="px-3 py-2 rounded-xl border border-[#132A24]/15 hover:bg-gray-50 cursor-pointer"
                    >
                      Generate
                    </button>
                  </div>
                </div>
                <div>
                  <label className="block font-semibold text-[#132A24]/80 mb-1">Initial Status</label>
                  <select
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#132A24]/15 bg-white"
                  >
                    <option value="draft">Draft (Inactive)</option>
                    <option value="active">Active</option>
                    <option value="scheduled">Scheduled</option>
                    <option value="paused">Paused</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block font-semibold text-[#132A24]/80 mb-1">Discount Type</label>
                  <select
                    value={form.discount_type}
                    onChange={(e) => setForm({ ...form, discount_type: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#132A24]/15 bg-white"
                  >
                    <option value="percentage">Percentage (%)</option>
                    <option value="fixed_amount">Fixed Amount (₹)</option>
                  </select>
                </div>
                {form.discount_type === 'percentage' ? (
                  <div>
                    <label className="block font-semibold text-[#132A24]/80 mb-1">Percentage (%)</label>
                    <input
                      type="number"
                      min="1"
                      max="100"
                      step="0.5"
                      value={form.discount_percentage}
                      onChange={(e) => setForm({ ...form, discount_percentage: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-[#132A24]/15"
                    />
                  </div>
                ) : (
                  <div>
                    <label className="block font-semibold text-[#132A24]/80 mb-1">Fixed Discount (₹)</label>
                    <input
                      type="number"
                      min="1"
                      value={form.discount_amount_inr}
                      onChange={(e) => setForm({ ...form, discount_amount_inr: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-[#132A24]/15"
                    />
                  </div>
                )}
                <div>
                  <label className="block font-semibold text-[#132A24]/80 mb-1">Max Discount Cap (₹)</label>
                  <input
                    type="number"
                    min="0"
                    value={form.max_discount_inr}
                    onChange={(e) => setForm({ ...form, max_discount_inr: e.target.value })}
                    placeholder="Optional"
                    className="w-full px-3 py-2 rounded-xl border border-[#132A24]/15"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold text-[#132A24]/80 mb-1">Start Date &amp; Time</label>
                  <input
                    type="datetime-local"
                    value={form.starts_at}
                    onChange={(e) => setForm({ ...form, starts_at: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#132A24]/15"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#132A24]/80 mb-1">Expiry Date &amp; Time</label>
                  <input
                    type="datetime-local"
                    value={form.expires_at}
                    onChange={(e) => setForm({ ...form, expires_at: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#132A24]/15"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block font-semibold text-[#132A24]/80 mb-1">Eligibility</label>
                  <select
                    value={form.customer_eligibility}
                    onChange={(e) => setForm({ ...form, customer_eligibility: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#132A24]/15 bg-white"
                  >
                    <option value="all">All Customers</option>
                    <option value="first_n_sessions">First N Sessions</option>
                    <option value="new_customers">New Customers Only</option>
                    <option value="existing_customers">Existing Customers</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-[#132A24]/80 mb-1">Max Total Uses</label>
                  <input
                    type="number"
                    min="1"
                    value={form.max_total_redemptions}
                    onChange={(e) => setForm({ ...form, max_total_redemptions: e.target.value })}
                    placeholder="Unlimited"
                    className="w-full px-3 py-2 rounded-xl border border-[#132A24]/15"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#132A24]/80 mb-1">Max / Customer</label>
                  <input
                    type="number"
                    min="1"
                    value={form.max_per_customer}
                    onChange={(e) => setForm({ ...form, max_per_customer: e.target.value })}
                    placeholder="Unlimited"
                    className="w-full px-3 py-2 rounded-xl border border-[#132A24]/15"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#132A24]/80 mb-1">First N Sessions</label>
                  <input
                    type="number"
                    min="1"
                    value={form.max_eligible_sessions_per_customer}
                    onChange={(e) =>
                      setForm({ ...form, max_eligible_sessions_per_customer: e.target.value })
                    }
                    placeholder="e.g. 3"
                    className="w-full px-3 py-2 rounded-xl border border-[#132A24]/15"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-[#132A24]/80 mb-1">
                  Customer Promotional Message
                </label>
                <input
                  type="text"
                  value={form.customer_description}
                  onChange={(e) => setForm({ ...form, customer_description: e.target.value })}
                  placeholder="e.g. 15% off your first 3 therapy sessions."
                  className="w-full px-3 py-2 rounded-xl border border-[#132A24]/15"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
                <div>
                  <label className="block font-semibold text-[#132A24]/80 mb-1">
                    Campaign Priority (lower = higher precedence on equal savings)
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="9999"
                    value={form.priority}
                    onChange={(e) => setForm({ ...form, priority: e.target.value })}
                    placeholder="100"
                    className="w-full px-3 py-2 rounded-xl border border-[#132A24]/15"
                  />
                </div>
                <div className="flex flex-wrap gap-4 pb-2">
                  <label className="inline-flex items-center gap-2 cursor-pointer font-medium text-[#132A24]">
                    <input
                      type="checkbox"
                      checked={form.is_automatic}
                      onChange={(e) => setForm({ ...form, is_automatic: e.target.checked })}
                    />
                    <span>Automatically Apply This Discount</span>
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.allow_stacking}
                      onChange={(e) => setForm({ ...form, allow_stacking: e.target.checked })}
                    />
                    <span>Allow stacking</span>
                  </label>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-4 border-t border-[#132A24]/10">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-[#132A24]/15 text-[#132A24]/70 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-xl bg-[#132A24] text-white font-semibold hover:bg-[#1E3F36] disabled:opacity-50 cursor-pointer"
                >
                  {saving ? 'Saving...' : editingId ? 'Save Changes' : 'Create Campaign'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Campaign Analytics & Redemptions Modal */}
      {analyticsModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-3xl w-full max-h-[90vh] overflow-y-auto shadow-2xl border border-[#132A24]/10">
            <div className="sticky top-0 bg-white px-6 py-4 border-b border-[#132A24]/10 flex items-center justify-between">
              <h3 className="font-serif text-lg font-semibold text-[#132A24]">
                {analyticsModal.loading ? 'Loading Analytics...' : `${analyticsModal.campaign?.name} (${analyticsModal.campaign?.code || 'AUTO'})`}
              </h3>
              <button
                type="button"
                onClick={() => setAnalyticsModal(null)}
                className="p-1.5 rounded-lg hover:bg-gray-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {!analyticsModal.loading && analyticsModal.summary && (
              <div className="p-6 space-y-6 text-xs">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="p-3 rounded-xl bg-[#FAFAF8] border border-[#132A24]/10">
                    <div className="text-[10px] text-[#132A24]/60">Successful Redemptions</div>
                    <div className="text-base font-bold text-[#132A24]">{analyticsModal.summary.successfulRedemptions}</div>
                  </div>
                  <div className="p-3 rounded-xl bg-[#FAFAF8] border border-[#132A24]/10">
                    <div className="text-[10px] text-[#132A24]/60">Unique Customers</div>
                    <div className="text-base font-bold text-[#132A24]">{analyticsModal.summary.uniqueCustomers}</div>
                  </div>
                  <div className="p-3 rounded-xl bg-[#FAFAF8] border border-[#132A24]/10">
                    <div className="text-[10px] text-[#132A24]/60">Discounts Granted</div>
                    <div className="text-base font-bold text-emerald-700">
                      {formatInrFromPaise(analyticsModal.summary.totalDiscountsGrantedPaise)}
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-[#FAFAF8] border border-[#132A24]/10">
                    <div className="text-[10px] text-[#132A24]/60">Total Collected</div>
                    <div className="text-base font-bold text-[#132A24]">
                      {formatInrFromPaise(analyticsModal.summary.totalCollectedPaise)}
                    </div>
                  </div>
                </div>

                <div>
                  <h4 className="font-semibold text-[#132A24] mb-2">Recent Redemptions</h4>
                  <div className="border border-[#132A24]/10 rounded-xl overflow-hidden">
                    <table className="w-full text-left text-[11px]">
                      <thead className="bg-[#FAFAF8] border-b border-[#132A24]/10">
                        <tr>
                          <th className="py-2 px-3">Date</th>
                          <th className="py-2 px-3">Status</th>
                          <th className="py-2 px-3">Original</th>
                          <th className="py-2 px-3">Discount</th>
                          <th className="py-2 px-3">Platform Fee</th>
                          <th className="py-2 px-3">Collected</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#132A24]/10">
                        {(analyticsModal.redemptions || []).length === 0 ? (
                          <tr>
                            <td colSpan={6} className="py-4 text-center text-[#132A24]/50">
                              No redemptions recorded yet.
                            </td>
                          </tr>
                        ) : (
                          analyticsModal.redemptions.map((r) => (
                            <tr key={r.id}>
                              <td className="py-2 px-3">{new Date(r.reserved_at).toLocaleString()}</td>
                              <td className="py-2 px-3 uppercase font-semibold">{r.redemption_status}</td>
                              <td className="py-2 px-3">{formatInrFromPaise(r.original_eligible_amount_paise)}</td>
                              <td className="py-2 px-3 text-emerald-700">−{formatInrFromPaise(r.discount_amount_paise)}</td>
                              <td className="py-2 px-3">{formatInrFromPaise(r.platform_fee_paise)}</td>
                              <td className="py-2 px-3 font-semibold">{formatInrFromPaise(r.final_payable_paise)}</td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div>
                  <h4 className="font-semibold text-[#132A24] mb-2">Audit Trail</h4>
                  <div className="space-y-1.5 max-h-40 overflow-y-auto">
                    {(analyticsModal.auditLogs || []).map((log) => (
                      <div key={log.id} className="p-2 rounded-lg bg-[#FAFAF8] border border-[#132A24]/10 text-[11px] flex justify-between">
                        <span>
                          <strong className="uppercase">{log.action}</strong> by {log.actor_email || log.actor_id}
                        </span>
                        <span className="text-[#132A24]/50">{new Date(log.created_at).toLocaleString()}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
