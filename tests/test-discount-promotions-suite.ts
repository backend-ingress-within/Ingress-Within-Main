import assert from 'node:assert/strict';
import { NextRequest } from 'next/server';
import { DiscountService } from '../src/lib/discounts/discountService';
import { requireAuthorizedAdmin } from '../src/lib/auth/adminAuthHelper';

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

async function run() {
  console.log('================================================================');
  console.log('   INGRESS WITHIN — DYNAMIC DISCOUNT & PROMOTIONS TEST SUITE    ');
  console.log('================================================================\n');

  DiscountService._enableTestMemoryStore(true);
  const adminActor = { adminId: 'admin_test_1', email: 'admin@ingresswithin.com' };

  // Seed WELCOME15 as draft (matching Phase 4)
  const welcome15 = await DiscountService.createCampaign(
    {
      name: 'Welcome Therapy Offer',
      code: 'welcome15', // tests case-insensitive normalization
      category: 'therapy',
      status: 'draft',
      discount_type: 'percentage',
      discount_percentage: 15,
      customer_eligibility: 'first_n_sessions',
      max_eligible_sessions_per_customer: 3,
      max_per_customer: 3,
      funding_source: 'PLATFORM_FUNDED',
    },
    adminActor
  );

  // 1. Draft campaign rejected until activated
  await test('1. Draft campaign (WELCOME15) is rejected before admin activation', async () => {
    const res = await DiscountService.validateCampaign({
      category: 'therapy',
      code: 'WELCOME15',
      eligibleAmountPaise: 150000,
      userId: 'user_1',
    });
    assert.equal(res.valid, false);
    assert.equal(res.reasonCode, 'DRAFT');
  });

  // Activate WELCOME15 for testing
  await DiscountService.transitionCampaignStatus(welcome15.id, 'activate', adminActor);

  // 2. Percentage discount + Mandatory ₹99 platform fee invariant + Razorpay amount consistency
  await test('2. Percentage discount (15% on ₹1,500) preserves ₹99 platform fee & therapist earnings', async () => {
    const res = await DiscountService.validateCampaign({
      category: 'therapy',
      code: 'welcome15',
      eligibleAmountPaise: 150000, // ₹1,500.00
      userId: 'user_1',
      priorPaidSessionsCountOverride: 0,
      therapistCommissionRate: 20,
    });
    assert.equal(res.valid, true);
    const b = res.therapyBreakdown!;
    assert.equal(b.originalTherapyFeePaise, 150000);
    assert.equal(b.therapyDiscountPaise, 22500); // 15% of 150000 = 22500 (₹225)
    assert.equal(b.finalTherapyFeePaise, 127500); // ₹1,275
    assert.equal(b.platformFeePaise, 9900); // Mandatory ₹99 unchanged
    assert.equal(b.platformFeeDiscountPaise, 0);
    assert.equal(b.finalPayablePaise, 127500 + 9900); // ₹1,374 = 137400 paise
    assert.equal(b.therapistEarningsBasisPaise, 150000); // Therapist paid on full ₹1,500
    assert.equal(b.promotionalExpensePaise, 22500);
    assert.equal(b.fundingSource, 'PLATFORM_FUNDED');
  });

  // 3. Fixed discount + max cap + integer paise rounding
  await test('3. Fixed amount discount (₹200) + rounding + ₹99 platform fee invariant', async () => {
    await DiscountService.createCampaign(
      {
        name: 'Flat 200 Therapy',
        code: 'FLAT200',
        category: 'therapy',
        status: 'active',
        discount_type: 'fixed_amount',
        discount_amount_paise: 20000,
      },
      adminActor
    );
    const res = await DiscountService.validateCampaign({
      category: 'therapy',
      code: 'FLAT200',
      eligibleAmountPaise: 150000,
      userId: 'user_2',
    });
    assert.equal(res.valid, true);
    assert.equal(res.therapyBreakdown!.therapyDiscountPaise, 20000);
    assert.equal(res.therapyBreakdown!.platformFeePaise, 9900);
    assert.equal(res.therapyBreakdown!.finalPayablePaise, 130000 + 9900);
  });

  // 4. Future / Scheduled campaign
  await test('4. Future scheduled campaign is rejected before starts_at', async () => {
    const future = new Date(Date.now() + 86400000).toISOString();
    await DiscountService.createCampaign(
      {
        name: 'Future Promo',
        code: 'FUTURE10',
        category: 'therapy',
        status: 'active',
        discount_type: 'percentage',
        discount_percentage: 10,
        starts_at: future,
      },
      adminActor
    );
    const res = await DiscountService.validateCampaign({
      category: 'therapy',
      code: 'FUTURE10',
      eligibleAmountPaise: 150000,
      userId: 'user_1',
    });
    assert.equal(res.valid, false);
    assert.equal(res.reasonCode, 'NOT_YET_ACTIVE');
  });

  // 5. Expired campaign
  await test('5. Expired campaign is rejected after expires_at', async () => {
    const past = new Date(Date.now() - 86400000).toISOString();
    await DiscountService.createCampaign(
      {
        name: 'Expired Promo',
        code: 'OLD10',
        category: 'therapy',
        status: 'active',
        discount_type: 'percentage',
        discount_percentage: 10,
        expires_at: past,
      },
      adminActor
    );
    const res = await DiscountService.validateCampaign({
      category: 'therapy',
      code: 'OLD10',
      eligibleAmountPaise: 150000,
      userId: 'user_1',
    });
    assert.equal(res.valid, false);
    assert.equal(res.reasonCode, 'EXPIRED');
  });

  // 6. Paused campaign
  await test('6. Paused campaign is rejected', async () => {
    const p = await DiscountService.createCampaign(
      {
        name: 'Paused Promo',
        code: 'PAUSE10',
        category: 'therapy',
        status: 'active',
        discount_type: 'percentage',
        discount_percentage: 10,
      },
      adminActor
    );
    await DiscountService.transitionCampaignStatus(p.id, 'pause', adminActor);
    const res = await DiscountService.validateCampaign({
      category: 'therapy',
      code: 'PAUSE10',
      eligibleAmountPaise: 150000,
      userId: 'user_1',
    });
    assert.equal(res.valid, false);
    assert.equal(res.reasonCode, 'PAUSED');
  });

  // 7. First 3 eligible therapy sessions
  await test('7. WELCOME15 rejects 4th therapy session (first 3 sessions limit)', async () => {
    const res3rd = await DiscountService.validateCampaign({
      category: 'therapy',
      code: 'WELCOME15',
      eligibleAmountPaise: 150000,
      userId: 'user_3',
      priorPaidSessionsCountOverride: 2,
    });
    assert.equal(res3rd.valid, true);
    assert.equal(res3rd.remainingCustomerUses, 1);

    const res4th = await DiscountService.validateCampaign({
      category: 'therapy',
      code: 'WELCOME15',
      eligibleAmountPaise: 150000,
      userId: 'user_3',
      priorPaidSessionsCountOverride: 3,
    });
    assert.equal(res4th.valid, false);
    assert.equal(res4th.reasonCode, 'SESSION_LIMIT_REACHED');
  });

  // 8. New vs Existing customer eligibility
  await test('8. New customer and existing customer eligibility rules enforced', async () => {
    await DiscountService.createCampaign(
      {
        name: 'New Only',
        code: 'NEWONLY',
        category: 'therapy',
        status: 'active',
        discount_type: 'percentage',
        discount_percentage: 10,
        customer_eligibility: 'new_customers',
      },
      adminActor
    );
    await DiscountService.createCampaign(
      {
        name: 'Existing Only',
        code: 'LOYAL10',
        category: 'therapy',
        status: 'active',
        discount_type: 'percentage',
        discount_percentage: 10,
        customer_eligibility: 'existing_customers',
      },
      adminActor
    );

    const newFail = await DiscountService.validateCampaign({
      category: 'therapy',
      code: 'NEWONLY',
      eligibleAmountPaise: 150000,
      userId: 'u_exist',
      priorPaidSessionsCountOverride: 1,
    });
    assert.equal(newFail.valid, false);

    const existFail = await DiscountService.validateCampaign({
      category: 'therapy',
      code: 'LOYAL10',
      eligibleAmountPaise: 150000,
      userId: 'u_new',
      priorPaidSessionsCountOverride: 0,
    });
    assert.equal(existFail.valid, false);
  });

  // 9. Reservation, Duplicate Verification Idempotency, Failed/Abandoned Release, Guest Tracking
  await test('9. Redemption reservation, idempotent confirmation, release, and guest phone tracking', async () => {
    const camp = await DiscountService.createCampaign(
      {
        name: 'Limited Global & Per Customer',
        code: 'LIM2',
        category: 'therapy',
        status: 'active',
        discount_type: 'percentage',
        discount_percentage: 20,
        max_total_redemptions: 2,
        max_per_customer: 1,
      },
      adminActor
    );

    // Guest A reserves for booking_1
    const r1 = await DiscountService.reserveRedemption({
      campaign: camp,
      category: 'therapy',
      guestPhone: '+91 98765 43210',
      guestEmail: 'guest@example.com',
      bookingId: 'bkg_1',
      razorpayOrderId: 'order_rzp_1',
      originalEligibleAmountPaise: 150000,
      discountAmountPaise: 30000,
      finalEligibleAmountPaise: 120000,
      platformFeePaise: 9900,
      taxPaise: 1510,
      finalPayablePaise: 129900,
      expiresAt: new Date(Date.now() + 900000).toISOString(),
    });
    assert.equal(r1.redemption_status, 'reserved');

    // Duplicate/stacking promo on same booking rejected even from another campaign
    const otherCamp = await DiscountService.createCampaign(
      {
        name: 'Other Stack Test',
        code: 'OTHER10',
        category: 'therapy',
        status: 'active',
        discount_type: 'percentage',
        discount_percentage: 10,
      },
      adminActor
    );
    await assert.rejects(
      () =>
        DiscountService.reserveRedemption({
          campaign: otherCamp,
          category: 'therapy',
          guestPhone: '+91 98765 43210',
          bookingId: 'bkg_1',
          originalEligibleAmountPaise: 150000,
          discountAmountPaise: 15000,
          finalEligibleAmountPaise: 135000,
          platformFeePaise: 9900,
          taxPaise: 1510,
          finalPayablePaise: 144900,
          expiresAt: new Date(Date.now() + 900000).toISOString(),
        }),
      /already/i
    );

    // Release failed payment -> restores guest quota
    await DiscountService.releaseReservation({ bookingId: 'bkg_1', reason: 'PAYMENT_FAILED' });

    const recheck = await DiscountService.validateCampaign({
      category: 'therapy',
      code: 'LIM2',
      eligibleAmountPaise: 150000,
      guestPhone: '9876543210',
    });
    assert.equal(recheck.valid, true);

    // Reserve again on bkg_2 and confirm payment twice (idempotency check)
    await DiscountService.reserveRedemption({
      campaign: camp,
      category: 'therapy',
      guestPhone: '9876543210',
      bookingId: 'bkg_2',
      razorpayOrderId: 'order_rzp_2',
      originalEligibleAmountPaise: 150000,
      discountAmountPaise: 30000,
      finalEligibleAmountPaise: 120000,
      platformFeePaise: 9900,
      taxPaise: 1510,
      finalPayablePaise: 129900,
      expiresAt: new Date(Date.now() + 900000).toISOString(),
    });

    const c1 = await DiscountService.confirmRedemption({
      bookingId: 'bkg_2',
      razorpayPaymentId: 'pay_rzp_2',
    });
    const c2 = await DiscountService.confirmRedemption({
      bookingId: 'bkg_2',
      razorpayPaymentId: 'pay_rzp_2',
    });
    assert.equal(c1?.alreadyRedeemed, false);
    assert.equal(c2?.alreadyRedeemed, true);
    assert.equal(camp.current_redemptions, 1);

    // Same guest with different token/formatting cannot reuse LIM2 (max_per_customer: 1)
    const guestBypass = await DiscountService.validateCampaign({
      category: 'therapy',
      code: 'LIM2',
      eligibleAmountPaise: 150000,
      guestPhone: '+91-98765-43210',
      relationshipId: 'rel_brand_new_token',
    });
    assert.equal(guestBypass.valid, false);
    assert.equal(guestBypass.reasonCode, 'CUSTOMER_LIMIT_REACHED');
  });

  // 10. Refund handling & historical transaction immutability
  await test('10. Refund preserves immutable redemption financial breakdown even if campaign edited', async () => {
    const camp = await DiscountService.createCampaign(
      {
        name: 'Edit Immutability Test',
        code: 'IMMUT20',
        category: 'therapy',
        status: 'active',
        discount_type: 'percentage',
        discount_percentage: 20,
      },
      adminActor
    );
    await DiscountService.reserveRedemption({
      campaign: camp,
      category: 'therapy',
      userId: 'user_hist',
      bookingId: 'bkg_hist',
      originalEligibleAmountPaise: 150000,
      discountAmountPaise: 30000,
      finalEligibleAmountPaise: 120000,
      platformFeePaise: 9900,
      taxPaise: 1510,
      finalPayablePaise: 129900,
      expiresAt: new Date(Date.now() + 900000).toISOString(),
    });
    await DiscountService.confirmRedemption({
      bookingId: 'bkg_hist',
      razorpayPaymentId: 'pay_hist',
    });

    // Admin later changes campaign percentage to 50%
    await DiscountService.updateCampaign(camp.id, { discount_percentage: 50 }, adminActor);
    await DiscountService.markRedemptionRefundedOrCancelled({ bookingId: 'bkg_hist', refunded: true });

    const analytics = await DiscountService.getCampaignAnalytics(camp.id);
    const histRec = analytics?.redemptions.find((r: any) => r.booking_id === 'bkg_hist');
    assert.equal(histRec.discount_amount_paise, 30000);
    assert.equal(histRec.final_payable_paise, 129900);
    assert.equal(histRec.redemption_status, 'refunded');
  });

  // 11. Self-Help product discounts & cross-category isolation
  await test('11. Self-Help discounts compute GST-inclusive integer paise & block therapy codes', async () => {
    await DiscountService.createCampaign(
      {
        name: 'Self-Help Module 20% Off',
        code: 'LEARN20',
        category: 'self_help',
        status: 'active',
        discount_type: 'percentage',
        discount_percentage: 20,
      },
      adminActor
    );

    const shValid = await DiscountService.validateCampaign({
      category: 'self_help',
      code: 'LEARN20',
      eligibleAmountPaise: 49900, // ₹499.00 GST inclusive
      userId: 'user_sh',
      selfHelpGstRate: 0.18,
      selfHelpGstInclusive: true,
    });
    assert.equal(shValid.valid, true);
    assert.equal(shValid.selfHelpBreakdown!.discountPaise, 9980); // 20% of 49900
    assert.equal(shValid.selfHelpBreakdown!.finalPayablePaise, 39920);
    assert.equal(
      shValid.selfHelpBreakdown!.subtotalPaise + shValid.selfHelpBreakdown!.gstPaise,
      39920
    );

    // Cross-category rejection: WELCOME15 (therapy) rejected on self_help
    const crossReject1 = await DiscountService.validateCampaign({
      category: 'self_help',
      code: 'WELCOME15',
      eligibleAmountPaise: 49900,
      userId: 'user_sh',
    });
    assert.equal(crossReject1.valid, false);
    assert.equal(crossReject1.reasonCode, 'CATEGORY_MISMATCH');

    // Cross-category rejection: LEARN20 (self_help) rejected on therapy
    const crossReject2 = await DiscountService.validateCampaign({
      category: 'therapy',
      code: 'LEARN20',
      eligibleAmountPaise: 150000,
      userId: 'user_sh',
    });
    assert.equal(crossReject2.valid, false);
    assert.equal(crossReject2.reasonCode, 'CATEGORY_MISMATCH');
  });

  // 12. Unauthorized admin API access rejected
  await test('12. Unauthorized request to admin guard throws 403 ADMIN_UNAUTHORIZED', async () => {
    const req = new NextRequest('https://ingresswithin.com/api/admin/discounts');
    await assert.rejects(
      () => requireAuthorizedAdmin(req),
      (err: any) => err.status === 403 && err.code === 'ADMIN_UNAUTHORIZED'
    );
  });

  console.log('\n================================================================');
  console.log(`DISCOUNT SUITE RESULT: ${passed}/${passed + failed} passed`);
  console.log('================================================================');
  if (failed > 0) process.exit(1);
}

run();
