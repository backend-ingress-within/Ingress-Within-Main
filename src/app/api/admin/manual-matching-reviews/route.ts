import { NextRequest, NextResponse } from 'next/server';
import { requireAuthorizedAdmin } from '../../../../lib/auth/adminAuthHelper';
import { getInMemoryManualReviews } from '../../../../lib/therapy/conversationalIntakeService';
import { adaptCallIntakeForMatchingEngine } from '../../../../lib/intake/intakeQuestionHelpers';
import { supabase } from '../../../../lib/db';

/**
 * GET /api/admin/manual-matching-reviews
 * =====================================
 * Retrieves unmatched therapy intakes requiring authorized clinical coordination.
 * Filterable by status: manual_review_required, under_review, therapist_identified,
 * awaiting_therapist_acceptance, client_contacted, resolved, closed.
 */
export async function GET(request: NextRequest) {
  try {
    await requireAuthorizedAdmin(request);

    const { searchParams } = new URL(request.url);
    const statusFilter = searchParams.get('status');

    // 1. Fetch from Supabase if table exists
    let dbReviews: any[] = [];
    try {
      let query = supabase
        .from('manual_matching_reviews')
        .select(`
          *,
          users:user_id (
            email,
            phone_number,
            profiles:profiles (
              full_name
            )
          )
        `)
        .order('created_at', { ascending: false });

      if (statusFilter && statusFilter !== 'all') {
        query = query.eq('review_status', statusFilter);
      }

      const { data } = await query.limit(100);
      if (data) dbReviews = data;
    } catch (dbErr) {
      console.warn('[GET /api/admin/manual-matching-reviews] DB query notice:', dbErr);
    }

    // 2. Fetch in-memory fallback reviews
    let memoryReviews = getInMemoryManualReviews();
    if (statusFilter && statusFilter !== 'all') {
      memoryReviews = memoryReviews.filter((r) => r.review_status === statusFilter);
    }

    // 3. Fallback: include forwarded call-assisted intake_cases if manual_matching_reviews table is absent or for prospective clients
    let intakeReviews: any[] = [];
    if (!statusFilter || statusFilter === 'all' || statusFilter === 'manual_review_required') {
      try {
        const { data: forwardedCases } = await supabase
          .from('intake_cases')
          .select('id, client_user_id, manual_matching_review_id, care_tier, answers, derived, created_at, updated_at')
          .not('manual_matching_review_id', 'is', null)
          .order('updated_at', { ascending: false })
          .limit(50);

        if (Array.isArray(forwardedCases)) {
          intakeReviews = forwardedCases.map((c: any) => {
            const answers = c.answers || {};
            const { clientAnswers } = adaptCallIntakeForMatchingEngine(answers, c.derived);
            return {
              id: c.manual_matching_review_id,
              reference_id: `CALL-${String(c.id).slice(0, 8).toUpperCase()}`,
              user_id: c.client_user_id || null,
              therapy_session_id: null,
              intake_id: null,
              therapy_type: 'Call-Assisted Intake',
              matching_requirements: {
                triage_tier: c.care_tier,
                suggested_level: c.derived?.level || 'none',
                concerns: Array.isArray(answers.concerns) ? answers.concerns : [],
                language: answers.language || null,
                gender_preference: answers.therapist_gender || null,
                budget: answers.budget || null,
              },
              client_preferences: {
                ...clientAnswers,
                contact_name: answers.b_name || 'Prospective Client',
                contact_email: answers.b_email || null,
                contact_phone: answers.b_phone || null,
                email: answers.b_email || null,
                phone: answers.b_phone || null,
                intake_case_id: c.id,
                triage_tier: c.care_tier,
                suggested_level: c.derived?.level || 'none',
                phq9: c.derived?.phq9 ?? null,
                gad7: c.derived?.gad7 ?? null,
              },
              no_match_reason: 'Forwarded from call-assisted intake review',
              unmet_criteria: [],
              review_status: 'manual_review_required',
              internal_notes: `Call-assisted intake completed (${c.care_tier} tier, suggested level: ${c.derived?.level || 'none'}).`,
              audit_trail: [],
              created_at: c.created_at,
              updated_at: c.updated_at,
            };
          });
        }
      } catch (intakeErr) {
        console.warn('[GET /api/admin/manual-matching-reviews] intake_cases fallback notice:', intakeErr);
      }
    }

    // 4. Deduplicate by reference_id
    const seenRefs = new Set<string>();
    const combined: any[] = [];

    for (const r of [...dbReviews, ...memoryReviews, ...intakeReviews]) {
      const ref = r.reference_id || r.id;
      if (!seenRefs.has(ref)) {
        seenRefs.add(ref);
        combined.push({
          ...r,
          clientName: r.users?.profiles?.full_name || r.client_preferences?.contact_name || r.client_preferences?.name || r.client_name || 'Client',
          clientEmail: r.users?.email || r.client_preferences?.contact_email || r.client_preferences?.email || r.client_email || 'N/A',
          clientPhone: r.users?.phone_number || r.client_preferences?.contact_phone || r.client_preferences?.phone || r.client_phone || 'N/A',
        });
      }
    }

    // Metrics summary
    const counts = {
      total: combined.length,
      manual_review_required: combined.filter((r) => r.review_status === 'manual_review_required').length,
      under_review: combined.filter((r) => r.review_status === 'under_review').length,
      therapist_identified: combined.filter((r) => r.review_status === 'therapist_identified').length,
      resolved: combined.filter((r) => r.review_status === 'resolved' || r.review_status === 'closed').length,
    };

    return NextResponse.json({
      success: true,
      counts,
      reviews: combined,
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: { code: error.code || 'UNAUTHORIZED_ADMIN', message: error.message || 'Unauthorized admin access.' } },
      { status: error.status || 401 }
    );
  }
}
