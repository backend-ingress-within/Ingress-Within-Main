import { NextRequest, NextResponse } from 'next/server';
import { randomUUID } from 'crypto';
import { requireAuthorizedAdmin } from '../../../../../lib/auth/adminAuthHelper';
import {
  VERIFICATION_BUCKET,
  resolveTherapistPhotoUrl,
} from '../../../../../lib/therapist/photoUrlResolver';
import { supabase } from '../../../../../lib/db';

export const runtime = 'nodejs';

const MAX_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

function sanitizeFilename(name: string) {
  return name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(-140);
}

export async function POST(request: NextRequest) {
  try {
    await requireAuthorizedAdmin(request);

    const form = await request.formData();
    const file = form.get('file');
    const therapistId = String(form.get('therapistId') || '').trim();

    if (!therapistId || !/^[0-9a-fA-F-]{36}$/.test(therapistId)) {
      return NextResponse.json(
        { success: false, error: { code: 'INVALID_THERAPIST_ID', message: 'Valid therapistId is required.' } },
        { status: 400 }
      );
    }

    if (!(file instanceof File)) {
      return NextResponse.json(
        { success: false, error: { code: 'FILE_REQUIRED', message: 'An image file is required.' } },
        { status: 400 }
      );
    }

    if (file.size <= 0 || file.size > MAX_BYTES) {
      return NextResponse.json(
        { success: false, error: { code: 'FILE_TOO_LARGE', message: 'Image must be 5 MB or smaller.' } },
        { status: 400 }
      );
    }

    if (!ALLOWED_MIME_TYPES.has(file.type)) {
      return NextResponse.json(
        {
          success: false,
          error: { code: 'UNSUPPORTED_FILE_TYPE', message: 'Only JPEG, PNG, and WebP images are allowed.' },
        },
        { status: 400 }
      );
    }

    const safeName = sanitizeFilename(file.name || 'portrait.jpg');
    const storagePath = `v3-public-profiles/${therapistId}/${randomUUID()}-${safeName}`;
    const buffer = Buffer.from(await file.arrayBuffer());

    let persistedPath = storagePath;
    try {
      const { error: uploadError } = await supabase.storage
        .from(VERIFICATION_BUCKET)
        .upload(storagePath, buffer, { contentType: file.type, upsert: true });

      if (uploadError) {
        console.warn('[AdminWebsiteManagementUpload] Storage fallback:', uploadError.message);
        persistedPath = `data:${file.type};base64,${buffer.toString('base64')}`;
      }
    } catch (err: any) {
      console.warn('[AdminWebsiteManagementUpload] Exception fallback:', err?.message);
      persistedPath = `data:${file.type};base64,${buffer.toString('base64')}`;
    }

    const resolvedUrl = await resolveTherapistPhotoUrl(persistedPath, null);

    return NextResponse.json({
      success: true,
      path: persistedPath,
      resolvedUrl: resolvedUrl || persistedPath,
    });
  } catch (error: any) {
    const status =
      error?.status === 401 || error?.status === 403 || error?.code === 'ADMIN_UNAUTHORIZED'
        ? error.status || 403
        : 500;
    return NextResponse.json(
      { success: false, error: { code: 'UPLOAD_FAILED', message: error?.message || 'Upload failed.' } },
      { status }
    );
  }
}
