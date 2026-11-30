'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  ArrowLeft,
  ShieldAlert,
  ShieldCheck,
  CheckCircle2,
  ClipboardList,
  Loader2,
  Send,
  History,
  UserCheck,
} from 'lucide-react';
import {
  CONCERN_OPTIONS,
  LANGUAGE_LABELS,
  BUDGET_LABELS,
} from '../../../lib/intake/intakeQuestionHelpers';

const CARE_LEVELS = [
  { value: 'mild', label: 'Mild' },
  { value: 'moderate', label: 'Moderate' },
  { value: 'high', label: 'High' },
  { value: 'review', label: 'Clinical review' },
  { value: 'urgent', label: 'Urgent' },
];

export default function CareTeamCaseReview({
  caseId,
  onBackToQueue,
  onResumeForm,
  onForwardedToMatching,
  showToast,
}) {
  const [loading, setLoading] = useState(true);
  const [detail, setDetail] = useState(null);

  // Staff-only call notes
  const [callDate, setCallDate] = useState('');
  const [finalLevel, setFinalLevel] = useState('');
  const [levelNote, setLevelNote] = useState('');
  const [remarks, setRemarks] = useState('');
  const [savingNotes, setSavingNotes] = useState(false);

  // Safety clearance
  const [clearanceNote, setClearanceNote] = useState('');
  const [savingClearance, setSavingClearance] = useState(false);

  // Matching suggestions
  const [suggestions, setSuggestions] = useState(null);
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);
  const [forwarding, setForwarding] = useState(false);

  const loadDetail = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/intake-cases/${caseId}`);
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error?.message || 'Failed to load case');
      }
      setDetail(data);
      const n = data.notes || {};
      setCallDate(n.call_date || new Date().toISOString().slice(0, 10));
      setFinalLevel(n.final_level || data.caseRecord?.derived?.level || '');
      setLevelNote(n.level_note || '');
      setRemarks(n.remarks || '');
    } catch (err) {
      if (showToast) showToast(err.message, true);
    } finally {
      setLoading(false);
    }
  }, [caseId, showToast]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  if (loading || !detail) {
    return (
      <div className="bg-white border border-[#132A24]/10 rounded-2xl p-10 text-center text-xs text-[#132A24]/60">
        Loading staff-only case review...
      </div>
    );
  }

  const { caseRecord, snapshot, auditTrail } = detail;
  const answers = caseRecord.answers || {};
  const derived = caseRecord.derived || {};
  const isUrgent = caseRecord.care_tier === 'urgent';
  const isReview = caseRecord.care_tier === 'review';
  const needsClearance =
    (isUrgent || isReview) && caseRecord.safety_clearance_status !== 'cleared';

  const concernLabels = (Array.isArray(answers.concerns) ? answers.concerns : []).map(
    (c) => CONCERN_OPTIONS.find((o) => o.value === c)?.label || c
  );
  const langLabels = (Array.isArray(answers.langs) ? answers.langs : []).map(
    (l) => LANGUAGE_LABELS[l] || l
  );

  const handleSaveNotes = async () => {
    if (finalLevel && finalLevel !== derived.level && !levelNote.trim()) {
      if (showToast) {
        showToast('Please provide a reason when overriding the suggested care level.', true);
      }
      return;
    }
    setSavingNotes(true);
    try {
      const res = await fetch(`/api/admin/intake-cases/${caseId}/notes`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          callDate: callDate || null,
          finalLevel: finalLevel || null,
          levelNote: levelNote.trim() || null,
          remarks: remarks.trim() || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error?.message || 'Failed to save call notes');
      if (showToast) showToast('Staff-only call notes saved.');
      await loadDetail();
    } catch (err) {
      if (showToast) showToast(err.message, true);
    } finally {
      setSavingNotes(false);
    }
  };

  const handleClearance = async (decision) => {
    if (!clearanceNote.trim()) {
      if (showToast) showToast('Clinical review note is required.', true);
      return;
    }
    setSavingClearance(true);
    try {
      const res = await fetch(`/api/admin/intake-cases/${caseId}/clearance`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ decision, note: clearanceNote.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error?.message || 'Failed to record safety decision');
      if (showToast) showToast(`Safety status recorded as ${decision}.`);
      setClearanceNote('');
      await loadDetail();
    } catch (err) {
      if (showToast) showToast(err.message, true);
    } finally {
      setSavingClearance(false);
    }
  };

  const handleLoadSuggestions = async () => {
    setLoadingSuggestions(true);
    try {
      const res = await fetch(`/api/admin/intake-cases/${caseId}/matching`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error?.message || 'Unable to fetch therapist suggestions');
      setSuggestions(data.suggestions || []);
    } catch (err) {
      if (showToast) showToast(err.message, true);
    } finally {
      setLoadingSuggestions(false);
    }
  };

  const handleForwardToMatching = async () => {
    setForwarding(true);
    try {
      const res = await fetch(`/api/admin/intake-cases/${caseId}/matching`, {
        method: 'POST',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error?.message || 'Unable to forward to manual matching');
      if (showToast) showToast('Case queued in Manual Therapist Matching.');
      if (onForwardedToMatching) onForwardedToMatching(data);
    } catch (err) {
      if (showToast) showToast(err.message, true);
    } finally {
      setForwarding(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="bg-white border border-[#132A24]/10 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <button
            type="button"
            onClick={onBackToQueue}
            className="text-xs text-[#2D5A46] hover:underline inline-flex items-center gap-1 mb-1 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Intake Cases
          </button>
          <h2 className="font-serif text-xl font-semibold text-[#132A24]">
            Staff-Only Case Review &bull; {answers.b_name || 'Prospective Client'}
          </h2>
          <p className="text-xs text-[#132A24]/60">
            Case ID: <span className="font-mono">{caseRecord.id}</span> &bull; Status:{' '}
            <strong>{caseRecord.status}</strong> &bull; Consent:{' '}
            {caseRecord.consent?.adult && caseRecord.consent?.truthful ? 'Verified' : 'Incomplete'}
            {caseRecord.consent?.research ? ' (Research Opt-in)' : ' (Research Opt-out)'}
          </p>
        </div>
        {caseRecord.status !== 'form_done' && onResumeForm && (
          <button
            type="button"
            onClick={() => onResumeForm(caseRecord)}
            className="px-4 py-2 rounded-xl border border-[#132A24]/20 text-xs font-semibold text-[#132A24] hover:bg-stone-50 cursor-pointer"
          >
            Resume Call Form
          </button>
        )}
      </div>

      {/* Safety Triage Banner */}
      <div
        className={`rounded-2xl p-5 border space-y-2 ${
          isUrgent
            ? 'bg-rose-50 border-rose-300 text-rose-950'
            : isReview
            ? 'bg-amber-50 border-amber-300 text-amber-950'
            : 'bg-emerald-50 border-emerald-200 text-emerald-950'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="font-semibold text-sm flex items-center gap-2">
            {isUrgent || isReview ? <ShieldAlert className="w-4 h-4" /> : <ShieldCheck className="w-4 h-4" />}
            Safety Triage: {String(caseRecord.care_tier || 'routine').toUpperCase()} &bull; Suggested Level:{' '}
            {derived.levelText || derived.level}
          </div>
          <span className="text-xs px-2.5 py-0.5 rounded-full bg-white/80 font-semibold border border-current/20">
            Clearance: {caseRecord.safety_clearance_status}
          </span>
        </div>

        {Array.isArray(derived.reasons) && derived.reasons.length > 0 && (
          <ul className="list-disc pl-5 text-xs space-y-0.5">
            {derived.reasons.map((r, i) => (
              <li key={i}>{r}</li>
            ))}
          </ul>
        )}

        {needsClearance && (
          <div className="pt-3 border-t border-current/15 space-y-2">
            <p className="text-xs font-medium">
              {isUrgent
                ? 'URGENT CASE: Contact client immediately and follow clinical escalation protocol before any matching.'
                : 'REVIEW REQUIRED: Clinical coordinator must explicitly clear this case before therapist matching.'}
            </p>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={clearanceNote}
                onChange={(e) => setClearanceNote(e.target.value)}
                placeholder="Document safety outreach / clinical review decision..."
                className="flex-1 px-3 py-2 text-xs rounded-xl border border-current/25 bg-white text-[#132A24]"
              />
              <button
                type="button"
                disabled={savingClearance}
                onClick={() => handleClearance('cleared')}
                className="px-4 py-2 rounded-xl bg-[#132A24] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                {savingClearance ? 'Saving...' : 'Clear for Matching'}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Clinical & Practical Snapshot Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white border border-[#132A24]/10 rounded-2xl p-5 space-y-3 text-xs">
          <h3 className="font-serif text-base font-semibold text-[#132A24]">Clinical &amp; Safety Snapshot</h3>
          <div className="grid grid-cols-2 gap-2">
            <div className="p-3 rounded-xl bg-stone-50">
              <div className="text-stone-500">PHQ-9 Score</div>
              <div className="font-semibold text-[#132A24] mt-0.5">
                {derived.phq9 != null ? `${derived.phq9}/27 (${derived.phq9Band})` : `Partial (${derived.phqAnswered || 0}/9)`}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-stone-50">
              <div className="text-stone-500">GAD-7 Score</div>
              <div className="font-semibold text-[#132A24] mt-0.5">
                {derived.gad7 != null ? `${derived.gad7}/21 (${derived.gad7Band})` : `Partial (${derived.gadAnswered || 0}/7)`}
              </div>
            </div>
          </div>
          <div className="divide-y divide-stone-100">
            {(snapshot?.rows || []).map((row, idx) => (
              <div key={idx} className="py-2 flex justify-between gap-4">
                <span className="text-stone-500">{row.k}</span>
                <span className="font-medium text-[#132A24] text-right">{row.v}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Client Details & Practical Preferences + Staff Call Notes */}
        <div className="space-y-4">
          <div className="bg-white border border-[#132A24]/10 rounded-2xl p-5 space-y-2 text-xs">
            <h3 className="font-serif text-base font-semibold text-[#132A24]">Client &amp; Practical Preferences</h3>
            <div className="grid grid-cols-2 gap-y-1.5 gap-x-4">
              <div><span className="text-stone-500">Email:</span> {answers.b_email || '—'}</div>
              <div><span className="text-stone-500">Phone:</span> {answers.b_phone || '—'}</div>
              <div><span className="text-stone-500">City:</span> {answers.b_city || '—'}</div>
              <div><span className="text-stone-500">Budget:</span> {BUDGET_LABELS[answers.budget] || '—'}</div>
              <div className="col-span-2"><span className="text-stone-500">Languages:</span> {langLabels.join(', ') || '—'}</div>
              <div className="col-span-2"><span className="text-stone-500">Concerns:</span> {concernLabels.join(', ') || '—'}</div>
              <div className="col-span-2">
                <span className="text-stone-500">Availability:</span>{' '}
                {[(answers.t_days || []).join('/'), (answers.t_band || []).join('/')].filter(Boolean).join(' · ') || '—'}
              </div>
            </div>
          </div>

          {/* Staff-only Call Notes */}
          <div className="bg-white border border-[#132A24]/10 rounded-2xl p-5 space-y-3 text-xs">
            <h3 className="font-serif text-base font-semibold text-[#132A24]">Staff-Only Call Notes</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-medium text-stone-600 mb-1">Call Date</label>
                <input
                  type="date"
                  value={callDate}
                  onChange={(e) => setCallDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#132A24]/20"
                />
              </div>
              <div>
                <label className="block font-medium text-stone-600 mb-1">Final Care Level</label>
                <select
                  value={finalLevel}
                  onChange={(e) => setFinalLevel(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#132A24]/20 bg-white"
                >
                  <option value="">Select level...</option>
                  {CARE_LEVELS.map((l) => (
                    <option key={l.value} value={l.value}>
                      {l.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            {finalLevel && finalLevel !== derived.level && (
              <div>
                <label className="block font-medium text-amber-800 mb-1">
                  Reason for overriding suggested level ({derived.level}) *
                </label>
                <input
                  type="text"
                  value={levelNote}
                  onChange={(e) => setLevelNote(e.target.value)}
                  placeholder="Required clinical rationale..."
                  className="w-full px-3 py-2 rounded-xl border border-amber-300 bg-amber-50/40"
                />
              </div>
            )}
            <div>
              <label className="block font-medium text-stone-600 mb-1">Call Remarks (Staff-Only)</label>
              <textarea
                rows={3}
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder="Observations from the intro call..."
                className="w-full px-3 py-2 rounded-xl border border-[#132A24]/20"
              />
            </div>
            <button
              type="button"
              disabled={savingNotes}
              onClick={handleSaveNotes}
              className="px-4 py-2 rounded-xl bg-[#132A24] text-white font-semibold cursor-pointer disabled:opacity-50"
            >
              {savingNotes ? 'Saving Notes...' : 'Save Call Notes'}
            </button>
          </div>
        </div>
      </div>

      {/* Matching Engine Suggestions & Handoff */}
      <div className="bg-white border border-[#132A24]/10 rounded-2xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-serif text-base font-semibold text-[#132A24]">
              Therapist Matching Integration
            </h3>
            <p className="text-xs text-stone-500">
              Uses verified therapist profiles and approved matching criteria. No therapist is auto-assigned or notified
              until you confirm in Manual Matching.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={needsClearance || loadingSuggestions || caseRecord.status !== 'form_done'}
              onClick={handleLoadSuggestions}
              className="px-4 py-2 rounded-xl border border-[#132A24]/20 text-xs font-semibold text-[#132A24] hover:bg-stone-50 cursor-pointer disabled:opacity-50"
            >
              {loadingSuggestions ? 'Scoring Roster...' : 'Preview Suggested Therapists'}
            </button>
            <button
              type="button"
              disabled={needsClearance || forwarding || caseRecord.status !== 'form_done'}
              onClick={handleForwardToMatching}
              className="px-4 py-2 rounded-xl bg-[#2D5A46] hover:bg-[#132A24] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {forwarding ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
              Proceed to Manual Therapist Matching
            </button>
          </div>
        </div>

        {Array.isArray(suggestions) && (
          <div className="space-y-2 text-xs">
            {suggestions.length === 0 ? (
              <p className="text-stone-500">No automatic candidates met all hard filters; proceed to manual matching.</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {suggestions.map((s) => (
                  <div key={s.therapistId} className="p-3 rounded-xl border border-stone-200 bg-stone-50/70 space-y-1">
                    <div className="flex items-center justify-between font-semibold text-[#132A24]">
                      <span className="flex items-center gap-1.5">
                        <UserCheck className="w-3.5 h-3.5 text-emerald-700" />
                        {s.name}
                      </span>
                      <span className="text-emerald-800">{Math.round(s.score)}% fit</span>
                    </div>
                    <div className="text-stone-600">
                      {s.credentials} &bull; ₹{s.fee}/session &bull; {(s.languages || []).join(', ')}
                    </div>
                    <div className="text-[11px] text-stone-500">
                      Modalities: {(s.modalities || []).join(', ') || 'General'}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Expandable Full Answers & Audit Trail */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <details className="bg-white border border-[#132A24]/10 rounded-2xl p-4 text-xs">
          <summary className="font-semibold text-[#132A24] cursor-pointer flex items-center gap-2">
            <ClipboardList className="w-4 h-4" /> All Submitted Answers ({Object.keys(answers).length})
          </summary>
          <div className="mt-3 divide-y divide-stone-100 max-h-72 overflow-y-auto">
            {Object.entries(answers).map(([k, v]) => (
              <div key={k} className="py-1.5 flex justify-between gap-3">
                <span className="font-mono text-stone-500">{k}</span>
                <span className="text-[#132A24] text-right">{Array.isArray(v) ? v.join(', ') : String(v)}</span>
              </div>
            ))}
          </div>
        </details>

        <details className="bg-white border border-[#132A24]/10 rounded-2xl p-4 text-xs">
          <summary className="font-semibold text-[#132A24] cursor-pointer flex items-center gap-2">
            <History className="w-4 h-4" /> Case Audit Trail ({(auditTrail || []).length})
          </summary>
          <div className="mt-3 divide-y divide-stone-100 max-h-72 overflow-y-auto">
            {(auditTrail || []).map((a) => (
              <div key={a.id} className="py-1.5 flex justify-between gap-2">
                <span className="font-medium text-[#132A24]">{a.action}</span>
                <span className="text-stone-500">
                  {a.actor_email || a.actor_id} &bull; {new Date(a.created_at).toLocaleString('en-IN')}
                </span>
              </div>
            ))}
          </div>
        </details>
      </div>
    </div>
  );
}
