import assert from 'assert';
import { NextRequest } from 'next/server';
import { normalizeWhatsappPhone, getWhatsappConfig } from '../src/lib/whatsapp/whatsappConfig';
import { Msg91WhatsappService } from '../src/lib/whatsapp/msg91WhatsappService';
import { GET as cronGet } from '../src/app/api/cron/whatsapp-reminders/route';
import { POST as webhookPost } from '../src/app/api/webhooks/whatsapp/route';

async function runTests() {
  console.log('================================================================');
  console.log('    INGRESS WITHIN — WHATSAPP REMINDERS (MSG91) TEST SUITE      ');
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

  process.env.TEST_MODE = 'true';
  process.env.IGNORE_DISK_ENV = 'true';

  await test('1. Normalizes Indian & international phone numbers for MSG91', () => {
    assert.strictEqual(normalizeWhatsappPhone('9876543210'), '919876543210');
    assert.strictEqual(normalizeWhatsappPhone('+91 98765-43210'), '919876543210');
    assert.strictEqual(normalizeWhatsappPhone('09876543210'), '919876543210');
    assert.strictEqual(normalizeWhatsappPhone('12345'), null);
    assert.strictEqual(normalizeWhatsappPhone(''), null);
  });

  await test('2. Config defaults to mock when disabled and switches to msg91 when configured', () => {
    delete process.env.WHATSAPP_ENABLED;
    delete process.env.MSG91_WHATSAPP_INTEGRATED_NUMBER;
    let cfg = getWhatsappConfig();
    assert.strictEqual(cfg.enabled, false);
    assert.strictEqual(cfg.provider, 'mock');

    process.env.WHATSAPP_ENABLED = 'true';
    process.env.MSG91_AUTH_KEY = 'test_auth_key_123';
    process.env.MSG91_WHATSAPP_INTEGRATED_NUMBER = '919999888877';
    cfg = getWhatsappConfig();
    assert.strictEqual(cfg.enabled, true);
    assert.strictEqual(cfg.provider, 'msg91');
    assert.strictEqual(cfg.integratedNumber, '919999888877');
  });

  await test('3. Sends MSG91 v5 Utility template payload with authkey & components', async () => {
    process.env.WHATSAPP_ENABLED = 'true';
    process.env.MSG91_AUTH_KEY = 'test_auth_key_123';
    process.env.MSG91_WHATSAPP_INTEGRATED_NUMBER = '919999888877';

    let capturedUrl = '';
    let capturedHeaders: Record<string, string> = {};
    let capturedBody: any = null;

    Msg91WhatsappService._enableTestMode(true, (async (url: any, init: any) => {
      capturedUrl = String(url);
      capturedHeaders = init?.headers || {};
      capturedBody = JSON.parse(init?.body || '{}');
      return new Response(
        JSON.stringify({ status: 'success', request_id: 'msg91_wa_req_001' }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      );
    }) as any);

    const res = await Msg91WhatsappService.sendTemplateMessage({
      eventType: 'session_reminder_36h',
      idempotencyKey: 'session_reminder_36h:booking_1:2026-12-20T10:00:00Z',
      recipientPhone: '9876543210',
      recipientUserId: 'user_1',
      bookingId: 'booking_1',
      bodyParams: [
        'Aarav',
        'Dr. Meera',
        '20 Dec 2026 at 3:30 PM IST',
        'https://therapy.ingresswithin.com?tab=sessions&action=reschedule&booking=booking_1',
        'https://meet.google.com/abc-defg-hij',
      ],
    });

    assert.strictEqual(res.status, 'sent');
    assert.strictEqual(res.provider, 'msg91');
    assert.strictEqual(res.msg91RequestId, 'msg91_wa_req_001');
    assert.ok(capturedUrl.includes('control.msg91.com/api/v5/whatsapp/whatsapp-outbound-message/bulk'));
    assert.strictEqual(capturedHeaders.authkey, 'test_auth_key_123');
    assert.strictEqual(capturedBody.integrated_number, '919999888877');
    assert.strictEqual(capturedBody.payload.template.name, 'session_reminder_36hr');
    assert.deepStrictEqual(capturedBody.payload.template.to_and_components[0].to, ['919876543210']);
    assert.strictEqual(capturedBody.payload.template.to_and_components[0].components.body_1.value, 'Aarav');
    assert.ok(capturedBody.payload.template.to_and_components[0].components.body_4.value.includes('reschedule'));
    assert.ok(capturedBody.payload.template.to_and_components[0].components.body_5.value.includes('meet.google.com'));
  });

  await test('4. Enforces idempotency so duplicate reminder keys are skipped', async () => {
    const res2 = await Msg91WhatsappService.sendTemplateMessage({
      eventType: 'session_reminder_36h',
      idempotencyKey: 'session_reminder_36h:booking_1:2026-12-20T10:00:00Z',
      recipientPhone: '9876543210',
      recipientUserId: 'user_1',
      bookingId: 'booking_1',
      bodyParams: [
        'Aarav',
        'Dr. Meera',
        '20 Dec 2026 at 3:30 PM IST',
        'https://therapy.ingresswithin.com?tab=sessions&action=reschedule&booking=booking_1',
        'https://meet.google.com/abc-defg-hij',
      ],
    });

    assert.strictEqual(res2.status, 'skipped');
    assert.strictEqual(res2.reason, 'already_sent_idempotent');
  });

  await test('5. Respects client opt-out preference', async () => {
    Msg91WhatsappService._setTestUserOptOut('user_opt_out', true);
    const res = await Msg91WhatsappService.sendTemplateMessage({
      eventType: 'session_reminder_1h',
      idempotencyKey: 'session_reminder_1h:booking_2:2026-12-20T10:00:00Z',
      recipientPhone: '9876543211',
      recipientUserId: 'user_opt_out',
      bookingId: 'booking_2',
      bodyParams: ['Riya', 'Dr. Meera', '20 Dec 2026 at 3:30 PM IST', 'https://therapy.ingresswithin.com'],
    });

    assert.strictEqual(res.status, 'skipped');
    assert.strictEqual(res.reason, 'client_opted_out');
  });

  await test('6. Updates delivery status from MSG91 webhook callbacks', async () => {
    process.env.MSG91_WHATSAPP_WEBHOOK_SECRET = 'wa_secret_xyz';
    const req = new NextRequest('http://localhost:3000/api/webhooks/whatsapp', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-webhook-secret': 'wa_secret_xyz',
      },
      body: JSON.stringify({
        request_id: 'msg91_wa_req_001',
        status: 'delivered',
      }),
    });

    const resp = await webhookPost(req);
    assert.strictEqual(resp.status, 200);
    const json = await resp.json();
    assert.strictEqual(json.processed, 1);

    const stored = Msg91WhatsappService._getTestDeliveries().find(
      (d) => d.msg91_request_id === 'msg91_wa_req_001'
    );
    assert.strictEqual(stored?.status, 'delivered');
    assert.ok(stored?.delivered_at);
  });

  await test('7. Mock fallback works cleanly when WHATSAPP_ENABLED is not set', async () => {
    delete process.env.WHATSAPP_ENABLED;
    Msg91WhatsappService._enableTestMode(true);
    const res = await Msg91WhatsappService.sendTemplateMessage({
      eventType: 'booking_confirmed',
      idempotencyKey: 'booking_confirmed:mock_1',
      recipientPhone: '9876543212',
      bodyParams: ['Karan', 'Dr. Arya', '21 Dec 2026 at 5:00 PM IST', 'https://therapy.ingresswithin.com'],
    });
    assert.strictEqual(res.status, 'sent');
    assert.strictEqual(res.provider, 'mock');
  });

  await test('8. Cron and webhook endpoints reject unauthorized requests with 401', async () => {
    const cronReq = new NextRequest('http://localhost:3000/api/cron/whatsapp-reminders', {
      method: 'GET',
    });
    const cronRes = await cronGet(cronReq);
    assert.strictEqual(cronRes.status, 401);

    process.env.MSG91_WHATSAPP_WEBHOOK_SECRET = 'wa_secret_xyz';
    const badWebhookReq = new NextRequest('http://localhost:3000/api/webhooks/whatsapp', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-webhook-secret': 'wrong' },
      body: JSON.stringify({ request_id: 'x', status: 'delivered' }),
    });
    const badWebhookRes = await webhookPost(badWebhookReq);
    assert.strictEqual(badWebhookRes.status, 401);
  });

  console.log('\n================================================================');
  console.log(`WHATSAPP REMINDERS SUITE RESULT: ${passed}/${passed + failed} passed`);
  console.log('================================================================');
  if (failed > 0) process.exit(1);
}

runTests().catch((err) => {
  console.error(err);
  process.exit(1);
});
