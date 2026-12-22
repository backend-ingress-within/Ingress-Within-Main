import { revalidatePath } from 'next/cache';
import { supabase } from '../db';
import { AdminAuditService } from '../admin/adminAuditService';
import { resolveTherapistPhotoUrl, pickRawTherapistPhoto } from '../therapist/photoUrlResolver';
import {
  V3AdminTherapistRecord,
  V3PublicationStatus,
  V3PublicListingFilters,
  V3PublicListingResponse,
  V3PublicTherapistDTO,
  V3QualificationEntry,
  V3TherapistProfileInput,
  computeCompletedSessionCounts,
  evaluateTherapistEligibility,
  toPublicTherapistDTO,
  validateProfileForPublication,
} from './v3TherapistTypes';

const DEFAULT_PAGE_SIZE = 5;
const MAX_PAGE_SIZE = 50;

function safeRevalidateV3Therapists() {
  try {
    revalidatePath('/v3/therapists');
  } catch {
    // Ignore outside Next.js request/build lifecycle (e.g., CLI unit tests)
  }
}

function normalizeStringArray(val: unknown): string[] {
  if (!Array.isArray(val)) return [];
  return val
    .map((item) => (typeof item === 'string' ? item.trim() : ''))
    .filter(Boolean);
}

function normalizeQualifications(val: unknown): V3QualificationEntry[] {
  if (!Array.isArray(val)) return [];
  return val
    .filter((item): item is Record<string, any> => Boolean(item && typeof item === 'object'))
    .map((item) => ({
      title: typeof item.title === 'string' ? item.title.trim() : '',
      institution: typeof item.institution === 'string' ? item.institution.trim() : undefined,
      registration_number:
        typeof item.registration_number === 'string' ? item.registration_number.trim() : undefined,
      show_registration_publicly: Boolean(item.show_registration_publicly),
    }))
    .filter((q) => q.title.length > 0);
}

function buildFallbackQualifications(profile: any, appAnswers: any): V3QualificationEntry[] {
  const entries: V3QualificationEntry[] = [];
  const qual = typeof profile?.qualification === 'string' ? profile.qualification.trim() : '';
  const institution =
    typeof appAnswers?.institution === 'string'
      ? appAnswers.institution.trim()
      : typeof appAnswers?.university === 'string'
        ? appAnswers.university.trim()
        : undefined;
  const regNo =
    typeof appAnswers?.registrationNumber === 'string'
      ? appAnswers.registrationNumber.trim()
      : typeof appAnswers?.rciNumber === 'string'
        ? appAnswers.rciNumber.trim()
        : undefined;

  if (qual) {
    entries.push({
      title: qual,
      institution,
      registration_number: regNo,
      show_registration_publicly: false,
    });
  }
  return entries;
}

