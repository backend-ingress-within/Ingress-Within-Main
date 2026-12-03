import crypto from 'crypto';
import { NextRequest } from 'next/server';
import { supabase } from '../db';
import { requireAuthorizedAdmin, AdminSession } from '../auth/adminAuthHelper';
import { AdminAuditService } from '../admin/adminAuditService';
import { EmailService } from '../email/emailService';
import {
  INTAKE_CONSENTS,
  IntakeStepName,
  STEP_ORDER,
  adaptCallIntakeForMatchingEngine,
  computeIntakeDerived,
  computeIntakeSnapshot,
  pruneHiddenAnswers,
  validateStep,
} from './intakeQuestionHelpers';
import type { DerivedScoreResult } from './scoringTypes';
import { loadEligibleTherapistRoster } from '../therapy/therapistMatchingService';
import {
  adaptClientAnswers,
  getGuaranteedMatches,
  matchTherapistsForAcuityCase,
  TherapistRecord,
} from '../therapy/matchingEngine';

const ALLOWED_CARE_TEAM_ROLES = new Set([
  'super_admin',
  'clinical_coordinator',
  'ops_admin',
  'admin',
]);

export type SafetyClearanceStatus = 'not_required' | 'pending' | 'cleared' | 'escalated';
export type FinalCareLevel = 'mild' | 'moderate' | 'high' | 'review' | 'urgent';

export interface IntakeConsentRecord {
  adult: boolean;
  truthful: boolean;
  research: boolean;
  records?: Array<{
    type: string;
    accepted: boolean;
    timestamp: string;
    version: string;
    wording: string;
    staffId: string;
    caseRef: string;
  }>;
}

export interface IntakeCaseRecord {
  id: string;
  client_user_id: string | null;
  prospective_client_key: string | null;
  client_access_token?: string | null;
  manual_matching_review_id: string | null;
  status: 'in_progress' | 'form_done';
  step: number;
  step_name: IntakeStepName;
  started_at: string;
  updated_at: string;
  created_by: string;
  updated_by: string;
  consent: IntakeConsentRecord;
  answers: Record<string, any>;
  derived: DerivedScoreResult;
  care_tier: 'routine' | 'review' | 'urgent';
  suggested_level: string;
  safety_clearance_status: SafetyClearanceStatus;
  safety_cleared_by: string | null;
  safety_cleared_at: string | null;
  safety_clearance_note: string | null;
  urgent_alert_dispatched_at: string | null;
}

export interface IntakeCaseNotesRecord {
  case_id: string;
  call_date: string | null;
  final_level: FinalCareLevel | null;
  level_note: string | null;
  remarks: string | null;
  updated_at: string;
  updated_by: string;
}

export interface IntakeCaseAuditRecord {
  id: string;
  case_id: string;
  action: string;
  actor_id: string;
  actor_email: string | null;
  metadata: Record<string, any>;
  created_at: string;
}

export async function requireCareTeamAdmin(request: NextRequest): Promise<AdminSession> {
  const admin = await requireAuthorizedAdmin(request);
  if (!ALLOWED_CARE_TEAM_ROLES.has(admin.role)) {
    const err: any = new Error('Only authorized care-team coordinators may access intake cases.');
    err.code = 'CARE_TEAM_FORBIDDEN';
    err.status = 403;
    throw err;
  }
  return admin;
}

export class CallAssistedIntakeService {
  private static useInMemoryStore = false;
  private static memCases = new Map<string, IntakeCaseRecord>();
  private static memNotes = new Map<string, IntakeCaseNotesRecord>();
  private static memAudit: IntakeCaseAuditRecord[] = [];
  private static memUsers = new Map<
    string,
    { id: string; email: string | null; phone_number: string | null; full_name: string | null; city?: string | null }
  >();
  private static memManualReviews = new Map<string, any>();

  public static _enableTestMemoryStore(enabled = true) {
    this.useInMemoryStore = enabled;
    if (enabled) {
      this.memCases.clear();
      this.memNotes.clear();
      this.memAudit = [];
      this.memUsers.clear();
      this.memManualReviews.clear();
    }
  }

  public static _seedTestUser(user: {
    id: string;
    email?: string | null;
    phone_number?: string | null;
    full_name?: string | null;
    city?: string | null;
  }) {
    this.memUsers.set(user.id, {
      id: user.id,
      email: user.email || null,
      phone_number: user.phone_number || null,
      full_name: user.full_name || null,
      city: user.city || null,
    });
  }

