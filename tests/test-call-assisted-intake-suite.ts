import assert from 'node:assert/strict';
import { NextRequest } from 'next/server';
import {
  CallAssistedIntakeService,
  requireCareTeamAdmin,
} from '../src/lib/intake/callAssistedIntakeService';
import {
  pruneHiddenAnswers,
  validateStep,
  computeIntakeDerived,
} from '../src/lib/intake/intakeQuestionHelpers';
import type { TherapistRecord } from '../src/lib/therapy/matchingEngine';

let passed = 0;
let failed = 0;

async function test(name: string, fn: () => Promise<void> | void) {
  try {
    await fn();
    console.log(`  ✓ [PASS] ${name}`);
    passed++;
  } catch (err: any) {
    console.error(`  ✗ [FAIL] ${name} -> ${err.message}`);
    failed++;
  }
}

const SAMPLE_ROSTER: TherapistRecord[] = [
  {
    id: 'th_1',
    name: 'Dr. Kavya Rao',
    credentials: 'PhD Clinical Psychology',
    experienceYears: 7,
    city: 'Pune',
    bio: 'CBT and anxiety specialist',
    languages: ['English', 'Hindi'],
    formats: ['video'],
    fee: 900,
    specialties: ['anxiety', 'academic-stress', 'depression'],
    modalities: ['CBT', 'Mindfulness'],
    gender: 'woman',
    capacity: { current: 2, max: 10 },
    verificationStatus: 'verified',
    acuityClearance: 'cleared-for-immediate',
  },
];

