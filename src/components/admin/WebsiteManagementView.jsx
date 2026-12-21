'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  FileEdit,
  Globe,
  History,
  Plus,
  RefreshCw,
  Save,
  Search,
  Sparkles,
  Star,
  Trash2,
  Upload,
  XCircle,
} from 'lucide-react';
import V3TherapistProfileModal from '../v3/V3TherapistProfileModal';

const PUBLICATION_BADGES = {
  published: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  pending_review: 'bg-amber-100 text-amber-800 border-amber-200',
  draft: 'bg-slate-100 text-slate-700 border-slate-200',
  unpublished: 'bg-rose-100 text-rose-800 border-rose-200',
  archived: 'bg-stone-200 text-stone-600 border-stone-300',
};

function buildPreviewDtoFromDraft(record, draft) {
  const quals = (draft.qualifications || [])
    .filter((q) => q?.title?.trim())
    .map((q) => ({
      title: q.title.trim(),
      institution: q.institution?.trim() || undefined,
      registrationNumber:
        q.show_registration_publicly && q.registration_number?.trim()
          ? q.registration_number.trim()
          : undefined,
    }));

  const fee =
    draft.showPricing !== false
      ? Number(draft.publicSessionFee) > 0
        ? Number(draft.publicSessionFee)
        : record?.authoritativeFee || null
      : null;

  return {
    id: record.therapistAccountId,
    displayName: draft.displayName || record.displayName,
    designation: draft.designation || '',
    gender: draft.gender || '',
    shortIntro: draft.shortIntro || '',
    professionalBio: draft.professionalBio || '',
    photoUrl: draft.resolvedPhotoUrl || record.resolvedPhotoUrl || null,
    qualifications: quals,
    approachDescription: draft.approachDescription || '',
    therapeuticApproaches: draft.therapeuticApproaches || [],
    specialisations: draft.specialisations || [],
    languages: draft.languages || [],
    yearsExperience:
      draft.yearsExperience !== '' && draft.yearsExperience !== null
        ? Number(draft.yearsExperience)
        : null,
    professionalHighlights: (draft.professionalHighlights || []).filter((h) => h?.trim()),
    completedSessionsCount:
      draft.showSessionCount !== false && record.completedSessionsCount > 0
        ? record.completedSessionsCount
        : null,
    publicSessionFee: fee,
    isFeatured: Boolean(draft.isFeatured),
    displayOrder: Number(draft.displayOrder) || 100,
    fitUrl: `/therapy?therapistId=${encodeURIComponent(record.therapistAccountId)}`,
  };
}