  public static _getTestManualReviews() {
    return Array.from(this.memManualReviews.values());
  }

  private static async writeAudit(
    caseId: string,
    action: string,
    actor: { adminId: string; email?: string },
    metadata: Record<string, any> = {}
  ) {
    // Strip any sensitive answer payloads from audit metadata
    const safeMeta = { ...metadata };
    delete safeMeta.answers;
    const entry: IntakeCaseAuditRecord = {
      id: crypto.randomUUID(),
      case_id: caseId,
      action,
      actor_id: actor.adminId,
      actor_email: actor.email || null,
      metadata: safeMeta,
      created_at: new Date().toISOString(),
    };

    if (this.useInMemoryStore) {
      this.memAudit.push(entry);
      return;
    }

    try {
      await supabase.from('intake_case_audit_logs').insert(entry);
    } catch {
      // Non-fatal if migration not yet applied
    }

    await AdminAuditService.logAction({
      actorId: actor.adminId,
      actorType: 'admin',
      action: `intake_case.${action}`,
      entityType: 'intake_case',
      entityId: caseId,
      metadata: { ...safeMeta, actorEmail: actor.email || null },
    });
  }

  public static async searchExistingClients(query: string) {
    const q = (query || '').trim().toLowerCase();
    if (this.useInMemoryStore) {
      return Array.from(this.memUsers.values())
        .filter(
          (u) =>
            !q ||
            (u.full_name || '').toLowerCase().includes(q) ||
            (u.email || '').toLowerCase().includes(q) ||
            (u.phone_number || '').toLowerCase().includes(q)
        )
        .slice(0, 20);
    }

    let dbQuery = supabase
      .from('users')
      .select('id, email, phone_number, profiles ( full_name, city )')
      .order('created_at', { ascending: false })
      .limit(30);

    if (q) {
      dbQuery = dbQuery.or(`email.ilike.%${q}%,phone_number.ilike.%${q}%`);
    }

    const { data, error } = await dbQuery;
    if (error || !data) return [];

    return data
      .map((u: any) => {
        const prof = Array.isArray(u.profiles) ? u.profiles[0] : u.profiles;
        return {
          id: u.id,
          email: u.email || null,
          phone_number: u.phone_number || null,
          full_name: prof?.full_name || null,
          city: prof?.city || null,
        };
      })
      .filter(
        (u) =>
          !q ||
          (u.full_name || '').toLowerCase().includes(q) ||
          (u.email || '').toLowerCase().includes(q) ||
          (u.phone_number || '').toLowerCase().includes(q)
      )
      .slice(0, 20);
  }

