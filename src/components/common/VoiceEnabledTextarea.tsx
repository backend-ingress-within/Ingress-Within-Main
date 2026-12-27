'use client';

import React, { forwardRef, useCallback, useRef } from 'react';
import { insertTranscriptAtSelection } from '../../lib/voice/voiceRecognition';
import VoiceInputButton from './VoiceInputButton';

export interface VoiceEnabledTextareaProps
  extends Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, 'value' | 'onChange'> {
  value: string;
  onChange: (e: React.ChangeEvent<HTMLTextAreaElement>) => void;
  language?: string;
  forceEnabled?: boolean;
  compactVoice?: boolean;
  showLanguageSelector?: boolean;
  showPrivacyNotice?: boolean;
  onRecordingStateChange?: (isListening: boolean) => void;
  voiceWrapperClassName?: string;
}

/**
 * Drop-in textarea wrapper with reusable voice-to-text dictation.
 * Preserves existing typed text, inserts at cursor position when available,
 * and triggers standard React `onChange` so existing save/autosave flows remain unchanged.
 */
const VoiceEnabledTextarea = forwardRef<HTMLTextAreaElement, VoiceEnabledTextareaProps>(
  function VoiceEnabledTextarea(
    {
      value,
      onChange,
      disabled = false,
      readOnly = false,
      placeholder,
      language = 'en-IN',
      forceEnabled = false,
      compactVoice = false,
      showLanguageSelector = false,
      showPrivacyNotice = false,
      onRecordingStateChange,
      voiceWrapperClassName = '',
      className = '',
      ...rest
    },
    forwardedRef
  ) {
    const internalRef = useRef<HTMLTextAreaElement | null>(null);
    const latestValueRef = useRef<string>(value || '');
    latestValueRef.current = value || '';
    const lastSelectionRef = useRef<{ start: number; end: number } | null>(null);

    const captureSelection = useCallback((el: HTMLTextAreaElement | null) => {
      if (!el) return;
      if (typeof el.selectionStart === 'number' && typeof el.selectionEnd === 'number') {
        lastSelectionRef.current = { start: el.selectionStart, end: el.selectionEnd };
      }
    }, []);

    const assignRef = useCallback(
      (node: HTMLTextAreaElement | null) => {
        internalRef.current = node;
        if (typeof forwardedRef === 'function') {
          forwardedRef(node);
        } else if (forwardedRef && typeof forwardedRef === 'object') {
          (forwardedRef as React.MutableRefObject<HTMLTextAreaElement | null>).current = node;
        }
      },
      [forwardedRef]
    );

    const handleTranscript = useCallback(
      (finalText: string) => {
        const el = internalRef.current;
        const isFocused =
          typeof document !== 'undefined' && el !== null && document.activeElement === el;
        const selStart = isFocused
          ? el?.selectionStart ?? null
          : lastSelectionRef.current?.start ?? el?.selectionStart ?? null;
        const selEnd = isFocused
          ? el?.selectionEnd ?? null
          : lastSelectionRef.current?.end ?? el?.selectionEnd ?? null;

        const { nextValue, nextCursorPosition } = insertTranscriptAtSelection({
          currentValue: latestValueRef.current,
          transcript: finalText,
          selectionStart: selStart,
          selectionEnd: selEnd,
        });

        lastSelectionRef.current = { start: nextCursorPosition, end: nextCursorPosition };

        const syntheticEvent = {
          target: { value: nextValue, name: rest.name, id: rest.id },
          currentTarget: { value: nextValue, name: rest.name, id: rest.id },
        } as unknown as React.ChangeEvent<HTMLTextAreaElement>;

        onChange(syntheticEvent);

        if (el && typeof window !== 'undefined') {
          window.requestAnimationFrame(() => {
            try {
              el.selectionStart = nextCursorPosition;
              el.selectionEnd = nextCursorPosition;
            } catch {
              // Ignore selection restore errors on detached nodes
            }
          });
        }
      },
      [onChange, rest.id, rest.name]
    );

    const { onSelect, onKeyUp, onMouseUp, onBlur, ...textareaRest } = rest;

    return (
      <div className={`flex flex-col gap-1.5 ${voiceWrapperClassName}`}>
        <textarea
          ref={assignRef}
          value={value}
          onChange={(e) => {
            captureSelection(e.currentTarget);
            onChange(e);
          }}
          onSelect={(e) => {
            captureSelection(e.currentTarget);
            onSelect?.(e);
          }}
          onKeyUp={(e) => {
            captureSelection(e.currentTarget);
            onKeyUp?.(e);
          }}
          onMouseUp={(e) => {
            captureSelection(e.currentTarget);
            onMouseUp?.(e);
          }}
          onBlur={(e) => {
            captureSelection(e.currentTarget);
            onBlur?.(e);
          }}
          disabled={disabled}
          readOnly={readOnly}
          placeholder={placeholder}
          className={className}
          {...textareaRest}
        />
        <VoiceInputButton
          disabled={disabled}
          readOnly={readOnly}
          language={language}
          forceEnabled={forceEnabled}
          compact={compactVoice}
          showLanguageSelector={showLanguageSelector}
          showPrivacyNotice={showPrivacyNotice}
          onTranscript={handleTranscript}
          onRecordingStateChange={onRecordingStateChange}
        />
      </div>
    );
  }
);

export default VoiceEnabledTextarea;