export class V3TherapistProfileService {
  /**
   * Public listing query for `/v3/therapists`.
   * Enforces strict server-side visibility & DTO projection:
   * - Only returns therapists with active/approved/verified/can_practice account
   *   AND `v3_therapist_public_profiles.publication_status === 'published'`.
   * - Never leaks private contact details, verification docs, or internal notes.
   */
  static async listPublicTherapists(
    filters: V3PublicListingFilters = {}
  ): Promise<V3PublicListingResponse> {
    const page = Math.max(1, Number(filters.page) || 1);
    const limit = Math.min(MAX_PAGE_SIZE, Math.max(1, Number(filters.limit) || DEFAULT_PAGE_SIZE));

    const { data: pubRows, error: pubError } = await supabase
      .from('v3_therapist_public_profiles')
      .select(`
        id,
        therapist_account_id,
        display_name,
        designation,
        gender,
        short_intro,
        professional_bio,
        profile_image_path,
        qualifications,
        approach_description,
        therapeutic_approaches,
        specialisations,
        languages,
        years_experience,
        professional_highlights,
        show_session_count,
        show_pricing,
        public_session_fee,
        is_featured,
        display_order,
        publication_status
      `)
      .eq('publication_status', 'published')
      .order('is_featured', { ascending: false })
      .order('display_order', { ascending: true })
      .order('display_name', { ascending: true });

    if (pubError) {
      if (pubError.code === 'PGRST205' || pubError.code === '42P01') {
        return {
          therapists: [],
          totalCount: 0,
          filteredCount: 0,
          page,
          limit,
          hasMore: false,
          filterOptions: { concerns: [], genders: [], languages: [] },
        };
      }
      throw new Error(`Failed to load V3 public therapist profiles: ${pubError.message}`);
    }

    const rows = pubRows || [];
    if (rows.length === 0) {
      return {
        therapists: [],
        totalCount: 0,
        filteredCount: 0,
        page,
        limit,
        hasMore: false,
        filterOptions: { concerns: [], genders: [], languages: [] },
      };
    }

    const accountIds = rows.map((r: any) => r.therapist_account_id).filter(Boolean);

    const [{ data: accounts }, { data: appointments }] = await Promise.all([
      supabase
        .from('therapist_accounts')
        .select('id, status, application_status, verification_status, can_practice, per_session_fee')
        .in('id', accountIds),
      supabase
        .from('therapist_clinical_appointments')
        .select('therapist_account_id, status, attendance_status')
        .in('therapist_account_id', accountIds)
        .eq('status', 'completed'),
    ]);

    const accountMap = new Map<string, any>((accounts || []).map((a: any) => [a.id, a]));
    const sessionCounts = computeCompletedSessionCounts(appointments || []);

    const allPublishedDTOs: V3PublicTherapistDTO[] = [];

    for (const row of rows) {
      const account = accountMap.get(row.therapist_account_id);
      const eligibility = evaluateTherapistEligibility(account);
      if (!eligibility.eligible) {
        continue;
      }

      const photoUrl = row.profile_image_path
        ? await resolveTherapistPhotoUrl(row.profile_image_path, null)
        : null;

      allPublishedDTOs.push(
        toPublicTherapistDTO({
          therapistAccountId: row.therapist_account_id,
          displayName: row.display_name || '',
          designation: row.designation || '',
          gender: row.gender || '',
          shortIntro: row.short_intro || '',
          professionalBio: row.professional_bio || '',
          photoUrl,
          qualifications: normalizeQualifications(row.qualifications),
          approachDescription: row.approach_description || '',
          therapeuticApproaches: normalizeStringArray(row.therapeutic_approaches),
          specialisations: normalizeStringArray(row.specialisations),
          languages: normalizeStringArray(row.languages),
          yearsExperience:
            typeof row.years_experience === 'number' ? row.years_experience : null,
          professionalHighlights: normalizeStringArray(row.professional_highlights),
          showSessionCount: Boolean(row.show_session_count),
          completedSessionsCount: sessionCounts.get(row.therapist_account_id) || 0,
          showPricing: Boolean(row.show_pricing),
          publicSessionFee:
            typeof row.public_session_fee === 'number' ? row.public_session_fee : null,
          authoritativeFee:
            typeof account?.per_session_fee === 'number' ? account.per_session_fee : null,
          isFeatured: Boolean(row.is_featured),
          displayOrder: Number.isFinite(row.display_order) ? row.display_order : 100,
        })
      );
    }

    const concernSet = new Set<string>();
    const genderSet = new Set<string>();
    const languageSet = new Set<string>();

    for (const dto of allPublishedDTOs) {
      dto.specialisations.forEach((s) => concernSet.add(s));
      if (dto.gender) genderSet.add(dto.gender);
      dto.languages.forEach((l) => languageSet.add(l));
    }

    const concernFilter = (filters.concern || '').trim().toLowerCase();
    const genderFilter = (filters.gender || '').trim().toLowerCase();
    const languageFilter = (filters.language || '').trim().toLowerCase();
    const searchFilter = (filters.search || '').trim().toLowerCase();

    const filtered = allPublishedDTOs.filter((dto) => {
      if (
        concernFilter &&
        !dto.specialisations.some((s) => s.toLowerCase() === concernFilter)
      ) {
        return false;
      }
      if (genderFilter && dto.gender.toLowerCase() !== genderFilter) {
        return false;
      }
      if (
        languageFilter &&
        !dto.languages.some((l) => l.toLowerCase() === languageFilter)
      ) {
        return false;
      }
      if (searchFilter) {
        const haystack = `${dto.displayName} ${dto.designation}`.toLowerCase();
        if (!haystack.includes(searchFilter)) {
          return false;
        }
      }
      return true;
    });

    const startIdx = (page - 1) * limit;
    const paged = filtered.slice(startIdx, startIdx + limit);

    return {
      therapists: paged,
      totalCount: allPublishedDTOs.length,
      filteredCount: filtered.length,
      page,
      limit,
      hasMore: startIdx + paged.length < filtered.length,
      filterOptions: {
        concerns: Array.from(concernSet).sort((a, b) => a.localeCompare(b)),
        genders: Array.from(genderSet).sort((a, b) => a.localeCompare(b)),
        languages: Array.from(languageSet).sort((a, b) => a.localeCompare(b)),
      },
    };
  }