  public static async createCase(
    params: {
      clientUserId?: string | null;
      prospectiveName?: string | null;
      prospectiveEmail?: string | null;
      prospectivePhone?: string | null;
    },
    actor: { adminId: string; email?: string }
  ): Promise<IntakeCaseRecord> {
    const nowIso = new Date().toISOString();
    const initialAnswers: Record<string, any> = {};
    let resolvedClientUserId: string | null = null;
    let prospectiveKey: string | null = null;

    if (params.clientUserId) {
      if (this.useInMemoryStore) {
        const u = this.memUsers.get(params.clientUserId);
        if (!u) {
          const err: any = new Error('Selected client account was not found.');
          err.status = 404;
          throw err;
        }
        resolvedClientUserId = u.id;
        if (u.full_name) initialAnswers.b_name = u.full_name;
        if (u.email) initialAnswers.b_email = u.email;
        if (u.phone_number) initialAnswers.b_phone = u.phone_number;
        if (u.city) initialAnswers.b_city = u.city;
      } else {
        const { data: u, error } = await supabase
          .from('users')
          .select('id, email, phone_number, profiles ( full_name, city )')
          .eq('id', params.clientUserId)
          .maybeSingle();
        if (error || !u) {
          const err: any = new Error('Selected client account was not found.');
          err.status = 404;
          throw err;
        }
        const prof = Array.isArray((u as any).profiles) ? (u as any).profiles[0] : (u as any).profiles;
        resolvedClientUserId = u.id;
        if (prof?.full_name) initialAnswers.b_name = prof.full_name;
        if (u.email) initialAnswers.b_email = u.email;
        if (u.phone_number) initialAnswers.b_phone = u.phone_number;
        if (prof?.city) initialAnswers.b_city = prof.city;
      }
    } else {
      if (params.prospectiveName?.trim()) initialAnswers.b_name = params.prospectiveName.trim();
      if (params.prospectiveEmail?.trim()) {
        initialAnswers.b_email = params.prospectiveEmail.trim().toLowerCase();
        prospectiveKey = `email:${initialAnswers.b_email}`;
      }
      if (params.prospectivePhone?.trim()) {
        initialAnswers.b_phone = params.prospectivePhone.trim();
        if (!prospectiveKey) {
          prospectiveKey = `phone:${initialAnswers.b_phone.replace(/\D/g, '')}`;
        }
      }
    }

    const derived = computeIntakeDerived(initialAnswers);
    const id = crypto.randomUUID();
    const clientAccessToken = crypto.randomBytes(24).toString('hex');
    const record: IntakeCaseRecord = {
      id,
      client_user_id: resolvedClientUserId,
      prospective_client_key: prospectiveKey,
      client_access_token: clientAccessToken,
      manual_matching_review_id: null,
      status: 'in_progress',
      step: 0,
      step_name: 'welcome',
      started_at: nowIso,
      updated_at: nowIso,
      created_by: actor.adminId,
      updated_by: actor.adminId,
      consent: { adult: false, truthful: false, research: false, records: [] },
      answers: initialAnswers,
      derived,
      care_tier: derived.tier,
      suggested_level: derived.level,
      safety_clearance_status: 'not_required',
      safety_cleared_by: null,
      safety_cleared_at: null,
      safety_clearance_note: null,
      urgent_alert_dispatched_at: null,
    };

    if (this.useInMemoryStore) {
      this.memCases.set(id, record);
    } else {
      const insertRow = { ...record };
      delete (insertRow as any).care_tier;
      delete (insertRow as any).suggested_level;
      const { data, error } = await supabase
        .from('intake_cases')
        .insert(insertRow)
        .select('*')
        .single();
      if (error || !data) {
        throw new Error(error?.message || 'Failed to create intake case.');
      }
      Object.assign(record, data);
    }

    await this.writeAudit(id, 'created', actor, {
      clientType: resolvedClientUserId ? 'existing_client' : 'prospective_client',
      clientUserId: resolvedClientUserId,
    });

    return record;
  }

  public static async linkCaseToClient(
    caseId: string,
    clientUserId: string,
    actor: { adminId: string; email?: string }
  ): Promise<IntakeCaseRecord> {
    const existing = await this.getCaseRecordOnly(caseId);
    if (!existing) {
      const err: any = new Error('Intake case not found.');
      err.status = 404;
      throw err;
    }
    if (existing.client_user_id && existing.client_user_id !== clientUserId) {
      const err: any = new Error('This intake case is already linked to a different client account.');
      err.code = 'CASE_ALREADY_LINKED_TO_CLIENT';
      err.status = 409;
      throw err;
    }

    const nowIso = new Date().toISOString();
    if (this.useInMemoryStore) {
      if (!this.memUsers.has(clientUserId)) {
        const err: any = new Error('Client user not found.');
        err.status = 404;
        throw err;
      }
      existing.client_user_id = clientUserId;
      existing.updated_at = nowIso;
      existing.updated_by = actor.adminId;
      this.memCases.set(caseId, existing);
    } else {
      const { data, error } = await supabase
        .from('intake_cases')
        .update({ client_user_id: clientUserId, updated_at: nowIso, updated_by: actor.adminId })
        .eq('id', caseId)
        .select('*')
        .single();
      if (error || !data) throw new Error(error?.message || 'Failed to link client.');
      Object.assign(existing, data);
    }

    await this.writeAudit(caseId, 'client_linked', actor, { clientUserId });
    return existing;
  }

  private static async getCaseRecordOnly(caseId: string): Promise<IntakeCaseRecord | null> {
    if (this.useInMemoryStore) {
      return this.memCases.get(caseId) || null;
    }
    const { data, error } = await supabase
      .from('intake_cases')
      .select('*')
      .eq('id', caseId)
      .maybeSingle();
    if (error || !data) return null;
    return data as IntakeCaseRecord;
  }

