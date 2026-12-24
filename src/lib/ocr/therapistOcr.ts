/**
 * Browser-based OCR utilities for Therapist Clinical Notes (Tesseract.js).
 * Runs strictly on the client device — no image uploads to Supabase Storage,
 * no external OCR APIs, no AI interpretation, and no clinical text logging.
 */

export const ALLOWED_OCR_IMAGE_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
]);

export const MAX_OCR_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB

export interface OcrLanguageOption {
  code: string;
  label: string;
}

export const SUPPORTED_OCR_LANGUAGES: readonly OcrLanguageOption[] = [
  { code: 'eng', label: 'English' },
];

export const DEFAULT_OCR_LANGUAGE = 'eng';

export const CLINICAL_OCR_WARNING =
  'Text extracted from images may contain errors. Please verify all details before inserting them into your notes.';

export const CLINICAL_OCR_HANDWRITING_NOTE =
  'Browser OCR works best on printed text and clear block handwriting. Cursive or low-contrast handwriting may produce significant errors.';

export const CLINICAL_OCR_CHECKLIST: readonly string[] = [
  'Medication names and dosages',
  'Dates and numeric values',
  'Symptoms and clinical observations',
  'Risk and safety statements',
  'Negations (e.g., "no", "not", "denies")',
];

export interface OcrFileLike {
  name?: string;
  type?: string;
  size?: number;
}

export function validateOcrImageFile(file: OcrFileLike | null | undefined): {
  valid: boolean;
  error?: string;
} {
  if (!file) {
    return { valid: false, error: 'Please select an image file.' };
  }

  const mime = (file.type || '').toLowerCase();
  if (!ALLOWED_OCR_IMAGE_TYPES.has(mime)) {
    return {
      valid: false,
      error: 'Unsupported image format. Please choose a JPEG, PNG, or WebP image.',
    };
  }

  const size = typeof file.size === 'number' ? file.size : 0;
  if (size <= 0) {
    return { valid: false, error: 'The selected image file is empty.' };
  }

  if (size > MAX_OCR_IMAGE_BYTES) {
    return {
      valid: false,
      error: 'Image file is too large. Maximum supported size is 10 MB.',
    };
  }

  return { valid: true };
}

/**
 * Inserts therapist-reviewed OCR text at the active cursor/selection position,
 * preserving all existing note content.
 */
export function insertOcrTextAtCursor(params: {
  currentValue: string;
  ocrText: string;
  selectionStart?: number | null;
  selectionEnd?: number | null;
}): {
  nextValue: string;
  nextCursorPosition: number;
} {
  const currentValue = params.currentValue || '';
  const cleanOcr = (params.ocrText || '').trim();
  if (!cleanOcr) {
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

  const needsLeadingBreak = before.length > 0 && !/[\s\n]$/.test(before);
  const needsTrailingSpace = after.length > 0 && !/^[\s\n]/.test(after);

  const inserted = `${needsLeadingBreak ? '\n' : ''}${cleanOcr}${needsTrailingSpace ? ' ' : ''}`;
  const nextValue = `${before}${inserted}${after}`;
  const nextCursorPosition = before.length + inserted.length;

  return { nextValue, nextCursorPosition };
}

/**
 * Pure pixel-buffer adaptive binarization using an integral image.
 * Strips lined-notebook rules, rainbow screen moire, and uneven room shadows
 * while adapting automatically to both high-contrast ink and low-contrast print.
 */
export function binarizeGrayBuffer(
  gray: Uint8Array,
  width: number,
  height: number,
  windowRadius = 26
): Uint8Array {
  const total = width * height;
  if (total === 0) return new Uint8Array(0);

  const w1 = width + 1;
  const integral = new Int32Array(w1 * (height + 1));

  for (let y = 0; y < height; y++) {
    let rowSum = 0;
    const rowOffset = y * width;
    const intRowOffset = (y + 1) * w1;
    const prevIntRowOffset = y * w1;
    for (let x = 0; x < width; x++) {
      rowSum += gray[rowOffset + x];
      integral[intRowOffset + x + 1] = integral[prevIntRowOffset + x + 1] + rowSum;
    }
  }

  // First pass: measure contrast distribution (localMean - pixel)
  const diffs = new Int16Array(total);
  const hist = new Uint32Array(256);

  for (let y = 0; y < height; y++) {
    const y0 = Math.max(0, y - windowRadius);
    const y1 = Math.min(height - 1, y + windowRadius);
    for (let x = 0; x < width; x++) {
      const x0 = Math.max(0, x - windowRadius);
      const x1 = Math.min(width - 1, x + windowRadius);
      const count = (x1 - x0 + 1) * (y1 - y0 + 1);
      const sum =
        integral[(y1 + 1) * w1 + (x1 + 1)] -
        integral[y0 * w1 + (x1 + 1)] -
        integral[(y1 + 1) * w1 + x0] +
        integral[y0 * w1 + x0];
      const localMean = sum / count;
      const diff = Math.round(localMean - gray[y * width + x]);
      diffs[y * width + x] = diff;
      if (diff > 0 && diff < 256) {
        hist[diff] += 1;
      }
    }
  }

  // Estimate 98th-percentile positive contrast to adapt threshold between
  // low-contrast print and high-contrast ink on lined paper
  let positiveTotal = 0;
  for (let i = 1; i < 256; i++) positiveTotal += hist[i];
  let p98 = 60;
  if (positiveTotal > 0) {
    const target = Math.floor(positiveTotal * 0.98);
    let acc = 0;
    for (let i = 1; i < 256; i++) {
      acc += hist[i];
      if (acc >= target) {
        p98 = i;
        break;
      }
    }
  }

  const adaptiveDelta = Math.max(22, Math.min(56, Math.round(p98 * 0.42)));

  const out = new Uint8Array(total);
  for (let i = 0; i < total; i++) {
    out[i] = diffs[i] > adaptiveDelta ? 0 : 255;
  }

  // Light 3x3 isolated-pixel despeckle (removes single-dot noise without eroding strokes)
  const clean = new Uint8Array(out);
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const idx = y * width + x;
      if (out[idx] === 0) {
        let darkNeighbors = 0;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            if (dx === 0 && dy === 0) continue;
            if (out[(y + dy) * width + (x + dx)] === 0) darkNeighbors++;
          }
        }
        if (darkNeighbors === 0) {
          clean[idx] = 255;
        }
      }
    }
  }

  return clean;
}

