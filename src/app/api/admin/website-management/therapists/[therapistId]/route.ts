import { NextRequest, NextResponse } from 'next/server';
import { requireAuthorizedAdmin } from '../../../../../../lib/auth/adminAuthHelper';
import { V3TherapistProfileService } from '../../../../../../lib/v3/v3TherapistProfileService';
import { supabase } from '../../../../../../lib/db';

export const dynamic = 'force-dynamic';

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ therapistId: string }> }
) {
  try {
    await requireAuthorizedAdmin(request);
    const { therapistId } = await context.params;
    const therapist = await V3TherapistProfileService.getAdminTherapistByAccountId(therapistId);

    if (!therapist) {
      return NextResponse.json(
        { success: false, error: { code: 'NOT_FOUND', message: 'Therapist not found.' } },
        { status: 404 }
      );
    }

    const { data: auditLogs } = await supabase
      .from('admin_audit_logs')
      .select('id, actor_id, actor_type, action, metadata, created_at')
      .eq('entity_type', 'v3_therapist_public_profile')
      .eq('entity_id', therapistId)
      .order('created_at', { ascending: false })
      .limit(20);

    return NextResponse.json({
      success: true,
      therapist,
      auditLogs: auditLogs || [],
    });
  } catch (error: any) {
    const status =
      error?.status === 401 || error?.status === 403 || error?.code === 'ADMIN_UNAUTHORIZED'
        ? error.status || 403
        : 500;
    return NextResponse.json(
      { success: false, error: { code: status === 500 ? 'ERROR' : 'UNAUTHORIZED', message: error?.message || 'Failed to load therapist.' } },
      { status }
    );
  }
}

export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ therapistId: string }> }
) {
  try {
    const admin = await requireAuthorizedAdmin(request);
    const { therapistId } = await context.params;
    const body = await request.json().catch(() => null);

    if (!body || typeof body !== 'object') {
      return NextResponse.json(
        { success: false, error: { code: 'INVALID_BODY', message: 'Invalid JSON payload.' } },
        { status: 400 }
      );
    }

    const saved = await V3TherapistProfileService.saveProfileDraft({
      therapistAccountId: therapistId,
      input: {
        displayName: String(body.displayName || ''),
        designation: typeof body.designation === 'string' ? body.designation : '',
        gender: typeof body.gender === 'string' ? body.gender : '',
        shortIntro: typeof body.shortIntro === 'string' ? body.shortIntro : '',
        professionalBio: typeof body.professionalBio === 'string' ? body.professionalBio : '',
        profileImagePath:
          body.profileImagePath === null || typeof body.profileImagePath === 'string'
            ? body.profileImagePath
            : undefined,
        qualifications: Array.isArray(body.qualifications) ? body.qualifications : [],
        approachDescription:
          typeof body.approachDescription === 'string' ? body.approachDescription : '',
        therapeuticApproaches: Array.isArray(body.therapeuticApproaches)
          ? body.therapeuticApproaches
          : [],
        specialisations: Array.isArray(body.specialisations) ? body.specialisations : [],
        languages: Array.isArray(body.languages) ? body.languages : [],
        yearsExperience:
          body.yearsExperience !== null && body.yearsExperience !== '' && body.yearsExperience !== undefined
            ? Number(body.yearsExperience)
            : null,
        professionalHighlights: Array.isArray(body.professionalHighlights)
          ? body.professionalHighlights
          : [],
        showSessionCount: body.showSessionCount !== false,
        showPricing: body.showPricing !== false,
        publicSessionFee:
          body.publicSessionFee !== null && body.publicSessionFee !== '' && body.publicSessionFee !== undefined
            ? Number(body.publicSessionFee)
            : null,
        isFeatured: Boolean(body.isFeatured),
        displayOrder:
          body.displayOrder !== undefined && body.displayOrder !== ''
            ? Number(body.displayOrder)
            : 100,
      },
      adminId: admin.adminId,
      actorType: admin.actorType,
    });

    return NextResponse.json({
      success: true,
      therapist: saved,
    });
  } catch (error: any) {
    const status =
      error?.status === 401 || error?.status === 403 || error?.code === 'ADMIN_UNAUTHORIZED'
        ? error.status || 403
        : error?.message?.includes('required')
          ? 400
          : 500;
    return NextResponse.json(
      { success: false, error: { code: 'SAVE_FAILED', message: error?.message || 'Failed to save draft.' } },
      { status }
    );
  }
}
