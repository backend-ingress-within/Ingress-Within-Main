import { NextRequest, NextResponse } from 'next/server';
import { Msg91WhatsappService } from '../../../../lib/whatsapp/msg91WhatsappService';
import { requireAuthorizedAdmin } from '../../../../lib/auth/adminAuthHelper';

export const dynamic = 'force-dynamic';

/**
 * GET / POST /api/cron/whatsapp-reminders
 * Sweeps confirmed paid bookings in the 24h and 1h pre-session windows
 * and dispatches idempotent WhatsApp Utility reminders via MSG91.
 * Should be invoked every 10–15 minutes by Vercel Cron or an external scheduler.
 */
export async function GET(request: NextRequest) {
  try {
    const authHeader = request.headers.get('authorization');
    const cronSecret = process.env.CRON_SECRET || 'ingress_cron_secret_2026';
    const isCronAuthorized =
      authHeader === `Bearer ${cronSecret}` ||
      request.headers.get('x-vercel-cron') === '1';

    if (!isCronAuthorized) {
      try {
        await requireAuthorizedAdmin(request);
      } catch {
        return NextResponse.json(
          { error: { code: 'UNAUTHORIZED', message: 'Valid CRON_SECRET or admin authorization required.' } },
          { status: 401 }
        );
      }
    }

    const summary = await Msg91WhatsappService.runScheduledSessionReminders();
    return NextResponse.json({
      success: true,
      ...summary,
      executedAt: new Date().toISOString(),
    });
  } catch (err: any) {
    console.error('[Cron WhatsApp Reminders] Error:', err);
    return NextResponse.json(
      { error: { code: 'WHATSAPP_CRON_FAILED', message: err.message || 'Reminder sweep failed.' } },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  return GET(request);
}