  public static async saveCaseProgress(
    caseId: string,
    input: {
      status?: 'in_progress' | 'form_done';
      stepName?: IntakeStepName;
      step?: number;
      consent?: { adult?: boolean; truthful?: boolean; research?: boolean };
      answers?: Record<string, any>;
      validateCurrentStep?: IntakeStepName | null;
    },
    actor: { adminId: string; email?: string }
  ): Promise<IntakeCaseRecord> {
    const existing = await this.getCaseRecordOnly(caseId);
    if (!existing) {
      const err: any = new Error('Intake case not found.');
      err.status = 404;
      throw err;
    }

    const nowIso = new Date().toISOString();

    // Resolve step by stable stepName first, then numeric fallback
    let resolvedStepName: IntakeStepName = existing.step_name;
    let resolvedStepIdx = existing.step;
    if (input.stepName && STEP_ORDER.includes(input.stepName)) {
      resolvedStepName = input.stepName;
      resolvedStepIdx = STEP_ORDER.indexOf(input.stepName);
    } else if (typeof input.step === 'number' && input.step >= 0 && input.step < STEP_ORDER.length) {
      resolvedStepIdx = input.step;
      resolvedStepName = STEP_ORDER[input.step];
    }

    // Build structured consent records (never silently assume consent)
    const nextConsentBool = {
      adult: input.consent?.adult !== undefined ? Boolean(input.consent.adult) : Boolean(existing.consent?.adult),
      truthful:
        input.consent?.truthful !== undefined ? Boolean(input.consent.truthful) : Boolean(existing.consent?.truthful),
      research:
        input.consent?.research !== undefined ? Boolean(input.consent.research) : Boolean(existing.consent?.research),
    };

    const consentRecords = INTAKE_CONSENTS.map((def) => ({
      type: def.type,
      accepted: Boolean(nextConsentBool[def.key]),
      timestamp: nowIso,
      version: def.version,
      wording: def.text,
      staffId: actor.adminId,
      caseRef: caseId,
    }));

    const nextConsent: IntakeConsentRecord = {
      ...nextConsentBool,
      records: consentRecords,
    };

    // Prune hidden conditional answers and recompute derived scores server-side
    const mergedAnswers = pruneHiddenAnswers({
      ...(input.answers !== undefined ? input.answers : existing.answers),
    });

    if (input.validateCurrentStep) {
      const check = validateStep(input.validateCurrentStep, mergedAnswers, nextConsentBool);
      if (!check.ok) {
        const err: any = new Error(check.errors.join(' '));
        err.code = 'VALIDATION_ERROR';
        err.status = 400;
        throw err;
      }
    }

    const derived = computeIntakeDerived(mergedAnswers);
    const nextStatus = input.status === 'form_done' ? 'form_done' : existing.status === 'form_done' ? 'form_done' : 'in_progress';

    if (nextStatus === 'form_done') {
      const welcomeCheck = validateStep('welcome', mergedAnswers, nextConsentBool);
      const basicCheck = validateStep('basic', mergedAnswers, nextConsentBool);
      const triageCheck = validateStep('triage', mergedAnswers, nextConsentBool);
      const allErrors = [...welcomeCheck.errors, ...basicCheck.errors, ...triageCheck.errors];
      if (allErrors.length > 0) {
        const err: any = new Error(allErrors.join(' '));
        err.code = 'INCOMPLETE_REQUIRED_FIELDS';
        err.status = 400;
        throw err;
      }
    }

    // Safety clearance status
    let nextClearance: SafetyClearanceStatus = existing.safety_clearance_status;
    if (derived.tier === 'urgent') {
      if (nextClearance !== 'cleared') nextClearance = 'escalated';
    } else if (derived.tier === 'review') {
      if (nextClearance !== 'cleared') nextClearance = 'pending';
    } else {
      nextClearance = 'not_required';
    }

    // Urgent escalation dispatch (only once per urgent transition; never emails therapists)
    let urgentAlertDispatchedAt = existing.urgent_alert_dispatched_at;
    if (derived.tier === 'urgent' && !urgentAlertDispatchedAt) {
      urgentAlertDispatchedAt = nowIso;
      await this.dispatchUrgentCareTeamAlert(caseId, derived, actor);
    }

    // Update prospective key if email/phone newly entered
    let prospectiveKey = existing.prospective_client_key;
    if (!existing.client_user_id && !prospectiveKey) {
      if (mergedAnswers.b_email) prospectiveKey = `email:${String(mergedAnswers.b_email).trim().toLowerCase()}`;
      else if (mergedAnswers.b_phone) prospectiveKey = `phone:${String(mergedAnswers.b_phone).replace(/\D/g, '')}`;
    }

    const patch: Partial<IntakeCaseRecord> = {
      status: nextStatus,
      step: resolvedStepIdx,
      step_name: resolvedStepName,
      updated_at: nowIso,
      updated_by: actor.adminId,
      consent: nextConsent,
      answers: mergedAnswers,
      derived,
      prospective_client_key: prospectiveKey,
      safety_clearance_status: nextClearance,
      urgent_alert_dispatched_at: urgentAlertDispatchedAt,
    };

    if (this.useInMemoryStore) {
      const updated: IntakeCaseRecord = {
        ...existing,
        ...patch,
        care_tier: derived.tier,
        suggested_level: derived.level,
      };
      this.memCases.set(caseId, updated);
      await this.writeAudit(caseId, nextStatus === 'form_done' ? 'completed' : 'autosaved', actor, {
        stepName: resolvedStepName,
        careTier: derived.tier,
      });
      return updated;
    }

    const { data, error } = await supabase
      .from('intake_cases')
      .update(patch)
      .eq('id', caseId)
      .select('*')
      .single();

    if (error || !data) {
      throw new Error(error?.message || 'Failed to save intake case.');
    }

    await this.writeAudit(caseId, nextStatus === 'form_done' ? 'completed' : 'autosaved', actor, {
      stepName: resolvedStepName,
      careTier: derived.tier,
    });

    return data as IntakeCaseRecord;
  }

