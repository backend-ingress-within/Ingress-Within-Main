import { NextRequest, NextResponse } from 'next/server';
import { requireAuthorizedAdmin } from '../../../../../lib/auth/adminAuthHelper';
import { V3TherapistProfileService } from '../../../../../lib/v3/v3TherapistProfileService';
import {
  V3_CANONICAL_CONCERNS,
  V3_COMMON_APPROACHES,
  V3_COMMON_LANGUAGES,
} from '../../../../../lib/v3/v3TherapistTypes';
import { V3_WEBSITE_MODULES } from '../../../../../lib/v3/v3WebsiteContentService';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    await requireAuthorizedAdmin(request);
    const therapists = await V3TherapistProfileService.listAdminTherapists();

    return NextResponse.json({
      success: true,
      therapists,
      modules: V3_WEBSITE_MODULES,
      taxonomy: {
        concerns: V3_CANONICAL_CONCERNS,
        languages: V3_COMMON_LANGUAGES,
        approaches: V3_COMMON_APPROACHES,
      },
    });
  } catch (error: any) {
    const status =
      error?.status === 401 || error?.status === 403 || error?.code === 'ADMIN_UNAUTHORIZED'
        ? error.status || 403
        : 500;
    return NextResponse.json(
      {
        success: false,
        error: {
          code: status === 500 ? 'INTERNAL_ERROR' : 'UNAUTHORIZED',
          message: error?.message || 'Failed to load Website Management data.',
        },
      },
      { status }
    );
  }
}
