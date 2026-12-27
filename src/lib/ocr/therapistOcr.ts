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

function getIntegralLocalMean(
  integral: Int32Array,
  width: number,
  height: number,
  x: number,
  y: number,
  radius: number
): number {
  const w1 = width + 1;
  const x0 = Math.max(0, x - radius);
  const y0 = Math.max(0, y - radius);
  const x1 = Math.min(width - 1, x + radius);
  const y1 = Math.min(height - 1, y + radius);
  const count = (x1 - x0 + 1) * (y1 - y0 + 1);
  const sum =
    integral[(y1 + 1) * w1 + (x1 + 1)] -
    integral[y0 * w1 + (x1 + 1)] -
    integral[(y1 + 1) * w1 + x0] +
    integral[y0 * w1 + x0];
  return sum / count;
}

/**
 * Soft local background normalization using an integral image.
 * Whitens lined-notebook rules, rainbow screen moire, uneven room shadows,
 * and dark non-paper backgrounds (e.g. wooden tables/desks around a note card)
 * while preserving anti-aliased grayscale ink strokes for Tesseract's LSTM.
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

  const localMeans = new Float32Array(total);
  const meanHist = new Uint32Array(256);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x;
      const localMean = getIntegralLocalMean(integral, width, height, x, y, windowRadius);
      localMeans[idx] = localMean;
      meanHist[Math.max(0, Math.min(255, Math.round(localMean)))] += 1;
    }
  }

  // Detect bimodal dark-surround + bright-paper photos (e.g., white note card on dark table).
  let cum = 0;
  let p25Mean = 200;
  let p85Mean = 220;
  const p25Target = Math.floor(total * 0.25);
  const p85Target = Math.floor(total * 0.85);
  let gotP25 = false;
  for (let b = 0; b < 256; b++) {
    cum += meanHist[b];
    if (!gotP25 && cum >= p25Target) {
      p25Mean = b;
      gotP25 = true;
    }
    if (cum >= p85Target) {
      p85Mean = b;
      break;
    }
  }

  const hasDarkSurround = p85Mean - p25Mean > 35 && p85Mean >= 120;
  const paperFloor = hasDarkSurround ? Math.max(95, p85Mean * 0.72) : 0;

  const diffs = new Float32Array(total);
  const hist = new Uint32Array(256);
  let positiveTotal = 0;

  for (let i = 0; i < total; i++) {
    const localMean = localMeans[i];
    if (localMean < paperFloor) {
      diffs[i] = 0;
      continue;
    }
    const d = localMean - gray[i];
    diffs[i] = d;
    if (d > 0 && d < 256) {
      hist[Math.round(d)] += 1;
      positiveTotal += 1;
    }
  }

  // Suppress paper-to-table boundary lines where a wider neighborhood overlaps dark surround.
  if (hasDarkSurround) {
    const rEdge = windowRadius + 4;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const idx = y * width + x;
        if (diffs[idx] <= 0) continue;
        const nearMean = getIntegralLocalMean(integral, width, height, x, y, rEdge);
        if (nearMean < paperFloor) {
          diffs[idx] = 0;
        }
      }
    }
    hist.fill(0);
    positiveTotal = 0;
    for (let i = 0; i < total; i++) {
      const d = diffs[i];
      if (d > 0 && d < 256) {
        hist[Math.round(d)] += 1;
        positiveTotal += 1;
      }
    }
  }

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

  const lowCut = Math.max(14, Math.min(28, p98 * 0.28));
  const highCut = Math.max(lowCut + 20, p98 * 0.85);

  const out = new Uint8Array(total);
  for (let i = 0; i < total; i++) {
    const d = diffs[i];
    if (d <= lowCut) {
      out[i] = 255;
    } else if (d >= highCut) {
      out[i] = 0;
    } else {
      const t = (d - lowCut) / (highCut - lowCut);
      out[i] = Math.round(255 * (1 - t));
    }
  }

  return out;
}

/**
 * Find the tight bounding box of ink pixels in a binarized grayscale buffer
 * (0 = black ink, 255 = white paper), returning null if too few ink pixels exist.
 */
export function findInkContentBounds(
  bin: Uint8Array,
  width: number,
  height: number,
  inkThreshold = 180
): { minX: number; minY: number; maxX: number; maxY: number } | null {
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;
  let inkPixels = 0;

  for (let y = 0; y < height; y++) {
    const rowOffset = y * width;
    for (let x = 0; x < width; x++) {
      if (bin[rowOffset + x] < inkThreshold) {
        inkPixels++;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (inkPixels < 20 || maxX <= minX || maxY <= minY) return null;
  return { minX, minY, maxX, maxY };
}

export interface OcrWordConfidence {
  text: string;
  confidence: number;
}

export interface BrowserOcrDetailedResult {
  text: string;
  confidence: number | null;
  lowConfidenceWords: OcrWordConfidence[];
}

export interface TesseractWorkerLike {
  recognize: (image: any) => Promise<{
    data?: {
      text?: string;
      confidence?: number;
      words?: Array<{ text?: string; confidence?: number }>;
    };
  }>;
  setParameters?: (params: Record<string, any>) => Promise<any>;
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
 * Executes browser-based Tesseract.js OCR, returning extracted text along with
 * heuristic confidence and uncertain words, and guarantees worker termination.
 */
export async function runBrowserOcrDetailed({
  imageSource,
  language = DEFAULT_OCR_LANGUAGE,
  onProgress,
  signal,
  createWorkerFn,
}: RunBrowserOcrParams): Promise<BrowserOcrDetailedResult> {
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

    if (typeof worker.setParameters === 'function') {
      await worker.setParameters({ tessedit_pageseg_mode: '6' as any });
    }

    const result = await worker.recognize(imageSource);

    if (aborted || signal?.aborted) {
      throw new Error('OCR_CANCELLED');
    }

    const rawConfidence = result?.data?.confidence;
    const confidence =
      typeof rawConfidence === 'number' && Number.isFinite(rawConfidence)
        ? Math.max(0, Math.min(100, Math.round(rawConfidence)))
        : null;

    const rawWords = Array.isArray(result?.data?.words) ? result.data.words : [];
    const lowConfidenceWords: OcrWordConfidence[] = rawWords
      .filter(
        (w) =>
          typeof w?.text === 'string' &&
          w.text.trim().length > 0 &&
          typeof w?.confidence === 'number' &&
          w.confidence < 70
      )
      .slice(0, 20)
      .map((w) => ({
        text: (w.text || '').trim(),
        confidence: Math.round(w.confidence || 0),
      }));

    onProgress?.(100, 'Text extraction complete');
    return {
      text: (result?.data?.text || '').trim(),
      confidence,
      lowConfidenceWords,
    };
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

export async function runBrowserOcr(params: RunBrowserOcrParams): Promise<string> {
  const detailed = await runBrowserOcrDetailed(params);
  return detailed.text;
}
