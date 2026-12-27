import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  DEFAULT_VOICE_LANGUAGE,
  SUPPORTED_VOICE_LANGUAGES,
  VOICE_PRIVACY_NOTICE,
  VOICE_UNSUPPORTED_MESSAGE,
  extractSpeechResults,
  getSpeechRecognitionConstructor,
  insertTranscriptAtSelection,
  isClientVoiceToTextEnabled,
  mapSpeechRecognitionError,
} from '../src/lib/voice/voiceRecognition';
import VoiceInputButton from '../src/components/common/VoiceInputButton';
import VoiceEnabledTextarea from '../src/components/common/VoiceEnabledTextarea';

async function runTests() {
  let passed = 0;

  // 1. Feature flag defaults to disabled until privacy/consent review
  {
    const prev = process.env.NEXT_PUBLIC_ENABLE_CLIENT_VOICE_TO_TEXT;
    delete process.env.NEXT_PUBLIC_ENABLE_CLIENT_VOICE_TO_TEXT;
    assert.equal(isClientVoiceToTextEnabled(), false);

    const hiddenHtml = renderToStaticMarkup(
      React.createElement(VoiceInputButton, { onTranscript: () => {} })
    );
    assert.equal(hiddenHtml, '');

    process.env.NEXT_PUBLIC_ENABLE_CLIENT_VOICE_TO_TEXT = 'true';
    assert.equal(isClientVoiceToTextEnabled(), true);

    if (prev === undefined) delete process.env.NEXT_PUBLIC_ENABLE_CLIENT_VOICE_TO_TEXT;
    else process.env.NEXT_PUBLIC_ENABLE_CLIENT_VOICE_TO_TEXT = prev;
    passed += 1;
  }

  // 2. Browser API feature detection (SpeechRecognition, webkitSpeechRecognition, and unsupported fallback)
  {
    class MockSR {}
    class MockWebkitSR {}
    assert.equal(getSpeechRecognitionConstructor({ SpeechRecognition: MockSR }), MockSR);
    assert.equal(getSpeechRecognitionConstructor({ webkitSpeechRecognition: MockWebkitSR }), MockWebkitSR);
    assert.equal(getSpeechRecognitionConstructor({}), null);
    assert.equal(getSpeechRecognitionConstructor(undefined), null);

    // Unsupported browser renders graceful fallback message when enabled
    const fallbackHtml = renderToStaticMarkup(
      React.createElement(VoiceInputButton, {
        forceEnabled: true,
        onTranscript: () => {},
      })
    );
    assert.ok(fallbackHtml.includes('You can continue typing normally.'));
    assert.ok(fallbackHtml.includes('disabled=""'));
    passed += 1;
  }

  // 3. Microphone permission denied & recognition error mapping
  {
    const denied = mapSpeechRecognitionError('not-allowed');
    assert.ok(denied.toLowerCase().includes('permission was denied'));

    const serviceDenied = mapSpeechRecognitionError('service-not-allowed');
    assert.ok(serviceDenied.toLowerCase().includes('permission was denied'));

    const noMic = mapSpeechRecognitionError('audio-capture');
    assert.ok(noMic.toLowerCase().includes('no microphone'));

    const networkErr = mapSpeechRecognitionError('network');
    assert.ok(networkErr.toLowerCase().includes('network error'));
    assert.ok(networkErr.toLowerCase().includes('existing text is preserved'));

    const noSpeech = mapSpeechRecognitionError('no-speech');
    assert.ok(noSpeech.toLowerCase().includes('no speech'));

    const langErr = mapSpeechRecognitionError('language-not-supported');
    assert.ok(langErr.toLowerCase().includes('language is not supported'));

    const aborted = mapSpeechRecognitionError('aborted');
    assert.equal(aborted, '');
    passed += 1;
  }

  // 4. Successful transcription & avoiding duplicate interim/final transcript insertion
  {
    const firstEventResults = [
      { isFinal: false, length: 1, 0: { transcript: 'I feel' } },
    ];
    const step1 = extractSpeechResults(firstEventResults, 0);
    assert.equal(step1.finalText, '');
    assert.equal(step1.interimText, 'I feel');
    assert.equal(step1.nextResultIndex, 0);

    const secondEventResults = [
      { isFinal: true, length: 1, 0: { transcript: 'I feel calmer today.' } },
      { isFinal: false, length: 1, 0: { transcript: 'After' } },
    ];
    const step2 = extractSpeechResults(secondEventResults, step1.nextResultIndex);
    assert.equal(step2.finalText, 'I feel calmer today.');
    assert.equal(step2.interimText, 'After');
    assert.equal(step2.nextResultIndex, 1);

    // Next event starting at nextResultIndex=1 must NOT re-emit index 0
    const thirdEventResults = [
      { isFinal: true, length: 1, 0: { transcript: 'I feel calmer today.' } },
      { isFinal: true, length: 1, 0: { transcript: 'After my walk.' } },
    ];
    const step3 = extractSpeechResults(thirdEventResults, step2.nextResultIndex);
    assert.equal(step3.finalText, 'After my walk.');
    assert.equal(step3.interimText, '');
    assert.equal(step3.nextResultIndex, 2);
    passed += 1;
  }

  // 5. Appending text without losing existing content & cursor-position insertion
  {
    // Append at end with spacing
    const appended = insertTranscriptAtSelection({
      currentValue: 'Today was hard.',
      transcript: 'I took a break.',
    });
    assert.equal(appended.nextValue, 'Today was hard. I took a break.');

    // Insert in the middle at cursor
    const mid = insertTranscriptAtSelection({
      currentValue: 'I felt anxious morning.',
      transcript: 'this',
      selectionStart: 15,
      selectionEnd: 15,
    });
    assert.equal(mid.nextValue, 'I felt anxious this morning.');

    // Empty transcript preserves original value untouched
    const empty = insertTranscriptAtSelection({
      currentValue: 'Keep my text',
      transcript: '   ',
      selectionStart: 4,
      selectionEnd: 4,
    });
    assert.equal(empty.nextValue, 'Keep my text');
    assert.equal(empty.nextCursorPosition, 4);
    passed += 1;
  }

  // 6. Language configuration starts with English and privacy notice avoids false local/offline claims
  {
    assert.equal(DEFAULT_VOICE_LANGUAGE, 'en-IN');
    assert.ok(SUPPORTED_VOICE_LANGUAGES.some((l) => l.code === 'en-IN'));
    assert.ok(SUPPORTED_VOICE_LANGUAGES.some((l) => l.code === 'en-US'));
    assert.ok(VOICE_PRIVACY_NOTICE.toLowerCase().includes('browser vendor'));
    assert.ok(!VOICE_PRIVACY_NOTICE.toLowerCase().includes('offline'));
    assert.ok(!VOICE_PRIVACY_NOTICE.toLowerCase().includes('guaranteed private'));
    passed += 1;
  }

  // 7. VoiceEnabledTextarea preserves disabled/readOnly attributes and existing textarea semantics without auto-submit
  {
    const disabledHtml = renderToStaticMarkup(
      React.createElement(VoiceEnabledTextarea, {
        value: 'Existing reflection',
        onChange: () => {},
        disabled: true,
        forceEnabled: true,
        placeholder: 'Write here...',
      })
    );
    assert.ok(disabledHtml.includes('Existing reflection'));
    assert.ok(disabledHtml.includes('disabled=""'));

    const readOnlyHtml = renderToStaticMarkup(
      React.createElement(VoiceEnabledTextarea, {
        value: 'Submitted response',
        onChange: () => {},
        readOnly: true,
        forceEnabled: true,
      })
    );
    assert.ok(readOnlyHtml.includes('Submitted response'));
    assert.ok(readOnlyHtml.toLowerCase().includes('readonly'));
    passed += 1;
  }

  // 8. Highest-confidence alternative selection & sentence-start capitalization
  {
    const multiAltResults = [
      {
        isFinal: true,
        length: 3,
        0: { transcript: 'i feel calm er today', confidence: 0.62 },
        1: { transcript: 'I feel calmer today', confidence: 0.94 },
        2: { transcript: 'I feel karma today', confidence: 0.41 },
      },
    ];
    const extracted = extractSpeechResults(multiAltResults, 0);
    assert.equal(extracted.finalText, 'I feel calmer today');

    const emptyStart = insertTranscriptAtSelection({
      currentValue: '',
      transcript: 'feeling much lighter today',
    });
    assert.equal(emptyStart.nextValue, 'Feeling much lighter today');

    const afterPeriod = insertTranscriptAtSelection({
      currentValue: 'First note.',
      transcript: 'second thought',
    });
    assert.equal(afterPeriod.nextValue, 'First note. Second thought');

    assert.ok(SUPPORTED_VOICE_LANGUAGES.some((l) => l.code === 'en-GB'));
    passed += 1;
  }

  console.log(`ALL ${passed} VOICE-TO-TEXT TEST SUITES PASSED`);
}

runTests().catch((err) => {
  console.error(err);
  process.exit(1);
});
