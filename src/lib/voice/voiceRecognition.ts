/**
 * Pure utilities for browser-based Web Speech API (`SpeechRecognition` / `webkitSpeechRecognition`).
 * Speech-to-text only — no audio recording, no remote Ingress Within audio upload,
 * no AI interpretation, and no automatic form submission.
 */

export interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence?: number;
}

export interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

export interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

export interface SpeechRecognitionErrorEventLike {
  error: string;
  message?: string;
}

export interface SpeechRecognitionInstanceLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  maxAlternatives?: number;
  onstart: (() => void) | null;
  onaudiostart?: (() => void) | null;
  onspeechstart?: (() => void) | null;
  onnomatch?: (() => void) | null;
  onend: (() => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

export type SpeechRecognitionConstructorLike = new () => SpeechRecognitionInstanceLike;

export interface VoiceLanguageOption {
  code: string;
  label: string;
}

/**
 * Initial language support starts with English.
 * Additional languages can be added here without assuming every browser supports every locale.
 */
export const SUPPORTED_VOICE_LANGUAGES: readonly VoiceLanguageOption[] = [
  { code: 'en-IN', label: 'English (India)' },
  { code: 'en-US', label: 'English (US)' },
  { code: 'en-GB', label: 'English (UK)' },
];

export const DEFAULT_VOICE_LANGUAGE = 'en-IN';

export const VOICE_UNSUPPORTED_MESSAGE =
  "Voice typing isn't supported in this browser. You can continue typing normally.";

export const VOICE_PRIVACY_NOTICE =
  "Browser voice typing may process audio through your browser vendor's speech service. Please type directly if you prefer not to use browser speech processing.";

/**
 * Feature flag check.
 * Remains DISABLED by default until the privacy policy and client consent flow
 * explicitly cover potential remote browser/vendor speech processing.
 */
export function isClientVoiceToTextEnabled(): boolean {
  return process.env.NEXT_PUBLIC_ENABLE_CLIENT_VOICE_TO_TEXT === 'true';
}

export function getSpeechRecognitionConstructor(
  win: Record<string, any> | undefined = typeof window !== 'undefined' ? (window as any) : undefined
): SpeechRecognitionConstructorLike | null {
  if (!win) return null;
  const ctor = win.SpeechRecognition || win.webkitSpeechRecognition;
  return typeof ctor === 'function' ? (ctor as SpeechRecognitionConstructorLike) : null;
}

function pickBestAlternative(result: SpeechRecognitionResultLike): string {
  if (!result || result.length === 0) return '';
  let bestTranscript = (result[0]?.transcript || '').trim();
  let bestConfidence =
    typeof result[0]?.confidence === 'number' ? result[0].confidence : -1;

  for (let j = 1; j < result.length; j++) {
    const alt = result[j];
    const text = (alt?.transcript || '').trim();
    if (!text) continue;
    const conf = typeof alt?.confidence === 'number' ? alt.confidence : -1;
    if (conf > bestConfidence) {
      bestConfidence = conf;
      bestTranscript = text;
    }
  }

  return bestTranscript;
}

/**
 * Extracts only newly finalized transcripts starting from `startIndex`
 * and separates any current interim transcript so final text is never duplicated.
 */
export function extractSpeechResults(
  results: ArrayLike<SpeechRecognitionResultLike> | undefined | null,
  startIndex = 0
): {
  finalText: string;
  interimText: string;
  nextResultIndex: number;
} {
  if (!results || typeof results.length !== 'number') {
    return { finalText: '', interimText: '', nextResultIndex: startIndex };
  }

  const finalChunks: string[] = [];
  const interimChunks: string[] = [];
  let nextResultIndex = startIndex;

  for (let i = Math.max(0, startIndex); i < results.length; i++) {
    const result = results[i];
    if (!result || result.length === 0) continue;
    const transcript = pickBestAlternative(result);
    if (!transcript) continue;

    if (result.isFinal) {
      finalChunks.push(transcript);
      nextResultIndex = i + 1;
    } else {
      interimChunks.push(transcript);
    }
  }

  return {
    finalText: finalChunks.join(' ').trim(),
    interimText: interimChunks.join(' ').trim(),
    nextResultIndex,
  };
}

/**
 * Inserts dictated text into an existing value at the cursor/selection position,
 * preserving all existing content and adding clean word spacing when needed.
 */
export function insertTranscriptAtSelection(params: {
  currentValue: string;
  transcript: string;
  selectionStart?: number | null;
  selectionEnd?: number | null;
}): {
  nextValue: string;
  nextCursorPosition: number;
} {
  const currentValue = params.currentValue || '';
  const cleanTranscript = (params.transcript || '').trim();
  if (!cleanTranscript) {
    const pos =
      typeof params.selectionStart === 'number' ? params.selectionStart : currentValue.length;
    return { nextValue: currentValue, nextCursorPosition: pos };
  }

  const hasValidRange =
    typeof params.selectionStart === 'number' &&
    params.selectionStart >= 0 &&
    params.selectionStart <= currentValue.length;

  const start = hasValidRange ? (params.selectionStart as number) : currentValue.length;
  const end =
    hasValidRange && typeof params.selectionEnd === 'number' && params.selectionEnd >= start
      ? Math.min(currentValue.length, params.selectionEnd)
      : start;

  const before = currentValue.slice(0, start);
  const after = currentValue.slice(end);

  const shouldCapitalize =
    (before.length === 0 || /[.!?]\s*$/.test(before)) && /^[a-z]/.test(cleanTranscript);
  const normalizedTranscript = shouldCapitalize
    ? cleanTranscript.charAt(0).toUpperCase() + cleanTranscript.slice(1)
    : cleanTranscript;

  const needsLeadingSpace =
    before.length > 0 && !/\s$/.test(before) && !/^[,.;:!?)]/.test(normalizedTranscript);
  const needsTrailingSpace =
    after.length > 0 && !/^\s/.test(after) && !/^[,.;:!?)]/.test(after);

  const inserted = `${needsLeadingSpace ? ' ' : ''}${normalizedTranscript}${needsTrailingSpace ? ' ' : ''}`;
  const nextValue = `${before}${inserted}${after}`;
  const nextCursorPosition = before.length + inserted.length;

  return { nextValue, nextCursorPosition };
}

/**
 * Maps Web Speech API error codes to calm, helpful user-facing messages
 * without logging any clinical or dictated text.
 */
export function mapSpeechRecognitionError(errorCode?: string | null): string {
  switch (errorCode) {
    case 'not-allowed':
    case 'service-not-allowed':
      return 'Microphone permission was denied. Allow microphone access in your browser settings or continue typing normally.';
    case 'audio-capture':
      return 'No microphone was detected. Check your device microphone or continue typing normally.';
    case 'network':
      return 'Voice typing encountered a network error. Your existing text is preserved and you can continue typing normally.';
    case 'no-speech':
      return 'No speech was detected. Try speaking again or continue typing normally.';
    case 'language-not-supported':
      return 'The selected voice language is not supported by this browser. You can continue typing normally.';
    case 'aborted':
      return '';
    default:
      return 'Voice typing could not complete. Your existing text is safe and you can continue typing normally.';
  }
}
