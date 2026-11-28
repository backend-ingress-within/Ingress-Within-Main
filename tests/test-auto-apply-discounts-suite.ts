import assert from 'node:assert/strict';
import { NextRequest } from 'next/server';
import { DiscountService } from '../src/lib/discounts/discountService';
import { POST as billingOrdersPost } from '../src/app/api/billing/orders/route';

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
  console.log('   INGRESS WITHIN — AUTO-APPLY DISCOUNTS TEST SUITE (20 CASES)  ');
  console.log('================================================================\n');

  const admin = { adminId: 'admin_auto_1', email: 'admin@ingresswithin.com' };

  const resetStore = () => {
    DiscountService._enableTestMemoryStore(true);
  };

  // 1. Auto-apply enabled and eligible
  await test('1. Auto-apply enabled and eligible', async () => {
    resetStore();
    await DiscountService.createCampaign(
      {
        name: 'Auto Welcome 15%',
        code: 'AUTO15',
        category: 'therapy',
        status: 'active',
        is_automatic: true,
        discount_type: 'percentage',
        discount_percentage: 15,
      },
      admin
    );
    const res = await DiscountService.resolveCheckoutDiscount({
      category: 'therapy',
      eligibleAmountPaise: 150000,
      userId: 'u_1',
    });
    assert.equal(res.valid, true);
    assert.equal(res.isAutomatic, true);
    assert.equal(res.therapyBreakdown?.therapyDiscountPaise, 22500);
    assert.equal(res.therapyBreakdown?.platformFeePaise, 9900);
    assert.equal(res.therapyBreakdown?.finalPayablePaise, 137400);
  });

  // 2. Auto-apply disabled
  await test('2. Auto-apply disabled is not auto-applied', async () => {
    resetStore();
    await DiscountService.createCampaign(
      {
        name: 'Manual Only 20%',
        code: 'MAN20',
        category: 'therapy',
        status: 'active',
        is_automatic: false,
        discount_type: 'percentage',
        discount_percentage: 20,
      },
      admin
    );
    const res = await DiscountService.resolveCheckoutDiscount({
      category: 'therapy',
      eligibleAmountPaise: 150000,
      userId: 'u_2',
    });
    assert.equal(res.valid, false);
    assert.equal(res.reasonCode, 'NO_AUTO_DISCOUNT');
  });

  // 3. Future scheduled campaign
  await test('3. Future scheduled campaign is not auto-applied', async () => {
    resetStore();
    await DiscountService.createCampaign(
      {
        name: 'Future Auto',
        code: 'FUTURE10',
        category: 'therapy',
        status: 'scheduled',
        is_automatic: true,
        starts_at: new Date(Date.now() + 86400_000).toISOString(),
        discount_type: 'percentage',
        discount_percentage: 10,
      },
      admin
    );
    const res = await DiscountService.resolveCheckoutDiscount({
      category: 'therapy',
      eligibleAmountPaise: 150000,
      userId: 'u_3',
    });
    assert.equal(res.valid, false);
  });

  // 4. Expired campaign
  await test('4. Expired campaign is not auto-applied', async () => {
    resetStore();
    await DiscountService.createCampaign(
      {
        name: 'Expired Auto',
        code: 'EXP10',
        category: 'therapy',
        status: 'active',
        is_automatic: true,
        expires_at: new Date(Date.now() - 3600_000).toISOString(),
        discount_type: 'percentage',
        discount_percentage: 10,
      },
      admin
    );
    const res = await DiscountService.resolveCheckoutDiscount({
      category: 'therapy',
      eligibleAmountPaise: 150000,
      userId: 'u_4',
    });
    assert.equal(res.valid, false);
  });

  // 5. Paused campaign
  await test('5. Paused campaign is not auto-applied', async () => {
    resetStore();
    await DiscountService.createCampaign(
      {
        name: 'Paused Auto',
        code: 'PAUSE10',
        category: 'therapy',
        status: 'paused',
        is_automatic: true,
        discount_type: 'percentage',
        discount_percentage: 10,
      },
      admin
    );
    const res = await DiscountService.resolveCheckoutDiscount({
      category: 'therapy',
      eligibleAmountPaise: 150000,
      userId: 'u_5',
    });
    assert.equal(res.valid, false);
  });

  // 6. Exhausted campaign
  await test('6. Exhausted campaign (100/100) stops applying to 101st customer', async () => {
    resetStore();
    const camp = await DiscountService.createCampaign(
      {
        name: 'Limited 1',
        code: 'LIM1',
        category: 'therapy',
        status: 'active',
        is_automatic: true,
        max_total_redemptions: 1,
        discount_type: 'percentage',
        discount_percentage: 15,
      },
      admin
    );
    const r = await DiscountService.reserveRedemption({
      campaign: camp,
      category: 'therapy',
      userId: 'u_first',
      bookingId: 'b_first',
      originalEligibleAmountPaise: 150000,
      discountAmountPaise: 22500,
      finalEligibleAmountPaise: 127500,
      platformFeePaise: 9900,
      taxPaise: 0,
      finalPayablePaise: 137400,
      expiresAt: new Date(Date.now() + 900_000).toISOString(),
    });
    await DiscountService.confirmRedemption({ bookingId: 'b_first', razorpayPaymentId: 'pay_1' });

    const next = await DiscountService.resolveCheckoutDiscount({
      category: 'therapy',
      eligibleAmountPaise: 150000,
      userId: 'u_second',
    });
    assert.equal(next.valid, false);
  });

  // 7. Per-user redemption limit reached
  await test('7. Per-user redemption limit blocks repeat auto-apply for same user', async () => {
    resetStore();
    const camp = await DiscountService.createCampaign(
      {
        name: 'Once Per User',
        code: 'ONCE15',
        category: 'therapy',
        status: 'active',
        is_automatic: true,
        max_per_customer: 1,
        discount_type: 'percentage',
        discount_percentage: 15,
      },
      admin
    );
    const r = await DiscountService.reserveRedemption({
      campaign: camp,
      category: 'therapy',
      userId: 'u_repeat',
      bookingId: 'b_repeat',
      originalEligibleAmountPaise: 150000,
      discountAmountPaise: 22500,
      finalEligibleAmountPaise: 127500,
      platformFeePaise: 9900,
      taxPaise: 0,
      finalPayablePaise: 137400,
      expiresAt: new Date(Date.now() + 900_000).toISOString(),
    });
    await DiscountService.confirmRedemption({ bookingId: 'b_repeat', razorpayPaymentId: 'pay_u1' });

    const sameUser = await DiscountService.resolveCheckoutDiscount({
      category: 'therapy',
      eligibleAmountPaise: 150000,
      userId: 'u_repeat',
    });
    assert.equal(sameUser.valid, false);

    const otherUser = await DiscountService.resolveCheckoutDiscount({
      category: 'therapy',
      eligibleAmountPaise: 150000,
      userId: 'u_fresh',
    });
    assert.equal(otherUser.valid, true);
  });

  // 8. First-session and first-three-session eligibility
  await test('8. First-session and first-three-session eligibility enforced', async () => {
    resetStore();
    await DiscountService.createCampaign(
      {
        name: 'First 3 Sessions 15%',
        code: 'FIRST3',
        category: 'therapy',
        status: 'active',
        is_automatic: true,
        customer_eligibility: 'first_n_sessions',
        max_eligible_sessions_per_customer: 3,
        discount_type: 'percentage',
        discount_percentage: 15,
      },
      admin
    );

    const s1 = await DiscountService.resolveCheckoutDiscount({
      category: 'therapy',
      eligibleAmountPaise: 150000,
      userId: 'u_s',
      priorPaidSessionsCountOverride: 0,
    });
    assert.equal(s1.valid, true);

    const s3 = await DiscountService.resolveCheckoutDiscount({
      category: 'therapy',
      eligibleAmountPaise: 150000,
      userId: 'u_s',
      priorPaidSessionsCountOverride: 2,
    });
    assert.equal(s3.valid, true);

    const s4 = await DiscountService.resolveCheckoutDiscount({
      category: 'therapy',
      eligibleAmountPaise: 150000,
      userId: 'u_s',
      priorPaidSessionsCountOverride: 3,
    });
    assert.equal(s4.valid, false);
  });

  // 9. Therapy discount selection (isolated from self_help)
  await test('9. Therapy discount applies only to therapy checkout', async () => {
    resetStore();
    await DiscountService.createCampaign(
      {
        name: 'Therapy Only',
        code: 'TH15',
        category: 'therapy',
        status: 'active',
        is_automatic: true,
        discount_type: 'percentage',
        discount_percentage: 15,
      },
      admin
    );
    const th = await DiscountService.resolveCheckoutDiscount({
      category: 'therapy',
      eligibleAmountPaise: 150000,
      userId: 'u_9',
    });
    const sh = await DiscountService.resolveCheckoutDiscount({
      category: 'self_help',
      eligibleAmountPaise: 99900,
      userId: 'u_9',
      productId: 'mod_1',
    });
    assert.equal(th.valid, true);
    assert.equal(sh.valid, false);
  });

  // 10. Self-help discount selection
  await test('10. Self-help auto-apply discount calculates exact paise', async () => {
    resetStore();
    await DiscountService.createCampaign(
      {
        name: 'Self-Help Launch 20%',
        code: 'SH20',
        category: 'self_help',
        status: 'active',
        is_automatic: true,
        discount_type: 'percentage',
        discount_percentage: 20,
      },
      admin
    );
    const sh = await DiscountService.resolveCheckoutDiscount({
      category: 'self_help',
      eligibleAmountPaise: 100000, // ₹1000
      userId: 'u_10',
      productId: 'mod_anxiety',
      selfHelpGstRate: 18,
      selfHelpGstInclusive: true,
    });
    assert.equal(sh.valid, true);
    assert.equal(sh.isAutomatic, true);
    assert.equal(sh.selfHelpBreakdown?.discountPaise, 20000);
    assert.equal(sh.selfHelpBreakdown?.finalPayablePaise, 80000);
  });

  // 11 & 12. Multiple eligible campaigns -> Best-discount selection + Priority tie-breaker
  await test('11 & 12. Multiple eligible campaigns pick highest savings, tie-break by priority', async () => {
    resetStore();
    await DiscountService.createCampaign(
      {
        name: 'Auto 10%',
        code: 'A10',
        category: 'therapy',
        status: 'active',
        is_automatic: true,
        priority: 10,
        discount_type: 'percentage',
        discount_percentage: 10,
      },
      admin
    );
    await DiscountService.createCampaign(
      {
        name: 'Auto 20% High Savings',
        code: 'A20',
        category: 'therapy',
        status: 'active',
        is_automatic: true,
        priority: 50,
        discount_type: 'percentage',
        discount_percentage: 20,
      },
      admin
    );
    await DiscountService.createCampaign(
      {
        name: 'Auto ₹300 Tie Priority 5',
        code: 'A300P5',
        category: 'therapy',
        status: 'active',
        is_automatic: true,
        priority: 5,
        discount_type: 'fixed_amount',
        discount_amount_paise: 30000, // ₹300 = 20% of ₹1500!
      },
      admin
    );

    const best = await DiscountService.resolveCheckoutDiscount({
      category: 'therapy',
      eligibleAmountPaise: 150000, // ₹1500: A10=₹150, A20=₹300 (p50), A300P5=₹300 (p5)
      userId: 'u_12',
    });
    assert.equal(best.valid, true);
    assert.equal(best.campaign?.code, 'A300P5');
    assert.equal(best.therapyBreakdown?.therapyDiscountPaise, 30000);
  });

  // 13. Manual coupon preservation & betterAlternative notice
  await test('13. Manual coupon preserved without silent replacement; surfaces betterAlternative', async () => {
    resetStore();
    await DiscountService.createCampaign(
      {
        name: 'Manual 10%',
        code: 'MANUAL10',
        category: 'therapy',
        status: 'active',
        is_automatic: false,
        discount_type: 'percentage',
        discount_percentage: 10,
      },
      admin
    );
    await DiscountService.createCampaign(
      {
        name: 'Auto 25%',
        code: 'AUTO25',
        category: 'therapy',
        status: 'active',
        is_automatic: true,
        discount_type: 'percentage',
        discount_percentage: 25,
      },
      admin
    );
    const res = await DiscountService.resolveCheckoutDiscount({
      category: 'therapy',
      code: 'MANUAL10',
      eligibleAmountPaise: 150000,
      userId: 'u_13',
    });
    assert.equal(res.valid, true);
    assert.equal(res.isAutomatic, false);
    assert.equal(res.manualPreserved, true);
    assert.equal(res.campaign?.code, 'MANUAL10');
    assert.equal(res.betterAlternative?.code, 'AUTO25');
    assert.equal(res.betterAlternative?.savingsPaise, 37500);
  });

  // 14. Concurrent redemption limit enforcement
  await test('14. Concurrent reservations enforce max_total_redemptions without exceeding limit', async () => {
    resetStore();
    const camp = await DiscountService.createCampaign(
      {
        name: 'Cap 2',
        code: 'CAP2',
        category: 'therapy',
        status: 'active',
        is_automatic: true,
        max_total_redemptions: 2,
        discount_type: 'percentage',
        discount_percentage: 15,
      },
      admin
    );

    const results = await Promise.allSettled(
      ['u_c1', 'u_c2', 'u_c3', 'u_c4'].map((uid, idx) =>
        DiscountService.reserveRedemption({
          campaign: camp,
          category: 'therapy',
          userId: uid,
          bookingId: `b_${idx}`,
          originalEligibleAmountPaise: 150000,
          discountAmountPaise: 22500,
          finalEligibleAmountPaise: 127500,
          platformFeePaise: 9900,
          taxPaise: 0,
          finalPayablePaise: 137400,
          expiresAt: new Date(Date.now() + 900_000).toISOString(),
        })
      )
    );
    const fulfilled = results.filter((r) => r.status === 'fulfilled');
    const rejected = results.filter((r) => r.status === 'rejected');
    assert.equal(fulfilled.length, 2);
    assert.equal(rejected.length, 2);
  });

  // 15. Failed payment does not consume redemption
  await test('15. Failed payment releases reservation and frees slot', async () => {
    resetStore();
    const camp = await DiscountService.createCampaign(
      {
        name: 'Single Slot',
        code: 'SLOT1',
        category: 'therapy',
        status: 'active',
        is_automatic: true,
        max_total_redemptions: 1,
        discount_type: 'percentage',
        discount_percentage: 15,
      },
      admin
    );
    const r = await DiscountService.reserveRedemption({
      campaign: camp,
      category: 'therapy',
      userId: 'u_fail',
      bookingId: 'b_fail',
      originalEligibleAmountPaise: 150000,
      discountAmountPaise: 22500,
      finalEligibleAmountPaise: 127500,
      platformFeePaise: 9900,
      taxPaise: 0,
      finalPayablePaise: 137400,
      expiresAt: new Date(Date.now() + 900_000).toISOString(),
    });
    await DiscountService.releaseReservation({ redemptionId: r.id, reason: 'payment_failed' });

    const next = await DiscountService.resolveCheckoutDiscount({
      category: 'therapy',
      eligibleAmountPaise: 150000,
      userId: 'u_next',
    });
    assert.equal(next.valid, true);
  });

  // 16. Abandoned checkout reservation expiry
  await test('16. Expired reservation does not permanently consume redemption limit', async () => {
    resetStore();
    const camp = await DiscountService.createCampaign(
      {
        name: 'Expiry Test',
        code: 'EXPIRY1',
        category: 'therapy',
        status: 'active',
        is_automatic: true,
        max_total_redemptions: 1,
        discount_type: 'percentage',
        discount_percentage: 15,
      },
      admin
    );
    await DiscountService.reserveRedemption({
      campaign: camp,
      category: 'therapy',
      userId: 'u_abandoned',
      bookingId: 'b_abandoned',
      originalEligibleAmountPaise: 150000,
      discountAmountPaise: 22500,
      finalEligibleAmountPaise: 127500,
      platformFeePaise: 9900,
      taxPaise: 0,
      finalPayablePaise: 137400,
      expiresAt: new Date(Date.now() - 10_000).toISOString(), // already expired
    });

    const next = await DiscountService.resolveCheckoutDiscount({
      category: 'therapy',
      eligibleAmountPaise: 150000,
      userId: 'u_next2',
    });
    assert.equal(next.valid, true);
  });

  // 17 & 18. Payment verification, exact order amount & ₹99 platform fee unchanged
  await test('17 & 18. Exact paise breakdown & ₹99 platform fee unchanged even at 100% discount', async () => {
    resetStore();
    const camp = await DiscountService.createCampaign(
      {
        name: '100% Promo',
        code: 'FREE100',
        category: 'therapy',
        status: 'active',
        is_automatic: true,
        discount_type: 'percentage',
        discount_percentage: 100,
      },
      admin
    );
    const res = await DiscountService.resolveCheckoutDiscount({
      category: 'therapy',
      eligibleAmountPaise: 150000,
      userId: 'u_18',
    });
    assert.equal(res.therapyBreakdown?.therapyDiscountPaise, 150000);
    assert.equal(res.therapyBreakdown?.finalTherapyFeePaise, 0);
    assert.equal(res.therapyBreakdown?.platformFeePaise, 9900);
    assert.equal(res.therapyBreakdown?.platformFeeDiscountPaise, 0);
    assert.equal(res.therapyBreakdown?.finalPayablePaise, 9900);

    const r = await DiscountService.reserveRedemption({
      campaign: camp,
      category: 'therapy',
      userId: 'u_18',
      bookingId: 'b_free100',
      originalEligibleAmountPaise: 150000,
      discountAmountPaise: 150000,
      finalEligibleAmountPaise: 0,
      platformFeePaise: 9900,
      taxPaise: 0,
      finalPayablePaise: 9900,
      expiresAt: new Date(Date.now() + 900_000).toISOString(),
    });
    await DiscountService.confirmRedemption({ bookingId: 'b_free100', razorpayPaymentId: 'pay_free100' });
    const updatedCamp = await DiscountService.getCampaignById(camp.id);
    assert.equal(updatedCamp?.current_redemptions, 1);
    assert.equal(updatedCamp?.total_collected_paise, 9900);
  });

  // 19. Discount cannot be manipulated from frontend
  await test('19. Billing API rejects client-supplied amount/price/gst', async () => {
    const req = new NextRequest('https://ingresswithin.com/api/billing/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ product_id: 'mod_1', amount: 100 }),
    });
    const res = await billingOrdersPost(req);
    assert.ok(res.status === 400 || res.status === 401);
  });

  // 20. Historical redemptions remain intact when auto-apply disabled or paused
  await test('20. Historical redemptions remain intact when auto-apply is disabled or paused', async () => {
    resetStore();
    const camp = await DiscountService.createCampaign(
      {
        name: 'History Preserved',
        code: 'HIST15',
        category: 'therapy',
        status: 'active',
        is_automatic: true,
        discount_type: 'percentage',
        discount_percentage: 15,
      },
      admin
    );
    const r = await DiscountService.reserveRedemption({
      campaign: camp,
      category: 'therapy',
      userId: 'u_hist',
      bookingId: 'b_hist',
      originalEligibleAmountPaise: 150000,
      discountAmountPaise: 22500,
      finalEligibleAmountPaise: 127500,
      platformFeePaise: 9900,
      taxPaise: 0,
      finalPayablePaise: 137400,
      expiresAt: new Date(Date.now() + 900_000).toISOString(),
    });
    await DiscountService.confirmRedemption({ bookingId: 'b_hist', razorpayPaymentId: 'pay_hist' });

    await DiscountService.updateCampaign(camp.id, { is_automatic: false }, admin);
    await DiscountService.transitionCampaignStatus(camp.id, 'pause', admin);

    const analytics = await DiscountService.getCampaignAnalytics(camp.id);
    assert.ok(analytics);
    assert.equal(analytics.campaign.is_automatic, false);
    assert.equal(analytics.campaign.current_redemptions, 1);
    assert.equal(analytics.campaign.total_discount_granted_paise, 22500);
    assert.equal(analytics.redemptions.length, 1);
  });

  console.log('\n================================================================');
  console.log(`AUTO-APPLY DISCOUNTS SUITE RESULT: ${passed}/${passed + failed} passed`);
  console.log('================================================================');
  if (failed > 0) process.exit(1);
}

run().catch((err) => {
  console.error('Fatal test suite error:', err);
  process.exit(1);
});
