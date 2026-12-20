import crypto from 'crypto';
import { supabase } from '../db';
import {
  getWhatsappConfig,
  normalizeWhatsappPhone,
  WhatsappEventType,
} from './whatsappConfig';

export interface SendWhatsappTemplateInput {
  eventType: WhatsappEventType;
  idempotencyKey: string;
  recipientPhone: string;
  recipientUserId?: string | null;
  bookingId?: string | null;
  templateName?: string;
  languageCode?: string;
  /** Ordered body variables matching {{1}}, {{2}}, {{3}}... in the Meta Utility template */
  bodyParams: string[];
  /** Optional dynamic URL suffix or button parameter */
  buttonUrlParam?: string;
  metadata?: Record<string, any>;
  bypassOptInCheck?: boolean;
}

export interface WhatsappDispatchResult {
  status: 'sent' | 'skipped' | 'failed';
  idempotencyKey: string;
  deliveryId?: string;
  provider: 'msg91' | 'mock';
  msg91RequestId?: string | null;
  reason?: string;
}

const MSG91_WA_BULK_ENDPOINT =
  'https://api.msg91.com/api/v5/whatsapp/whatsapp-outbound-message/bulk/';

export class Msg91WhatsappService {
  private static useMemoryStore = false;
  private static fetchImpl: typeof fetch = fetch;
  private static memDeliveries = new Map<string, any>();
  private static memOptOutUsers = new Set<string>();

  public static _enableTestMode(enabled = true, customFetch?: typeof fetch) {
    this.useMemoryStore = enabled;
    if (enabled) {
      this.memDeliveries.clear();
      this.memOptOutUsers.clear();
    }
    this.fetchImpl = customFetch || fetch;
  }

  public static _setTestUserOptOut(userId: string, optedOut: boolean) {
    if (optedOut) this.memOptOutUsers.add(userId);
    else this.memOptOutUsers.delete(userId);
  }

  public static _getTestDeliveries(): any[] {
    return Array.from(this.memDeliveries.values());
  }

  private static async isUserOptedOut(
    userId: string | null | undefined,
    requireExplicitOptIn: boolean
  ): Promise<boolean> {
    if (!userId) return false;
    if (this.useMemoryStore) {
      return this.memOptOutUsers.has(userId);
    }
    try {
      const { data } = await supabase
        .from('notification_preferences')
        .select('whatsapp_reminders')
        .eq('user_id', userId)
        .maybeSingle();

      if (!data) {
        return requireExplicitOptIn;
      }
      return data.whatsapp_reminders === false;
    } catch {
      return false;
    }
  }

  private static async getExistingDelivery(idempotencyKey: string): Promise<any | null> {
    if (this.useMemoryStore) {
      return this.memDeliveries.get(idempotencyKey) || null;
    }
    try {
      const { data } = await supabase
        .from('whatsapp_deliveries')
        .select('*')
        .eq('idempotency_key', idempotencyKey)
        .maybeSingle();
      return data || null;
    } catch {
      return null;
    }
  }

  private static async saveDeliveryRecord(record: Record<string, any>): Promise<string | undefined> {
    if (this.useMemoryStore) {
      const id = record.id || crypto.randomUUID();
      this.memDeliveries.set(record.idempotency_key, { ...record, id });
      return id;
    }
    try {
      const { data, error } = await supabase
        .from('whatsapp_deliveries')
        .upsert(record, { onConflict: 'idempotency_key' })
        .select('id')
        .single();
      if (error) {
        console.warn('[Msg91WhatsappService] whatsapp_deliveries upsert notice:', error.message);
        return undefined;
      }
      return data?.id;
    } catch (err: any) {
      console.warn('[Msg91WhatsappService] whatsapp_deliveries save notice:', err?.message || err);
      return undefined;
    }
  }

