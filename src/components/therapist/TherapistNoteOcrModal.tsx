'use client';

import React, { useEffect, useRef } from 'react';
import {
  AlertTriangle,
  Camera,
  Check,
  FileImage,
  Loader2,
  RotateCw,
  ScanText,
  Upload,
  X,
} from 'lucide-react';
import {
  CLINICAL_OCR_CHECKLIST,
  CLINICAL_OCR_HANDWRITING_NOTE,
  CLINICAL_OCR_WARNING,
  SUPPORTED_OCR_LANGUAGES,
} from '../../lib/ocr/therapistOcr';
import { useTherapistNoteOcr } from '../../hooks/useTherapistNoteOcr';

export interface TherapistNoteOcrModalProps {
  isOpen: boolean;
  targetFieldLabel: string;
  isAuthorizedTherapist?: boolean;
  onClose: () => void;
  onConfirmInsert: (reviewedText: string) => void;
}

/**
 * Therapist-only browser OCR modal (Tesseract.js).
 * Images stay on the clinician's device, worker resources are cleaned up
 * after processing, and text is never inserted or saved automatically.
 */
export default function TherapistNoteOcrModal({
  isOpen,
  targetFieldLabel,
  isAuthorizedTherapist = true,
  onClose,
  onConfirmInsert,
}: TherapistNoteOcrModalProps) {
  const uploadInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);

  const {
    selectedFile,
    previewUrl,
    rotation,
    language,
    setLanguage,
    isProcessing,
    progress,
    statusLabel,
    extractedText,
    setExtractedText,
    confidence,
    lowConfidenceWords,
    hasExtracted,
    error,
    selectImageFile,
    rotateRight,
    extractText,
    cancelOcr,
    resetAll,
  } = useTherapistNoteOcr();

  useEffect(() => {
    if (!isOpen) {
      resetAll();
    }
  }, [isOpen, resetAll]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        resetAll();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose, resetAll]);

  if (!isOpen || !isAuthorizedTherapist) return null;

  const handleClose = () => {
    resetAll();
    onClose();
  };

  const handleInsert = () => {
    const trimmed = extractedText.trim();
    if (!trimmed || isProcessing) return;
    onConfirmInsert(trimmed);
    resetAll();
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="therapist-ocr-modal-title"
        className="bg-white rounded-2xl border border-[#132A24]/15 shadow-xl max-w-3xl w-full max-h-[92vh] flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#132A24]/10 flex items-center justify-between bg-[#FAFAF8]">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#4E7A66]">
              <ScanText size={14} />
              <span>Scan / Extract Notes (Local Browser OCR)</span>
            </div>
            <h3
              id="therapist-ocr-modal-title"
              className="font-serif text-lg font-medium text-[#132A24] mt-0.5"
            >
              Insert into {targetFieldLabel}
            </h3>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close OCR modal"
            className="p-1.5 rounded-lg text-[#132A24]/60 hover:text-[#132A24] hover:bg-[#132A24]/5 cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="p-6 overflow-y-auto space-y-5 flex-1">
          {/* Clinical Safety Warning */}
          <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-950 space-y-2">
            <div className="flex items-start gap-2 text-xs font-semibold">
              <AlertTriangle size={16} className="text-amber-700 shrink-0 mt-0.5" />
              <span>{CLINICAL_OCR_WARNING}</span>
            </div>
            <p className="text-[11px] text-amber-900/85 pl-6">
              {CLINICAL_OCR_HANDWRITING_NOTE}
            </p>
            <div className="pl-6 pt-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-amber-900/75 block mb-1">
                Verify carefully:
              </span>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1 text-[11px] text-amber-900/90 list-disc pl-4">
                {CLINICAL_OCR_CHECKLIST.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          </div>

          {/* Image Upload & Camera Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <input
                ref={uploadInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) selectImageFile(file);
                  e.target.value = '';
                }}
              />
              <input
                ref={cameraInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                capture="environment"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) selectImageFile(file);
                  e.target.value = '';
                }}
              />

              <button
                type="button"
                disabled={isProcessing}
                onClick={() => uploadInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#132A24]/15 bg-white text-xs font-medium text-[#132A24] hover:bg-[#132A24]/5 disabled:opacity-50 cursor-pointer"
              >
                <Upload size={14} />
                <span>Select Image (JPEG / PNG / WebP)</span>
              </button>

              <button
                type="button"
                disabled={isProcessing}
                onClick={() => cameraInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#132A24]/15 bg-white text-xs font-medium text-[#132A24] hover:bg-[#132A24]/5 disabled:opacity-50 cursor-pointer"
              >
                <Camera size={14} />
                <span>Use Camera</span>
              </button>
            </div>

            <label className="inline-flex items-center gap-1.5 text-xs text-[#132A24]/70">
              <span>OCR Language:</span>
              <select
                value={language}
                disabled={isProcessing}
                onChange={(e) => setLanguage(e.target.value)}
                className="rounded-lg border border-[#132A24]/15 bg-white px-2.5 py-1.5 text-xs text-[#132A24]"
              >
                {SUPPORTED_OCR_LANGUAGES.map((opt) => (
                  <option key={opt.code} value={opt.code}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {error && (
            <div role="alert" className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs">
              {error}
            </div>
          )}

          {/* Preview + Extracted Text Split */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Left: Image Preview & Rotate */}
            <div className="border border-[#132A24]/12 rounded-xl p-3 bg-[#FAFAF8] flex flex-col justify-between min-h-[240px]">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#132A24]/60">
                  Image Preview
                </span>
                {previewUrl && (
                  <button
                    type="button"
                    disabled={isProcessing}
                    onClick={rotateRight}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-[#132A24]/15 bg-white text-[11px] font-medium text-[#132A24] hover:bg-[#132A24]/5 disabled:opacity-50 cursor-pointer"
                  >
                    <RotateCw size={12} />
                    <span>Rotate 90&deg;</span>
                  </button>
                )}
              </div>

              {previewUrl ? (
                <div className="flex-1 flex items-center justify-center overflow-hidden rounded-lg bg-white border border-[#132A24]/10 p-2">
                  <img
                    src={previewUrl}
                    alt="Selected clinical note for OCR"
                    style={{ transform: `rotate(${rotation}deg)` }}
                    className="max-h-56 w-auto object-contain transition-transform"
                  />
                </div>
              ) : (
                <div className="flex-1 flex flex-col items-center justify-center text-center text-[#132A24]/45 p-6">
                  <FileImage size={28} className="mb-2 opacity-60" />
                  <p className="text-xs">
                    Select a photo of printed or clearly handwritten notes. Processing runs locally in your browser.
                  </p>
                </div>
              )}

              {selectedFile && (
                <div className="mt-2.5 flex items-center justify-between gap-2">
                  <span className="text-[11px] text-[#132A24]/60 truncate">
                    {selectedFile.name}
                  </span>
                  {isProcessing ? (
                    <button
                      type="button"
                      onClick={cancelOcr}
                      className="px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-medium hover:bg-rose-700 cursor-pointer"
                    >
                      Cancel OCR
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={extractText}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#132A24] text-white text-xs font-medium hover:bg-[#1C3E35] cursor-pointer"
                    >
                      <ScanText size={13} />
                      <span>Extract Text</span>
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Right: Editable OCR Review Area */}
            <div className="border border-[#132A24]/12 rounded-xl p-3 bg-white flex flex-col min-h-[240px]">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#132A24]/60">
                  Review &amp; Edit Extracted Text
                </span>
                {isProcessing && (
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#4E7A66]">
                    <Loader2 size={12} className="animate-spin" />
                    <span>{progress}%</span>
                  </span>
                )}
              </div>

              {isProcessing && (
                <div className="mb-2 space-y-1">
                  <div className="w-full h-1.5 bg-[#132A24]/10 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#4E7A66] transition-all duration-200"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                  <p className="text-[11px] text-[#132A24]/60">{statusLabel}</p>
                </div>
              )}

              <textarea
                rows={9}
                value={extractedText}
                disabled={isProcessing}
                onChange={(e) => setExtractedText(e.target.value)}
                placeholder={
                  hasExtracted
                    ? 'No text extracted. You can type or retry.'
                    : 'Extracted text will appear here for your clinical review and editing before insertion...'
                }
                className="flex-1 w-full border border-[#132A24]/15 rounded-lg p-3 text-xs text-[#132A24] leading-relaxed focus:border-[#4E7A66] focus:outline-hidden resize-y"
              />

              {hasExtracted && (
                <div className="mt-2.5 space-y-2">
                  {confidence !== null && (
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] px-2.5 py-1.5 rounded-lg bg-[#FAFAF8] border border-[#132A24]/10">
                      <span className="font-medium text-[#132A24]">
                        Recognition quality:{' '}
                        <strong
                          className={
                            confidence >= 80
                              ? 'text-emerald-700'
                              : confidence >= 60
                                ? 'text-amber-700'
                                : 'text-rose-700'
                          }
                        >
                          {confidence >= 80 ? 'High' : confidence >= 60 ? 'Moderate' : 'Low'} ({confidence}/100)
                        </strong>
                      </span>
                      <span className="text-[10px] text-[#132A24]/55">
                        Heuristic score only — not clinical accuracy
                      </span>
                    </div>
                  )}

                  {lowConfidenceWords.length > 0 && (
                    <div className="p-2.5 rounded-lg bg-amber-50/70 border border-amber-200/80 space-y-1">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-amber-900/80 block">
                        Uncertain words to verify:
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {lowConfidenceWords.map((w, idx) => (
                          <span
                            key={`${w.text}-${idx}`}
                            className="px-2 py-0.5 rounded-md bg-white border border-amber-300 text-[11px] text-amber-950 font-mono"
                            title={`Tesseract word confidence: ${w.confidence}%`}
                          >
                            {w.text} ({w.confidence}%)
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  <p className="text-[11px] font-medium text-[#132A24]/75">
                    Please verify all extracted text against the original handwriting. OCR may misread clinical information.
                  </p>
                </div>
              )}
            </div>
          </div>

          <p className="text-[11px] text-[#132A24]/55">
            Privacy: Images are processed locally in your browser via Tesseract.js, never uploaded to external OCR APIs or stored in Supabase Storage, and discarded when you close this dialog.
          </p>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-[#132A24]/10 bg-[#FAFAF8] flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={handleClose}
            className="px-4 py-2 rounded-xl border border-[#132A24]/15 bg-white text-xs font-medium text-[#132A24] hover:bg-[#132A24]/5 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={isProcessing || !extractedText.trim()}
            onClick={handleInsert}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#4E7A66] text-white text-xs font-semibold hover:bg-[#3F6554] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
          >
            <Check size={14} />
            <span>Insert into {targetFieldLabel}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
