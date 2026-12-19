import { NextRequest, NextResponse } from 'next/server';
import { getWhatsappConfig } from '../../../../lib/whatsapp/whatsappConfig';
import { Msg91WhatsappService } from '../../../../lib/whatsapp/msg91WhatsappService';

export const dynamic = 'force-dynamic';

function verifyWhatsappWebhookAuth(request: NextRequest, secret: string | null): boolean {
  if (!secret) {
    return process.env.NODE_ENV !== 'production' || process.env.TEST_MODE === 'true';
  }
  const headerSecret =
    request.headers.get('x-webhook-secret') ||
    request.headers.get('x-msg91-secret') ||
    request.headers.get('x-api-key');
  if (headerSecret && headerSecret.trim() === secret.trim()) return true;

  const authHeader = request.headers.get('authorization');
  if (authHeader?.startsWith('Bearer ') && authHeader.slice(7).trim() === secret.trim()) {
    return true;
  }

  const querySecret =
    request.nextUrl.searchParams.get('secret') || request.nextUrl.searchParams.get('token');
  if (querySecret && querySecret.trim() === secret.trim()) return true;

  return false;
}

function mapMsg91Status(rawStatus: string): 'sent' | 'delivered' | 'read' | 'failed' | null {
  const s = String(rawStatus || '').toLowerCase().trim();
  if (s === 'delivered' || s === 'delivery') return 'delivered';
  if (s === 'read' || s === 'seen') return 'read';
  if (s === 'failed' || s === 'undelivered' || s === 'rejected' || s === 'error') return 'failed';
  if (s === 'sent' || s === 'submitted' || s === 'accepted') return 'sent';
  return null;
}

/**
 * POST /api/webhooks/whatsapp
 * Receives MSG91 WhatsApp delivery/read/failure webhook callbacks.
 */
export async function POST(request: NextRequest) {
  try {
    const cfg = getWhatsappConfig();
    if (!verifyWhatsappWebhookAuth(request, cfg.webhookSecret)) {
      return NextResponse.json(
        { error: { code: 'UNAUTHORIZED_WEBHOOK', message: 'Invalid webhook credentials.' } },
        { status: 401 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const events = Array.isArray(body) ? body : Array.isArray(body?.data) ? body.data : [body];

    let processed = 0;
    for (const evt of events) {
      if (!evt || typeof evt !== 'object') continue;
      const requestId =
        evt.request_id ||
        evt.requestId ||
        evt.message_id ||
        evt.messageId ||
        evt.crqid ||
        evt.uuid ||
        evt.id;
      const mapped = mapMsg91Status(
        evt.status || evt.event || evt.eventName || evt.delivery_status || evt.deliveryStatus
      );
      if (requestId && mapped) {
        await Msg91WhatsappService.recordWebhookStatus({
          msg91RequestId: String(requestId),
          status: mapped,
          errorMessage:
            evt.reason ||
            evt.failureReason ||
            evt.error ||
            evt.error_message ||
            evt.errorMessage ||
            null,
        });
        processed++;
      }
    }

    return NextResponse.json({ success: true, processed });
  } catch (err: any) {
    console.error('[WhatsApp Webhook] Error:', err);
    return NextResponse.json(
      { error: { code: 'WEBHOOK_ERROR', message: err.message || 'Webhook processing failed.' } },
      { status: 500 }
    );
  }
}