  /**
   * Resolves a client's phone number and first name across users, therapy_client_accounts,
   * profiles, and optional booking metadata.
   */
  public static async resolveClientPhoneAndName(
    userId?: string | null,
    bookingMetadata?: Record<string, any> | null
  ): Promise<{ phone: string | null; firstName: string }> {
    let phone: string | null =
      bookingMetadata?.guest_phone || bookingMetadata?.phone || null;
    let fullName: string | null =
      bookingMetadata?.guest_name || bookingMetadata?.client_name || null;

    if (userId) {
      try {
        const [{ data: u }, { data: tc }, { data: p }] = await Promise.all([
          supabase.from('users').select('phone_number, name').eq('id', userId).maybeSingle(),
          supabase
            .from('therapy_client_accounts')
            .select('phone_number, full_name')
            .eq('user_id', userId)
            .maybeSingle(),
          supabase.from('profiles').select('full_name').eq('user_id', userId).maybeSingle(),
        ]);

        if (!phone) phone = tc?.phone_number || u?.phone_number || null;
        if (!fullName) fullName = tc?.full_name || p?.full_name || (u as any)?.name || null;

        if (!phone) {
          const { data: tcById } = await supabase
            .from('therapy_client_accounts')
            .select('phone_number, full_name')
            .eq('id', userId)
            .maybeSingle();
          if (tcById?.phone_number) phone = tcById.phone_number;
          if (!fullName && tcById?.full_name) fullName = tcById.full_name;
        }
      } catch {
        // Non-fatal fallback
      }
    }

    const firstName = (fullName || 'there').trim().split(/\s+/)[0] || 'there';
    return { phone, firstName };
  }

