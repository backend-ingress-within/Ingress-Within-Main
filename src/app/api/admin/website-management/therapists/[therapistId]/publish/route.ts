import { NextRequest, NextResponse } from 'next/server';
import { requireAuthorizedAdmin } from '../../../../../../../lib/auth/adminAuthHelper';
import { V3TherapistProfileService } from '../../../../../../../lib/v3/v3TherapistProfileService';
import type { V3PublicationStatus } from '../../../../../../../lib/v3/v3TherapistTypes';

export const dynamic = 'force-dynamic';

const VALID_STATUSES = new Set<V3PublicationStatus>([
  'draft',
  'pending_review',
  'published',
  'unpublished',
  'archived',
]);

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ therapistId: string }> }
) {
  try {
    const admin = await requireAuthorizedAdmin(request);
    const { therapistId } = await context.params;
    const body = await request.json().catch(() => null);

    const targetStatus = body?.publicationStatus as V3PublicationStatus;
    if (!targetStatus || !VALID_STATUSES.has(targetStatus)) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: 'INVALID_STATUS',
            message: 'publicationStatus must be draft, pending_review, published, unpublished, or archived.',
          },
        },
        { status: 400 }
      );
    }

    const updated = await V3TherapistProfileService.updatePublicationStatus({
      therapistAccountId: therapistId,
      targetStatus,
      adminId: admin.adminId,
      actorType: admin.actorType,
      isFeatured: typeof body?.isFeatured === 'boolean' ? body.isFeatured : undefined,
    });

    return NextResponse.json({
      success: true,
      therapist: updated,
    });
  } catch (error: any) {
    const status =
      error?.status === 401 || error?.status === 403 || error?.code === 'ADMIN_UNAUTHORIZED'
        ? error.status || 403
        : error?.statusCode === 400 || Array.isArray(error?.validationErrors)
          ? 400
          : 500;
    return NextResponse.json(
      {
        success: false,
        validationErrors: error?.validationErrors || undefined,
        error: {
          code: status === 400 ? 'VALIDATION_FAILED' : 'PUBLISH_FAILED',
          message: error?.message || 'Failed to update publication status.',
        },
      },
      { status }
    );
  }
}
