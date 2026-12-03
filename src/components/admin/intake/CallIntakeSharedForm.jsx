'use client';

import React, { useState, useMemo } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, PhoneCall, ShieldCheck, Loader2 } from 'lucide-react';
import {
  INTAKE_CONSENTS,
  STEP_ORDER,
  getSectionItemsForStep,
  pruneHiddenAnswers,
  validateStep,
  computeIntakeDerived,
} from '../../../lib/intake/intakeQuestionHelpers';

/**
 * Client-Facing Shared-Screen Intake Form
 * =======================================
 * Designed to be shared during an introductory phone/video call.
 * Strictly excludes all staff-only remarks, internal safety triage labels,
 * PHQ-9/GAD-7 scores, and care-team notes.
 */
export default function CallIntakeSharedForm({
  initialCase,
  saveEndpoint,
  fullScreenOverlay = false,
  isClientSelfFill = false,
  onFinished,
  onExitWithoutFinish,
}) {
  const startStepName =
    initialCase?.step_name && STEP_ORDER.includes(initialCase.step_name)
      ? initialCase.step_name
      : STEP_ORDER[Math.min(initialCase?.step || 0, STEP_ORDER.length - 1)];

  const [stepIdx, setStepIdx] = useState(Math.max(0, STEP_ORDER.indexOf(startStepName)));
  const [consent, setConsent] = useState({
    adult: Boolean(initialCase?.consent?.adult),
    truthful: Boolean(initialCase?.consent?.truthful),
    research: Boolean(initialCase?.consent?.research),
  });
  const [answers, setAnswers] = useState(() => ({ ...(initialCase?.answers || {}) }));
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(null);

  const stepName = STEP_ORDER[stepIdx];
  const lastIdx = STEP_ORDER.length - 1;
  const totalSections = lastIdx - 1; // 14 sections (1..14)

  const section = useMemo(() => {
    if (stepName === 'welcome' || stepName === 'done') return null;
    return getSectionItemsForStep(stepName, answers);
  }, [stepName, answers]);

  const stepValidation = useMemo(
    () => validateStep(stepName, answers, consent),
    [stepName, answers, consent]
  );

  // Client-facing helpline support banner only (no staff-only labels or scores)
  const clientSafetySupport = useMemo(() => {
    if (stepName !== 'triage' && stepName !== 'phq' && stepName !== 'done') return null;
    const derived = computeIntakeDerived(answers);
    if (stepName === 'phq' && Number(answers.phq9 || 0) >= 1) {
      return {
        urgent: false,
        title: 'Thank you for answering honestly',
        body: 'Our care team will review your responses personally before suggesting therapists. If you feel unsafe right now, please call Tele-MANAS on 14416 (free, 24/7) or emergency services on 112.',
      };
    }
    if ((stepName === 'triage' || stepName === 'done') && derived.tier === 'urgent') {
      return {
        urgent: true,
        title: 'Please reach out for support now',
        body:
          'What you are feeling matters, and you do not have to handle it alone. Please call Tele-MANAS on 14416 (free, 24/7) or emergency services on 112.' +
          (derived.abuse ? ' If someone is hurting or threatening you, the Women Helpline is 181.' : ''),
      };
    }
    if ((stepName === 'triage' || stepName === 'done') && derived.tier === 'review') {
      return {
        urgent: false,
        title: 'Thank you for telling us',
        body:
          'Our care team will look at your responses personally before suggesting therapists. If things get worse, please call Tele-MANAS on 14416 (free, 24/7) or 112.' +
          (derived.abuse ? ' If someone is hurting or threatening you, the Women Helpline is 181.' : ''),
      };
    }
    return null;
  }, [stepName, answers]);

  const updateAnswer = (item, nextVal) => {
    setAnswers((prev) => {
      const updated = { ...prev, [item.id]: nextVal };
      return pruneHiddenAnswers(updated);
    });
  };

  const toggleMultiOption = (item, val) => {
    const cur = Array.isArray(answers[item.id]) ? answers[item.id] : [];
    const exists = cur.includes(val);
    if (exists) {
      updateAnswer(
        item,
        cur.filter((x) => x !== val)
      );
      return;
    }
    if (item.exclusive && val === item.exclusive) {
      updateAnswer(item, [val]);
      return;
    }
    const rest = item.exclusive ? cur.filter((x) => x !== item.exclusive) : cur;
    if (item.max && rest.length >= item.max) return;
    updateAnswer(item, [...rest, val]);
  };

  const toggleSingleOption = (item, val) => {
    const cur = answers[item.id] || '';
    updateAnswer(item, cur === val ? '' : val);
  };

  const persistProgress = async (nextIdx, statusOverride) => {
    const nextStepName = STEP_ORDER[nextIdx];
    const pruned = pruneHiddenAnswers(answers);
    const endpoint = saveEndpoint || `/api/admin/intake-cases/${initialCase.id}`;
    const res = await fetch(endpoint, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        status: statusOverride || (nextStepName === 'done' ? 'form_done' : 'in_progress'),
        step: nextIdx,
        stepName: nextStepName,
        consent,
        answers: pruned,
      }),
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.error?.message || 'Unable to save answers.');
    }
    return data.caseRecord;
  };

  const handleContinue = async () => {
    if (!stepValidation.ok || saving) return;
    const nextIdx = Math.min(lastIdx, stepIdx + 1);
    setSaving(true);
    setSaveError(null);
    try {
      // Autosave from step 2 onward and on reaching completion
      if (nextIdx >= 2) {
        const saved = await persistProgress(nextIdx);
        if (nextIdx === lastIdx && onFinished) {
          // Stay on 'done' screen briefly or let user click Finish
        }
        void saved;
      }
      setStepIdx(nextIdx);
      if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setSaveError(err?.message || 'Failed to save progress. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleFinish = async () => {
    setSaving(true);
    setSaveError(null);
    try {
      const saved = await persistProgress(lastIdx, 'form_done');
      if (onFinished) onFinished(saved);
    } catch (err) {
      setSaveError(err?.message || 'Unable to complete intake. Please retry.');
    } finally {
      setSaving(false);
    }
  };

  const handleBack = () => {
    if (stepIdx <= 0 || saving) return;
    setStepIdx(stepIdx - 1);
    if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const wrapperClass = fullScreenOverlay
    ? 'fixed inset-0 z-50 bg-[#FAF8F5] text-[#132A24] overflow-y-auto flex flex-col'
    : 'min-h-[80vh] bg-[#FAF8F5] text-[#132A24] rounded-2xl border border-[#132A24]/10 flex flex-col';

  return (
    <div className={wrapperClass}>
      {/* Shared-Screen Header (Clean, client-safe) */}
      <div className="sticky top-0 z-10 bg-[#FAF8F5]/95 backdrop-blur-xs border-b border-[#132A24]/10 px-4 sm:px-6 py-4 rounded-t-2xl">
        <div className="max-w-2xl mx-auto space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="font-serif text-sm font-semibold text-[#132A24]">
              Ingress Within &bull; Matching Intake
            </span>
            {onExitWithoutFinish && (
              <button
                type="button"
                onClick={onExitWithoutFinish}
                className="text-xs text-[#132A24]/60 hover:text-[#132A24] underline cursor-pointer"
              >
                Save &amp; Exit Call
              </button>
            )}
          </div>

          {stepIdx >= 1 && stepIdx <= totalSections && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs text-[#132A24]/65">
                <span>
                  Section {stepIdx} of {totalSections}
                </span>
                {stepName !== 'basic' && stepName !== 'triage' && (
                  <span>Skip anything you like</span>
                )}
              </div>
              <div className="flex gap-1">
                {Array.from({ length: totalSections }).map((_, i) => (
                  <div
                    key={i}
                    className={`h-1.5 flex-1 rounded-full transition-colors ${
                      i + 1 <= stepIdx ? 'bg-[#132A24]' : 'bg-[#132A24]/15'
                    }`}
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 px-4 sm:px-6 py-6 sm:py-8">
        <div className="max-w-2xl mx-auto space-y-6">
          {/* WELCOME & CONSENT */}
          {stepName === 'welcome' && (
            <div className="space-y-5">
              <div>
                <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-[#132A24]">
                  Let’s find a therapist who fits you
                </h1>
                <p className="text-sm text-[#132A24]/75 mt-2 leading-relaxed">
                  There are no right or wrong answers. Apart from the basic details and the first two safety questions,
                  you can skip any question. The more you tell us, the better we can match you.
                </p>
              </div>

              <div className="bg-white border border-[#132A24]/10 rounded-2xl p-5 space-y-2 text-sm">
                <div className="font-semibold text-[#132A24]">Thank you for taking this step</div>
                <p className="text-[#132A24]/70 leading-relaxed">
                  We know this form is long, and some questions are not easy to answer. Every answer helps us find
                  the therapist who is best for you and your care. Take your time.
                </p>
              </div>

              <div className="bg-white border border-[#132A24]/10 rounded-2xl p-5 space-y-2 text-sm">
                <div className="font-semibold text-[#132A24]">How we use your answers</div>
                <p className="text-[#132A24]/70 leading-relaxed">
                  To suggest therapists for you and to look after your safety. If you agree below, we may also use your
                  answers, without your name, to improve Ingress Within and for research.
                </p>
              </div>

              <div className="bg-white border border-[#132A24]/15 rounded-2xl p-5 space-y-3">
                <div>
                  <div className="font-semibold text-sm text-[#132A24]">Before we begin</div>
                  <p className="text-xs text-[#132A24]/60">
                    Please confirm the client’s explicit consent during the call before continuing.
                  </p>
                </div>
                <div className="space-y-3">
                  {INTAKE_CONSENTS.map((c) => (
                    <label key={c.id} className="flex items-start gap-3 text-sm cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(consent[c.key])}
                        onChange={(e) =>
                          setConsent((prev) => ({ ...prev, [c.key]: e.target.checked }))
                        }
                        className="mt-1 w-4 h-4 accent-[#132A24] rounded"
                      />
                      <span>
                        {c.text}{' '}
                        <span className="text-xs text-[#132A24]/55">
                          ({c.required ? 'required' : 'optional'})
                        </span>
                      </span>
                    </label>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* SECTION QUESTIONS */}
          {section && (
            <div className="space-y-6">
              <div>
                <h1 className="font-serif text-2xl font-semibold text-[#132A24]">
                  <span className="text-[#2D5A46] mr-2">{stepIdx}.</span>
                  {section.title}
                </h1>
                <p className="text-sm text-[#132A24]/70 mt-1 leading-relaxed">{section.intro}</p>
              </div>

              <div className="space-y-6">
                {section.items.map((item) => {
                  const val = answers[item.id];
                  return (
                    <div
                      key={item.id}
                      className="bg-white border border-[#132A24]/10 rounded-2xl p-4 sm:p-5 space-y-3"
                    >
                      <div>
                        <div className="text-sm sm:text-base font-semibold text-[#132A24]">{item.q}</div>
                        {item.hint && <p className="text-xs text-[#132A24]/60 mt-1">{item.hint}</p>}
                      </div>

                      {item.layout === 'line' && (
                        <input
                          type={item.inputType || 'text'}
                          value={val || ''}
                          onChange={(e) => updateAnswer(item, e.target.value)}
                          placeholder={item.placeholder || ''}
                          className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#132A24]/20 bg-white focus:outline-hidden focus:ring-2 focus:ring-[#2D5A46]"
                        />
                      )}

                      {item.layout === 'text' && (
                        <textarea
                          rows={3}
                          value={val || ''}
                          onChange={(e) => updateAnswer(item, e.target.value)}
                          placeholder={item.placeholder || ''}
                          className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#132A24]/20 bg-white focus:outline-hidden focus:ring-2 focus:ring-[#2D5A46]"
                        />
                      )}

                      {item.layout === 'wrap' && (
                        <div className="flex flex-wrap gap-2">
                          {(item.opts || []).map(([optVal, optLabel]) => {
                            const selected = item.multi
                              ? Array.isArray(val) && val.includes(optVal)
                              : val === optVal;
                            return (
                              <button
                                key={optVal}
                                type="button"
                                onClick={() =>
                                  item.multi
                                    ? toggleMultiOption(item, optVal)
                                    : toggleSingleOption(item, optVal)
                                }
                                className={`px-3.5 py-2 rounded-full text-xs sm:text-sm font-medium border transition-colors cursor-pointer ${
                                  selected
                                    ? 'bg-[#132A24] text-white border-[#132A24]'
                                    : 'bg-white text-[#132A24] border-[#132A24]/20 hover:border-[#132A24]/50'
                                }`}
                              >
                                {optLabel}
                              </button>
                            );
                          })}
                        </div>
                      )}

                      {item.layout === 'stack' && (
                        <div className="flex flex-col gap-2">
                          {(item.opts || []).map(([optVal, optLabel]) => {
                            const selected = val === optVal;
                            return (
                              <button
                                key={optVal}
                                type="button"
                                onClick={() => toggleSingleOption(item, optVal)}
                                className={`w-full text-left px-4 py-3 rounded-xl text-xs sm:text-sm font-medium border transition-colors cursor-pointer ${
                                  selected
                                    ? 'bg-[#132A24] text-white border-[#132A24]'
                                    : 'bg-white text-[#132A24] border-[#132A24]/20 hover:border-[#132A24]/50'
                                }`}
                              >
                                {optLabel}
                              </button>
                            );
                          })}
                        </div>
                      )}

                      {item.layout === 'grid' && (
                        <div
                          className={`grid gap-2 ${
                            item.cols === 6
                              ? 'grid-cols-4 sm:grid-cols-6'
                              : item.cols === 4
                              ? 'grid-cols-2 sm:grid-cols-4'
                              : item.cols === 3
                              ? 'grid-cols-1 sm:grid-cols-3'
                              : 'grid-cols-1 sm:grid-cols-2'
                          }`}
                        >
                          {(item.opts || []).map(([optVal, optLabel]) => {
                            if (String(optVal).startsWith('h:')) {
                              return (
                                <div
                                  key={optVal}
                                  className="col-span-full text-xs font-semibold uppercase tracking-wider text-[#132A24]/55 pt-2"
                                >
                                  {optLabel}
                                </div>
                              );
                            }
                            const selected = item.multi
                              ? Array.isArray(val) && val.includes(optVal)
                              : val === optVal;
                            return (
                              <button
                                key={optVal}
                                type="button"
                                onClick={() =>
                                  item.multi
                                    ? toggleMultiOption(item, optVal)
                                    : toggleSingleOption(item, optVal)
                                }
                                className={`px-3 py-2.5 rounded-xl text-xs sm:text-sm font-medium border text-center transition-colors cursor-pointer ${
                                  selected
                                    ? 'bg-[#132A24] text-white border-[#132A24]'
                                    : 'bg-white text-[#132A24] border-[#132A24]/20 hover:border-[#132A24]/50'
                                }`}
                              >
                                {optLabel}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {clientSafetySupport && (
                <div
                  role="status"
                  className={`rounded-2xl p-4 border text-sm space-y-1 ${
                    clientSafetySupport.urgent
                      ? 'bg-rose-50 border-rose-300 text-rose-950'
                      : 'bg-amber-50 border-amber-300 text-amber-950'
                  }`}
                >
                  <div className="font-semibold flex items-center gap-2">
                    <PhoneCall className="w-4 h-4" />
                    {clientSafetySupport.title}
                  </div>
                  <p className="text-xs leading-relaxed">{clientSafetySupport.body}</p>
                </div>
              )}
            </div>
          )}

          {/* COMPLETION SCREEN */}
          {stepName === 'done' && (
            <div className="space-y-5">
              <div className="bg-white border border-[#132A24]/10 rounded-2xl p-6 space-y-3">
                <div className="w-10 h-10 rounded-full bg-emerald-50 text-emerald-700 flex items-center justify-center">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
                <h1 className="font-serif text-2xl font-semibold text-[#132A24]">
                  Thank you. That’s enough to start.
                </h1>
                <p className="text-sm text-[#132A24]/75">
                  You have shared a lot, and that takes effort. Our care team will now review your preferences to
                  suggest therapists who fit you.
                </p>
              </div>

              {clientSafetySupport && (
                <div
                  role="status"
                  className={`rounded-2xl p-4 border text-sm space-y-1 ${
                    clientSafetySupport.urgent
                      ? 'bg-rose-50 border-rose-300 text-rose-950'
                      : 'bg-amber-50 border-amber-300 text-amber-950'
                  }`}
                >
                  <div className="font-semibold flex items-center gap-2">
                    <PhoneCall className="w-4 h-4" />
                    {clientSafetySupport.title}
                  </div>
                  <p className="text-xs leading-relaxed">{clientSafetySupport.body}</p>
                </div>
              )}

              {!isClientSelfFill && (
                <div className="bg-emerald-50/70 border border-emerald-200 rounded-2xl p-4 text-xs text-emerald-950 flex items-start gap-2.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                  <span>
                    Click <strong>Complete Call &amp; Open Staff Review</strong> below after ending screen-sharing to
                    record call notes and proceed to manual therapist matching.
                  </span>
                </div>
              )}
            </div>
          )}

          {saveError && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800">
              {saveError}
            </div>
          )}
        </div>
      </div>

      {/* Sticky Footer Navigation */}
      <div className="sticky bottom-0 z-10 bg-[#FAF8F5]/95 backdrop-blur-xs border-t border-[#132A24]/10 px-4 sm:px-6 py-4 rounded-b-2xl">
        <div className="max-w-2xl mx-auto flex items-center justify-between gap-3">
          {stepIdx > 0 ? (
            <button
              type="button"
              onClick={handleBack}
              disabled={saving}
              className="px-5 py-2.5 rounded-full border border-[#132A24]/25 bg-white text-sm font-semibold text-[#132A24] hover:bg-stone-50 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <ArrowLeft className="w-4 h-4" /> Back
            </button>
          ) : (
            <div />
          )}

          {stepName === 'done' ? (
            <button
              type="button"
              onClick={handleFinish}
              disabled={saving}
              className="flex-1 sm:flex-initial px-6 py-2.5 rounded-full bg-[#132A24] hover:bg-[#1E3F36] text-white text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              {isClientSelfFill ? 'Submit Intake Form' : 'Complete Call & Open Staff Review'}
            </button>
          ) : (
            <button
              type="button"
              onClick={handleContinue}
              disabled={!stepValidation.ok || saving}
              className="flex-1 sm:flex-initial px-6 py-2.5 rounded-full bg-[#132A24] hover:bg-[#1E3F36] text-white text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer disabled:bg-stone-300 disabled:text-stone-500 disabled:cursor-not-allowed"
            >
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              {stepName === 'welcome' ? 'Start' : stepName === 'cope' ? 'Finish' : 'Continue'}
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
