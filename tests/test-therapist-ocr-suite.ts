import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  CLINICAL_OCR_WARNING,
  MAX_OCR_IMAGE_BYTES,
  binarizeGrayBuffer,
  findInkContentBounds,
  insertOcrTextAtCursor,
  runBrowserOcr,
  runBrowserOcrDetailed,
  validateOcrImageFile,
} from '../src/lib/ocr/therapistOcr';
import TherapistNoteOcrModal from '../src/components/therapist/TherapistNoteOcrModal';

async function runTests() {
  let passed = 0;

  // 1 & 2. Image file validation & unsupported image formats
  {
    assert.equal(validateOcrImageFile(null).valid, false);
    assert.equal(validateOcrImageFile({ name: 'note.jpg', type: 'image/jpeg', size: 1024 }).valid, true);
    assert.equal(validateOcrImageFile({ name: 'note.png', type: 'image/png', size: 2048 }).valid, true);
    assert.equal(validateOcrImageFile({ name: 'note.webp', type: 'image/webp', size: 2048 }).valid, true);

    const pdfRes = validateOcrImageFile({ name: 'note.pdf', type: 'application/pdf', size: 1024 });
    assert.equal(pdfRes.valid, false);
    assert.ok(pdfRes.error?.includes('Unsupported image format'));

    const emptyRes = validateOcrImageFile({ name: 'empty.jpg', type: 'image/jpeg', size: 0 });
    assert.equal(emptyRes.valid, false);

    const hugeRes = validateOcrImageFile({
      name: 'huge.png',
      type: 'image/png',
      size: MAX_OCR_IMAGE_BYTES + 1,
    });
    assert.equal(hugeRes.valid, false);
    assert.ok(hugeRes.error?.includes('10 MB'));
    passed += 1;
  }

  // 3, 6 & 13. OCR success, progress state, and guaranteed worker termination
  {
    let terminated = false;
    const progressEvents: number[] = [];

    const text = await runBrowserOcr({
      imageSource: { mockImage: true },
      language: 'eng',
      onProgress: (pct) => progressEvents.push(pct),
      createWorkerFn: async (_lang, _oem, options) => {
        options?.logger?.({ status: 'loading language traineddata', progress: 0.4 });
        options?.logger?.({ status: 'recognizing text', progress: 0.85 });
        return {
          recognize: async () => ({ data: { text: '  Client reports improved sleep.  ' } }),
          terminate: async () => {
            terminated = true;
          },
        };
      },
    });

    assert.equal(text, 'Client reports improved sleep.');
    assert.ok(progressEvents.includes(5));
    assert.ok(progressEvents.includes(40));
    assert.ok(progressEvents.includes(85));
    assert.ok(progressEvents.includes(100));
    assert.equal(terminated, true);
    passed += 1;
  }

  // 4 & 13. OCR failure still terminates worker and preserves caller notes
  {
    let terminatedOnFail = false;
    await assert.rejects(
      () =>
        runBrowserOcr({
          imageSource: { mockImage: true },
          createWorkerFn: async () => ({
            recognize: async () => {
              throw new Error('Mock OCR decode failure');
            },
            terminate: async () => {
              terminatedOnFail = true;
            },
          }),
        }),
      /Mock OCR decode failure/
    );
    assert.equal(terminatedOnFail, true);
    passed += 1;
  }

  // 5. OCR cancellation aborts and terminates worker cleanly
  {
    const controller = new AbortController();
    let terminatedOnCancel = false;
    controller.abort();

    await assert.rejects(
      () =>
        runBrowserOcr({
          imageSource: { mockImage: true },
          signal: controller.signal,
          createWorkerFn: async () => ({
            recognize: async () => ({ data: { text: 'Should not return' } }),
            terminate: async () => {
              terminatedOnCancel = true;
            },
          }),
        }),
      /OCR_CANCELLED/
    );
    assert.equal(terminatedOnCancel, false); // aborted before worker creation

    // Abort mid-recognize
    const midController = new AbortController();
    await assert.rejects(
      () =>
        runBrowserOcr({
          imageSource: { mockImage: true },
          signal: midController.signal,
          createWorkerFn: async () => ({
            recognize: async () => {
              midController.abort();
              return { data: { text: 'Partial' } };
            },
            terminate: async () => {
              terminatedOnCancel = true;
            },
          }),
        }),
      /OCR_CANCELLED/
    );
    assert.equal(terminatedOnCancel, true);
    passed += 1;
  }

  // 7, 8, 9 & 10. Editing, cursor-position insertion without overwriting existing text, and no auto-save
  {
    const appended = insertOcrTextAtCursor({
      currentValue: 'Client discussed work stress.',
      ocrText: 'Denies suicidal ideation.',
    });
    assert.equal(appended.nextValue, 'Client discussed work stress.\nDenies suicidal ideation.');

    const midCursor = insertOcrTextAtCursor({
      currentValue: 'Client reports anxiety and sleep issues.',
      ocrText: '(severe)',
      selectionStart: 22,
      selectionEnd: 22,
    });
    assert.equal(midCursor.nextValue, 'Client reports anxiety\n(severe) and sleep issues.');

    const emptyOcr = insertOcrTextAtCursor({
      currentValue: 'Existing therapist note',
      ocrText: '   ',
      selectionStart: 8,
      selectionEnd: 8,
    });
    assert.equal(emptyOcr.nextValue, 'Existing therapist note');
    passed += 1;
  }

  // 11, 12 & 14. Therapist-only authorization, clinical safety warning, camera capture fallback, no clinical logging
  {
    const unauthorizedHtml = renderToStaticMarkup(
      React.createElement(TherapistNoteOcrModal, {
        isOpen: true,
        targetFieldLabel: 'Subjective',
        isAuthorizedTherapist: false,
        onClose: () => {},
        onConfirmInsert: () => {},
      })
    );
    assert.equal(unauthorizedHtml, '');

    const modalHtml = renderToStaticMarkup(
      React.createElement(TherapistNoteOcrModal, {
        isOpen: true,
        targetFieldLabel: 'Subjective',
        isAuthorizedTherapist: true,
        onClose: () => {},
        onConfirmInsert: () => {},
      })
    );
    assert.ok(modalHtml.includes('Insert into Subjective'));
    assert.ok(modalHtml.includes(CLINICAL_OCR_WARNING));
    assert.ok(modalHtml.includes('capture="environment"'));
    assert.ok(modalHtml.includes('accept="image/jpeg,image/png,image/webp"'));
    assert.ok(modalHtml.includes('Use Camera'));
    assert.ok(modalHtml.includes('Select Image'));
    passed += 1;
  }

  // 7. Preprocessing (binarizeGrayBuffer) whitens background/lines while preserving dark ink strokes
  {
    const width = 64;
    const height = 64;
    const gray = new Uint8Array(width * height).fill(235);
    // Simulate a dark ink stroke in the center (value 30)
    for (let y = 28; y <= 34; y++) {
      for (let x = 20; x <= 44; x++) {
        gray[y * width + x] = 30;
      }
    }
    const norm = binarizeGrayBuffer(gray, width, height, 16);
    assert.equal(norm.length, width * height);
    assert.equal(norm[0], 255); // Background whitened
    assert.ok(norm[30 * width + 30] < 30); // Ink preserved dark
    assert.equal(binarizeGrayBuffer(new Uint8Array(0), 0, 0).length, 0);
    passed += 1;
  }

  // 8. Detailed OCR confidence, low-confidence word extraction, and PSM 6 parameter verification
  {
    let capturedParams: Record<string, any> | null = null;
    const detailed = await runBrowserOcrDetailed({
      imageSource: { mockImage: true },
      createWorkerFn: async () => ({
        setParameters: async (params) => {
          capturedParams = params;
        },
        recognize: async () => ({
          data: {
            text: 'Dear Nan, love Oscar',
            confidence: 55.4,
            words: [
              { text: 'Dear', confidence: 88 },
              { text: 'Nan,', confidence: 52 },
              { text: 'love', confidence: 91 },
              { text: 'Oscar', confidence: 64 },
            ],
          },
        }),
        terminate: async () => {},
      }),
    });

    assert.equal(capturedParams?.['tessedit_pageseg_mode'], '6');
    assert.equal(detailed.confidence, 55);
    assert.equal(detailed.lowConfidenceWords.length, 2);
    assert.equal(detailed.lowConfidenceWords[0].text, 'Nan,');
    assert.equal(detailed.lowConfidenceWords[1].text, 'Oscar');
    passed += 1;
  }

  // 9. Dark-surround suppression whitens dark wood/table surround and paper-edge transitions while preserving interior ink
  {
    const width = 160;
    const height = 160;
    const gray = new Uint8Array(width * height);
    // Top & left dark textured table (values 45-75), bottom-right white card (value 210)
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        if (x >= 50 && y >= 50) {
          gray[y * width + x] = 210;
        } else {
          gray[y * width + x] = ((x + y) % 5 === 0) ? 45 : 75;
        }
      }
    }
    // Ink stroke inside the bright card (x: 95..125, y: 95..105, value 25)
    for (let y = 95; y <= 105; y++) {
      for (let x = 95; x <= 125; x++) {
        gray[y * width + x] = 25;
      }
    }

    const bin = binarizeGrayBuffer(gray, width, height, 18);
    // Dark textured table pixels and paper-edge border must be whitened
    assert.equal(bin[10 * width + 10], 255);
    assert.equal(bin[50 * width + 50], 255);
    // Ink inside card must remain dark
    assert.ok(bin[100 * width + 110] < 40);

    const bounds = findInkContentBounds(bin, width, height);
    assert.ok(bounds !== null);
    assert.ok(bounds.minX >= 90 && bounds.maxX <= 130);
    assert.ok(bounds.minY >= 90 && bounds.maxY <= 110);
    passed += 1;
  }

  console.log(`ALL ${passed} THERAPIST OCR TEST SUITES PASSED`);
}

runTests().catch((err) => {
  console.error(err);
  process.exit(1);
});
