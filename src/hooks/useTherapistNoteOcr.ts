'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  DEFAULT_OCR_LANGUAGE,
  OcrWordConfidence,
  binarizeGrayBuffer,
  findInkContentBounds,
  runBrowserOcrDetailed,
  validateOcrImageFile,
} from '../lib/ocr/therapistOcr';

/**
 * Prepares an image URL for Tesseract.js in-browser:
 * - Applies user rotation (0, 90, 180, 270)
 * - Normalizes resolution (up to 1800px wide) without artificial border padding
 * - Runs paper-aware local background removal to strip lined paper, shadows, moire & dark tables
 * - Crops to detected ink bounds with clean white padding and upscales small regions for Tesseract
 */
async function prepareImageForOcr(imageUrl: string, degrees: number): Promise<Blob> {
  const normalized = ((degrees % 360) + 360) % 360;
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const swap = normalized === 90 || normalized === 270;
      const srcW = swap ? img.height : img.width;
      const srcH = swap ? img.width : img.height;

      const maxDim = 1800;
      const minWidth = 1000;
      let scale = 1;
      if (srcW > maxDim || srcH > maxDim) {
        scale = maxDim / Math.max(srcW, srcH);
      } else if (srcW < minWidth) {
        scale = Math.min(2, minWidth / Math.max(1, srcW));
      }

      const w = Math.max(1, Math.round(srcW * scale));
      const h = Math.max(1, Math.round(srcH * scale));

      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;

      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Unable to prepare image canvas for OCR.'));
        return;
      }

      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, w, h);
      ctx.save();
      ctx.translate(w / 2, h / 2);
      ctx.rotate((normalized * Math.PI) / 180);
      ctx.drawImage(img, (-img.width * scale) / 2, (-img.height * scale) / 2, img.width * scale, img.height * scale);
      ctx.restore();

      const imgData = ctx.getImageData(0, 0, w, h);
      const rgba = imgData.data;
      const gray = new Uint8Array(w * h);
      for (let i = 0, p = 0; i < rgba.length; i += 4, p++) {
        gray[p] = Math.round(0.299 * rgba[i] + 0.587 * rgba[i + 1] + 0.114 * rgba[i + 2]);
      }

      const bin = binarizeGrayBuffer(gray, w, h, 26);
      for (let i = 0, p = 0; i < rgba.length; i += 4, p++) {
        const v = bin[p];
        rgba[i] = v;
        rgba[i + 1] = v;
        rgba[i + 2] = v;
        rgba[i + 3] = 255;
      }
      ctx.putImageData(imgData, 0, 0);

      // Crop to ink bounds (removes blank outer desk/margin area) and add clean white padding
      const bounds = findInkContentBounds(bin, w, h);
      const cropPad = 16;
      const sx = bounds ? Math.max(0, bounds.minX - cropPad) : 0;
      const sy = bounds ? Math.max(0, bounds.minY - cropPad) : 0;
      const sw = bounds ? Math.min(w, bounds.maxX + 1 + cropPad) - sx : w;
      const sh = bounds ? Math.min(h, bounds.maxY + 1 + cropPad) - sy : h;

      const roiScale = sw < 1200 ? Math.min(2, 1200 / Math.max(1, sw)) : 1;
      const dstW = Math.max(1, Math.round(sw * roiScale));
      const dstH = Math.max(1, Math.round(sh * roiScale));
      const pad = 32;

      const outCanvas = document.createElement('canvas');
      outCanvas.width = dstW + pad * 2;
      outCanvas.height = dstH + pad * 2;
      const outCtx = outCanvas.getContext('2d');
      if (!outCtx) {
        canvas.width = 0;
        canvas.height = 0;
        reject(new Error('Unable to finalize OCR image canvas.'));
        return;
      }

      outCtx.fillStyle = '#FFFFFF';
      outCtx.fillRect(0, 0, outCanvas.width, outCanvas.height);
      outCtx.imageSmoothingEnabled = true;
      outCtx.imageSmoothingQuality = 'high';
      outCtx.drawImage(canvas, sx, sy, sw, sh, pad, pad, dstW, dstH);

      canvas.width = 0;
      canvas.height = 0;

      outCanvas.toBlob((blob) => {
        outCanvas.width = 0;
        outCanvas.height = 0;
        if (blob) resolve(blob);
        else reject(new Error('Failed to process image for OCR.'));
      }, 'image/png');
    };
    img.onerror = () => reject(new Error('Unable to load image for OCR.'));
    img.src = imageUrl;
  });
}

