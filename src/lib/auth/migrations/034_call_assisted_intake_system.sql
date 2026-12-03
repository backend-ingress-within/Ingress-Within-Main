-- ============================================================================
-- Migration: 034_call_assisted_intake_system.sql
-- Call-Assisted Client Intake & Manual Therapist Matching Integration
-- ============================================================================

-- 1. Intake Cases (Client-facing answers + server-computed safety/care derived state)
CREATE TABLE IF NOT EXISTS public.intake_cases (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    client_user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
    prospective_client_key TEXT,
    client_access_token TEXT UNIQUE,
    manual_matching_review_id UUID,

    status TEXT NOT NULL DEFAULT 'in_progress' CHECK (status IN ('in_progress', 'form_done')),
    step INTEGER NOT NULL DEFAULT 0,
    step_name TEXT NOT NULL DEFAULT 'welcome',

    started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_by TEXT NOT NULL,
    updated_by TEXT NOT NULL,

    consent JSONB NOT NULL DEFAULT '{}'::jsonb,
    answers JSONB NOT NULL DEFAULT '{}'::jsonb,
    derived JSONB NOT NULL DEFAULT '{}'::jsonb,

    care_tier TEXT GENERATED ALWAYS AS (COALESCE(derived->>'tier', 'routine')) STORED,
    suggested_level TEXT GENERATED ALWAYS AS (COALESCE(derived->>'level', 'none')) STORED,

    safety_clearance_status TEXT NOT NULL DEFAULT 'not_required' CHECK (
        safety_clearance_status IN ('not_required', 'pending', 'cleared', 'escalated')
    ),
    safety_cleared_by TEXT,
    safety_cleared_at TIMESTAMPTZ,
    safety_clearance_note TEXT,
    urgent_alert_dispatched_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_intake_cases_tier_updated
    ON public.intake_cases (care_tier, updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_intake_cases_client_user
    ON public.intake_cases (client_user_id)
    WHERE client_user_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_intake_cases_status
    ON public.intake_cases (status, safety_clearance_status, updated_at DESC);

-- 2. Staff-Only Call Notes (Strictly separated from client-facing answers so autosave never overwrites)
CREATE TABLE IF NOT EXISTS public.intake_case_notes (
    case_id UUID PRIMARY KEY REFERENCES public.intake_cases(id) ON DELETE CASCADE,
    call_date DATE,
    final_level TEXT CHECK (final_level IN ('mild', 'moderate', 'high', 'review', 'urgent')),
    level_note TEXT,
    remarks TEXT,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_by TEXT NOT NULL
);

-- 3. Immutable Audit Trail for Sensitive Mental Health Intake Access & Mutations
CREATE TABLE IF NOT EXISTS public.intake_case_audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    case_id UUID NOT NULL REFERENCES public.intake_cases(id) ON DELETE CASCADE,
    action TEXT NOT NULL,
    actor_id TEXT NOT NULL,
    actor_email TEXT,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_intake_case_audit_case
    ON public.intake_case_audit_logs (case_id, created_at DESC);

-- 4. Strict Row-Level Security (Service Role / Server-side Care-Team Guard Only)
ALTER TABLE public.intake_cases ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.intake_case_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.intake_case_audit_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Service role full access on intake_cases" ON public.intake_cases;
CREATE POLICY "Service role full access on intake_cases"
    ON public.intake_cases FOR ALL
    USING (auth.role() = 'service_role')
    WITH CHECK (auth.role() = 'service_role');

DROP POLICY IF EXISTS "Service role full access on intake_case_notes" ON public.intake_case_notes;
CREATE POLICY "Service role full access on intake_case_notes"
    ON public.intake_case_notes FOR ALL
    USING (auth.role() = 'service_role')
    WITH CHECK (auth.role() = 'service_role');

DROP POLICY IF EXISTS "Service role full access on intake_case_audit_logs" ON public.intake_case_audit_logs;
CREATE POLICY "Service role full access on intake_case_audit_logs"
    ON public.intake_case_audit_logs FOR ALL
    USING (auth.role() = 'service_role')
    WITH CHECK (auth.role() = 'service_role');