async function run() {
  console.log('================================================================');
  console.log('   INGRESS WITHIN — CALL-ASSISTED INTAKE INTEGRATION SUITE      ');
  console.log('================================================================\n');

  const staff = { adminId: 'care_coord_1', email: 'care@ingresswithin.com' };

  const reset = () => {
    CallAssistedIntakeService._enableTestMemoryStore(true);
    CallAssistedIntakeService._seedTestUser({
      id: '11111111-1111-4111-8111-111111111111',
      email: 'asha@example.com',
      phone_number: '+919000000000',
      full_name: 'Asha Verma',
      city: 'Pune, Maharashtra',
    });
  };

  // 1. Existing client intake & reuse without duplicate account
  await test('1. Existing client intake links to user_id and pre-fills basic details', async () => {
    reset();
    const c = await CallAssistedIntakeService.createCase(
      { clientUserId: '11111111-1111-4111-8111-111111111111' },
      staff
    );
    assert.equal(c.client_user_id, '11111111-1111-4111-8111-111111111111');
    assert.equal(c.answers.b_name, 'Asha Verma');
    assert.equal(c.answers.b_email, 'asha@example.com');
  });

  // 2. New prospective client intake (no user account created) & duplicate-link prevention
  await test('2. Prospective client intake & prevents linking case to multiple unrelated clients', async () => {
    reset();
    const c = await CallAssistedIntakeService.createCase(
      { prospectiveName: 'Rohan', prospectiveEmail: 'rohan@example.com' },
      staff
    );
    assert.equal(c.client_user_id, null);
    assert.equal(c.prospective_client_key, 'email:rohan@example.com');

    await CallAssistedIntakeService.linkCaseToClient(
      c.id,
      '11111111-1111-4111-8111-111111111111',
      staff
    );

    await assert.rejects(
      () =>
        CallAssistedIntakeService.linkCaseToClient(
          c.id,
          '22222222-2222-4222-8222-222222222222',
          staff
        ),
      (err: any) => err.code === 'CASE_ALREADY_LINKED_TO_CLIENT' && err.status === 409
    );
  });

  // 3. Consent recording (adult & truthful required; research independently optional)
  await test('3. Consent recording enforces required consents and keeps research optional', async () => {
    reset();
    assert.equal(validateStep('welcome', {}, { adult: false, truthful: true, research: true }).ok, false);
    assert.equal(validateStep('welcome', {}, { adult: true, truthful: true, research: false }).ok, true);

    const c = await CallAssistedIntakeService.createCase({ prospectiveName: 'Maya' }, staff);
    const saved = await CallAssistedIntakeService.saveCaseProgress(
      c.id,
      { stepName: 'basic', consent: { adult: true, truthful: true, research: false } },
      staff
    );
    assert.equal(saved.consent.adult, true);
    assert.equal(saved.consent.research, false);
    assert.equal(saved.consent.records?.length, 3);
    assert.equal(saved.consent.records?.[0].staffId, staff.adminId);
  });

  // 4. Autosave & resume by stable stepName
  await test('4. Autosave persists progress and resumes at stable stepName', async () => {
    reset();
    const c = await CallAssistedIntakeService.createCase({ prospectiveName: 'Neha' }, staff);
    await CallAssistedIntakeService.saveCaseProgress(
      c.id,
      {
        status: 'in_progress',
        stepName: 'practical',
        consent: { adult: true, truthful: true, research: false },
        answers: {
          b_name: 'Neha',
          b_age: '25',
          b_city: 'Mumbai',
          b_india: 'yes',
          b_phone: '9876543210',
          b_email: 'neha@example.com',
          langs: ['en', 'hi'],
        },
      },
      staff
    );
    const detail = await CallAssistedIntakeService.getCaseDetail(c.id, staff);
    assert.equal(detail?.caseRecord.step_name, 'practical');
    assert.equal(detail?.caseRecord.status, 'in_progress');
    assert.deepEqual(detail?.caseRecord.answers.langs, ['en', 'hi']);
  });

  // 5. Conditional visibility, hidden-answer pruning & multi-select limits
  await test('5. Conditional visibility prunes hidden answers & caps multi-select at 3', () => {
    const pruned = pruneHiddenAnswers({
      concerns: ['anx', 'mood', 'stress', 'grief'], // >3 -> capped to 3
      sev_anx: '3',
      sev_grief: '4', // grief was dropped -> sev_grief must be pruned!
      t_think: 'no',
      t_how: 'yes', // hidden because t_think != yes -> must be pruned!
      gender: 'any',
      importance: 'must', // hidden because gender == any -> must be pruned!
    });
    assert.equal(pruned.concerns.length, 3);
    assert.equal(pruned.sev_anx, '3');
    assert.equal(pruned.sev_grief, undefined);
    assert.equal(pruned.t_how, undefined);
    assert.equal(pruned.importance, undefined);
  });

  // 6. Required validation on basic & triage steps
  await test('6. Required validation enforces basic details & safety check 1-2', () => {
    assert.equal(validateStep('basic', { b_name: 'A' }).ok, false);
    assert.equal(
      validateStep('basic', {
        b_name: 'Asha',
        b_age: '25',
        b_city: 'Pune',
        b_india: 'yes',
        b_phone: '9000000000',
        b_email: 'asha@example.com',
      }).ok,
      true
    );
    assert.equal(validateStep('triage', { t_wish: 'skip' }).ok, false);
    assert.equal(validateStep('triage', { t_wish: 'skip', t_think: 'no' }).ok, true);
  });

  // 7. PHQ-9, GAD-7, Routine/Review/Urgent triage scoring
  await test('7. Scoring computes PHQ-9, GAD-7, Routine, Review, and Urgent triage', () => {
    const routine = computeIntakeDerived({ t_wish: 'no', t_think: 'no', phq1: '1', gad1: '1' });
    assert.equal(routine.tier, 'routine');

    const review = computeIntakeDerived({ t_wish: 'no', t_think: 'no', phq9: '2' });
    assert.equal(review.tier, 'review');

    const urgent = computeIntakeDerived({ t_wish: 'yes', t_think: 'yes', t_intent: 'yes', t_safe: 'yes' });
    assert.equal(urgent.tier, 'urgent');
    assert.equal(urgent.level, 'urgent');
  });

  // 8. Call notes separation & override reason enforcement
  await test('8. Call notes stored separately from answers & require override reason', async () => {
    reset();
    const c = await CallAssistedIntakeService.createCase({ prospectiveName: 'Kiran' }, staff);
    await CallAssistedIntakeService.saveCaseProgress(
      c.id,
      {
        status: 'form_done',
        stepName: 'done',
        consent: { adult: true, truthful: true, research: false },
        answers: {
          b_name: 'Kiran',
          b_age: '25',
          b_city: 'Pune',
          b_india: 'yes',
          b_phone: '9000000000',
          b_email: 'kiran@example.com',
          t_wish: 'no',
          t_think: 'no',
          distress: '2',
        },
      },
      staff
    );

    // Overriding suggested level without reason must fail
    await assert.rejects(
      () =>
        CallAssistedIntakeService.saveCallNotes(
          c.id,
          { callDate: '2026-11-30', finalLevel: 'high', levelNote: '', remarks: 'Needs care' },
          staff
        ),
      (err: any) => err.code === 'OVERRIDE_REASON_REQUIRED' && err.status === 400
    );

    await CallAssistedIntakeService.saveCallNotes(
      c.id,
      {
        callDate: '2026-11-30',
        finalLevel: 'high',
        levelNote: 'Client masked distress during call',
        remarks: 'Follow up weekly',
      },
      staff
    );

    // Autosaving form again must NEVER overwrite call notes
    await CallAssistedIntakeService.saveCaseProgress(c.id, { stepName: 'done' }, staff);
    const detail = await CallAssistedIntakeService.getCaseDetail(c.id, staff);
    assert.equal(detail?.notes?.final_level, 'high');
    assert.equal(detail?.notes?.remarks, 'Follow up weekly');
  });

  // 9. Safety clearance blocks Urgent/Review matching until cleared; no auto-assignment or notifications
  await test('9. Safety clearance required before matching; matching suggests without auto-assigning', async () => {
    reset();
    const c = await CallAssistedIntakeService.createCase({ prospectiveName: 'Sam' }, staff);
    await CallAssistedIntakeService.saveCaseProgress(
      c.id,
      {
        status: 'form_done',
        stepName: 'done',
        consent: { adult: true, truthful: true, research: true },
        answers: {
          b_name: 'Sam',
          b_age: '25',
          b_city: 'Pune',
          b_india: 'yes',
          b_phone: '9000000000',
          b_email: 'sam@example.com',
          concerns: ['anx'],
          sev_anx: '3',
          langs: ['en'],
          budget: 'b2',
          t_wish: 'yes', // triggers review tier
          t_think: 'no',
          t_safe: 'yes',
        },
      },
      staff
    );

    await assert.rejects(
      () => CallAssistedIntakeService.getMatchingSuggestions(c.id, SAMPLE_ROSTER),
      (err: any) => err.code === 'SAFETY_CLEARANCE_REQUIRED' && err.status === 409
    );

    await CallAssistedIntakeService.recordSafetyClearance(
      c.id,
      { decision: 'cleared', note: 'Spoke with client; safe for outpatient matching.' },
      staff
    );

    const matchRes = await CallAssistedIntakeService.getMatchingSuggestions(c.id, SAMPLE_ROSTER);
    assert.ok(matchRes.suggestions.length > 0);
    assert.equal(matchRes.suggestions[0].therapistId, 'th_1');

    const handoff = await CallAssistedIntakeService.forwardToManualMatching(c.id, staff);
    assert.ok(handoff.manualMatchingReviewId);
    const reviews = CallAssistedIntakeService._getTestManualReviews();
    assert.equal(reviews.length, 1);
    assert.equal(reviews[0].review_status, 'manual_review_required'); // Not auto-assigned
  });

  // 10. Unauthorized access & therapist access restriction
  await test('10. Unauthorized / non-care-team requests rejected with 403', async () => {
    const req = new NextRequest('https://ingresswithin.com/api/admin/intake-cases');
    await assert.rejects(
      () => requireCareTeamAdmin(req),
      (err: any) => err.status === 403
    );
  });

  console.log('\n================================================================');
  console.log(`CALL-ASSISTED INTAKE SUITE RESULT: ${passed}/${passed + failed} passed`);
  console.log('================================================================');
  if (failed > 0) process.exit(1);
}

run().catch((err) => {
  console.error('Fatal test suite error:', err);
  process.exit(1);
});
