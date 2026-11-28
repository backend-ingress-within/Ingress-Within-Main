-- ============================================================================
-- Migration: 005_auto_apply_priority_and_atomic_rpc.sql
-- Extends discount_campaigns with deterministic priority and adds atomic
-- PostgreSQL reservation RPC for concurrent checkout limit enforcement.
-- ============================================================================

-- 1. Add deterministic campaign priority (lower number = higher priority on tie)
ALTER TABLE public.discount_campaigns
    ADD COLUMN IF NOT EXISTS priority INTEGER NOT NULL DEFAULT 100;

CREATE INDEX IF NOT EXISTS idx_discount_campaigns_auto_apply
    ON public.discount_campaigns (category, is_automatic, status, priority, created_at)
    WHERE archived_at IS NULL;

-- 2. Atomic reservation RPC to enforce max_total_redemptions and max_per_customer
--    under concurrent checkouts without race conditions.
CREATE OR REPLACE FUNCTION public.reserve_discount_redemption_atomic(
    p_campaign_id UUID,
    p_coupon_code VARCHAR,
    p_category VARCHAR,
    p_customer_key VARCHAR,
    p_user_id UUID,
    p_guest_phone VARCHAR,
    p_guest_email VARCHAR,
    p_relationship_id UUID,
    p_booking_id UUID,
    p_order_id UUID,
    p_razorpay_order_id VARCHAR,
    p_original_eligible_amount_paise INTEGER,
    p_discount_amount_paise INTEGER,
    p_final_eligible_amount_paise INTEGER,
    p_platform_fee_paise INTEGER,
    p_tax_paise INTEGER,
    p_final_payable_paise INTEGER,
    p_funding_source VARCHAR,
    p_therapist_earnings_basis_paise INTEGER,
    p_platform_revenue_paise INTEGER,
    p_promotional_expense_paise INTEGER,
    p_expires_at TIMESTAMPTZ,
    p_metadata JSONB DEFAULT '{}'::jsonb
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_campaign RECORD;
    v_total_active INTEGER;
    v_customer_active INTEGER;
    v_new_id UUID;
    v_now TIMESTAMPTZ := now();
BEGIN
    -- Lock campaign row to serialize concurrent reservations for the same campaign
    SELECT * INTO v_campaign
    FROM public.discount_campaigns
    WHERE id = p_campaign_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RETURN jsonb_build_object('ok', false, 'code', 'CAMPAIGN_NOT_FOUND', 'message', 'Discount campaign not found.');
    END IF;

    IF v_campaign.archived_at IS NOT NULL OR v_campaign.status NOT IN ('active', 'scheduled') THEN
        RETURN jsonb_build_object('ok', false, 'code', 'CAMPAIGN_INACTIVE', 'message', 'This discount campaign is not active.');
    END IF;

    IF v_campaign.starts_at IS NOT NULL AND v_now < v_campaign.starts_at THEN
        RETURN jsonb_build_object('ok', false, 'code', 'NOT_YET_ACTIVE', 'message', 'This promotion has not started yet.');
    END IF;

    IF v_campaign.expires_at IS NOT NULL AND v_now > v_campaign.expires_at THEN
        RETURN jsonb_build_object('ok', false, 'code', 'EXPIRED', 'message', 'This promotion has expired.');
    END IF;

    -- Count live redeemed + unexpired reserved rows
    SELECT COUNT(*) INTO v_total_active
    FROM public.discount_redemptions
    WHERE campaign_id = p_campaign_id
      AND (
          redemption_status = 'redeemed'
          OR (redemption_status = 'reserved' AND (expires_at IS NULL OR expires_at > v_now))
      );

    IF v_campaign.max_total_redemptions IS NOT NULL AND v_campaign.max_total_redemptions > 0
       AND v_total_active >= v_campaign.max_total_redemptions THEN
        RETURN jsonb_build_object('ok', false, 'code', 'PROMO_EXHAUSTED', 'message', 'This promotion has reached its maximum redemption limit.');
    END IF;

    -- Count customer's live redeemed + unexpired reserved rows
    SELECT COUNT(*) INTO v_customer_active
    FROM public.discount_redemptions
    WHERE campaign_id = p_campaign_id
      AND (
          customer_key = p_customer_key
          OR (p_user_id IS NOT NULL AND user_id = p_user_id)
          OR (p_guest_phone IS NOT NULL AND p_guest_phone <> '' AND guest_phone = p_guest_phone)
          OR (p_guest_email IS NOT NULL AND p_guest_email <> '' AND LOWER(guest_email) = LOWER(p_guest_email))
      )
      AND (
          redemption_status = 'redeemed'
          OR (redemption_status = 'reserved' AND (expires_at IS NULL OR expires_at > v_now))
      );

    IF v_campaign.max_per_customer IS NOT NULL AND v_campaign.max_per_customer > 0
       AND v_customer_active >= v_campaign.max_per_customer THEN
        RETURN jsonb_build_object('ok', false, 'code', 'PROMO_CUSTOMER_LIMIT_REACHED', 'message', 'You have reached the maximum redemption limit for this promotion.');
    END IF;

    v_new_id := gen_random_uuid();

    INSERT INTO public.discount_redemptions (
        id, campaign_id, coupon_code, category, customer_key,
        user_id, guest_phone, guest_email, relationship_id,
        booking_id, order_id, razorpay_order_id,
        original_eligible_amount_paise, discount_amount_paise, final_eligible_amount_paise,
        platform_fee_paise, tax_paise, final_payable_paise,
        funding_source, therapist_earnings_basis_paise, platform_revenue_paise, promotional_expense_paise,
        redemption_status, payment_status, reserved_at, expires_at, metadata
    ) VALUES (
        v_new_id, p_campaign_id, COALESCE(NULLIF(TRIM(p_coupon_code), ''), 'AUTO'), p_category, p_customer_key,
        p_user_id, p_guest_phone, CASE WHEN p_guest_email IS NOT NULL THEN LOWER(TRIM(p_guest_email)) ELSE NULL END, p_relationship_id,
        p_booking_id, p_order_id, p_razorpay_order_id,
        p_original_eligible_amount_paise, p_discount_amount_paise, p_final_eligible_amount_paise,
        p_platform_fee_paise, p_tax_paise, p_final_payable_paise,
        p_funding_source, p_therapist_earnings_basis_paise, p_platform_revenue_paise, p_promotional_expense_paise,
        'reserved', 'pending', v_now, p_expires_at, COALESCE(p_metadata, '{}'::jsonb)
    );

    RETURN jsonb_build_object('ok', true, 'redemption_id', v_new_id);
END;
$$;
