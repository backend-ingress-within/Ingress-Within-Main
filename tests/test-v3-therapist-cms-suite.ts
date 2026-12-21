import assert from 'node:assert/strict';
import { NextRequest } from 'next/server';
import {
  computeCompletedSessionCounts,
  evaluateTherapistEligibility,
  toPublicTherapistDTO,
  validateProfileForPublication,
} from '../src/lib/v3/v3TherapistTypes';
import { V3_WEBSITE_MODULES } from '../src/lib/v3/v3WebsiteContentService';
import { GET as adminListGet } from '../src/app/api/admin/website-management/therapists/route';
import { PUT as adminProfilePut } from '../src/app/api/admin/website-management/therapists/[therapistId]/route';
import { POST as adminPublishPost } from '../src/app/api/admin/website-management/therapists/[therapistId]/publish/route';
import { POST as adminUploadPost } from '../src/app/api/admin/website-management/upload/route';

async function runTests() {
  let passed = 0;

  // 1. Therapist eligibility checks
  {
    const ok = evaluateTherapistEligibility({
      status: 'active',
      application_status: 'approved',
      verification_status: 'verified',
      can_practice: true,
    });
    assert.equal(ok.eligible, true);
    assert.equal(ok.reasons.length, 0);

    const suspended = evaluateTherapistEligibility({
      status: 'suspended',
      application_status: 'approved',
      verification_status: 'verified',
      can_practice: true,
    });
    assert.equal(suspended.eligible, false);

    const unverified = evaluateTherapistEligibility({
      status: 'active',
      application_status: 'approved',
      verification_status: 'pending',
      can_practice: false,
    });
    assert.equal(unverified.eligible, false);
    assert.ok(unverified.reasons.length >= 2);
    passed += 1;
  }

  // 2. Publication validation rules
  {
    const invalidUnverified = validateProfileForPublication({
      account: {
        status: 'active',
        application_status: 'approved',
        verification_status: 'pending',
        can_practice: false,
      },
      profile: {
        displayName: 'Dr. Test',
        designation: 'Psychologist',
        shortIntro: 'Experienced clinician',
        specialisations: ['Anxiety and panic'],
        languages: ['English'],
      },
    });
    assert.equal(invalidUnverified.valid, false);

    const invalidMissingFields = validateProfileForPublication({
      account: {
        status: 'active',
        application_status: 'approved',
        verification_status: 'verified',
        can_practice: true,
      },
      profile: {
        displayName: 'Dr. Test',
        designation: '',
        shortIntro: '',
        professionalBio: '',
        qualifications: [],
        specialisations: [],
        languages: [],
      },
    });
    assert.equal(invalidMissingFields.valid, false);
    assert.ok(invalidMissingFields.errors.length >= 4);

    const valid = validateProfileForPublication({
      account: {
        status: 'active',
        application_status: 'approved',
        verification_status: 'verified',
        can_practice: true,
      },
      profile: {
        displayName: 'Dr. Meera',
        designation: 'Clinical Psychologist',
        shortIntro: 'Warm trauma-informed therapist.',
        qualifications: [{ title: 'M.Phil Clinical Psychology' }],
        specialisations: ['Anxiety and panic'],
        languages: ['English', 'Hindi'],
      },
    });
    assert.equal(valid.valid, true);
    passed += 1;
  }

  // 3. Authoritative completed session counts (excludes cancelled, rescheduled, no-shows)
  {
    const counts = computeCompletedSessionCounts([
      { therapist_account_id: 't1', status: 'completed', attendance_status: 'attended' },
      { therapist_account_id: 't1', status: 'completed', attendance_status: null },
      { therapist_account_id: 't1', status: 'completed', attendance_status: 'client_no_show' },
      { therapist_account_id: 't1', status: 'cancelled', attendance_status: null },
      { therapist_account_id: 't1', status: 'rescheduled', attendance_status: null },
      { therapist_account_id: 't2', status: 'scheduled', attendance_status: null },
    ]);
    assert.equal(counts.get('t1'), 2);
    assert.equal(counts.get('t2'), undefined);
    passed += 1;
  }

  // 4. Strict Public DTO projection (no private registration unless approved, pricing & stats toggles)
  {
    const dto = toPublicTherapistDTO({
      therapistAccountId: '11111111-1111-1111-1111-111111111111',
      displayName: 'Asha Rao',
      designation: 'Counselling Psychologist',
      gender: 'Woman',
      shortIntro: 'Helping with life transitions.',
      professionalBio: 'Paragraph 1\n\nParagraph 2',
      photoUrl: 'https://example.com/photo.jpg',
      qualifications: [
        {
          title: 'M.Sc. Counselling Psychology',
          institution: 'Christ University',
          registration_number: 'SECRET-REG-123',
          show_registration_publicly: false,
        },
        {
          title: 'PG Diploma',
          registration_number: 'PUBLIC-REG-456',
          show_registration_publicly: true,
        },
      ],
      approachDescription: 'Integrative approach',
      therapeuticApproaches: ['Integrative'],
      specialisations: ['Life transitions'],
      languages: ['English', 'Hindi'],
      yearsExperience: 6,
      professionalHighlights: ['Published researcher'],
      showSessionCount: false,
      completedSessionsCount: 42,
      showPricing: false,
      publicSessionFee: 1800,
      authoritativeFee: 1500,
      isFeatured: true,
      displayOrder: 1,
    });

    assert.equal(dto.qualifications[0].registrationNumber, undefined);
    assert.equal(dto.qualifications[1].registrationNumber, 'PUBLIC-REG-456');
    assert.equal(dto.completedSessionsCount, null);
    assert.equal(dto.publicSessionFee, null);
    assert.equal(dto.fitUrl, '/therapy?therapistId=11111111-1111-1111-1111-111111111111');
    passed += 1;
  }

  // 5. Website Management future-ready module descriptors
  {
    const activeMod = V3_WEBSITE_MODULES.find((m) => m.key === 'therapist_profiles');
    assert.equal(activeMod?.status, 'active');
    const comingSoon = V3_WEBSITE_MODULES.filter((m) => m.status === 'coming_soon');
    assert.equal(comingSoon.length, 4);
    passed += 1;
  }

  // 6. Admin Website Management APIs enforce server-side authentication
  {
    const unauthReq = new NextRequest('http://localhost:3000/api/admin/website-management/therapists');
    const listRes = await adminListGet(unauthReq);
    assert.equal(listRes.status, 403);

    const putRes = await adminProfilePut(
      new NextRequest('http://localhost:3000/api/admin/website-management/therapists/t1', {
        method: 'PUT',
        body: JSON.stringify({ displayName: 'Hack' }),
      }),
      { params: Promise.resolve({ therapistId: 't1' }) }
    );
    assert.equal(putRes.status, 403);

    const pubRes = await adminPublishPost(
      new NextRequest('http://localhost:3000/api/admin/website-management/therapists/t1/publish', {
        method: 'POST',
        body: JSON.stringify({ publicationStatus: 'published' }),
      }),
      { params: Promise.resolve({ therapistId: 't1' }) }
    );
    assert.equal(pubRes.status, 403);

    const upRes = await adminUploadPost(
      new NextRequest('http://localhost:3000/api/admin/website-management/upload', {
        method: 'POST',
      })
    );
    assert.equal(upRes.status, 403);
    passed += 1;
  }

  console.log(`ALL ${passed} V3 THERAPIST CMS TEST SUITES PASSED`);
}

runTests().catch((err) => {
  console.error(err);
  process.exit(1);
});