  /**
   * Admin list: returns all therapist accounts merged with their V3 public profile
   * (or safe pre-filled defaults when no V3 profile record exists yet).
   */
  static async listAdminTherapists(): Promise<V3AdminTherapistRecord[]> {
    const { data: accounts, error: accErr } = await supabase
      .from('therapist_accounts')
      .select(`
        id,
        status,
        application_status,
        verification_status,
        can_practice,
        per_session_fee,
        updated_at,
        therapist_profiles (
          full_name,
          title,
          bio,
          qualification,
          experience_years,
          specializations,
          languages,
          profile_image_url
        )
      `)
      .order('created_at', { ascending: false });

    if (accErr) {
      throw new Error(`Failed to load therapists for Website Management: ${accErr.message}`);
    }

    const accountList = accounts || [];
    if (accountList.length === 0) return [];

    const accountIds = accountList.map((a: any) => a.id);

    const [{ data: v3Profiles }, { data: apps }, { data: appointments }] = await Promise.all([
      supabase
        .from('v3_therapist_public_profiles')
        .select('*')
        .in('therapist_account_id', accountIds),
      supabase
        .from('therapist_applications')
        .select('therapist_account_id, answers')
        .in('therapist_account_id', accountIds),
      supabase
        .from('therapist_clinical_appointments')
        .select('therapist_account_id, status, attendance_status')
        .in('therapist_account_id', accountIds)
        .eq('status', 'completed'),
    ]);

    const v3Map = new Map<string, any>((v3Profiles || []).map((p: any) => [p.therapist_account_id, p]));
    const appMap = new Map<string, any>((apps || []).map((a: any) => [a.therapist_account_id, a]));
    const sessionCounts = computeCompletedSessionCounts(appointments || []);

    const results: V3AdminTherapistRecord[] = [];

    for (const acc of accountList) {
      const baseProfile = Array.isArray(acc.therapist_profiles)
        ? acc.therapist_profiles[0]
        : acc.therapist_profiles;
      const app = appMap.get(acc.id);
      const v3 = v3Map.get(acc.id);

      const eligibility = evaluateTherapistEligibility(acc);
      const rawPhoto = v3
        ? v3.profile_image_path || null
        : pickRawTherapistPhoto(baseProfile?.profile_image_url, app?.answers);
      const resolvedPhotoUrl = rawPhoto ? await resolveTherapistPhotoUrl(rawPhoto, null) : null;

      const authoritativeFee =
        typeof acc.per_session_fee === 'number' && acc.per_session_fee > 0
          ? acc.per_session_fee
          : Number(app?.answers?.feePerSession) > 0
            ? Number(app.answers.feePerSession)
            : null;

      const fallbackSpecs = normalizeStringArray(
        baseProfile?.specializations?.length ? baseProfile.specializations : app?.answers?.specialties
      );
      const fallbackLangs = normalizeStringArray(
        baseProfile?.languages?.length
          ? baseProfile.languages
          : app?.answers?.languages || app?.answers?.spokenLanguages
      );

      results.push({
        therapistAccountId: acc.id,
        accountStatus: acc.status || 'pending',
        applicationStatus: acc.application_status || 'pending',
        verificationStatus: acc.verification_status || 'pending',
        canPractice: Boolean(acc.can_practice),
        isEligibleForPublicListing: eligibility.eligible,
        eligibilityReasons: eligibility.reasons,
        authoritativeFee,
        completedSessionsCount: sessionCounts.get(acc.id) || 0,
        hasV3Profile: Boolean(v3),
        v3ProfileId: v3?.id || null,
        publicationStatus: (v3?.publication_status as V3PublicationStatus) || 'draft',
        publishedAt: v3?.published_at || null,
        updatedAt: v3?.updated_at || acc.updated_at || new Date().toISOString(),
        isFeatured: Boolean(v3?.is_featured),
        displayOrder: Number.isFinite(v3?.display_order) ? v3.display_order : 100,
        displayName: v3?.display_name || baseProfile?.full_name || 'Unnamed Therapist',
        designation: v3?.designation ?? (baseProfile?.title || ''),
        gender: v3?.gender ?? (typeof app?.answers?.gender === 'string' ? app.answers.gender : ''),
        shortIntro: v3?.short_intro ?? '',
        professionalBio: v3?.professional_bio ?? (baseProfile?.bio || ''),
        profileImagePath: rawPhoto,
        resolvedPhotoUrl,
        qualifications: v3
          ? normalizeQualifications(v3.qualifications)
          : buildFallbackQualifications(baseProfile, app?.answers),
        approachDescription: v3?.approach_description ?? '',
        therapeuticApproaches: normalizeStringArray(v3?.therapeutic_approaches),
        specialisations: v3 ? normalizeStringArray(v3.specialisations) : fallbackSpecs,
        languages: v3 ? normalizeStringArray(v3.languages) : fallbackLangs,
        yearsExperience:
          v3 && typeof v3.years_experience === 'number'
            ? v3.years_experience
            : typeof baseProfile?.experience_years === 'number'
              ? baseProfile.experience_years
              : null,
        professionalHighlights: normalizeStringArray(v3?.professional_highlights),
        showSessionCount: v3 ? Boolean(v3.show_session_count) : true,
        showPricing: v3 ? Boolean(v3.show_pricing) : true,
        publicSessionFee:
          v3 && typeof v3.public_session_fee === 'number' ? v3.public_session_fee : null,
      });
    }

    return results;
  }

