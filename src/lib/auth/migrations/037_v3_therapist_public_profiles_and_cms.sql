-- ==============================================================================
-- INGRESS WITHIN: MIGRATION 037 - V3 PUBLIC THERAPIST PROFILES & WEBSITE CMS
-- ==============================================================================
-- Scope:
--   - Adds isolated V3 public therapist profile curation (`v3_therapist_public_profiles`)
--     referencing existing `therapist_accounts(id)` without duplicating therapist records.
--   - Keeps professional verification status (`therapist_accounts`) strictly separate
--     from V3 public publication status (`draft`, `pending_review`, `published`,
--     `unpublished`, `archived`).
--   - Adds future-ready `v3_website_content` table for Website Management modules.
--   - Additive, backward-compatible, and strictly isolated to V3.
-- ==============================================================================

BEGIN;

-- 1. V3 PUBLIC THERAPIST PROFILES (Extension of therapist_accounts for /v3)
CREATE TABLE IF NOT EXISTS public.v3_therapist_public_profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    therapist_account_id UUID NOT NULL UNIQUE REFERENCES public.therapist_accounts(id) ON DELETE CASCADE,
    display_name TEXT NOT NULL,
    designation TEXT NOT NULL DEFAULT '',
    gender VARCHAR(40) DEFAULT '',
    short_intro TEXT NOT NULL DEFAULT '',
    professional_bio TEXT NOT NULL DEFAULT '',
    profile_image_path TEXT,
    qualifications JSONB NOT NULL DEFAULT '[]'::jsonb,
    approach_description TEXT NOT NULL DEFAULT '',
    therapeutic_approaches JSONB NOT NULL DEFAULT '[]'::jsonb,
    specialisations JSONB NOT NULL DEFAULT '[]'::jsonb,
    languages JSONB NOT NULL DEFAULT '[]'::jsonb,
    years_experience INTEGER,
    professional_highlights JSONB NOT NULL DEFAULT '[]'::jsonb,
    show_session_count BOOLEAN NOT NULL DEFAULT true,
    show_pricing BOOLEAN NOT NULL DEFAULT true,
    public_session_fee INTEGER,
    is_featured BOOLEAN NOT NULL DEFAULT false,
    display_order INTEGER NOT NULL DEFAULT 100,
    publication_status VARCHAR(30) NOT NULL DEFAULT 'draft' CHECK (
        publication_status IN ('draft', 'pending_review', 'published', 'unpublished', 'archived')
    ),
    published_at TIMESTAMPTZ,
    published_by TEXT,
    created_by TEXT,
    updated_by TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_v3_therapist_profiles_pub_order
    ON public.v3_therapist_public_profiles (publication_status, is_featured DESC, display_order ASC, updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_v3_therapist_profiles_account
    ON public.v3_therapist_public_profiles (therapist_account_id);

-- 2. V3 WEBSITE CONTENT (Future-ready reusable CMS architecture for /v3)
CREATE TABLE IF NOT EXISTS public.v3_website_content (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    content_key VARCHAR(120) NOT NULL UNIQUE,
    section_group VARCHAR(60) NOT NULL DEFAULT 'general',
    title TEXT NOT NULL DEFAULT '',
    draft_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
    published_payload JSONB,
    version INTEGER NOT NULL DEFAULT 1,
    status VARCHAR(30) NOT NULL DEFAULT 'draft' CHECK (
        status IN ('draft', 'published', 'unpublished', 'archived')
    ),
    updated_by TEXT,
    published_by TEXT,
    published_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_v3_website_content_group_status
    ON public.v3_website_content (section_group, status);

-- 3. ROW LEVEL SECURITY (Service role / server-side APIs only)
ALTER TABLE public.v3_therapist_public_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.v3_website_content ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Service role manages v3 therapist public profiles" ON public.v3_therapist_public_profiles;
CREATE POLICY "Service role manages v3 therapist public profiles"
    ON public.v3_therapist_public_profiles FOR ALL
    USING (auth.jwt() ->> 'role' = 'service_role')
    WITH CHECK (auth.jwt() ->> 'role' = 'service_role');

DROP POLICY IF EXISTS "Service role manages v3 website content" ON public.v3_website_content;
CREATE POLICY "Service role manages v3 website content"
    ON public.v3_website_content FOR ALL
    USING (auth.jwt() ->> 'role' = 'service_role')
    WITH CHECK (auth.jwt() ->> 'role' = 'service_role');

COMMIT;