  private static async dispatchUrgentCareTeamAlert(
    caseId: string,
    derived: DerivedScoreResult,
    actor: { adminId: string; email?: string }
  ) {
    await this.writeAudit(caseId, 'urgent_escalated', actor, {
      reasons: derived.reasons,
    });

    const alertEmail = process.env.CARE_TEAM_ALERT_EMAIL || process.env.ADMIN_ALERT_EMAIL;
    if (alertEmail && !this.useInMemoryStore) {
      try {
        await EmailService.sendEmail({
          eventType: 'urgent_intake_alert',
          recipient: { email: alertEmail, name: 'Care Team', type: 'team' },
          templateKey: 'team_urgent_safety_alert',
          templateData: {
            caseId,
            reasonsCount: derived.reasons.length,
            note: 'An intake case has been flagged URGENT by safety triage. Sign in to the Care-Team Console to review.',
          },
          entityType: 'match',
          entityId: caseId,
        });
      } catch {
        // Non-fatal alert dispatch failure
      }
    }
  }

  public static async listCases(filters?: {
    status?: string;
    tier?: string;
    clearance?: string;
  }): Promise<Array<IntakeCaseRecord & { notes: IntakeCaseNotesRecord | null }>> {
    let cases: IntakeCaseRecord[] = [];
    const notesMap = new Map<string, IntakeCaseNotesRecord>();

    if (this.useInMemoryStore) {
      cases = Array.from(this.memCases.values());
      this.memNotes.forEach((n, id) => notesMap.set(id, n));
    } else {
      const { data: caseRows } = await supabase
        .from('intake_cases')
        .select('*')
        .order('updated_at', { ascending: false })
        .limit(200);
      cases = (caseRows || []) as IntakeCaseRecord[];

      const { data: noteRows } = await supabase.from('intake_case_notes').select('*').limit(200);
      (noteRows || []).forEach((n: any) => notesMap.set(n.case_id, n));
    }

    const tierRank: Record<string, number> = { urgent: 0, review: 1, routine: 2 };
    const filtered = cases.filter((c) => {
      if (filters?.status && filters.status !== 'all' && c.status !== filters.status) return false;
      if (filters?.tier && filters.tier !== 'all' && c.care_tier !== filters.tier) return false;
      if (filters?.clearance && filters.clearance !== 'all' && c.safety_clearance_status !== filters.clearance) {
        return false;
      }
      return true;
    });

    filtered.sort((a, b) => {
      const ra = tierRank[a.care_tier] ?? 2;
      const rb = tierRank[b.care_tier] ?? 2;
      if (ra !== rb) return ra - rb;
      return String(b.updated_at).localeCompare(String(a.updated_at));
    });

    return filtered.map((c) => ({ ...c, notes: notesMap.get(c.id) || null }));
  }

