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

  const cleanupRecognition = useCallback(
    (abort = false) => {
      const instance = recognitionRef.current;
      if (!instance) return;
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
      setInterimTranscript('');
      updateListeningState(false);
    },
    [updateListeningState]
  );

  const stopListening = useCallback(() => {
    isStoppingRef.current = true;
    cleanupRecognition(false);
  }, [cleanupRecognition]);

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
        setInterimTranscript(interimText);

        if (finalText) {
          onTranscriptRef.current(finalText);
        }
      };

      recognition.onerror = (event) => {
        const msg = mapSpeechRecognitionError(event?.error);
        if (msg && !isStoppingRef.current) {
          setError(msg);
        }
        cleanupRecognition(true);
      };

      recognition.onend = () => {
        recognitionRef.current = null;
        setInterimTranscript('');
        updateListeningState(false);
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch {
      recognitionRef.current = null;
      updateListeningState(false);
      setError('Unable to start voice typing right now. You can continue typing normally.');
    }
  }, [
    isEnabled,
    disabled,
    readOnly,
    isListening,
    selectedLanguage,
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

  // Stop if tab loses visibility or window loses focus, and abort on unmount
  useEffect(() => {
    if (typeof document === 'undefined' || typeof window === 'undefined') return;

    const handleVisibilityChange = () => {
      if (document.hidden && recognitionRef.current) {
        stopListening();
      }
    };

    const handleWindowBlur = () => {
      if (recognitionRef.current) {
        stopListening();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('blur', handleWindowBlur);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('blur', handleWindowBlur);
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