  static async getAdminTherapistByAccountId(
    therapistAccountId: string
  ): Promise<V3AdminTherapistRecord | null> {
    const all = await this.listAdminTherapists();
    return all.find((r) => r.therapistAccountId === therapistAccountId) || null;
  }

  /**
   * Saves draft/profile edits for a therapist's V3 public profile.
   * Never automatically publishes a draft.
   */
  static async saveProfileDraft(params: {
    therapistAccountId: string;
    input: V3TherapistProfileInput;
    adminId: string;
    actorType?: string;
  }): Promise<V3AdminTherapistRecord> {
    const { therapistAccountId, input, adminId, actorType = 'admin_user' } = params;
    if (!input.displayName || !input.displayName.trim()) {
      throw new Error('Display name is required.');
    }

    const { data: existing } = await supabase
      .from('v3_therapist_public_profiles')
      .select('id, publication_status, created_by')
      .eq('therapist_account_id', therapistAccountId)
      .maybeSingle();

    const now = new Date().toISOString();
    const payload = {
      therapist_account_id: therapistAccountId,
      display_name: input.displayName.trim(),
      designation: (input.designation || '').trim(),
      gender: (input.gender || '').trim(),
      short_intro: (input.shortIntro || '').trim(),
      professional_bio: (input.professionalBio || '').trim(),
      profile_image_path: input.profileImagePath ?? null,
      qualifications: normalizeQualifications(input.qualifications),
      approach_description: (input.approachDescription || '').trim(),
      therapeutic_approaches: normalizeStringArray(input.therapeuticApproaches),
      specialisations: normalizeStringArray(input.specialisations),
      languages: normalizeStringArray(input.languages),
      years_experience:
        typeof input.yearsExperience === 'number' && input.yearsExperience >= 0
          ? Math.floor(input.yearsExperience)
          : null,
      professional_highlights: normalizeStringArray(input.professionalHighlights),
      show_session_count: input.showSessionCount !== false,
      show_pricing: input.showPricing !== false,
      public_session_fee:
        typeof input.publicSessionFee === 'number' && input.publicSessionFee > 0
          ? Math.round(input.publicSessionFee)
          : null,
      is_featured: Boolean(input.isFeatured),
      display_order:
        typeof input.displayOrder === 'number' && Number.isFinite(input.displayOrder)
          ? Math.floor(input.displayOrder)
          : 100,
      publication_status: existing?.publication_status || 'draft',
      created_by: existing?.created_by || adminId,
      updated_by: adminId,
      updated_at: now,
    };

    const { error } = await supabase
      .from('v3_therapist_public_profiles')
      .upsert(payload, { onConflict: 'therapist_account_id' });

    if (error) {
      throw new Error(`Failed to save V3 therapist profile: ${error.message}`);
    }

    await AdminAuditService.logAction({
      actorId: adminId,
      actorType,
      action: 'v3_therapist_profile_saved',
      entityType: 'v3_therapist_public_profile',
      entityId: therapistAccountId,
      metadata: {
        publicationStatus: payload.publication_status,
        isFeatured: payload.is_featured,
        displayOrder: payload.display_order,
      },
    });

    if (payload.publication_status === 'published') {
      safeRevalidateV3Therapists();
    }

    const updated = await this.getAdminTherapistByAccountId(therapistAccountId);
    if (!updated) {
      throw new Error('Therapist account not found after saving.');
    }
    return updated;
  }