  public static async getCaseDetail(
    caseId: string,
    actor: { adminId: string; email?: string }
  ): Promise<{
    caseRecord: IntakeCaseRecord;
    notes: IntakeCaseNotesRecord | null;
    snapshot: ReturnType<typeof computeIntakeSnapshot>;
    auditTrail: IntakeCaseAuditRecord[];
  } | null> {
    const caseRecord = await this.getCaseRecordOnly(caseId);
    if (!caseRecord) return null;

    let notes: IntakeCaseNotesRecord | null = null;
    let auditTrail: IntakeCaseAuditRecord[] = [];

    if (this.useInMemoryStore) {
      notes = this.memNotes.get(caseId) || null;
      auditTrail = this.memAudit
        .filter((a) => a.case_id === caseId)
        .sort((a, b) => b.created_at.localeCompare(a.created_at));
    } else {
      const [{ data: noteRow }, { data: auditRows }] = await Promise.all([
        supabase.from('intake_case_notes').select('*').eq('case_id', caseId).maybeSingle(),
        supabase
          .from('intake_case_audit_logs')
          .select('*')
          .eq('case_id', caseId)
          .order('created_at', { ascending: false })
          .limit(50),
      ]);
      notes = (noteRow as IntakeCaseNotesRecord) || null;
      auditTrail = (auditRows as IntakeCaseAuditRecord[]) || [];
    }

    await this.writeAudit(caseId, 'read', actor, {});
    const snapshot = computeIntakeSnapshot(caseRecord.answers || {});

    return { caseRecord, notes, snapshot, auditTrail };
  }

  public static async saveCallNotes(
    caseId: string,
    input: {
      callDate?: string | null;
      finalLevel?: FinalCareLevel | null;
      levelNote?: string | null;
      remarks?: string | null;
    },
    actor: { adminId: string; email?: string }
  ): Promise<IntakeCaseNotesRecord> {
    const existingCase = await this.getCaseRecordOnly(caseId);
    if (!existingCase) {
      const err: any = new Error('Intake case not found.');
      err.status = 404;
      throw err;
    }

    const suggested = existingCase.derived?.level || 'none';
    const finalLevel = input.finalLevel || null;
    const levelNote = (input.levelNote || '').trim();

    if (finalLevel && finalLevel !== suggested && !levelNote) {
      const err: any = new Error(
        `A reason is required when overriding the suggested care level (${suggested} → ${finalLevel}).`
      );
      err.code = 'OVERRIDE_REASON_REQUIRED';
      err.status = 400;
      throw err;
    }

    const nowIso = new Date().toISOString();
    const record: IntakeCaseNotesRecord = {
      case_id: caseId,
      call_date: input.callDate || null,
      final_level: finalLevel,
      level_note: levelNote || null,
      remarks: (input.remarks || '').trim() || null,
      updated_at: nowIso,
      updated_by: actor.adminId,
    };

    if (this.useInMemoryStore) {
      this.memNotes.set(caseId, record);
    } else {
      const { data, error } = await supabase
        .from('intake_case_notes')
        .upsert(record, { onConflict: 'case_id' })
        .select('*')
        .single();
      if (error || !data) throw new Error(error?.message || 'Failed to save call notes.');
      Object.assign(record, data);
    }

    await this.writeAudit(caseId, 'notes_updated', actor, {
      callDate: record.call_date,
      finalLevel: record.final_level,
    });

    return record;
  }