export default function WebsiteManagementView() {
  const [therapists, setTherapists] = useState([]);
  const [modules, setModules] = useState([]);
  const [taxonomy, setTaxonomy] = useState({ concerns: [], languages: [], approaches: [] });
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState(null);
  const [toastMsg, setToastMsg] = useState(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const [selectedRecord, setSelectedRecord] = useState(null);
  const [draft, setDraft] = useState(null);
  const [isDirty, setIsDirty] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [auditLogs, setAuditLogs] = useState([]);
  const [previewDto, setPreviewDto] = useState(null);

  const showToast = (msg) => {
    setToastMsg(msg);
    window.setTimeout(() => setToastMsg(null), 4500);
  };

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/admin/website-management/therapists', { cache: 'no-store' });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data?.error?.message || 'Failed to load Website Management.');
      }
      setTherapists(data.therapists || []);
      setModules(data.modules || []);
      setTaxonomy(data.taxonomy || { concerns: [], languages: [], approaches: [] });
    } catch (err) {
      setErrorMsg(err?.message || 'Unable to load Website Management data.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openEditor = async (record) => {
    if (isDirty && !window.confirm('You have unsaved changes. Discard them and switch therapist?')) {
      return;
    }
    setSelectedRecord(record);
    setDraft({
      displayName: record.displayName || '',
      designation: record.designation || '',
      gender: record.gender || '',
      shortIntro: record.shortIntro || '',
      professionalBio: record.professionalBio || '',
      profileImagePath: record.profileImagePath || null,
      resolvedPhotoUrl: record.resolvedPhotoUrl || null,
      qualifications: (record.qualifications || []).length
        ? record.qualifications.map((q) => ({ ...q }))
        : [{ title: '', institution: '', registration_number: '', show_registration_publicly: false }],
      approachDescription: record.approachDescription || '',
      therapeuticApproaches: [...(record.therapeuticApproaches || [])],
      specialisations: [...(record.specialisations || [])],
      languages: [...(record.languages || [])],
      yearsExperience: record.yearsExperience ?? '',
      professionalHighlights: [...(record.professionalHighlights || [])],
      showSessionCount: record.showSessionCount !== false,
      showPricing: record.showPricing !== false,
      publicSessionFee: record.publicSessionFee ?? '',
      isFeatured: Boolean(record.isFeatured),
      displayOrder: record.displayOrder ?? 100,
    });
    setIsDirty(false);

    try {
      const res = await fetch(
        `/api/admin/website-management/therapists/${record.therapistAccountId}`,
        { cache: 'no-store' }
      );
      const data = await res.json();
      if (res.ok && data.success) {
        setAuditLogs(data.auditLogs || []);
      }
    } catch {
      setAuditLogs([]);
    }
  };

  const updateDraftField = (key, val) => {
    setDraft((prev) => ({ ...prev, [key]: val }));
    setIsDirty(true);
  };

  const toggleArrayValue = (key, val) => {
    setDraft((prev) => {
      const curr = prev[key] || [];
      const next = curr.includes(val) ? curr.filter((x) => x !== val) : [...curr, val];
      return { ...prev, [key]: next };
    });
    setIsDirty(true);
  };

  const handlePhotoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !selectedRecord) return;
    setIsUploading(true);
    setErrorMsg(null);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('therapistId', selectedRecord.therapistAccountId);
      const res = await fetch('/api/admin/website-management/upload', {
        method: 'POST',
        body: fd,
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data?.error?.message || 'Image upload failed.');
      }
      setDraft((prev) => ({
        ...prev,
        profileImagePath: data.path,
        resolvedPhotoUrl: data.resolvedUrl,
      }));
      setIsDirty(true);
      showToast('Profile photo uploaded. Save draft to persist.');
    } catch (err) {
      setErrorMsg(err?.message || 'Upload failed.');
    } finally {
      setIsUploading(false);
    }
  };

  const handleSaveDraft = async () => {
    if (!selectedRecord || !draft) return null;
    setIsSaving(true);
    setErrorMsg(null);
    try {
      const res = await fetch(
        `/api/admin/website-management/therapists/${selectedRecord.therapistAccountId}`,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...draft,
            yearsExperience: draft.yearsExperience === '' ? null : Number(draft.yearsExperience),
            publicSessionFee: draft.publicSessionFee === '' ? null : Number(draft.publicSessionFee),
            displayOrder: Number(draft.displayOrder) || 100,
          }),
        }
      );
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data?.error?.message || 'Failed to save draft.');
      }
      setSelectedRecord(data.therapist);
      setTherapists((prev) =>
        prev.map((t) =>
          t.therapistAccountId === data.therapist.therapistAccountId ? data.therapist : t
        )
      );
      setIsDirty(false);
      showToast(`Saved V3 profile draft for ${data.therapist.displayName}.`);
      return data.therapist;
    } catch (err) {
      setErrorMsg(err?.message || 'Save failed.');
      return null;
    } finally {
      setIsSaving(false);
    }
  };

  const handleStatusChange = async (record, targetStatus, extra = {}) => {
    if (
      ['published', 'unpublished', 'archived'].includes(targetStatus) &&
      !window.confirm(
        `Are you sure you want to change "${record.displayName}" V3 profile status to "${targetStatus}"?`
      )
    ) {
      return;
    }
    setIsSaving(true);
    setErrorMsg(null);
    try {
      if (selectedRecord?.therapistAccountId === record.therapistAccountId && isDirty) {
        const saved = await handleSaveDraft();
        if (!saved) {
          setIsSaving(false);
          return;
        }
      }

      const res = await fetch(
        `/api/admin/website-management/therapists/${record.therapistAccountId}/publish`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            publicationStatus: targetStatus,
            ...extra,
          }),
        }
      );
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data?.error?.message || 'Status update failed.');
      }

      setTherapists((prev) =>
        prev.map((t) =>
          t.therapistAccountId === data.therapist.therapistAccountId ? data.therapist : t
        )
      );
      if (selectedRecord?.therapistAccountId === data.therapist.therapistAccountId) {
        setSelectedRecord(data.therapist);
      }
      showToast(`Updated "${data.therapist.displayName}" to ${targetStatus}.`);
    } catch (err) {
      setErrorMsg(err?.message || 'Status update failed.');
    } finally {
      setIsSaving(false);
    }
  };

  const filteredTherapists = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return therapists.filter((t) => {
      if (statusFilter !== 'all' && t.publicationStatus !== statusFilter) return false;
      if (q) {
        const hay = `${t.displayName} ${t.designation} ${(t.specialisations || []).join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [therapists, searchQuery, statusFilter]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white border border-[#132A24]/10 rounded-2xl p-5 shadow-xs">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#795663]">
            <Globe className="w-4 h-4" />
            V3 Public Website CMS
          </div>
          <h2 className="text-xl font-serif text-[#132A24] mt-1">Website Management</h2>
          <p className="text-xs text-[#132A24]/65 mt-0.5">
            Manage V3 public therapist profiles, visibility, featured ordering, and future website modules without affecting the live root site.
          </p>
        </div>
        <button
          type="button"
          onClick={loadData}
          disabled={isLoading}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-[#132A24]/15 bg-[#FAF9F5] text-xs font-medium text-[#132A24] hover:bg-[#132A24]/5"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {toastMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-medium flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          {toastMsg}
        </div>
      )}

      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 text-xs font-medium flex items-center gap-2">
          <XCircle className="w-4 h-4 shrink-0" />
          {errorMsg}
        </div>
      )}

      {/* Overview Module Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        {modules.map((mod) => {
          const isActive = mod.status === 'active';
          return (
            <div
              key={mod.key}
              className={`rounded-2xl border p-4 transition-all ${
                isActive
                  ? 'bg-[#FAF9F5] border-[#795663]/40 shadow-xs'
                  : 'bg-white/60 border-[#132A24]/10 opacity-75'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <span className="text-xs font-semibold text-[#132A24]">{mod.title}</span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wide ${
                    isActive
                      ? 'bg-[#795663] text-white'
                      : 'bg-stone-100 text-stone-500'
                  }`}
                >
                  {isActive ? 'Active' : 'Coming Soon'}
                </span>
              </div>
              <p className="text-[11px] text-[#132A24]/65 leading-relaxed">{mod.description}</p>
            </div>
          );
        })}
      </div>

      {/* Main Split: Therapist List or Editor */}
      {!selectedRecord ? (
        <div className="bg-white border border-[#132A24]/10 rounded-2xl overflow-hidden shadow-xs">
          <div className="p-4 border-b border-[#132A24]/10 bg-[#FAF9F5] flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-sm">
              <Search className="w-4 h-4 text-[#132A24]/40 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search therapists, designations, specialisations..."
                className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-[#132A24]/15 bg-white focus:outline-none focus:ring-2 focus:ring-[#795663]/30"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {['all', 'published', 'draft', 'pending_review', 'unpublished', 'archived'].map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium capitalize ${
                    statusFilter === st
                      ? 'bg-[#132A24] text-white'
                      : 'bg-white border border-[#132A24]/10 text-[#132A24]/70 hover:bg-[#132A24]/5'
                  }`}
                >
                  {st.replace('_', ' ')}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#FAF9F5] text-[#132A24]/60 uppercase text-[10px] tracking-wider border-b border-[#132A24]/10">
                <tr>
                  <th className="py-3 px-4">Therapist</th>
                  <th className="py-3 px-4">Qualification</th>
                  <th className="py-3 px-4">Verification</th>
                  <th className="py-3 px-4">V3 Public Status</th>
                  <th className="py-3 px-4">Featured</th>
                  <th className="py-3 px-4">Updated</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#132A24]/10">
                {isLoading ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-[#132A24]/50">
                      Loading therapist profiles...
                    </td>
                  </tr>
                ) : filteredTherapists.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-[#132A24]/50">
                      No therapists match the current filter.
                    </td>
                  </tr>
                ) : (
                  filteredTherapists.map((t) => (
                    <tr key={t.therapistAccountId} className="hover:bg-[#FAF9F5]/60">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-xl bg-[#BFCAD7]/40 overflow-hidden shrink-0 flex items-center justify-center text-[#795663] font-semibold">
                            {t.resolvedPhotoUrl ? (
                              <img
                                src={t.resolvedPhotoUrl}
                                alt={t.displayName}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              t.displayName?.charAt(0) || 'T'
                            )}
                          </div>
                          <div>
                            <div className="font-semibold text-[#132A24]">{t.displayName}</div>
                            <div className="text-[11px] text-[#132A24]/60">{t.designation || '—'}</div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-[#132A24]/80">
                        {t.qualifications?.[0]?.title || 'Not set'}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium ${
                            t.isEligibleForPublicListing
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : 'bg-amber-50 text-amber-800 border border-amber-200'
                          }`}
                          title={t.eligibilityReasons?.join(' ')}
                        >
                          {t.isEligibleForPublicListing ? 'Verified & Active' : t.verificationStatus}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-medium border capitalize ${
                            PUBLICATION_BADGES[t.publicationStatus] || PUBLICATION_BADGES.draft
                          }`}
                        >
                          {t.publicationStatus.replace('_', ' ')}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        {t.isFeatured ? (
                          <span className="inline-flex items-center gap-1 text-amber-700 font-medium">
                            <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" />
                            #{t.displayOrder}
                          </span>
                        ) : (
                          <span className="text-[#132A24]/40">—</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-[#132A24]/60">
                        {t.updatedAt ? new Date(t.updatedAt).toLocaleDateString('en-IN') : '—'}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditor(t)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#132A24] text-white hover:bg-[#132A24]/90"
                          >
                            <FileEdit className="w-3 h-3" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setPreviewDto(buildPreviewDtoFromDraft(t, t))
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#132A24]/15 bg-white hover:bg-[#132A24]/5"
                          >
                            <Eye className="w-3 h-3" />
                            Preview
                          </button>
                          {t.publicationStatus === 'published' ? (
                            <button
                              type="button"
                              onClick={() => handleStatusChange(t, 'unpublished')}
                              className="px-2.5 py-1.5 rounded-lg border border-rose-200 text-rose-700 bg-rose-50 hover:bg-rose-100"
                            >
                              Unpublish
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleStatusChange(t, 'published')}
                              className="px-2.5 py-1.5 rounded-lg border border-emerald-200 text-emerald-700 bg-emerald-50 hover:bg-emerald-100"
                            >
                              Publish
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Editor Top Bar */}
          <div className="bg-white border border-[#132A24]/10 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 shadow-xs">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  if (isDirty && !window.confirm('Discard unsaved edits?')) return;
                  setSelectedRecord(null);
                  setDraft(null);
                  setIsDirty(false);
                }}
                className="px-3 py-1.5 rounded-xl border border-[#132A24]/15 text-xs font-medium hover:bg-[#132A24]/5"
              >
                &larr; Back to list
              </button>
              <div>
                <div className="text-sm font-semibold text-[#132A24]">
                  Editing V3 Profile: {selectedRecord.displayName}
                </div>
                <div className="text-[11px] text-[#132A24]/60">
                  Verification: <strong>{selectedRecord.verificationStatus}</strong> · Public status:{' '}
                  <strong className="capitalize">{selectedRecord.publicationStatus.replace('_', ' ')}</strong>
                  {isDirty && <span className="ml-2 text-amber-700 font-semibold">• Unsaved changes</span>}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setPreviewDto(buildPreviewDtoFromDraft(selectedRecord, draft))}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#132A24]/15 bg-white text-xs font-medium hover:bg-[#132A24]/5"
              >
                <Eye className="w-3.5 h-3.5" />
                Preview Public Modal
              </button>
              <button
                type="button"
                onClick={handleSaveDraft}
                disabled={isSaving}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#132A24] text-white text-xs font-medium hover:bg-[#132A24]/90 disabled:opacity-50"
              >
                <Save className="w-3.5 h-3.5" />
                {isSaving ? 'Saving...' : 'Save Draft'}
              </button>
              {selectedRecord.publicationStatus === 'published' ? (
                <button
                  type="button"
                  onClick={() => handleStatusChange(selectedRecord, 'unpublished')}
                  disabled={isSaving}
                  className="px-3.5 py-2 rounded-xl bg-rose-600 text-white text-xs font-medium hover:bg-rose-700"
                >
                  Unpublish
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => handleStatusChange(selectedRecord, 'published')}
                  disabled={isSaving}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#4E7A66] text-white text-xs font-medium hover:bg-[#4E7A66]/90"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Publish to V3
                </button>
              )}
            </div>
          </div>

          {!selectedRecord.isEligibleForPublicListing && (
            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs">
              <strong>Note on Verification:</strong> This therapist cannot be published to `/v3/therapists` until platform eligibility is complete:{' '}
              {selectedRecord.eligibilityReasons?.join(' ')}
            </div>
          )}

          {/* 8-Section Form */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className="lg:col-span-2 space-y-5">
              {/* Section 1: Basic Information */}
              <div className="bg-white border border-[#132A24]/10 rounded-2xl p-5 space-y-4">
                <h3 className="text-sm font-semibold text-[#132A24]">1. Basic Information</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="block text-xs">
                    <span className="font-medium text-[#132A24]/80">Public Display Name *</span>
                    <input
                      type="text"
                      value={draft.displayName}
                      onChange={(e) => updateDraftField('displayName', e.target.value)}
                      className="mt-1 w-full px-3 py-2 rounded-xl border border-[#132A24]/15 text-xs"
                    />
                  </label>
                  <label className="block text-xs">
                    <span className="font-medium text-[#132A24]/80">Professional Designation</span>
                    <input
                      type="text"
                      value={draft.designation}
                      onChange={(e) => updateDraftField('designation', e.target.value)}
                      placeholder="e.g. Counselling Psychologist"
                      className="mt-1 w-full px-3 py-2 rounded-xl border border-[#132A24]/15 text-xs"
                    />
                  </label>
                  <label className="block text-xs">
                    <span className="font-medium text-[#132A24]/80">Gender (for V3 filter)</span>
                    <select
                      value={draft.gender}
                      onChange={(e) => updateDraftField('gender', e.target.value)}
                      className="mt-1 w-full px-3 py-2 rounded-xl border border-[#132A24]/15 text-xs bg-white"
                    >
                      <option value="">Not specified</option>
                      <option value="Woman">Woman</option>
                      <option value="Man">Man</option>
                      <option value="Non-binary">Non-binary</option>
                    </select>
                  </label>
                  <div className="text-xs">
                    <span className="font-medium text-[#132A24]/80 block">Profile Photograph</span>
                    <div className="mt-1 flex items-center gap-3">
                      {draft.resolvedPhotoUrl && (
                        <img
                          src={draft.resolvedPhotoUrl}
                          alt="Preview"
                          className="w-10 h-10 rounded-lg object-cover border border-[#132A24]/10"
                        />
                      )}
                      <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#132A24]/15 bg-[#FAF9F5] cursor-pointer hover:bg-[#132A24]/5">
                        <Upload className="w-3.5 h-3.5" />
                        {isUploading ? 'Uploading...' : 'Upload Photo'}
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          onChange={handlePhotoUpload}
                          className="hidden"
                        />
                      </label>
                    </div>
                  </div>
                </div>
                <label className="block text-xs">
                  <span className="font-medium text-[#132A24]/80">Short Introduction</span>
                  <input
                    type="text"
                    value={draft.shortIntro}
                    onChange={(e) => updateDraftField('shortIntro', e.target.value)}
                    placeholder="One concise sentence shown at the top of the profile"
                    className="mt-1 w-full px-3 py-2 rounded-xl border border-[#132A24]/15 text-xs"
                  />
                </label>
              </div>

              {/* Section 2: Qualifications & Registration */}
              <div className="bg-white border border-[#132A24]/10 rounded-2xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-[#132A24]">2. Qualifications & Registration</h3>
                  <button
                    type="button"
                    onClick={() =>
                      updateDraftField('qualifications', [
                        ...draft.qualifications,
                        { title: '', institution: '', registration_number: '', show_registration_publicly: false },
                      ])
                    }
                    className="inline-flex items-center gap-1 text-xs text-[#795663] font-medium"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add qualification
                  </button>
                </div>
                {draft.qualifications.map((q, idx) => (
                  <div key={idx} className="p-3 rounded-xl bg-[#FAF9F5] border border-[#132A24]/10 space-y-2.5">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <input
                        type="text"
                        placeholder="Qualification title"
                        value={q.title || ''}
                        onChange={(e) => {
                          const next = [...draft.qualifications];
                          next[idx] = { ...next[idx], title: e.target.value };
                          updateDraftField('qualifications', next);
                        }}
                        className="px-2.5 py-1.5 rounded-lg border border-[#132A24]/15 bg-white text-xs"
                      />
                      <input
                        type="text"
                        placeholder="Institution (optional)"
                        value={q.institution || ''}
                        onChange={(e) => {
                          const next = [...draft.qualifications];
                          next[idx] = { ...next[idx], institution: e.target.value };
                          updateDraftField('qualifications', next);
                        }}
                        className="px-2.5 py-1.5 rounded-lg border border-[#132A24]/15 bg-white text-xs"
                      />
                      <input
                        type="text"
                        placeholder="Registration no. (optional)"
                        value={q.registration_number || ''}
                        onChange={(e) => {
                          const next = [...draft.qualifications];
                          next[idx] = { ...next[idx], registration_number: e.target.value };
                          updateDraftField('qualifications', next);
                        }}
                        className="px-2.5 py-1.5 rounded-lg border border-[#132A24]/15 bg-white text-xs"
                      />
                    </div>
                    <div className="flex items-center justify-between text-[11px]">
                      <label className="inline-flex items-center gap-2 text-[#132A24]/80">
                        <input
                          type="checkbox"
                          checked={Boolean(q.show_registration_publicly)}
                          onChange={(e) => {
                            const next = [...draft.qualifications];
                            next[idx] = { ...next[idx], show_registration_publicly: e.target.checked };
                            updateDraftField('qualifications', next);
                          }}
                        />
                        Approved to show registration number publicly
                      </label>
                      {draft.qualifications.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            updateDraftField(
                              'qualifications',
                              draft.qualifications.filter((_, i) => i !== idx)
                            )
                          }
                          className="text-rose-600 inline-flex items-center gap-1"
                        >
                          <Trash2 className="w-3 h-3" /> Remove
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {/* Section 3: Professional Approach & Bio */}
              <div className="bg-white border border-[#132A24]/10 rounded-2xl p-5 space-y-4">
                <h3 className="text-sm font-semibold text-[#132A24]">3. Professional Approach & Biography</h3>
                <div>
                  <span className="text-xs font-medium text-[#132A24]/80 block mb-2">Therapeutic Approaches</span>
                  <div className="flex flex-wrap gap-2">
                    {taxonomy.approaches.map((app) => {
                      const active = draft.therapeuticApproaches.includes(app);
                      return (
                        <button
                          key={app}
                          type="button"
                          onClick={() => toggleArrayValue('therapeuticApproaches', app)}
                          className={`px-3 py-1 rounded-full text-xs border ${
                            active
                              ? 'bg-[#795663] text-white border-[#795663]'
                              : 'bg-[#FAF9F5] text-[#132A24] border-[#132A24]/15'
                          }`}
                        >
                          {app}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <label className="block text-xs">
                  <span className="font-medium text-[#132A24]/80">Approach Description</span>
                  <textarea
                    rows={3}
                    value={draft.approachDescription}
                    onChange={(e) => updateDraftField('approachDescription', e.target.value)}
                    className="mt-1 w-full px-3 py-2 rounded-xl border border-[#132A24]/15 text-xs"
                  />
                </label>
                <label className="block text-xs">
                  <span className="font-medium text-[#132A24]/80">Longer Professional Introduction / Biography</span>
                  <textarea
                    rows={5}
                    value={draft.professionalBio}
                    onChange={(e) => updateDraftField('professionalBio', e.target.value)}
                    className="mt-1 w-full px-3 py-2 rounded-xl border border-[#132A24]/15 text-xs"
                  />
                </label>
              </div>

              {/* Section 4 & 5: Specialisations & Languages */}
              <div className="bg-white border border-[#132A24]/10 rounded-2xl p-5 space-y-4">
                <h3 className="text-sm font-semibold text-[#132A24]">4. Specialisations & 5. Languages</h3>
                <div>
                  <span className="text-xs font-medium text-[#132A24]/80 block mb-2">
                    Areas of Specialisation (Platform Concern Taxonomy)
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {taxonomy.concerns.map((spec) => {
                      const active = draft.specialisations.includes(spec);
                      return (
                        <button
                          key={spec}
                          type="button"
                          onClick={() => toggleArrayValue('specialisations', spec)}
                          className={`px-3 py-1 rounded-full text-xs border ${
                            active
                              ? 'bg-[#132A24] text-white border-[#132A24]'
                              : 'bg-[#FAF9F5] text-[#132A24] border-[#132A24]/15'
                          }`}
                        >
                          {spec}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <span className="text-xs font-medium text-[#132A24]/80 block mb-2">Languages</span>
                  <div className="flex flex-wrap gap-2">
                    {taxonomy.languages.map((lang) => {
                      const active = draft.languages.includes(lang);
                      return (
                        <button
                          key={lang}
                          type="button"
                          onClick={() => toggleArrayValue('languages', lang)}
                          className={`px-3 py-1 rounded-full text-xs border ${
                            active
                              ? 'bg-[#4E7A66] text-white border-[#4E7A66]'
                              : 'bg-[#FAF9F5] text-[#132A24] border-[#132A24]/15'
                          }`}
                        >
                          {lang}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>

            {/* Right Sidebar: Sections 6, 7, 8 + Audit */}
            <div className="space-y-5">
              {/* Section 6: Experience & Highlights */}
              <div className="bg-white border border-[#132A24]/10 rounded-2xl p-5 space-y-3">
                <h3 className="text-sm font-semibold text-[#132A24]">6. Experience & Stats</h3>
                <label className="block text-xs">
                  <span className="font-medium text-[#132A24]/80">Years of Experience</span>
                  <input
                    type="number"
                    min={0}
                    value={draft.yearsExperience}
                    onChange={(e) => updateDraftField('yearsExperience', e.target.value)}
                    className="mt-1 w-full px-3 py-2 rounded-xl border border-[#132A24]/15 text-xs"
                  />
                </label>
                <div className="p-3 rounded-xl bg-[#FAF9F5] border border-[#132A24]/10 text-xs">
                  <div className="text-[#132A24]/70">Authoritative Completed Sessions:</div>
                  <div className="text-base font-semibold text-[#132A24] mt-0.5">
                    {selectedRecord.completedSessionsCount}
                  </div>
                  <label className="inline-flex items-center gap-2 mt-2 text-[11px]">
                    <input
                      type="checkbox"
                      checked={Boolean(draft.showSessionCount)}
                      onChange={(e) => updateDraftField('showSessionCount', e.target.checked)}
                    />
                    Display completed session count publicly
                  </label>
                </div>
              </div>

              {/* Section 7: Pricing */}
              <div className="bg-white border border-[#132A24]/10 rounded-2xl p-5 space-y-3">
                <h3 className="text-sm font-semibold text-[#132A24]">7. Public Pricing</h3>
                <div className="text-xs text-[#132A24]/70">
                  Authoritative session fee:{' '}
                  <strong>
                    {selectedRecord.authoritativeFee
                      ? `₹${selectedRecord.authoritativeFee}`
                      : 'Not configured'}
                  </strong>
                </div>
                <label className="block text-xs">
                  <span className="font-medium text-[#132A24]/80">Optional Public Fee Override (₹)</span>
                  <input
                    type="number"
                    min={0}
                    placeholder="Leave blank to use authoritative fee"
                    value={draft.publicSessionFee}
                    onChange={(e) => updateDraftField('publicSessionFee', e.target.value)}
                    className="mt-1 w-full px-3 py-2 rounded-xl border border-[#132A24]/15 text-xs"
                  />
                </label>
                <label className="inline-flex items-center gap-2 text-xs">
                  <input
                    type="checkbox"
                    checked={Boolean(draft.showPricing)}
                    onChange={(e) => updateDraftField('showPricing', e.target.checked)}
                  />
                  Show session fee in public profile
                </label>
              </div>

              {/* Section 8: Display Settings */}
              <div className="bg-white border border-[#132A24]/10 rounded-2xl p-5 space-y-3">
                <h3 className="text-sm font-semibold text-[#132A24]">8. Display Settings</h3>
                <label className="inline-flex items-center gap-2 text-xs font-medium">
                  <input
                    type="checkbox"
                    checked={Boolean(draft.isFeatured)}
                    onChange={(e) => updateDraftField('isFeatured', e.target.checked)}
                  />
                  Feature therapist at top of V3 listing
                </label>
                <label className="block text-xs">
                  <span className="font-medium text-[#132A24]/80">Display Order (lower appears first)</span>
                  <input
                    type="number"
                    value={draft.displayOrder}
                    onChange={(e) => updateDraftField('displayOrder', e.target.value)}
                    className="mt-1 w-full px-3 py-2 rounded-xl border border-[#132A24]/15 text-xs"
                  />
                </label>
              </div>

              {/* Audit Trail */}
              <div className="bg-white border border-[#132A24]/10 rounded-2xl p-5 space-y-3">
                <h3 className="text-sm font-semibold text-[#132A24] flex items-center gap-1.5">
                  <History className="w-4 h-4 text-[#795663]" />
                  Recent Audit Trail
                </h3>
                {auditLogs.length === 0 ? (
                  <p className="text-xs text-[#132A24]/50">No V3 profile audit events yet.</p>
                ) : (
                  <ul className="space-y-2 max-h-56 overflow-y-auto text-[11px]">
                    {auditLogs.map((log) => (
                      <li key={log.id} className="p-2 rounded-lg bg-[#FAF9F5] border border-[#132A24]/10">
                        <div className="font-medium text-[#132A24]">{log.action}</div>
                        <div className="text-[#132A24]/55">
                          {new Date(log.created_at).toLocaleString('en-IN')}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Exact Shared Public Profile Modal Preview */}
      <V3TherapistProfileModal
        therapist={previewDto}
        onClose={() => setPreviewDto(null)}
        isPreview={true}
      />
    </div>
  );
}
