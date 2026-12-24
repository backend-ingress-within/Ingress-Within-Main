'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  DEFAULT_OCR_LANGUAGE,
  runBrowserOcr,
  validateOcrImageFile,
} from '../lib/ocr/therapistOcr';

/**
 * Rotates an image URL by `degrees` (0, 90, 180, 270) on an in-memory canvas
 * and returns a PNG Blob for client-side OCR without uploading anywhere.
 */
async function rotateImageToBlob(imageUrl: string, degrees: number): Promise<Blob> {
  const normalized = ((degrees % 360) + 360) % 360;
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const swap = normalized === 90 || normalized === 270;
      canvas.width = swap ? img.height : img.width;
      canvas.height = swap ? img.width : img.height;

      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Unable to prepare image canvas for OCR.'));
        return;
      }

      ctx.translate(canvas.width / 2, canvas.height / 2);
      ctx.rotate((normalized * Math.PI) / 180);
      ctx.drawImage(img, -img.width / 2, -img.height / 2);

      canvas.toBlob((blob) => {
        // Release canvas backing store promptly on mobile devices
        canvas.width = 0;
        canvas.height = 0;
        if (blob) resolve(blob);
        else reject(new Error('Failed to process rotated image.'));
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
      const imageInput =
        rotation % 360 === 0
          ? selectedFile
          : await rotateImageToBlob(previewUrl, rotation);

      const text = await runBrowserOcr({
        imageSource: imageInput,
        language,
        signal: controller.signal,
        onProgress: (pct, label) => {
          setProgress(pct);
          setStatusLabel(label);
        },
      });

      setExtractedText(text);
      setHasExtracted(true);
      if (!text) {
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
    hasExtracted,
    error,
    selectImageFile,
    rotateRight,
    extractText,
    cancelOcr,
    resetAll,
  };
}