  public static async recordSafetyClearance(
    caseId: string,
    input: { decision: 'cleared' | 'escalated'; note: string },
    actor: { adminId: string; email?: string }
  ): Promise<IntakeCaseRecord> {
    const existing = await this.getCaseRecordOnly(caseId);
    if (!existing) {
      const err: any = new Error('Intake case not found.');
      err.status = 404;
      throw err;
    }
    if (!input.note || !input.note.trim()) {
      const err: any = new Error('A clinical review note is required to record a safety decision.');
      err.status = 400;
      throw err;
    }

    const nowIso = new Date().toISOString();
    const patch = {
      safety_clearance_status: input.decision as SafetyClearanceStatus,
      safety_cleared_by: actor.adminId,
      safety_cleared_at: nowIso,
      safety_clearance_note: input.note.trim(),
      updated_at: nowIso,
      updated_by: actor.adminId,
    };

    if (this.useInMemoryStore) {
      const updated = { ...existing, ...patch };
      this.memCases.set(caseId, updated);
      await this.writeAudit(caseId, `safety_${input.decision}`, actor, { decision: input.decision });
      return updated;
    }

    const { data, error } = await supabase
      .from('intake_cases')
      .update(patch)
      .eq('id', caseId)
      .select('*')
      .single();
    if (error || !data) throw new Error(error?.message || 'Failed to record safety clearance.');

    await this.writeAudit(caseId, `safety_${input.decision}`, actor, { decision: input.decision });
    return data as IntakeCaseRecord;
  }

  private static assertClearedForMatching(c: IntakeCaseRecord) {
    if (c.status !== 'form_done') {
      const err: any = new Error('Complete the intake form before proceeding to therapist matching.');
      err.code = 'INTAKE_INCOMPLETE';
      err.status = 409;
      throw err;
    }
    if ((c.care_tier === 'urgent' || c.care_tier === 'review') && c.safety_clearance_status !== 'cleared') {
      const err: any = new Error(
        `Safety review clearance is required for ${c.care_tier.toUpperCase()} cases before therapist matching.`
      );
      err.code = 'SAFETY_CLEARANCE_REQUIRED';
      err.status = 409;
      throw err;
    }
  }

  /**
   * Generates ranked therapist suggestions using the canonical matchingEngine.ts
   * without auto-assigning or sending any therapist notifications.
   */
  public static async getMatchingSuggestions(
    caseId: string,
    overrideRoster?: TherapistRecord[]
  ) {
    const c = await this.getCaseRecordOnly(caseId);
    if (!c) {
      const err: any = new Error('Intake case not found.');
      err.status = 404;
      throw err;
    }
    this.assertClearedForMatching(c);

    const { clientAnswers } = adaptCallIntakeForMatchingEngine(c.answers || {}, c.derived);
    const profile = adaptClientAnswers(clientAnswers);
    const roster = overrideRoster || (await loadEligibleTherapistRoster());
    const verified = roster.filter((t) => t.verificationStatus === 'verified');

    const outcome =
      c.care_tier === 'urgent' || c.care_tier === 'review'
        ? matchTherapistsForAcuityCase(
            c.care_tier === 'urgent' ? 'immediate' : 'priority',
            profile,
            verified
          )
        : getGuaranteedMatches(profile, verified);

    const ranked = 'results' in outcome ? outcome.results : outcome.ranked;

    return {
      caseId: c.id,
      careTier: c.care_tier,
      suggestedLevel: c.suggested_level,
      profile,
      suggestions: ranked.slice(0, 8).map((m) => ({
        therapistId: m.therapist.id,
        name: m.therapist.name,
        credentials: m.therapist.credentials,
        fee: m.therapist.fee,
        languages: m.therapist.languages,
        specialties: m.therapist.specialties,
        modalities: m.therapist.modalities,
        score: m.score,
        passesHard: m.passesHard,
        qualifies: m.qualifies,
        fails: m.fails,
        dims: m.dims,
      })),
    };
  }

