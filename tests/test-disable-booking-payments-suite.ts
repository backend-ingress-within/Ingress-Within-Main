import assert from 'assert';
import { TherapyPricingConfig } from '../src/lib/therapy/therapyPricingConfig';
import { SessionBookingService } from '../src/lib/therapy/sessionBookingService';

async function runTests() {
  process.env.TEST_MODE = 'true';
  console.log('================================================================');
  console.log('   INGRESS WITHIN — DISABLE_BOOKING_PAYMENTS TEST SUITE         ');
  console.log('================================================================\n');

  let passed = 0;
  let failed = 0;

  async function test(name: string, fn: () => Promise<void> | void) {
    try {
      await fn();
      console.log(`  ✓ [PASS] ${name}`);
      passed++;
    } catch (err: any) {
      console.error(`  ✗ [FAIL] ${name}`);
      console.error('    ', err?.message || err);
      failed++;
    }
  }

  await test('1. createZeroPricing returns 0 for therapy fee, GST, platform fee, and total', () => {
    const zero = TherapyPricingConfig.createZeroPricing();
    assert.strictEqual(zero.therapyFeeInr, 0);
    assert.strictEqual(zero.therapyFeePaise, 0);
    assert.strictEqual(zero.therapyGstInr, 0);
    assert.strictEqual(zero.therapyGstPaise, 0);
    assert.strictEqual(zero.platformFeeInr, 0);
    assert.strictEqual(zero.platformFeePaise, 0);
    assert.strictEqual(zero.platformFeeGstInr, 0);
    assert.strictEqual(zero.platformFeeGstPaise, 0);
    assert.strictEqual(zero.platformTaxBreakdown.cgstPaise, 0);
    assert.strictEqual(zero.platformTaxBreakdown.sgstPaise, 0);
    assert.strictEqual(zero.platformTaxBreakdown.igstPaise, 0);
    assert.strictEqual(zero.platformTaxBreakdown.totalGstPaise, 0);
    assert.strictEqual(zero.gstInr, 0);
    assert.strictEqual(zero.gstPaise, 0);
    assert.strictEqual(zero.totalInr, 0);
    assert.strictEqual(zero.totalPaise, 0);
  });

  await test('2. getAuthoritativePricing returns all-zero pricing when DISABLE_BOOKING_PAYMENTS=true', async () => {
    process.env.DISABLE_BOOKING_PAYMENTS = 'true';
    delete process.env.NEXT_PUBLIC_DISABLE_BOOKING_PAYMENTS;
    assert.strictEqual(TherapyPricingConfig.isBookingPaymentsDisabled(), true);

    const pricing = await SessionBookingService.getAuthoritativePricing('any-therapist-id');
    assert.strictEqual(pricing.therapyFeeInr, 0);
    assert.strictEqual(pricing.therapyGstInr, 0);
    assert.strictEqual(pricing.platformFeeInr, 0);
    assert.strictEqual(pricing.platformFeeGstInr, 0);
    assert.strictEqual(pricing.gstInr, 0);
    assert.strictEqual(pricing.totalInr, 0);
    assert.strictEqual(pricing.totalPaise, 0);
  });

  await test('3. Normal pricing remains ₹1,599 when DISABLE_BOOKING_PAYMENTS is disabled', () => {
    delete process.env.DISABLE_BOOKING_PAYMENTS;
    delete process.env.NEXT_PUBLIC_DISABLE_BOOKING_PAYMENTS;
    assert.strictEqual(TherapyPricingConfig.isBookingPaymentsDisabled(), false);

    const normal = TherapyPricingConfig.calculatePricing(1500);
    assert.strictEqual(normal.therapyFeeInr, 1500);
    assert.strictEqual(normal.platformFeeInr, 99);
    assert.strictEqual(normal.platformFeeGstInr, 15.1);
    assert.strictEqual(normal.totalInr, 1599);
  });

  console.log('\n================================================================');
  console.log(`DISABLE_BOOKING_PAYMENTS SUITE RESULT: ${passed}/${passed + failed} passed`);
  console.log('================================================================');
  if (failed > 0) process.exit(1);
}

runTests().catch((err) => {
  console.error(err);
  process.exit(1);
});
