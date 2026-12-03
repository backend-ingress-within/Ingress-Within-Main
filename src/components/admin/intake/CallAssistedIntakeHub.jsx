'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { PhoneCall, Plus, Search, Play, Eye, ShieldAlert, CheckCircle2, Clock } from 'lucide-react';
import CallIntakeSharedForm from './CallIntakeSharedForm';
import CareTeamCaseReview from './CareTeamCaseReview';

export default function CallAssistedIntakeHub({
  autoOpenLauncher = false,
  onForwardedToMatching,
  showToast,
}) {
  const [viewMode, setViewMode] = useState('queue'); // 'queue' | 'form' | 'review'
  const [activeCase, setActiveCase] = useState(null);
  const [reviewCaseId, setReviewCaseId] = useState(null);

  const [cases, setCases] = useState([]);
  const [loadingCases, setLoadingCases] = useState(true);
  const [filterPreset, setFilterPreset] = useState('all'); // 'all' | 'in_progress' | 'form_done' | 'urgent' | 'review' | 'cleared'

  // Launcher modal
  const [launcherOpen, setLauncherOpen] = useState(autoOpenLauncher);
  const [clientMode, setClientMode] = useState('existing'); // 'existing' | 'prospective'
  const [clientQuery, setClientQuery] = useState('');
  const [clientResults, setClientResults] = useState([]);
  const [selectedClientId, setSelectedClientId] = useState('');
  const [prospectiveName, setProspectiveName] = useState('');
  const [prospectiveEmail, setProspectiveEmail] = useState('');
  const [prospectivePhone, setProspectivePhone] = useState('');
  const [creating, setCreating] = useState(false);

  const loadCases = useCallback(async () => {
    setLoadingCases(true);
    try {
      const res = await fetch('/api/admin/intake-cases');
      const data = await res.json();
      if (res.ok && data.success) {
        setCases(data.cases || []);
      }
    } catch {
      if (showToast) showToast('Failed to load intake cases.', true);
    } finally {
      setLoadingCases(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadCases();
  }, [loadCases]);

  useEffect(() => {
    if (!launcherOpen || clientMode !== 'existing') return;
    const t = setTimeout(async () => {
      try {
        const res = await fetch(`/api/admin/intake-cases/clients?q=${encodeURIComponent(clientQuery)}`);
        const data = await res.json();
        if (res.ok && data.success) setClientResults(data.clients || []);
      } catch {
        // ignore
      }
    }, 200);
    return () => clearTimeout(t);
  }, [launcherOpen, clientMode, clientQuery]);

  const handleStartCall = async (e) => {
    e.preventDefault();
    if (clientMode === 'existing' && !selectedClientId) {
      if (showToast) showToast('Please select a registered client.', true);
      return;
    }
    setCreating(true);
    try {
      const res = await fetch('/api/admin/intake-cases', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          clientMode === 'existing'
            ? { clientUserId: selectedClientId }
            : {
                prospectiveName: prospectiveName.trim() || null,
                prospectiveEmail: prospectiveEmail.trim() || null,
                prospectivePhone: prospectivePhone.trim() || null,
              }
        ),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error?.message || 'Unable to start intro call');
      setLauncherOpen(false);
      setActiveCase(data.caseRecord);
      setViewMode('form');
    } catch (err) {
      if (showToast) showToast(err.message, true);
    } finally {
      setCreating(false);
    }
  };

  if (viewMode === 'form' && activeCase) {
    return (
      <CallIntakeSharedForm
        initialCase={activeCase}
        fullScreenOverlay
        onExitWithoutFinish={() => {
          setViewMode('queue');
          setActiveCase(null);
          loadCases();
        }}
        onFinished={(saved) => {
          setActiveCase(null);
          setReviewCaseId(saved.id);
          setViewMode('review');
          loadCases();
        }}
      />
    );
  }

  if (viewMode === 'review' && reviewCaseId) {
    return (
      <CareTeamCaseReview
        caseId={reviewCaseId}
        showToast={showToast}
        onBackToQueue={() => {
          setViewMode('queue');
          setReviewCaseId(null);
          loadCases();
        }}
        onResumeForm={(c) => {
          setActiveCase(c);
          setViewMode('form');
        }}
        onForwardedToMatching={(handoff) => {
          setViewMode('queue');
          setReviewCaseId(null);
          if (onForwardedToMatching) onForwardedToMatching(handoff);
        }}
      />
    );
  }

  const filtered = cases.filter((c) => {
    if (filterPreset === 'in_progress') return c.status === 'in_progress';
    if (filterPreset === 'form_done') return c.status === 'form_done';
    if (filterPreset === 'urgent') return c.care_tier === 'urgent';
    if (filterPreset === 'review') return c.care_tier === 'review';
    if (filterPreset === 'cleared') {
      return c.status === 'form_done' && (c.care_tier === 'routine' || c.safety_clearance_status === 'cleared');
    }
    return true;
  });

  return (
    <div className="space-y-4">
      {/* Top Action Bar */}
      <div className="bg-white border border-[#132A24]/10 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="font-serif text-lg font-semibold text-[#132A24]">
            Call-Assisted Matching Intake
          </h3>
          <p className="text-xs text-[#132A24]/65">
            Run an intro call with a shared client-facing form, complete staff-only safety review, and pass to manual matching.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setLauncherOpen(true)}
          className="px-4 py-2.5 rounded-xl bg-[#132A24] hover:bg-[#1E3F36] text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer self-start sm:self-auto"
        >
          <PhoneCall className="w-3.5 h-3.5" />
          New Intro Call
        </button>
      </div>

      {/* Filter Pills */}
      <div className="flex flex-wrap gap-2 text-xs">
        {[
          { key: 'all', label: `All (${cases.length})` },
          { key: 'urgent', label: `Urgent (${cases.filter((c) => c.care_tier === 'urgent').length})` },
          { key: 'review', label: `Review Required (${cases.filter((c) => c.care_tier === 'review').length})` },
          { key: 'in_progress', label: `In Progress (${cases.filter((c) => c.status === 'in_progress').length})` },
          { key: 'form_done', label: `Completed (${cases.filter((c) => c.status === 'form_done').length})` },
          {
            key: 'cleared',
            label: `Cleared for Matching (${cases.filter((c) => c.status === 'form_done' && (c.care_tier === 'routine' || c.safety_clearance_status === 'cleared')).length})`,
          },
        ].map((f) => (
          <button
            key={f.key}
            type="button"
            onClick={() => setFilterPreset(f.key)}
            className={`px-3 py-1.5 rounded-xl font-medium border cursor-pointer ${
              filterPreset === f.key
                ? 'bg-[#132A24] text-white border-[#132A24]'
                : 'bg-white text-[#132A24]/75 border-[#132A24]/15 hover:border-[#132A24]/40'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Cases List */}
      <div className="bg-white border border-[#132A24]/10 rounded-2xl divide-y divide-[#132A24]/10">
        {loadingCases ? (
          <div className="p-8 text-center text-xs text-[#132A24]/60">Loading intake cases...</div>
        ) : filtered.length === 0 ? (
          <div className="p-8 text-center text-xs text-[#132A24]/60">
            No call-assisted intake cases match this filter. Click <strong>New Intro Call</strong> to begin.
          </div>
        ) : (
          filtered.map((c) => {
            const name = c.answers?.b_name || 'Unnamed Prospective Client';
            const tierCls =
              c.care_tier === 'urgent'
                ? 'bg-rose-50 text-rose-800 border-rose-200'
                : c.care_tier === 'review'
                ? 'bg-amber-50 text-amber-800 border-amber-200'
                : 'bg-emerald-50 text-emerald-800 border-emerald-200';
            return (
              <div
                key={c.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#FAF8F5]/60"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full border ${tierCls}`}>
                      {c.care_tier}
                    </span>
                    <span className="font-semibold text-sm text-[#132A24]">{name}</span>
                    <span className="text-[11px] text-[#132A24]/55">
                      {c.status === 'form_done' ? 'Completed' : `In progress (${c.step_name})`}
                    </span>
                  </div>
                  <div className="text-[11px] text-[#132A24]/60">
                    Suggested: <strong>{c.suggested_level}</strong> &bull; Clearance:{' '}
                    <strong>{c.safety_clearance_status}</strong> &bull; Updated{' '}
                    {new Date(c.updated_at).toLocaleString('en-IN')}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {c.status !== 'form_done' && c.client_access_token && (
                    <button
                      type="button"
                      onClick={() => {
                        const url = `${window.location.origin}/intake/${c.client_access_token}`;
                        navigator.clipboard?.writeText(url);
                        if (showToast) showToast('Client self-fill intake link copied.');
                      }}
                      className="px-3 py-1.5 rounded-xl border border-emerald-200 bg-emerald-50 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 cursor-pointer"
                    >
                      Copy Client Link
                    </button>
                  )}
                  {c.status !== 'form_done' && (
                    <button
                      type="button"
                      onClick={() => {
                        setActiveCase(c);
                        setViewMode('form');
                      }}
                      className="px-3 py-1.5 rounded-xl border border-[#132A24]/20 text-xs font-semibold text-[#132A24] hover:bg-stone-50 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Play className="w-3 h-3" /> Resume Call
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setReviewCaseId(c.id);
                      setViewMode('review');
                    }}
                    className="px-3 py-1.5 rounded-xl bg-[#132A24] text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Eye className="w-3 h-3" /> Staff Review
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Launcher Modal: Existing Client vs Prospective Client */}
      {launcherOpen && (
        <div className="fixed inset-0 z-50 bg-[#132A24]/40 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleStartCall}
            className="bg-white border border-[#132A24]/15 rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-xl text-xs"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-serif text-lg font-semibold text-[#132A24]">
                Start Intro Call / Matching Intake
              </h3>
              <button
                type="button"
                onClick={() => setLauncherOpen(false)}
                className="text-stone-400 hover:text-stone-700 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 p-1 bg-stone-100 rounded-xl">
              <button
                type="button"
                onClick={() => setClientMode('existing')}
                className={`py-2 rounded-lg font-semibold cursor-pointer ${
                  clientMode === 'existing' ? 'bg-white text-[#132A24] shadow-2xs' : 'text-stone-500'
                }`}
              >
                Existing Registered Client
              </button>
              <button
                type="button"
                onClick={() => setClientMode('prospective')}
                className={`py-2 rounded-lg font-semibold cursor-pointer ${
                  clientMode === 'prospective' ? 'bg-white text-[#132A24] shadow-2xs' : 'text-stone-500'
                }`}
              >
                New Prospective Client
              </button>
            </div>

            {clientMode === 'existing' ? (
              <div className="space-y-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={clientQuery}
                    onChange={(e) => setClientQuery(e.target.value)}
                    placeholder="Search client by email or phone..."
                    className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#132A24]/20"
                  />
                </div>
                <div className="max-h-48 overflow-y-auto border border-stone-200 rounded-xl divide-y divide-stone-100">
                  {clientResults.length === 0 ? (
                    <div className="p-3 text-center text-stone-400">No matching registered clients found.</div>
                  ) : (
                    clientResults.map((u) => (
                      <label
                        key={u.id}
                        className={`flex items-center gap-2.5 p-2.5 cursor-pointer hover:bg-stone-50 ${
                          selectedClientId === u.id ? 'bg-emerald-50/70' : ''
                        }`}
                      >
                        <input
                          type="radio"
                          name="selectedClient"
                          checked={selectedClientId === u.id}
                          onChange={() => setSelectedClientId(u.id)}
                        />
                        <div className="min-w-0">
                          <div className="font-semibold text-[#132A24] truncate">
                            {u.full_name || u.email || u.phone_number || 'Client'}
                          </div>
                          <div className="text-[11px] text-stone-500 truncate">
                            {u.email || '—'} &bull; {u.phone_number || '—'}
                          </div>
                        </div>
                      </label>
                    ))
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-stone-500">
                  Creates a prospective intake case without creating an unverified user account. You can link it to a
                  verified account later.
                </p>
                <input
                  type="text"
                  value={prospectiveName}
                  onChange={(e) => setProspectiveName(e.target.value)}
                  placeholder="Prospective client name (optional)"
                  className="w-full px-3 py-2 rounded-xl border border-[#132A24]/20"
                />
                <input
                  type="email"
                  value={prospectiveEmail}
                  onChange={(e) => setProspectiveEmail(e.target.value)}
                  placeholder="Email (optional)"
                  className="w-full px-3 py-2 rounded-xl border border-[#132A24]/20"
                />
                <input
                  type="tel"
                  value={prospectivePhone}
                  onChange={(e) => setProspectivePhone(e.target.value)}
                  placeholder="Phone (optional)"
                  className="w-full px-3 py-2 rounded-xl border border-[#132A24]/20"
                />
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setLauncherOpen(false)}
                className="px-4 py-2 rounded-xl border border-stone-200 text-stone-600 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={creating}
                className="px-4 py-2 rounded-xl bg-[#132A24] text-white font-semibold cursor-pointer disabled:opacity-50"
              >
                {creating ? 'Starting Call...' : 'Start Shared-Screen Form'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
