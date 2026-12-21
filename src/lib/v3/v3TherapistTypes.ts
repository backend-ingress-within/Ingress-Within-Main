/**
 * Shared types, concern taxonomy, validation, and strict DTO projection
 * for V3 Public Therapist Profiles (`/v3/therapists` and Admin Website Management).
 */

export type V3PublicationStatus =
  | 'draft'
  | 'pending_review'
  | 'published'
  | 'unpublished'
  | 'archived';

export interface V3QualificationEntry {
  title: string;
  institution?: string;
  registration_number?: string;
  show_registration_publicly?: boolean;
}

export interface V3PublicQualification {
  title: string;
  institution?: string;
  registrationNumber?: string;
}

export interface V3PublicTherapistDTO {
  id: string;
  displayName: string;
  designation: string;
  gender: string;
  shortIntro: string;
  professionalBio: string;
  photoUrl: string | null;
  qualifications: V3PublicQualification[];
  approachDescription: string;
  therapeuticApproaches: string[];
  specialisations: string[];
  languages: string[];
  yearsExperience: number | null;
  professionalHighlights: string[];
  completedSessionsCount: number | null;
  publicSessionFee: number | null;
  isFeatured: boolean;
  displayOrder: number;
  fitUrl: string;
}

export interface V3AdminTherapistRecord {
  therapistAccountId: string;
  accountStatus: string;
  applicationStatus: string;
  verificationStatus: string;
  canPractice: boolean;
  isEligibleForPublicListing: boolean;
  eligibilityReasons: string[];
  authoritativeFee: number | null;
  completedSessionsCount: number;
  hasV3Profile: boolean;
  v3ProfileId: string | null;
  publicationStatus: V3PublicationStatus;
  publishedAt: string | null;
  updatedAt: string;
  isFeatured: boolean;
  displayOrder: number;
  displayName: string;
  designation: string;
  gender: string;
  shortIntro: string;
  professionalBio: string;
  profileImagePath: string | null;
  resolvedPhotoUrl: string | null;
  qualifications: V3QualificationEntry[];
  approachDescription: string;
  therapeuticApproaches: string[];
  specialisations: string[];
  languages: string[];
  yearsExperience: number | null;
  professionalHighlights: string[];
  showSessionCount: boolean;
  showPricing: boolean;
  publicSessionFee: number | null;
}

export interface V3TherapistProfileInput {
  displayName: string;
  designation?: string;
  gender?: string;
  shortIntro?: string;
  professionalBio?: string;
  profileImagePath?: string | null;
  qualifications?: V3QualificationEntry[];
  approachDescription?: string;
  therapeuticApproaches?: string[];
  specialisations?: string[];
  languages?: string[];
  yearsExperience?: number | null;
  professionalHighlights?: string[];
  showSessionCount?: boolean;
  showPricing?: boolean;
  publicSessionFee?: number | null;
  isFeatured?: boolean;
  displayOrder?: number;
}

export interface V3PublicListingFilters {
  concern?: string;
  gender?: string;
  language?: string;
  search?: string;
  page?: number;
  limit?: number;
}

export interface V3PublicListingResponse {
  therapists: V3PublicTherapistDTO[];
  totalCount: number;
  filteredCount: number;
  page: number;
  limit: number;
  hasMore: boolean;
  filterOptions: {
    concerns: string[];
    genders: string[];
    languages: string[];
  };
}

export const V3_CANONICAL_CONCERNS: readonly string[] = [
  'Anger',
  'Anxiety and panic',
  'Breakups',
  'Career stress',
  'Family expectations',
  'Feeling stuck',
  'Grief and loss',
  'Life transitions',
  'Loneliness',
  'Low mood',
  'Parenting stress',
  'Partner conflict',
  'Self-esteem',
  'Sleep',
  'Stress and burnout',
  'Trauma',
  'Trust and communication',
  'Understanding your patterns',
];

export const V3_COMMON_LANGUAGES: readonly string[] = [
  'English',
  'Hindi',
  'Gujarati',
  'Malayalam',
  'Marathi',
  'Punjabi',
  'Tamil',
  'Telugu',
  'Bengali',
  'Kannada',
];

export const V3_COMMON_APPROACHES: readonly string[] = [
  'Trauma-informed',
  'Person-centred',
  'Cognitive behavioural',
  'Integrative',
  'Attachment-focused',
  'Psychodynamic',
  'Solution-focused',
  'Acceptance & Commitment',
];

export interface TherapistEligibilityAccount {
  status?: string | null;
  application_status?: string | null;
  verification_status?: string | null;
  can_practice?: boolean | null;
}

/**
 * Checks whether the underlying therapist account satisfies all platform
 * onboarding, verification, and active practice requirements.
 * Kept strictly separate from V3 publication status.
 */
export function evaluateTherapistEligibility(account: TherapistEligibilityAccount | null | undefined): {
  eligible: boolean;
  reasons: string[];
} {
  const reasons: string[] = [];
  if (!account) {
    return { eligible: false, reasons: ['Therapist account not found.'] };
  }
  if (account.status !== 'active') {
    reasons.push(`Account status is "${account.status || 'unknown'}" (must be active).`);
  }
  if (account.application_status !== 'approved') {
    reasons.push(`Application status is "${account.application_status || 'unknown'}" (must be approved).`);
  }
  if (account.verification_status !== 'verified') {
    reasons.push(`Verification status is "${account.verification_status || 'unknown'}" (must be verified).`);
  }
  if (account.can_practice !== true) {
    reasons.push('Practice permission (can_practice) is not enabled.');
  }
  return { eligible: reasons.length === 0, reasons };
}