export function useTherapistNoteOcr() {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [rotation, setRotation] = useState<number>(0);
  const [language, setLanguage] = useState<string>(DEFAULT_OCR_LANGUAGE);
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [progress, setProgress] = useState<number>(0);
  const [statusLabel, setStatusLabel] = useState<string>('');
  const [extractedText, setExtractedText] = useState<string>('');
  const [confidence, setConfidence] = useState<number | null>(null);
  const [lowConfidenceWords, setLowConfidenceWords] = useState<OcrWordConfidence[]>([]);
  const [hasExtracted, setHasExtracted] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const abortControllerRef = useRef<AbortController | null>(null);
  const previewUrlRef = useRef<string | null>(null);

  const revokePreview = useCallback(() => {
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
    setPreviewUrl(null);
  }, []);

  const resetAll = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    revokePreview();
    setSelectedFile(null);
    setRotation(0);
    setIsProcessing(false);
    setProgress(0);
    setStatusLabel('');
    setExtractedText('');
    setConfidence(null);
    setLowConfidenceWords([]);
    setHasExtracted(false);
    setError(null);
  }, [revokePreview]);

  const selectImageFile = useCallback(
    (file: File | null | undefined) => {
      setError(null);
      const validation = validateOcrImageFile(file);
      if (!validation.valid || !file) {
        setError(validation.error || 'Invalid image file.');
        return false;
      }

      revokePreview();
      const nextUrl = URL.createObjectURL(file);
      previewUrlRef.current = nextUrl;
      setPreviewUrl(nextUrl);
      setSelectedFile(file);
      setRotation(0);
      setExtractedText('');
      setConfidence(null);
      setLowConfidenceWords([]);
      setHasExtracted(false);
      setProgress(0);
      setStatusLabel('');
      return true;
    },
    [revokePreview]
  );

  const rotateRight = useCallback(() => {
    setRotation((prev) => (prev + 90) % 360);
  }, []);

  const cancelOcr = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setIsProcessing(false);
    setProgress(0);
    setStatusLabel('OCR cancelled.');
  }, []);

  const extractText = useCallback(async () => {
    if (!selectedFile || !previewUrl) {
      setError('Please select or capture an image first.');
      return;
    }

    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setIsProcessing(true);
    setError(null);
    setProgress(5);
    setStatusLabel('Preparing image...');

    try {
      const imageInput = await prepareImageForOcr(previewUrl, rotation);

      const result = await runBrowserOcrDetailed({
        imageSource: imageInput,
        language,
        signal: controller.signal,
        onProgress: (pct, label) => {
          setProgress(pct);
          setStatusLabel(label);
        },
      });

      setExtractedText(result.text);
      setConfidence(result.confidence);
      setLowConfidenceWords(result.lowConfidenceWords);
      setHasExtracted(true);
      if (!result.text) {
        setError('No readable text was detected in this image. You can try rotating the image or type directly.');
      }
    } catch (err: any) {
      if (err?.message === 'OCR_CANCELLED' || controller.signal.aborted) {
        return;
      }
      const rawMsg = String(err?.message || '');
      const isNetworkOrFetch =
        /failed to fetch|network|enotfound|offline|load/i.test(rawMsg);
      setError(
        isNetworkOrFetch
          ? 'Unable to load the browser OCR model (check your internet connection). Your original notes remain unchanged and you can continue typing manually.'
          : rawMsg || 'Unable to extract text from this image. Your original notes remain unchanged.'
      );
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }
      setIsProcessing(false);
    }
  }, [selectedFile, previewUrl, rotation, language]);

  // Release object URL and terminate any active OCR worker on unmount
  useEffect(() => {
    return () => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
        abortControllerRef.current = null;
      }
      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current);
        previewUrlRef.current = null;
      }
    };
  }, []);

  return {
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
  };
}
