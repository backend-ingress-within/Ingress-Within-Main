-- ============================================================================
-- Migration: 004_discount_promotions_system.sql
-- Dynamic Discount & Promotions Management System for Ingress Within
-- ============================================================================

-- 1. Discount Campaigns
CREATE TABLE IF NOT EXISTS public.discount_campaigns (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(160) NOT NULL,
    internal_description TEXT,
    customer_description TEXT,
    code VARCHAR(64),
    category VARCHAR(32) NOT NULL CHECK (category IN ('therapy', 'self_help', 'both')),
    status VARCHAR(32) NOT NULL DEFAULT 'draft' CHECK (
        status IN ('draft', 'scheduled', 'active', 'paused', 'expired', 'exhausted', 'archived')
    ),
    is_automatic BOOLEAN NOT NULL DEFAULT false,

    -- Discount configuration (integer paise for monetary values)
    discount_type VARCHAR(32) NOT NULL CHECK (discount_type IN ('percentage', 'fixed_amount')),
    discount_percentage NUMERIC(5, 2) DEFAULT 0,
    discount_amount_paise INTEGER DEFAULT 0,
    max_discount_paise INTEGER,
    min_order_amount_paise INTEGER NOT NULL DEFAULT 0,
    currency VARCHAR(8) NOT NULL DEFAULT 'INR',

    -- Funding & allocation
    funding_source VARCHAR(32) NOT NULL DEFAULT 'PLATFORM_FUNDED' CHECK (
        funding_source IN ('PLATFORM_FUNDED', 'THERAPIST_FUNDED')
    ),
    apply_to_platform_fee BOOLEAN NOT NULL DEFAULT false, -- Enforced false server-side per mandatory ₹99 rule

    -- Scheduling (timezone-aware UTC timestamps + display timezone)
    starts_at TIMESTAMPTZ,
    expires_at TIMESTAMPTZ,
    timezone VARCHAR(64) NOT NULL DEFAULT 'Asia/Kolkata',
    duration_hours INTEGER,

    -- Usage limits
    max_total_redemptions INTEGER,
    max_per_customer INTEGER,
    max_per_customer_per_day INTEGER,
    max_eligible_sessions_per_customer INTEGER,

    -- Customer & product eligibility
    customer_eligibility VARCHAR(32) NOT NULL DEFAULT 'all' CHECK (
        customer_eligibility IN ('all', 'new_customers', 'existing_customers', 'first_n_sessions', 'selected_customers')
    ),
    allowed_customer_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
    applicable_session_types JSONB NOT NULL DEFAULT '[]'::jsonb,
    applicable_product_ids JSONB NOT NULL DEFAULT '[]'::jsonb,

    -- Combination rules (default no stacking)
    allow_stacking BOOLEAN NOT NULL DEFAULT false,
    allow_stack_with_auto BOOLEAN NOT NULL DEFAULT false,
    allow_stack_global_and_product BOOLEAN NOT NULL DEFAULT false,

    -- Aggregate analytics counters (updated atomically on confirmed payment)
    current_redemptions INTEGER NOT NULL DEFAULT 0,
    total_discount_granted_paise BIGINT NOT NULL DEFAULT 0,
    total_collected_paise BIGINT NOT NULL DEFAULT 0,
    total_original_amount_paise BIGINT NOT NULL DEFAULT 0,

    -- Audit metadata
    created_by VARCHAR(128),
    updated_by VARCHAR(128),
    archived_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Prevent duplicate active/live codes (case-insensitive)
CREATE UNIQUE INDEX IF NOT EXISTS idx_discount_campaigns_active_code_unique
    ON public.discount_campaigns (UPPER(TRIM(code)))
    WHERE code IS NOT NULL
      AND status IN ('draft', 'scheduled', 'active', 'paused')
      AND archived_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_discount_campaigns_category_status
    ON public.discount_campaigns (category, status, starts_at, expires_at);

-- 2. Discount Redemptions (Immutable financial + reservation ledger)
CREATE TABLE IF NOT EXISTS public.discount_redemptions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    campaign_id UUID NOT NULL REFERENCES public.discount_campaigns(id) ON DELETE RESTRICT,
    coupon_code VARCHAR(64) NOT NULL,
    category VARCHAR(32) NOT NULL CHECK (category IN ('therapy', 'self_help')),

    -- Customer / Guest identity anchor
    customer_key VARCHAR(255) NOT NULL,
    user_id UUID,
    guest_phone VARCHAR(64),
    guest_email VARCHAR(255),
    relationship_id UUID,

    -- Linked transaction
    booking_id UUID,
    order_id UUID,
    razorpay_order_id VARCHAR(128),
    razorpay_payment_id VARCHAR(128),

    -- Authoritative integer paise breakdown
    original_eligible_amount_paise INTEGER NOT NULL,
    discount_amount_paise INTEGER NOT NULL,
    final_eligible_amount_paise INTEGER NOT NULL,
    platform_fee_paise INTEGER NOT NULL DEFAULT 0,
    tax_paise INTEGER NOT NULL DEFAULT 0,
    final_payable_paise INTEGER NOT NULL,

    -- Financial integrity & allocation
    funding_source VARCHAR(32) NOT NULL DEFAULT 'PLATFORM_FUNDED',
    therapist_earnings_basis_paise INTEGER NOT NULL DEFAULT 0,
    platform_revenue_paise INTEGER NOT NULL DEFAULT 0,
    promotional_expense_paise INTEGER NOT NULL DEFAULT 0,

    -- Lifecycle & payment state
    redemption_status VARCHAR(32) NOT NULL DEFAULT 'reserved' CHECK (
        redemption_status IN ('reserved', 'redeemed', 'released', 'cancelled', 'refunded')
    ),
    payment_status VARCHAR(32) NOT NULL DEFAULT 'pending' CHECK (
        payment_status IN ('pending', 'paid', 'failed', 'refunded')
    ),
    reserved_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    expires_at TIMESTAMPTZ,
    redeemed_at TIMESTAMPTZ,
    released_at TIMESTAMPTZ,
    refunded_at TIMESTAMPTZ,

    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Prevent multiple active/redeemed discounts on a single booking or order
CREATE UNIQUE INDEX IF NOT EXISTS idx_discount_redemptions_booking_unique
    ON public.discount_redemptions (booking_id)
    WHERE booking_id IS NOT NULL AND redemption_status IN ('reserved', 'redeemed');

CREATE UNIQUE INDEX IF NOT EXISTS idx_discount_redemptions_order_unique
    ON public.discount_redemptions (order_id)
    WHERE order_id IS NOT NULL AND redemption_status IN ('reserved', 'redeemed');

CREATE INDEX IF NOT EXISTS idx_discount_redemptions_campaign_customer
    ON public.discount_redemptions (campaign_id, customer_key, redemption_status, reserved_at);

CREATE INDEX IF NOT EXISTS idx_discount_redemptions_razorpay_order
    ON public.discount_redemptions (razorpay_order_id);

-- 3. Campaign Audit Logs
CREATE TABLE IF NOT EXISTS public.discount_campaign_audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    campaign_id UUID NOT NULL REFERENCES public.discount_campaigns(id) ON DELETE CASCADE,
    action VARCHAR(64) NOT NULL,
    actor_id VARCHAR(128) NOT NULL,
    actor_email VARCHAR(255),
    changes JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_discount_campaign_audit_campaign
    ON public.discount_campaign_audit_logs (campaign_id, created_at DESC);

-- 4. Enable RLS with strict service_role access
ALTER TABLE public.discount_campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.discount_redemptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.discount_campaign_audit_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Service role full access on discount_campaigns" ON public.discount_campaigns;
CREATE POLICY "Service role full access on discount_campaigns"
    ON public.discount_campaigns FOR ALL
    USING (auth.role() = 'service_role')
    WITH CHECK (auth.role() = 'service_role');

DROP POLICY IF EXISTS "Service role full access on discount_redemptions" ON public.discount_redemptions;
CREATE POLICY "Service role full access on discount_redemptions"
    ON public.discount_redemptions FOR ALL
    USING (auth.role() = 'service_role')
    WITH CHECK (auth.role() = 'service_role');

DROP POLICY IF EXISTS "Service role full access on discount_campaign_audit_logs" ON public.discount_campaign_audit_logs;
CREATE POLICY "Service role full access on discount_campaign_audit_logs"
    ON public.discount_campaign_audit_logs FOR ALL
    USING (auth.role() = 'service_role')
    WITH CHECK (auth.role() = 'service_role');

-- 5. Seed initial Welcome Therapy Offer as DRAFT (inactive until admin activates)
INSERT INTO public.discount_campaigns (
    name,
    internal_description,
    customer_description,
    code,
    category,
    status,
    is_automatic,
    discount_type,
    discount_percentage,
    discount_amount_paise,
    min_order_amount_paise,
    currency,
    funding_source,
    apply_to_platform_fee,
    timezone,
    max_per_customer,
    max_eligible_sessions_per_customer,
    customer_eligibility,
    allow_stacking,
    created_by
)
SELECT
    'Welcome Therapy Offer',
    'Initial launch campaign: 15% off the first 3 eligible therapy sessions per customer. Seeded as draft; admin must configure dates and activate.',
    '15% off your first 3 therapy sessions (platform fee excluded).',
    'WELCOME15',
    'therapy',
    'draft',
    false,
    'percentage',
    15.00,
    0,
    0,
    'INR',
    'PLATFORM_FUNDED',
    false,
    'Asia/Kolkata',
    3,
    3,
    'first_n_sessions',
    false,
    'system_seed'
WHERE NOT EXISTS (
    SELECT 1 FROM public.discount_campaigns WHERE UPPER(TRIM(code)) = 'WELCOME15' AND archived_at IS NULL
);