  /**
   * Hands the cleared intake case off to the existing manual_matching_reviews workflow
   * without auto-assigning a therapist or notifying any therapist.
   */
  public static async forwardToManualMatching(
    caseId: string,
    actor: { adminId: string; email?: string }
  ) {
    const c = await this.getCaseRecordOnly(caseId);
    if (!c) {
      const err: any = new Error('Intake case not found.');
      err.status = 404;
      throw err;
    }
    this.assertClearedForMatching(c);

    const answers = c.answers || {};
    const { clientAnswers } = adaptCallIntakeForMatchingEngine(answers, c.derived);

    const reviewPayload = {
      id: c.manual_matching_review_id || crypto.randomUUID(),
      user_id: c.client_user_id || null,
      reference_id: `CALL-${c.id.slice(0, 8).toUpperCase()}`,
      review_status: 'manual_review_required',
      triage_tier: c.care_tier,
      client_name: answers.b_name || 'Prospective Client',
      client_email: answers.b_email || null,
      client_phone: answers.b_phone || null,
      client_preferences: {
        ...clientAnswers,
        contact_name: answers.b_name || null,
        contact_email: answers.b_email || null,
        contact_phone: answers.b_phone || null,
        intake_case_id: c.id,
        suggested_level: c.derived?.level || 'none',
        phq9: c.derived?.phq9 ?? null,
        gad7: c.derived?.gad7 ?? null,
      },
      internal_notes: `Call-assisted intake completed (${c.care_tier} tier, suggested level: ${c.derived?.level}).`,
      updated_at: new Date().toISOString(),
    };

    if (this.useInMemoryStore) {
      this.memManualReviews.set(reviewPayload.id, reviewPayload);
      c.manual_matching_review_id = reviewPayload.id;
      this.memCases.set(c.id, c);
    } else {
      const { data: rev, error } = await supabase
        .from('manual_matching_reviews')
        .upsert(reviewPayload, { onConflict: 'id' })
        .select('*')
        .single();
      if (error || !rev) {
        throw new Error(error?.message || 'Failed to forward case to manual matching.');
      }
      await supabase
        .from('intake_cases')
        .update({ manual_matching_review_id: rev.id, updated_at: new Date().toISOString() })
        .eq('id', c.id);
      c.manual_matching_review_id = rev.id;
    }

    await this.writeAudit(c.id, 'forwarded_to_matching', actor, {
      manualMatchingReviewId: reviewPayload.id,
    });

    return {
      caseId: c.id,
      manualMatchingReviewId: reviewPayload.id,
      referenceId: reviewPayload.reference_id,
    };
  }

  /**
   * Client self-fill lookup by opaque token.
   * Strictly returns ONLY client-facing state (never derived safety tiers, notes, or staff metadata).
   */
  public static async getCaseForClientToken(token: string) {
    const clean = (token || '').trim();
    if (!clean || clean.length < 16) return null;

    let rec: IntakeCaseRecord | null = null;
    if (this.useInMemoryStore) {
      rec = Array.from(this.memCases.values()).find((c) => c.client_access_token === clean) || null;
    } else {
      const { data } = await supabase
        .from('intake_cases')
        .select('id, status, step, step_name, consent, answers')
        .eq('client_access_token', clean)
        .maybeSingle();
      rec = (data as IntakeCaseRecord) || null;
    }
    if (!rec) return null;

    return {
      id: rec.id,
      status: rec.status,
      step: rec.step,
      step_name: rec.step_name,
      consent: {
        adult: Boolean(rec.consent?.adult),
        truthful: Boolean(rec.consent?.truthful),
        research: Boolean(rec.consent?.research),
      },
      answers: rec.answers || {},
    };
  }

  /**
   * Client self-fill save/submit by opaque token.
   */
  public static async saveClientTokenProgress(
    token: string,
    input: {
      status?: 'in_progress' | 'form_done';
      stepName?: IntakeStepName;
      step?: number;
      consent?: { adult?: boolean; truthful?: boolean; research?: boolean };
      answers?: Record<string, any>;
    }
  ) {
    const clean = (token || '').trim();
    if (!clean || clean.length < 16) {
      const err: any = new Error('Invalid intake link.');
      err.status = 404;
      throw err;
    }

    let existing: IntakeCaseRecord | null = null;
    if (this.useInMemoryStore) {
      existing = Array.from(this.memCases.values()).find((c) => c.client_access_token === clean) || null;
    } else {
      const { data } = await supabase
        .from('intake_cases')
        .select('*')
        .eq('client_access_token', clean)
        .maybeSingle();
      existing = (data as IntakeCaseRecord) || null;
    }

    if (!existing) {
      const err: any = new Error('Intake link not found or expired.');
      err.status = 404;
      throw err;
    }
    if (existing.status === 'form_done') {
      const err: any = new Error('This intake form has already been completed.');
      err.status = 409;
      throw err;
    }

    const updated = await this.saveCaseProgress(
      existing.id,
      input,
      { adminId: 'client_self_fill', email: existing.answers?.b_email || undefined }
    );

    return {
      id: updated.id,
      status: updated.status,
      step: updated.step,
      step_name: updated.step_name,
    };
  }
}