/**
 * Validates that a V3 therapist profile satisfies publication requirements
 * before its publication_status can transition to "published".
 */
export function validateProfileForPublication(params: {
  account: TherapistEligibilityAccount | null | undefined;
  profile: {
    displayName?: string | null;
    designation?: string | null;
    shortIntro?: string | null;
    professionalBio?: string | null;
    qualifications?: V3QualificationEntry[] | null;
    specialisations?: string[] | null;
    languages?: string[] | null;
  };
}): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  const eligibility = evaluateTherapistEligibility(params.account);
  if (!eligibility.eligible) {
    errors.push(...eligibility.reasons);
  }

  const p = params.profile;
  if (!p.displayName || !p.displayName.trim()) {
    errors.push('Public display name is required before publishing.');
  }
  const hasQualification = Array.isArray(p.qualifications) && p.qualifications.some((q) => q?.title?.trim());
  if ((!p.designation || !p.designation.trim()) && !hasQualification) {
    errors.push('Professional designation or at least one qualification title is required.');
  }
  if ((!p.shortIntro || !p.shortIntro.trim()) && (!p.professionalBio || !p.professionalBio.trim())) {
    errors.push('A short introduction or professional biography is required before publishing.');
  }
  if (!Array.isArray(p.specialisations) || p.specialisations.filter((s) => s?.trim()).length === 0) {
    errors.push('At least one specialisation must be selected before publishing.');
  }
  if (!Array.isArray(p.languages) || p.languages.filter((l) => l?.trim()).length === 0) {
    errors.push('At least one language must be selected before publishing.');
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Computes authoritative completed session counts per therapist_account_id
 * from appointment rows, excluding cancelled, no-show, and rescheduled entries.
 */
export function computeCompletedSessionCounts(
  appointments: Array<{
    therapist_account_id?: string | null;
    status?: string | null;
    attendance_status?: string | null;
  }>
): Map<string, number> {
  const counts = new Map<string, number>();
  for (const appt of appointments || []) {
    const tid = appt?.therapist_account_id;
    if (!tid) continue;
    const status = String(appt.status || '').toLowerCase();
    const attendance = String(appt.attendance_status || '').toLowerCase();
    if (status === 'completed' && attendance !== 'client_no_show' && attendance !== 'no_show') {
      counts.set(tid, (counts.get(tid) || 0) + 1);
    }
  }
  return counts;
}

/**
 * Projects an approved & published therapist record to a strict public DTO.
 * Never leaks private emails, phones, verification documents, admin notes,
 * payout splits, or internal scores.
 */
export function toPublicTherapistDTO(params: {
  therapistAccountId: string;
  displayName: string;
  designation: string;
  gender: string;
  shortIntro: string;
  professionalBio: string;
  photoUrl: string | null;
  qualifications: V3QualificationEntry[];
  approachDescription: string;
  therapeuticApproaches: string[];
  specialisations: string[];
  languages: string[];
  yearsExperience: number | null;
  professionalHighlights: string[];
  showSessionCount: boolean;
  completedSessionsCount: number;
  showPricing: boolean;
  publicSessionFee: number | null;
  authoritativeFee: number | null;
  isFeatured: boolean;
  displayOrder: number;
}): V3PublicTherapistDTO {
  const qualifications: V3PublicQualification[] = (params.qualifications || [])
    .filter((q) => q && typeof q.title === 'string' && q.title.trim().length > 0)
    .map((q) => {
      const entry: V3PublicQualification = {
        title: q.title.trim(),
      };
      if (q.institution && q.institution.trim()) {
        entry.institution = q.institution.trim();
      }
      if (q.show_registration_publicly === true && q.registration_number && q.registration_number.trim()) {
        entry.registrationNumber = q.registration_number.trim();
      }
      return entry;
    });

  const resolvedFee =
    params.showPricing
      ? (typeof params.publicSessionFee === 'number' && params.publicSessionFee > 0
          ? params.publicSessionFee
          : typeof params.authoritativeFee === 'number' && params.authoritativeFee > 0
            ? params.authoritativeFee
            : null)
      : null;

  return {
    id: params.therapistAccountId,
    displayName: params.displayName.trim(),
    designation: (params.designation || '').trim(),
    gender: (params.gender || '').trim(),
    shortIntro: (params.shortIntro || '').trim(),
    professionalBio: (params.professionalBio || '').trim(),
    photoUrl: params.photoUrl || null,
    qualifications,
    approachDescription: (params.approachDescription || '').trim(),
    therapeuticApproaches: (params.therapeuticApproaches || []).map((s) => s.trim()).filter(Boolean),
    specialisations: (params.specialisations || []).map((s) => s.trim()).filter(Boolean),
    languages: (params.languages || []).map((s) => s.trim()).filter(Boolean),
    yearsExperience:
      typeof params.yearsExperience === 'number' && params.yearsExperience >= 0
        ? params.yearsExperience
        : null,
    professionalHighlights: (params.professionalHighlights || []).map((s) => s.trim()).filter(Boolean),
    completedSessionsCount:
      params.showSessionCount && params.completedSessionsCount > 0
        ? params.completedSessionsCount
        : null,
    publicSessionFee: resolvedFee,
    isFeatured: Boolean(params.isFeatured),
    displayOrder: Number.isFinite(params.displayOrder) ? params.displayOrder : 100,
    fitUrl: `/therapy?therapistId=${encodeURIComponent(params.therapistAccountId)}`,
  };
}
