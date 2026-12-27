'use client';

import React from 'react';
import { Mic, Square, AlertCircle } from 'lucide-react';
import {
  SUPPORTED_VOICE_LANGUAGES,
  VOICE_PRIVACY_NOTICE,
  VOICE_UNSUPPORTED_MESSAGE,
} from '../../lib/voice/voiceRecognition';
import { useVoiceToText } from '../../hooks/useVoiceToText';

export interface VoiceInputButtonProps {
  disabled?: boolean;
  readOnly?: boolean;
  language?: string;
  forceEnabled?: boolean;
  compact?: boolean;
  showLanguageSelector?: boolean;
  showPrivacyNotice?: boolean;
  onTranscript: (finalText: string) => void;
  onRecordingStateChange?: (isListening: boolean) => void;
  className?: string;
}

/**
 * Accessible browser Web Speech API microphone control.
 * Renders nothing when `NEXT_PUBLIC_ENABLE_CLIENT_VOICE_TO_TEXT` is not enabled.
 */
export default function VoiceInputButton({
  disabled = false,
  readOnly = false,
  language = 'en-IN',
  forceEnabled = false,
  compact = false,
  showLanguageSelector = !compact,
  showPrivacyNotice = true,
  onTranscript,
  onRecordingStateChange,
  className = '',
}: VoiceInputButtonProps) {
  const {
    isEnabled,
    isSupported,
    isListening,
    audioStatus,
    interimTranscript,
    error,
    language: activeLanguage,
    setLanguage,
    toggleListening,
  } = useVoiceToText({
    disabled,
    readOnly,
    language,
    forceEnabled,
    onTranscript,
    onRecordingStateChange,
  });

  if (!isEnabled) {
    return null;
  }

  const isControlDisabled = disabled || readOnly || !isSupported;

  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={toggleListening}
          disabled={isControlDisabled}
          aria-pressed={isListening}
          aria-label={isListening ? 'Stop voice typing' : 'Start voice typing'}
          title={
            !isSupported
              ? VOICE_UNSUPPORTED_MESSAGE
              : isListening
                ? 'Stop voice typing'
                : 'Dictate using your microphone'
          }
          className={`inline-flex items-center gap-1.5 rounded-lg border font-medium transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
            compact ? 'px-2.5 py-1 text-[11px]' : 'px-3 py-1.5 text-xs'
          } ${
            isListening
              ? 'bg-[#795663] text-white border-[#795663] hover:bg-[#654652]'
              : 'bg-white text-[#132A24] border-[#132A24]/15 hover:bg-[#132A24]/5'
          }`}
        >
          {isListening ? (
            <>
              <Square size={compact ? 11 : 13} aria-hidden="true" className="fill-current" />
              <span>Stop listening</span>
            </>
          ) : (
            <>
              <Mic size={compact ? 12 : 14} aria-hidden="true" />
              <span>{compact ? 'Voice' : 'Voice typing'}</span>
            </>
          )}
        </button>

        {showLanguageSelector && isSupported && (
          <label className="inline-flex items-center gap-1 text-[11px] text-[#132A24]/70">
            <span className="sr-only">Voice typing language</span>
            <select
              value={activeLanguage}
              disabled={disabled || readOnly || isListening}
              onChange={(e) => setLanguage(e.target.value)}
              aria-label="Voice typing language"
              className="rounded-lg border border-[#132A24]/15 bg-white px-2 py-1 text-[11px] text-[#132A24]"
            >
              {SUPPORTED_VOICE_LANGUAGES.map((opt) => (
                <option key={opt.code} value={opt.code}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>
        )}

        {isListening && (
          <span
            role="status"
            aria-live="polite"
            className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#795663]"
          >
            <span className="inline-block w-2 h-2 rounded-full bg-[#795663] animate-pulse" aria-hidden="true" />
            <span>
              {audioStatus === 'speech-detected'
                ? 'Hearing speech…'
                : 'Listening… Speak now'}
            </span>
          </span>
        )}
      </div>

      {isListening && interimTranscript && (
        <div
          aria-live="polite"
          className="text-[11px] italic text-[#132A24]/70 bg-[#F6F1EA] border border-[#132A24]/10 rounded-lg px-2.5 py-1.5"
        >
          {interimTranscript}
        </div>
      )}

      {!isSupported && (
        <p className="text-[11px] text-[#132A24]/65 flex items-center gap-1.5">
          <AlertCircle size={12} aria-hidden="true" />
          <span>{VOICE_UNSUPPORTED_MESSAGE}</span>
        </p>
      )}

      {error && (
        <p role="alert" className="text-[11px] text-rose-700 flex items-center gap-1.5">
          <AlertCircle size={12} aria-hidden="true" />
          <span>{error}</span>
        </p>
      )}

      {isSupported && showPrivacyNotice && !compact && (
        <p className="text-[10px] text-[#132A24]/55 leading-snug">
          {VOICE_PRIVACY_NOTICE}
        </p>
      )}
    </div>
  );
}
