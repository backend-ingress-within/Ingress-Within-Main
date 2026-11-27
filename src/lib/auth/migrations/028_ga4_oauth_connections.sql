-- ============================================================================
-- Migration: 028_ga4_oauth_connections.sql
-- Secure Google Analytics 4 (GA4) OAuth 2.0 State & Encrypted Token Storage
-- ============================================================================

-- 1. Short-lived single-use OAuth CSRF state tokens
CREATE TABLE IF NOT EXISTS public.ga4_oauth_states (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    state_hash VARCHAR(128) NOT NULL UNIQUE,
    admin_id VARCHAR(128) NOT NULL,
    return_to TEXT NOT NULL DEFAULT '/admin/analytics',
    expires_at TIMESTAMPTZ NOT NULL,
    used_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_ga4_oauth_states_expires
    ON public.ga4_oauth_states (expires_at);

-- 2. Encrypted GA4 OAuth connection credentials (server-side service_role only)
CREATE TABLE IF NOT EXISTS public.ga4_oauth_connections (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    property_id VARCHAR(64) NOT NULL,
    google_email VARCHAR(255),
    refresh_token_encrypted TEXT NOT NULL,
    access_token_encrypted TEXT,
    token_expires_at TIMESTAMPTZ,
    scope TEXT NOT NULL,
    status VARCHAR(32) NOT NULL DEFAULT 'connected' CHECK (
        status IN ('connected', 'disconnected', 'error')
    ),
    connected_by_admin_id VARCHAR(128),
    last_synced_at TIMESTAMPTZ,
    last_error TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Enable strict Row Level Security (service_role only)
ALTER TABLE public.ga4_oauth_states ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ga4_oauth_connections ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Service role manages ga4_oauth_states" ON public.ga4_oauth_states;
CREATE POLICY "Service role manages ga4_oauth_states"
    ON public.ga4_oauth_states FOR ALL
    USING (auth.role() = 'service_role')
    WITH CHECK (auth.role() = 'service_role');

DROP POLICY IF EXISTS "Service role manages ga4_oauth_connections" ON public.ga4_oauth_connections;
CREATE POLICY "Service role manages ga4_oauth_connections"
    ON public.ga4_oauth_connections FOR ALL
    USING (auth.role() = 'service_role')
    WITH CHECK (auth.role() = 'service_role');