  /**
   * Formats a UTC timestamp into human-readable IST date & time for reminders.
   */
  public static formatIstDateTime(isoDate: string): { dateLabel: string; timeLabel: string } {
    const dt = new Date(isoDate);
    const dateLabel = dt.toLocaleDateString('en-IN', {
      timeZone: 'Asia/Kolkata',
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
    const timeLabel = `${dt.toLocaleTimeString('en-IN', {
      timeZone: 'Asia/Kolkata',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    })} IST`;
    return { dateLabel, timeLabel };
  }

  /**
   * Sends a Meta-approved Utility WhatsApp template message via MSG91 v5 API.
   * Enforces idempotency, phone normalization, and client opt-out preferences.
   */
  public static async sendTemplateMessage(
    input: SendWhatsappTemplateInput
  ): Promise<WhatsappDispatchResult> {
    const cfg = getWhatsappConfig();
    const normalizedPhone = normalizeWhatsappPhone(input.recipientPhone);

    if (!normalizedPhone) {
      return {
        status: 'skipped',
        idempotencyKey: input.idempotencyKey,
        provider: cfg.provider,
        reason: 'invalid_or_missing_phone',
      };
    }

    // 1. Idempotency check
    const existing = await this.getExistingDelivery(input.idempotencyKey);
    if (existing && (existing.status === 'sent' || existing.status === 'delivered' || existing.status === 'read')) {
      return {
        status: 'skipped',
        idempotencyKey: input.idempotencyKey,
        deliveryId: existing.id,
        provider: cfg.provider,
        msg91RequestId: existing.msg91_request_id,
        reason: 'already_sent_idempotent',
      };
    }

    // 2. Client opt-out check
    if (!input.bypassOptInCheck) {
      const optedOut = await this.isUserOptedOut(input.recipientUserId, cfg.requireExplicitOptIn);
      if (optedOut) {
        await this.saveDeliveryRecord({
          idempotency_key: input.idempotencyKey,
          event_type: input.eventType,
          recipient_user_id: input.recipientUserId || null,
          recipient_phone: normalizedPhone,
          booking_id: input.bookingId || null,
          template_name: input.templateName || cfg.templates[input.eventType],
          provider: cfg.provider,
          status: 'skipped',
          last_error: 'Client opted out of WhatsApp reminders',
          metadata: input.metadata || {},
          updated_at: new Date().toISOString(),
        });
        return {
          status: 'skipped',
          idempotencyKey: input.idempotencyKey,
          provider: cfg.provider,
          reason: 'client_opted_out',
        };
      }
    }

    const templateName = input.templateName || cfg.templates[input.eventType];
    const nowIso = new Date().toISOString();

    // 3. Build MSG91 v5 template components
    const components: Record<string, any> = {};
    input.bodyParams.forEach((val, idx) => {
      components[`body_${idx + 1}`] = {
        type: 'text',
        value: String(val ?? '').trim() || '-',
      };
    });
    if (input.buttonUrlParam) {
      components.button_1 = {
        subtype: 'url',
        type: 'text',
        value: input.buttonUrlParam,
      };
    }

    // 4. Mock / Dry-run fallback when WhatsApp is not yet enabled in .env
    if (!cfg.enabled || !cfg.authKey || !cfg.integratedNumber) {
      if (!cfg.allowMock) {
        return {
          status: 'failed',
          idempotencyKey: input.idempotencyKey,
          provider: 'msg91',
          reason: 'WHATSAPP_ENABLED or MSG91 WhatsApp credentials not configured',
        };
      }

      const mockReqId = `wa_mock_${crypto.randomBytes(6).toString('hex')}`;
      const deliveryId = await this.saveDeliveryRecord({
        idempotency_key: input.idempotencyKey,
        event_type: input.eventType,
        recipient_user_id: input.recipientUserId || null,
        recipient_phone: normalizedPhone,
        booking_id: input.bookingId || null,
        template_name: templateName,
        provider: 'mock',
        msg91_request_id: mockReqId,
        status: 'sent',
        attempt_count: (existing?.attempt_count || 0) + 1,
        metadata: { ...(input.metadata || {}), bodyParams: input.bodyParams, mock: true },
        sent_at: nowIso,
        updated_at: nowIso,
      });

      return {
        status: 'sent',
        idempotencyKey: input.idempotencyKey,
        deliveryId,
        provider: 'mock',
        msg91RequestId: mockReqId,
      };
    }

    // 5. Dispatch live request to MSG91 WhatsApp Outbound Bulk API v5
    const payload: Record<string, any> = {
      integrated_number: cfg.integratedNumber,
      content_type: 'template',
      payload: {
        messaging_product: 'whatsapp',
        type: 'template',
        template: {
          name: templateName,
          language: {
            code: input.languageCode || 'en',
            policy: 'deterministic',
          },
          ...(cfg.namespace ? { namespace: cfg.namespace } : {}),
          to_and_components: [
            {
              to: [normalizedPhone],
              components,
            },
          ],
        },
      },
    };

    try {
      const signal =
        typeof AbortSignal !== 'undefined' && typeof (AbortSignal as any).timeout === 'function'
          ? (AbortSignal as any).timeout(12_000)
          : undefined;

      const res = await this.fetchImpl(MSG91_WA_BULK_ENDPOINT, {
        method: 'POST',
        headers: {
          accept: 'application/json',
          authkey: cfg.authKey,
          'content-type': 'application/json',
        },
        body: JSON.stringify(payload),
        ...(signal ? { signal } : {}),
      });

      const resJson: any = await res.json().catch(() => ({}));
      const isOk = res.ok && resJson?.status !== 'fail' && resJson?.hasError !== true;

      if (!isOk) {
        const errMsg =
          resJson?.message ||
          (typeof resJson?.errors === 'string'
            ? resJson.errors
            : resJson?.errors?.[0]?.message) ||
          `MSG91 WhatsApp API returned ${res.status}`;
        const deliveryId = await this.saveDeliveryRecord({
          idempotency_key: input.idempotencyKey,
          event_type: input.eventType,
          recipient_user_id: input.recipientUserId || null,
          recipient_phone: normalizedPhone,
          booking_id: input.bookingId || null,
          template_name: templateName,
          provider: 'msg91',
          status: 'failed',
          attempt_count: (existing?.attempt_count || 0) + 1,
          last_error: errMsg,
          metadata: input.metadata || {},
          updated_at: nowIso,
        });
        return {
          status: 'failed',
          idempotencyKey: input.idempotencyKey,
          deliveryId,
          provider: 'msg91',
          reason: errMsg,
        };
      }

      const reqId =
        resJson?.request_id || resJson?.data?.request_id || resJson?.message_id || null;

      const deliveryId = await this.saveDeliveryRecord({
        idempotency_key: input.idempotencyKey,
        event_type: input.eventType,
        recipient_user_id: input.recipientUserId || null,
        recipient_phone: normalizedPhone,
        booking_id: input.bookingId || null,
        template_name: templateName,
        provider: 'msg91',
        msg91_request_id: reqId,
        status: 'sent',
        attempt_count: (existing?.attempt_count || 0) + 1,
        last_error: null,
        metadata: input.metadata || {},
        sent_at: nowIso,
        updated_at: nowIso,
      });

      return {
        status: 'sent',
        idempotencyKey: input.idempotencyKey,
        deliveryId,
        provider: 'msg91',
        msg91RequestId: reqId,
      };
    } catch (err: any) {
      const errMsg = err?.message || 'Network/timeout error sending MSG91 WhatsApp template.';
      await this.saveDeliveryRecord({
        idempotency_key: input.idempotencyKey,
        event_type: input.eventType,
        recipient_user_id: input.recipientUserId || null,
        recipient_phone: normalizedPhone,
        booking_id: input.bookingId || null,
        template_name: templateName,
        provider: 'msg91',
        status: 'failed',
        attempt_count: (existing?.attempt_count || 0) + 1,
        last_error: errMsg,
        metadata: input.metadata || {},
        updated_at: nowIso,
      });
      return {
        status: 'failed',
        idempotencyKey: input.idempotencyKey,
        provider: 'msg91',
        reason: errMsg,
      };
    }
  }

  /**
   * Sweeps confirmed paid bookings in the 36h (reschedule-window) and 1h pre-session windows
   * and sends idempotent WhatsApp Utility reminders.
   * Note: Clients can reschedule/cancel up to 24h before the session, so the 36h reminder
   * gives a 12-hour buffer before the 24h cutoff.
   */
  public static async runScheduledSessionReminders(options?: {
    now?: Date;
  }): Promise<{
    scanned: number;
    sent36h: number;
    sent1h: number;
    skipped: number;
    failed: number;
  }> {
    const now = options?.now || new Date();
    const w36Start = new Date(now.getTime() + 35 * 60 * 60 * 1000).toISOString();
    const w36End = new Date(now.getTime() + 37 * 60 * 60 * 1000).toISOString();
    const w1Start = new Date(now.getTime() + 45 * 60 * 1000).toISOString();
    const w1End = new Date(now.getTime() + 75 * 60 * 1000).toISOString();

    const { data: bookings, error } = await supabase
      .from('therapy_session_bookings')
      .select(`
        id,
        booking_reference,
        user_id,
        slot_start,
        booking_status,
        payment_status,
        appointment_id,
        metadata,
        users:user_id (
          phone_number,
          profiles:profiles (full_name)
        ),
        therapist_accounts:therapist_account_id (
          therapist_profiles (full_name)
        ),
        therapist_clinical_appointments:appointment_id (
          google_meet_url
        )
      `)
      .eq('booking_status', 'confirmed')
      .eq('payment_status', 'paid')
      .gte('slot_start', w1Start)
      .lte('slot_start', w36End)
      .limit(200);

    if (error || !Array.isArray(bookings)) {
      console.warn('[Msg91WhatsappService] Reminder sweep query notice:', error?.message);
      return { scanned: 0, sent36h: 0, sent1h: 0, skipped: 0, failed: 0 };
    }

    let sent36h = 0;
    let sent1h = 0;
    let skipped = 0;
    let failed = 0;

    for (const b of bookings as any[]) {
      const slotMs = new Date(b.slot_start).getTime();
      const is1h = slotMs >= new Date(w1Start).getTime() && slotMs <= new Date(w1End).getTime();
      const is36h = slotMs >= new Date(w36Start).getTime() && slotMs <= new Date(w36End).getTime();
      if (!is1h && !is36h) continue;

      const eventType: WhatsappEventType = is1h ? 'session_reminder_1h' : 'session_reminder_36h';
      const userObj = Array.isArray(b.users) ? b.users[0] : b.users;
      const profileObj = Array.isArray(userObj?.profiles) ? userObj.profiles[0] : userObj?.profiles;
      const therapistAcc = Array.isArray(b.therapist_accounts)
        ? b.therapist_accounts[0]
        : b.therapist_accounts;
      const therapistProf = Array.isArray(therapistAcc?.therapist_profiles)
        ? therapistAcc.therapist_profiles[0]
        : therapistAcc?.therapist_profiles;
      const apptObj = Array.isArray(b.therapist_clinical_appointments)
        ? b.therapist_clinical_appointments[0]
        : b.therapist_clinical_appointments;

      let clientName = (profileObj?.full_name || 'there').split(' ')[0];
      const therapistName = therapistProf?.full_name || 'your therapist';
      let phone = userObj?.phone_number || null;
      if (!phone || clientName === 'there') {
        const resolved = await this.resolveClientPhoneAndName(b.user_id, b.metadata);
        if (!phone) phone = resolved.phone;
        if (clientName === 'there') clientName = resolved.firstName;
      }
      const { dateLabel, timeLabel } = this.formatIstDateTime(b.slot_start);
      const joinUrl = apptObj?.google_meet_url || 'https://therapy.ingresswithin.com';
      const rescheduleUrl = `https://therapy.ingresswithin.com?tab=sessions&action=reschedule&booking=${b.id}`;

      if (!phone) {
        skipped++;
        continue;
      }

      const bodyParams = is1h
        ? [clientName, therapistName, `${dateLabel} at ${timeLabel}`, joinUrl]
        : [
            clientName,
            therapistName,
            `${dateLabel} at ${timeLabel}`,
            rescheduleUrl,
            joinUrl,
          ];

      const res = await this.sendTemplateMessage({
        eventType,
        idempotencyKey: `${eventType}:${b.id}:${b.slot_start}`,
        recipientPhone: phone,
        recipientUserId: b.user_id,
        bookingId: b.id,
        bodyParams,
        metadata: { bookingReference: b.booking_reference },
      });

      if (res.status === 'sent') {
        if (is1h) sent1h++;
        else sent36h++;
      } else if (res.status === 'skipped') {
        skipped++;
      } else {
        failed++;
      }
    }

    return {
      scanned: bookings.length,
      sent36h,
      sent1h,
      skipped,
      failed,
    };
  }

  public static async sendBookingConfirmationWhatsapp(params: {
    bookingId: string;
    userId?: string | null;
    phone?: string | null;
    clientName?: string | null;
    therapistName: string;
    slotStart: string;
    joinUrl?: string | null;
  }) {
    if (!params.phone) return null;
    const { dateLabel, timeLabel } = this.formatIstDateTime(params.slotStart);
    const firstName = (params.clientName || 'there').split(' ')[0];
    const joinUrl = params.joinUrl || 'https://therapy.ingresswithin.com';
    const manageUrl = `https://therapy.ingresswithin.com?tab=sessions&booking=${params.bookingId}`;
    return this.sendTemplateMessage({
      eventType: 'booking_confirmed',
      idempotencyKey: `booking_confirmed:${params.bookingId}`,
      recipientPhone: params.phone,
      recipientUserId: params.userId,
      bookingId: params.bookingId,
      bypassOptInCheck: true,
      bodyParams: [
        firstName,
        params.therapistName,
        `${dateLabel} at ${timeLabel}`,
        joinUrl,
        manageUrl,
      ],
    });
  }

  public static async sendBookingLinkWhatsapp(params: {
    relationshipId: string;
    userId?: string | null;
    phone?: string | null;
    clientName?: string | null;
    therapistName: string;
    bookingUrl: string;
  }) {
    if (!params.phone) return null;
    const firstName = (params.clientName || 'there').split(' ')[0];
    return this.sendTemplateMessage({
      eventType: 'booking_link_sent',
      idempotencyKey: `booking_link_sent:${params.relationshipId}:${params.bookingUrl.slice(-12)}`,
      recipientPhone: params.phone,
      recipientUserId: params.userId,
      bypassOptInCheck: true,
      bodyParams: [firstName, params.therapistName, params.bookingUrl],
    });
  }

  public static async recordWebhookStatus(params: {
    msg91RequestId: string;
    status: 'sent' | 'delivered' | 'read' | 'failed';
    errorMessage?: string | null;
  }) {
    if (!params.msg91RequestId) return;
    const nowIso = new Date().toISOString();
    const update: Record<string, any> = {
      status: params.status,
      updated_at: nowIso,
    };
    if (params.status === 'delivered') update.delivered_at = nowIso;
    if (params.status === 'read') update.read_at = nowIso;
    if (params.status === 'failed' && params.errorMessage) update.last_error = params.errorMessage;

    if (this.useMemoryStore) {
      for (const [key, val] of this.memDeliveries.entries()) {
        if (val.msg91_request_id === params.msg91RequestId) {
          this.memDeliveries.set(key, { ...val, ...update });
        }
      }
      return;
    }

    await supabase
      .from('whatsapp_deliveries')
      .update(update)
      .eq('msg91_request_id', params.msg91RequestId);
  }
}
