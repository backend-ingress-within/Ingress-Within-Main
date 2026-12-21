import { NextRequest, NextResponse } from 'next/server';
import { V3TherapistProfileService } from '../../../../lib/v3/v3TherapistProfileService';

export const dynamic = 'force-dynamic';

/**
 * Public V3 Therapist Discovery API (`/api/v3/therapists`).
 * Returns strictly sanitized public DTOs for approved & published therapists only.
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const concern = searchParams.get('concern') || undefined;
    const gender = searchParams.get('gender') || undefined;
    const language = searchParams.get('language') || undefined;
    const search = searchParams.get('search') || undefined;
    const page = Number(searchParams.get('page') || '1');
    const limit = Number(searchParams.get('limit') || '6');

    const result = await V3TherapistProfileService.listPublicTherapists({
      concern,
      gender,
      language,
      search,
      page: Number.isFinite(page) ? page : 1,
      limit: Number.isFinite(limit) ? limit : 6,
    });

    return NextResponse.json(
      {
        success: true,
        ...result,
      },
      {
        headers: {
          'Cache-Control': 'no-store, max-age=0',
        },
      }
    );
  } catch (error: any) {
    console.error('[V3 Public Therapists GET] Error:', error?.message || error);
    return NextResponse.json(
      {
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Failed to load therapists.',
        },
      },
      { status: 500 }
    );
  }
}
