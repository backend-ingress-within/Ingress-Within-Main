import { NextRequest, NextResponse } from 'next/server';
import { requireAuthorizedAdmin } from '../../../../../lib/auth/adminAuthHelper';
import { getWhatsappConfig } from '../../../../../lib/whatsapp/whatsappConfig';
import { Msg91WhatsappService } from '../../../../../lib/whatsapp/msg91WhatsappService';
import { supabase } from '../../../../../lib/db';

export const dynamic = 'force-dynamic';

/**
 * GET /api/admin/whatsapp/reminders
 * Returns safe WhatsApp API configuration status and recent delivery logs.
 */
export async function GET(request: NextRequest) {
  try {
    await requireAuthorizedAdmin(request);
    const cfg = getWhatsappConfig();

    let recentDeliveries: any[] = [];
    try {
      const { data } = await supabase
        .from('whatsapp_deliveries')
        .select('id, event_type, recipient_phone, template_name, provider, status, last_error, sent_at, delivered_at, read_at, created_at')
        .order('created_at', { ascending: false })
        .limit(30);
      if (Array.isArray(data)) recentDeliveries = data;
    } catch {
      // Table may not be migrated yet
    }

    return NextResponse.json({
      success: true,
      config: {
        enabled: cfg.enabled,
        provider: cfg.provider,
        authKeyConfigured: Boolean(cfg.authKey),
        integratedNumberConfigured: Boolean(cfg.integratedNumber),
        integratedNumberMasked: cfg.integratedNumber
          ? `${cfg.integratedNumber.slice(0, 4)}****${cfg.integratedNumber.slice(-3)}`
          : null,
        templates: cfg.templates,
      },
      recentDeliveries,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: { code: err.code || 'WHATSAPP_STATUS_ERROR', message: err.message || 'Unable to load WhatsApp status.' } },
      { status: err.status || 401 }
    );
  }
}

/**
 * POST /api/admin/whatsapp/reminders
 * Allows authorized admins to either:
 *   - { action: 'sweep' } -> manually run the 24h / 1h reminder sweep
 *   - { action: 'test', phone, clientName } -> send a single test reminder
 */
export async function POST(request: NextRequest) {
  try {
    await requireAuthorizedAdmin(request);
    const body = await request.json().catch(() => ({}));

    if (body?.action === 'sweep') {
      const summary = await Msg91WhatsappService.runScheduledSessionReminders();
      return NextResponse.json({ success: true, action: 'sweep', ...summary });
    }

    if (body?.action === 'test') {
      if (!body?.phone) {
        return NextResponse.json(
          { error: { code: 'PHONE_REQUIRED', message: 'Recipient phone number is required.' } },
          { status: 400 }
        );
      }
      const { dateLabel, timeLabel } = Msg91WhatsappService.formatIstDateTime(
        new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()
      );
      const res = await Msg91WhatsappService.sendTemplateMessage({
        eventType: 'custom_test',
        idempotencyKey: `custom_test:${Date.now()}`,
        recipientPhone: String(body.phone),
        bodyParams: [
          String(body.clientName || 'there').split(' ')[0],
          'Ingress Within Care Team',
          `${dateLabel} at ${timeLabel}`,
          'https://therapy.ingresswithin.com',
        ],
        bypassOptInCheck: true,
        metadata: { triggeredBy: 'admin_test' },
      });
      return NextResponse.json({ success: res.status === 'sent', result: res });
    }

    return NextResponse.json(
      { error: { code: 'INVALID_ACTION', message: 'Supported actions: sweep, test' } },
      { status: 400 }
    );
  } catch (err: any) {
    return NextResponse.json(
      { error: { code: err.code || 'WHATSAPP_ACTION_ERROR', message: err.message || 'Action failed.' } },
      { status: err.status || 500 }
    );
  }
}