  /**
   * Transitions V3 publication status (`published`, `unpublished`, `pending_review`,
   * `draft`, `archived`) with strict validation before publishing.
   */
  static async updatePublicationStatus(params: {
    therapistAccountId: string;
    targetStatus: V3PublicationStatus;
    adminId: string;
    actorType?: string;
    isFeatured?: boolean;
  }): Promise<V3AdminTherapistRecord> {
    const { therapistAccountId, targetStatus, adminId, actorType = 'admin_user', isFeatured } = params;
    const current = await this.getAdminTherapistByAccountId(therapistAccountId);
    if (!current) {
      throw new Error('Therapist account not found.');
    }

    if (targetStatus === 'published') {
      const validation = validateProfileForPublication({
        account: {
          status: current.accountStatus,
          application_status: current.applicationStatus,
          verification_status: current.verificationStatus,
          can_practice: current.canPractice,
        },
        profile: {
          displayName: current.displayName,
          designation: current.designation,
          shortIntro: current.shortIntro,
          professionalBio: current.professionalBio,
          qualifications: current.qualifications,
          specialisations: current.specialisations,
          languages: current.languages,
        },
      });

      if (!validation.valid) {
        const err = new Error(validation.errors.join(' '));
        (err as any).validationErrors = validation.errors;
        (err as any).statusCode = 400;
        throw err;
      }
    }

    const now = new Date().toISOString();
    const upsertRow: Record<string, any> = {
      therapist_account_id: therapistAccountId,
      display_name: current.displayName,
      designation: current.designation,
      gender: current.gender,
      short_intro: current.shortIntro,
      professional_bio: current.professionalBio,
      profile_image_path: current.profileImagePath,
      qualifications: current.qualifications,
      approach_description: current.approachDescription,
      therapeutic_approaches: current.therapeuticApproaches,
      specialisations: current.specialisations,
      languages: current.languages,
      years_experience: current.yearsExperience,
      professional_highlights: current.professionalHighlights,
      show_session_count: current.showSessionCount,
      show_pricing: current.showPricing,
      public_session_fee: current.publicSessionFee,
      is_featured: typeof isFeatured === 'boolean' ? isFeatured : current.isFeatured,
      display_order: current.displayOrder,
      publication_status: targetStatus,
      updated_by: adminId,
      updated_at: now,
    };

    if (targetStatus === 'published') {
      upsertRow.published_at = now;
      upsertRow.published_by = adminId;
    }

    const { error } = await supabase
      .from('v3_therapist_public_profiles')
      .upsert(upsertRow, { onConflict: 'therapist_account_id' });

    if (error) {
      throw new Error(`Failed to update publication status: ${error.message}`);
    }

    await AdminAuditService.logAction({
      actorId: adminId,
      actorType,
      action: `v3_therapist_profile_${targetStatus}`,
      entityType: 'v3_therapist_public_profile',
      entityId: therapistAccountId,
      metadata: {
        previousStatus: current.publicationStatus,
        targetStatus,
        isFeatured: upsertRow.is_featured,
      },
    });

    safeRevalidateV3Therapists();

    const updated = await this.getAdminTherapistByAccountId(therapistAccountId);
    if (!updated) throw new Error('Therapist account not found after update.');
    return updated;
  }

  /**
   * Builds an exact public-modal preview DTO from an admin record (including drafts).
   */
  static buildAdminPreviewDTO(record: V3AdminTherapistRecord): V3PublicTherapistDTO {
    return toPublicTherapistDTO({
      therapistAccountId: record.therapistAccountId,
      displayName: record.displayName,
      designation: record.designation,
      gender: record.gender,
      shortIntro: record.shortIntro,
      professionalBio: record.professionalBio,
      photoUrl: record.resolvedPhotoUrl,
      qualifications: record.qualifications,
      approachDescription: record.approachDescription,
      therapeuticApproaches: record.therapeuticApproaches,
      specialisations: record.specialisations,
      languages: record.languages,
      yearsExperience: record.yearsExperience,
      professionalHighlights: record.professionalHighlights,
      showSessionCount: record.showSessionCount,
      completedSessionsCount: record.completedSessionsCount,
      showPricing: record.showPricing,
      publicSessionFee: record.publicSessionFee,
      authoritativeFee: record.authoritativeFee,
      isFeatured: record.isFeatured,
      displayOrder: record.displayOrder,
    });
  }
}
