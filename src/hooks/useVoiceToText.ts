'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  DEFAULT_VOICE_LANGUAGE,
  SpeechRecognitionInstanceLike,
  VOICE_UNSUPPORTED_MESSAGE,
  extractSpeechResults,
  getSpeechRecognitionConstructor,
  isClientVoiceToTextEnabled,
  mapSpeechRecognitionError,
} from '../lib/voice/voiceRecognition';

export interface UseVoiceToTextOptions {
  disabled?: boolean;
  readOnly?: boolean;
  language?: string;
  forceEnabled?: boolean;
  onTranscript: (finalText: string) => void;
  onRecordingStateChange?: (isListening: boolean) => void;
}

export function useVoiceToText({
  disabled = false,
  readOnly = false,
  language = DEFAULT_VOICE_LANGUAGE,
  forceEnabled = false,
  onTranscript,
  onRecordingStateChange,
}: UseVoiceToTextOptions) {
  const isEnabled = forceEnabled || isClientVoiceToTextEnabled();
  const [isSupported, setIsSupported] = useState<boolean>(false);
  const [isListening, setIsListening] = useState<boolean>(false);
  const [interimTranscript, setInterimTranscript] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [selectedLanguage, setSelectedLanguage] = useState<string>(language);

  const recognitionRef = useRef<SpeechRecognitionInstanceLike | null>(null);
  const processedIndexRef = useRef<number>(0);
  const interimRef = useRef<string>('');
  const stopTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isStoppingRef = useRef<boolean>(false);
  const onTranscriptRef = useRef(onTranscript);
  const onRecordingStateChangeRef = useRef(onRecordingStateChange);

  useEffect(() => {
    onTranscriptRef.current = onTranscript;
  }, [onTranscript]);

  useEffect(() => {
    onRecordingStateChangeRef.current = onRecordingStateChange;
  }, [onRecordingStateChange]);

  useEffect(() => {
    setSelectedLanguage(language);
  }, [language]);

  useEffect(() => {
    setIsSupported(Boolean(getSpeechRecognitionConstructor()));
  }, []);

  const updateListeningState = useCallback((next: boolean) => {
    setIsListening(next);
    onRecordingStateChangeRef.current?.(next);
  }, []);

  const clearStopTimeout = useCallback(() => {
    if (stopTimeoutRef.current !== null) {
      clearTimeout(stopTimeoutRef.current);
      stopTimeoutRef.current = null;
    }
  }, []);

  const cleanupRecognition = useCallback(
    (abort = false) => {
      clearStopTimeout();
      const instance = recognitionRef.current;
      if (!instance) {
        interimRef.current = '';
        setInterimTranscript('');
        updateListeningState(false);
        return;
      }
      recognitionRef.current = null;
      instance.onstart = null;
      instance.onresult = null;
      instance.onerror = null;
      instance.onend = null;
      try {
        if (abort) {
          instance.abort();
        } else {
          instance.stop();
        }
      } catch {
        // Ignore already-stopped errors
      }
      interimRef.current = '';
      setInterimTranscript('');
      updateListeningState(false);
    },
    [clearStopTimeout, updateListeningState]
  );

  const stopListening = useCallback(() => {
    const instance = recognitionRef.current;
    if (!instance) return;
    isStoppingRef.current = true;
    clearStopTimeout();
    try {
      // Call stop() without detaching onresult/onend so the browser can flush
      // the final transcript chunk before ending.
      instance.stop();
    } catch {
      cleanupRecognition(true);
      return;
    }
    stopTimeoutRef.current = setTimeout(() => {
      if (recognitionRef.current === instance) {
        const leftover = interimRef.current.trim();
        if (leftover) {
          interimRef.current = '';
          onTranscriptRef.current(leftover);
        }
        cleanupRecognition(true);
      }
    }, 600);
  }, [clearStopTimeout, cleanupRecognition]);

  const startListening = useCallback(() => {
    if (!isEnabled || disabled || readOnly) return;

    const SpeechRecognitionCtor = getSpeechRecognitionConstructor();
    if (!SpeechRecognitionCtor) {
      setIsSupported(false);
      setError(VOICE_UNSUPPORTED_MESSAGE);
      return;
    }

    // Safe guard against repeated start clicks
    if (recognitionRef.current || isListening) {
      return;
    }

    setError(null);
    setInterimTranscript('');
    processedIndexRef.current = 0;
    isStoppingRef.current = false;

    try {
      const recognition = new SpeechRecognitionCtor();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.maxAlternatives = 3;
      recognition.lang = selectedLanguage || DEFAULT_VOICE_LANGUAGE;

      recognition.onstart = () => {
        updateListeningState(true);
      };

      recognition.onresult = (event) => {
        const { finalText, interimText, nextResultIndex } = extractSpeechResults(
          event?.results,
          processedIndexRef.current
        );
        processedIndexRef.current = nextResultIndex;
        interimRef.current = interimText;
        setInterimTranscript(interimText);

        if (finalText) {
          onTranscriptRef.current(finalText);
        }
      };

      recognition.onerror = (event) => {
        if (
          event?.error === 'language-not-supported' &&
          selectedLanguage !== 'en-US' &&
          !isStoppingRef.current
        ) {
          setSelectedLanguage('en-US');
        }
        const msg = mapSpeechRecognitionError(event?.error);
        if (msg && !isStoppingRef.current) {
          setError(msg);
        }
        cleanupRecognition(true);
      };

      recognition.onend = () => {
        clearStopTimeout();
        if (isStoppingRef.current) {
          const leftover = interimRef.current.trim();
          if (leftover) {
            interimRef.current = '';
            onTranscriptRef.current(leftover);
          }
        }
        recognitionRef.current = null;
        interimRef.current = '';
        setInterimTranscript('');
        updateListeningState(false);
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch {
      recognitionRef.current = null;
      interimRef.current = '';
      updateListeningState(false);
      setError('Unable to start voice typing right now. You can continue typing normally.');
    }
  }, [
    isEnabled,
    disabled,
    readOnly,
    isListening,
    selectedLanguage,
    clearStopTimeout,
    cleanupRecognition,
    updateListeningState,
  ]);

  const toggleListening = useCallback(() => {
    if (isListening) {
      stopListening();
    } else {
      startListening();
    }
  }, [isListening, startListening, stopListening]);

  // Stop if input becomes disabled or read-only
  useEffect(() => {
    if ((disabled || readOnly) && isListening) {
      stopListening();
    }
  }, [disabled, readOnly, isListening, stopListening]);

  // Stop if tab loses visibility (hidden) and abort on unmount.
  // Do not abort on window.blur so browser mic-permission dialogs do not kill dictation.
  useEffect(() => {
    if (typeof document === 'undefined') return;

    const handleVisibilityChange = () => {
      if (document.hidden && recognitionRef.current) {
        stopListening();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      cleanupRecognition(true);
    };
  }, [stopListening, cleanupRecognition]);

  return {
    isEnabled,
    isSupported,
    isListening,
    interimTranscript,
    error,
    language: selectedLanguage,
    setLanguage: setSelectedLanguage,
    startListening,
    stopListening,
    toggleListening,
    clearError: () => setError(null),
  };
}
