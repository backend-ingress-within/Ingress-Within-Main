import { readFreshEnvKey } from '../email/emailConfig';

export type WhatsappEventType =
  | 'booking_confirmed'
  | 'session_reminder_36h'
  | 'session_reminder_24h'
  | 'session_reminder_1h'
  | 'session_rescheduled'
  | 'session_cancelled'
  | 'booking_link_sent'
  | 'custom_test';

export interface WhatsappConfig {
  enabled: boolean;
  provider: 'msg91' | 'mock';
  authKey: string | null;
  integratedNumber: string | null;
  namespace: string | null;
  webhookSecret: string | null;
  requireExplicitOptIn: boolean;
  allowMock: boolean;
  templates: Record<WhatsappEventType, string>;
}

const DEFAULT_TEMPLATES: Record<WhatsappEventType, string> = {
  booking_confirmed: 'booking_confirmed',
  session_reminder_36h: 'session_reminder_36hr',
  session_reminder_24h: 'session_reminder_24h',
  session_reminder_1h: 'session_reminder_1h',
  session_rescheduled: 'session_rescheduled_utility',
  session_cancelled: 'session_cancelled_utility',
  booking_link_sent: 'booking_link_sent',
  custom_test: 'session_reminder_36hr',
};

const TEMPLATE_ENV_KEYS: Record<WhatsappEventType, string> = {
  booking_confirmed: 'MSG91_WA_TEMPLATE_BOOKING_CONFIRMED',
  session_reminder_36h: 'MSG91_WA_TEMPLATE_REMINDER_36H',
  session_reminder_24h: 'MSG91_WA_TEMPLATE_REMINDER_24H',
  session_reminder_1h: 'MSG91_WA_TEMPLATE_REMINDER_1H',
  session_rescheduled: 'MSG91_WA_TEMPLATE_RESCHEDULED',
  session_cancelled: 'MSG91_WA_TEMPLATE_CANCELLED',
  booking_link_sent: 'MSG91_WA_TEMPLATE_BOOKING_LINK',
  custom_test: 'MSG91_WA_TEMPLATE_TEST',
};

/**
 * Normalizes Indian & international phone numbers to E.164 digits (without '+')
 * as expected by MSG91 WhatsApp API (e.g., "919876543210").
 */
export function normalizeWhatsappPhone(rawPhone?: string | null): string | null {
  if (!rawPhone || typeof rawPhone !== 'string') return null;
  const digits = rawPhone.replace(/[^\d]/g, '');
  if (!digits) return null;

  // 10-digit Indian mobile number -> prefix 91
  if (digits.length === 10 && /^[6-9]\d{9}$/.test(digits)) {
    return `91${digits}`;
  }
  // 11-digit starting with 0 + Indian mobile -> strip 0, prefix 91
  if (digits.length === 11 && /^0[6-9]\d{9}$/.test(digits)) {
    return `91${digits.slice(1)}`;
  }
  if (digits.length >= 10 && digits.length <= 15) {
    return digits;
  }
  return null;
}

export function getWhatsappConfig(): WhatsappConfig {
  const isProduction = process.env.NODE_ENV === 'production';
  const enabledFlag = readFreshEnvKey('WHATSAPP_ENABLED') === 'true';
  const authKey =
    readFreshEnvKey('MSG91_WHATSAPP_AUTH_KEY') ||
    readFreshEnvKey('MSG91_AUTH_KEY') ||
    readFreshEnvKey('MSG91_EMAIL_AUTH_KEY');
  const integratedNumber = normalizeWhatsappPhone(
    readFreshEnvKey('MSG91_WHATSAPP_INTEGRATED_NUMBER')
  );
  const namespace = readFreshEnvKey('MSG91_WHATSAPP_NAMESPACE');
  const webhookSecret =
    readFreshEnvKey('MSG91_WHATSAPP_WEBHOOK_SECRET') ||
    readFreshEnvKey('MSG91_WEBHOOK_SECRET');
  const requireExplicitOptIn = readFreshEnvKey('WHATSAPP_REQUIRE_EXPLICIT_OPT_IN') === 'true';
  const allowMock =
    readFreshEnvKey('WHATSAPP_ALLOW_MOCK') === 'true' ||
    !isProduction ||
    process.env.TEST_MODE === 'true';

  const templates: Record<WhatsappEventType, string> = {
    booking_confirmed:
      readFreshEnvKey(TEMPLATE_ENV_KEYS.booking_confirmed) || DEFAULT_TEMPLATES.booking_confirmed,
    session_reminder_36h:
      readFreshEnvKey(TEMPLATE_ENV_KEYS.session_reminder_36h) || DEFAULT_TEMPLATES.session_reminder_36h,
    session_reminder_24h:
      readFreshEnvKey(TEMPLATE_ENV_KEYS.session_reminder_24h) || DEFAULT_TEMPLATES.session_reminder_24h,
    session_reminder_1h:
      readFreshEnvKey(TEMPLATE_ENV_KEYS.session_reminder_1h) || DEFAULT_TEMPLATES.session_reminder_1h,
    session_rescheduled:
      readFreshEnvKey(TEMPLATE_ENV_KEYS.session_rescheduled) || DEFAULT_TEMPLATES.session_rescheduled,
    session_cancelled:
      readFreshEnvKey(TEMPLATE_ENV_KEYS.session_cancelled) || DEFAULT_TEMPLATES.session_cancelled,
    booking_link_sent:
      readFreshEnvKey(TEMPLATE_ENV_KEYS.booking_link_sent) || DEFAULT_TEMPLATES.booking_link_sent,
    custom_test:
      readFreshEnvKey(TEMPLATE_ENV_KEYS.custom_test) || DEFAULT_TEMPLATES.custom_test,
  };

  const configured = Boolean(enabledFlag && authKey && integratedNumber);

  return {
    enabled: configured,
    provider: configured ? 'msg91' : 'mock',
    authKey,
    integratedNumber,
    namespace,
    webhookSecret,
    requireExplicitOptIn,
    allowMock,
    templates,
  };
}
