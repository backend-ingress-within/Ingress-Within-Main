-- =============================================================================
-- Migration 035: MSG91 WhatsApp Business API Automated Reminders & Delivery Logs
-- =============================================================================
-- Tracks outbound WhatsApp Utility template dispatches, enforces idempotency
-- across cron/webhook retries, and records MSG91 delivery/read receipts.
-- Strictly excludes clinical notes, SOAP notes, or sensitive intake answers.
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.whatsapp_deliveries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    idempotency_key VARCHAR(180) UNIQUE NOT NULL,
    event_type VARCHAR(80) NOT NULL CHECK (
        event_type IN (
            'booking_confirmed',
            'session_reminder_36h',
            'session_reminder_24h',
            'session_reminder_1h',
            'session_rescheduled',
            'session_cancelled',
            'booking_link_sent',
            'custom_test'
        )
    ),
    recipient_user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
    recipient_phone VARCHAR(32) NOT NULL,
    booking_id UUID REFERENCES public.therapy_session_bookings(id) ON DELETE SET NULL,
    template_name VARCHAR(120) NOT NULL,
    provider VARCHAR(30) NOT NULL DEFAULT 'msg91',
    msg91_request_id VARCHAR(160),
    status VARCHAR(30) NOT NULL DEFAULT 'pending' CHECK (
        status IN ('pending', 'sent', 'delivered', 'read', 'failed', 'skipped')
    ),
    attempt_count INTEGER NOT NULL DEFAULT 0,
    last_error TEXT,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    sent_at TIMESTAMPTZ,
    delivered_at TIMESTAMPTZ,
    read_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_wa_deliveries_booking
    ON public.whatsapp_deliveries (booking_id, event_type);

CREATE INDEX IF NOT EXISTS idx_wa_deliveries_user
    ON public.whatsapp_deliveries (recipient_user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_wa_deliveries_status
    ON public.whatsapp_deliveries (status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_wa_deliveries_req_id
    ON public.whatsapp_deliveries (msg91_request_id)
    WHERE msg91_request_id IS NOT NULL;

-- Enable Row Level Security (server-side service_role only)
ALTER TABLE public.whatsapp_deliveries ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Service role access for whatsapp_deliveries" ON public.whatsapp_deliveries;
CREATE POLICY "Service role access for whatsapp_deliveries"
    ON public.whatsapp_deliveries
    TO service_role
    USING (true)
    WITH CHECK (true);
