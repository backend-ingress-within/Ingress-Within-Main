-- =============================================================================
-- Migration 036: Enable WhatsApp Reminders by Default for All Clients
-- =============================================================================
-- Updates notification_preferences.whatsapp_reminders default to TRUE and enables
-- it for existing users so 36h reschedule & 1h pre-session reminders are active
-- unless a client explicitly opts out.
-- =============================================================================

ALTER TABLE IF EXISTS public.notification_preferences
    ALTER COLUMN whatsapp_reminders SET DEFAULT true;

UPDATE public.notification_preferences
SET whatsapp_reminders = true,
    updated_at = now()
WHERE whatsapp_reminders IS DISTINCT FROM true;