export interface TesseractWorkerLike {
  recognize: (image: any) => Promise<{ data?: { text?: string } }>;
  terminate: () => Promise<any>;
}

export type CreateTesseractWorkerFn = (
  lang: string,
  oem?: number,
  options?: { logger?: (m: { status?: string; progress?: number }) => void }
) => Promise<TesseractWorkerLike>;

export interface RunBrowserOcrParams {
  imageSource: any;
  language?: string;
  onProgress?: (progressPct: number, statusText: string) => void;
  signal?: AbortSignal;
  createWorkerFn?: CreateTesseractWorkerFn;
}

/**
 * Executes browser-based Tesseract.js OCR and guarantees worker termination
 * in a `finally` block so memory and worker threads are released.
 */
export async function runBrowserOcr({
  imageSource,
  language = DEFAULT_OCR_LANGUAGE,
  onProgress,
  signal,
  createWorkerFn,
}: RunBrowserOcrParams): Promise<string> {
  if (!imageSource) {
    throw new Error('No image provided for OCR.');
  }

  if (signal?.aborted) {
    throw new Error('OCR_CANCELLED');
  }

  let worker: TesseractWorkerLike | null = null;
  let aborted = false;

  const onAbort = () => {
    aborted = true;
    if (worker) {
      worker.terminate().catch(() => {});
    }
  };

  signal?.addEventListener('abort', onAbort, { once: true });

  try {
    onProgress?.(5, 'Initializing OCR engine...');

    let factory: CreateTesseractWorkerFn;
    if (createWorkerFn) {
      factory = createWorkerFn;
    } else {
      const tesseract = await import('tesseract.js');
      factory = tesseract.createWorker as unknown as CreateTesseractWorkerFn;
    }

    if (aborted || signal?.aborted) {
      throw new Error('OCR_CANCELLED');
    }

    worker = await factory(language, 1, {
      logger: (m) => {
        if (aborted || signal?.aborted) return;
        const pct =
          typeof m?.progress === 'number'
            ? Math.min(99, Math.max(10, Math.round(m.progress * 100)))
            : 15;
        const label =
          m?.status === 'recognizing text'
            ? 'Extracting text from image...'
            : 'Preparing OCR model...';
        onProgress?.(pct, label);
      },
    });

    if (aborted || signal?.aborted) {
      throw new Error('OCR_CANCELLED');
    }

    const result = await worker.recognize(imageSource);

    if (aborted || signal?.aborted) {
      throw new Error('OCR_CANCELLED');
    }

    onProgress?.(100, 'Text extraction complete');
    return (result?.data?.text || '').trim();
  } finally {
    signal?.removeEventListener('abort', onAbort);
    if (worker) {
      try {
        await worker.terminate();
      } catch {
        // Ignore worker termination cleanup errors
      }
      worker = null;
    }
  }
}
