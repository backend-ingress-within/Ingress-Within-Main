import crypto from 'crypto';
import { supabase } from '../db';
import { AdminAuditService } from '../admin/adminAuditService';
import { TherapyPricingConfig } from '../therapy/therapyPricingConfig';

export type DiscountCategory = 'therapy' | 'self_help' | 'both';
export type CampaignStatus =
  | 'draft'
  | 'scheduled'
  | 'active'
  | 'paused'
  | 'expired'
  | 'exhausted'
  | 'archived';
export type DiscountType = 'percentage' | 'fixed_amount';
export type FundingSource = 'PLATFORM_FUNDED' | 'THERAPIST_FUNDED';
export type CustomerEligibility =
  | 'all'
  | 'new_customers'
  | 'existing_customers'
  | 'first_n_sessions'
  | 'selected_customers';
export type RedemptionStatus = 'reserved' | 'redeemed' | 'released' | 'cancelled' | 'refunded';

export interface DiscountCampaign {
  id: string;
  name: string;
  internal_description?: string | null;
  customer_description?: string | null;
  code: string | null;
  category: DiscountCategory;
  status: CampaignStatus;
  is_automatic: boolean;
  priority?: number;
  discount_type: DiscountType;
  discount_percentage: number;
  discount_amount_paise: number;
  max_discount_paise?: number | null;
  min_order_amount_paise: number;
  currency: string;
  funding_source: FundingSource;
  apply_to_platform_fee: boolean; // Always forced false per mandatory ₹99 rule
  starts_at?: string | null;
  expires_at?: string | null;
  timezone: string;
  duration_hours?: number | null;
  max_total_redemptions?: number | null;
  max_per_customer?: number | null;
  max_per_customer_per_day?: number | null;
  max_eligible_sessions_per_customer?: number | null;
  customer_eligibility: CustomerEligibility;
  allowed_customer_ids: string[];
  applicable_session_types: string[];
  applicable_product_ids: string[];
  allow_stacking: boolean;
  allow_stack_with_auto: boolean;
  allow_stack_global_and_product: boolean;
  current_redemptions: number;
  total_discount_granted_paise: number;
  total_collected_paise: number;
  total_original_amount_paise: number;
  created_by?: string | null;
  updated_by?: string | null;
  archived_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface DiscountedTherapyPricingBreakdown {
  originalTherapyFeePaise: number;
  originalTherapyFeeInr: number;
  therapyDiscountPaise: number;
  therapyDiscountInr: number;
  finalTherapyFeePaise: number;
  finalTherapyFeeInr: number;
  therapyGstRate: number;
  therapyGstPaise: number;
  therapyGstInr: number;
  isTherapyGstExempt: boolean;
  platformFeePaise: number; // Always 9900 (₹99)
  platformFeeInr: number; // Always 99
  platformFeeDiscountPaise: number; // Always 0
  platformFeeNetPaise: number;
  platformFeeGstPaise: number;
  finalPayablePaise: number;
  finalPayableInr: number;
  fundingSource: FundingSource;
  therapistEarningsBasisPaise: number;
  platformRevenuePaise: number;
  promotionalExpensePaise: number;
  couponCode: string | null;
  campaignId: string | null;
  campaignName: string | null;
  currency: string;
}

export interface DiscountedSelfHelpPricingBreakdown {
  originalPricePaise: number;
  originalPriceInr: number;
  discountPaise: number;
  discountInr: number;
  finalPayablePaise: number;
  finalPayableInr: number;
  subtotalPaise: number;
  gstPaise: number;
  gstRate: number;
  fundingSource: FundingSource;
  promotionalExpensePaise: number;
  couponCode: string | null;
  campaignId: string | null;
  campaignName: string | null;
  currency: string;
}

export interface ValidationContext {
  category: 'therapy' | 'self_help';
  code?: string | null;
  campaignOverride?: DiscountCampaign | null;
  eligibleAmountPaise: number;
  userId?: string | null;
  guestPhone?: string | null;
  guestEmail?: string | null;
  relationshipId?: string | null;
  sessionType?: string | null;
  productId?: string | null;
  therapistCommissionRate?: number;
  isTherapyGstExempt?: boolean;
  therapyGstRate?: number;
  isInterState?: boolean;
  selfHelpGstRate?: number;
  selfHelpGstInclusive?: boolean;
  /** Optional test overrides for deterministic unit testing */
  priorPaidSessionsCountOverride?: number;
  priorPaidSelfHelpOrdersCountOverride?: number;
  now?: Date;
}

export interface DiscountValidationResult {
  valid: boolean;
  reasonCode?:
    | 'INVALID_CODE'
    | 'NOT_YET_ACTIVE'
    | 'EXPIRED'
    | 'PAUSED'
    | 'DRAFT'
    | 'ARCHIVED'
    | 'EXHAUSTED'
    | 'CATEGORY_MISMATCH'
    | 'PRODUCT_NOT_ELIGIBLE'
    | 'SESSION_TYPE_NOT_ELIGIBLE'
    | 'MIN_ORDER_NOT_MET'
    | 'CUSTOMER_LIMIT_REACHED'
    | 'DAILY_LIMIT_REACHED'
    | 'ELIGIBILITY_NOT_MET'
    | 'SESSION_LIMIT_REACHED';
  message: string;
  campaign?: DiscountCampaign;
  remainingCustomerUses?: number | null;
  therapyBreakdown?: DiscountedTherapyPricingBreakdown;
  selfHelpBreakdown?: DiscountedSelfHelpPricingBreakdown;
}

export class DiscountService {
  // In-process locks & per-campaign mutex queues to prevent concurrent reservation race conditions
  private static reservationLocks = new Set<string>();
  private static campaignQueues = new Map<string, Promise<void>>();

  // In-memory store fallback for unit tests / offline DB mode
  private static inMemoryCampaigns = new Map<string, DiscountCampaign>();
  private static inMemoryRedemptions = new Map<string, any>();
  private static inMemoryAuditLogs: any[] = [];
  private static useInMemoryStore = false;

  /**
   * Enable or reset in-memory store for isolated unit/integration tests.
   */
  public static _enableTestMemoryStore(enabled: boolean = true) {
    this.useInMemoryStore = enabled;
    if (enabled) {
      this.inMemoryCampaigns.clear();
      this.inMemoryRedemptions.clear();
      this.inMemoryAuditLogs = [];
    }
  }

  public static _getTestMemoryState() {
    return {
      campaigns: Array.from(this.inMemoryCampaigns.values()),
      redemptions: Array.from(this.inMemoryRedemptions.values()),
      auditLogs: [...this.inMemoryAuditLogs],
    };
  }

  /**
   * Normalizes coupon codes consistently (trim + uppercase).
   */
  public static normalizeCouponCode(code?: string | null): string {
    if (!code || typeof code !== 'string') return '';
    return code.trim().toUpperCase().replace(/\s+/g, '');
  }

  /**
   * Generates a clean random promotional code.
   */
  public static generateCouponCode(prefix: string = 'IW'): string {
    const cleanPrefix = prefix.replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 6) || 'IW';
    const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
    return `${cleanPrefix}${rand}`;
  }

  /**
   * Normalizes phone number for guest identity tracking across sessions/tokens.
   */
  public static normalizePhone(phone?: string | null): string {
    if (!phone) return '';
    const digits = phone.replace(/[^\d]/g, '');
    if (digits.length >= 10) return digits.slice(-10);
    return digits;
  }

  /**
   * Builds a stable customer identity key for redemption limit enforcement.
   * For guests, anchors on userId if provisioned OR normalized phone/email so new booking links cannot bypass limits.
   */
  public static buildCustomerIdentityKey(params: {
    userId?: string | null;
    guestPhone?: string | null;
    guestEmail?: string | null;
    relationshipId?: string | null;
  }): string {
    if (params.userId) {
      return `user:${params.userId}`;
    }
    const normPhone = this.normalizePhone(params.guestPhone);
    if (normPhone) {
      return `phone:${normPhone}`;
    }
    if (params.guestEmail && params.guestEmail.trim()) {
      return `email:${params.guestEmail.trim().toLowerCase()}`;
    }
    if (params.relationshipId) {
      return `rel:${params.relationshipId}`;
    }
    return `anon:${crypto.randomUUID()}`;
  }

  /**
   * Pure integer-paise discount computation on eligible amount ONLY.
   */
  public static computeDiscountPaise(
    eligibleAmountPaise: number,
    campaign: Pick<
      DiscountCampaign,
      'discount_type' | 'discount_percentage' | 'discount_amount_paise' | 'max_discount_paise'
    >
  ): number {
    const base = Math.max(0, Math.round(eligibleAmountPaise));
    if (base <= 0) return 0;

    let rawDiscount = 0;
    if (campaign.discount_type === 'percentage') {
      const pct = Math.max(0, Math.min(100, Number(campaign.discount_percentage) || 0));
      rawDiscount = Math.round((base * pct) / 100);
    } else {
      rawDiscount = Math.max(0, Math.round(Number(campaign.discount_amount_paise) || 0));
    }

    if (campaign.max_discount_paise != null && campaign.max_discount_paise > 0) {
      rawDiscount = Math.min(rawDiscount, Math.round(campaign.max_discount_paise));
    }

    return Math.min(base, rawDiscount);
  }

  /**
   * Computes full immutable therapy pricing breakdown with MANDATORY ₹99 PLATFORM FEE RULE:
   * - Discount applies ONLY to therapy session fee.
   * - ₹99 platform fee is NEVER discounted and always added separately.
   */
  public static computeTherapyDiscountBreakdown(params: {
    therapyFeePaise: number;
    therapyGstRate?: number;
    isTherapyGstExempt?: boolean;
    isInterState?: boolean;
    campaign?: DiscountCampaign | null;
    therapistCommissionRate?: number;
  }): DiscountedTherapyPricingBreakdown {
    const originalTherapyFeePaise = Math.max(0, Math.round(params.therapyFeePaise));
    const isExempt = params.isTherapyGstExempt !== undefined ? params.isTherapyGstExempt : true;
    const therapyGstRate = isExempt ? 0 : (params.therapyGstRate ?? 0);

    const therapyDiscountPaise = params.campaign
      ? this.computeDiscountPaise(originalTherapyFeePaise, params.campaign)
      : 0;

    const finalTherapyFeePaise = Math.max(0, originalTherapyFeePaise - therapyDiscountPaise);
    const therapyGstPaise = isExempt ? 0 : Math.round(finalTherapyFeePaise * therapyGstRate);

    // MANDATORY RULE: ₹99 platform fee (9900 paise) is NEVER discounted
    const platformFeePaise = TherapyPricingConfig.PLATFORM_FEE_PAISE; // 9900
    const platformFeeNetPaise = Math.round(platformFeePaise / (1 + TherapyPricingConfig.PLATFORM_FEE_GST_RATE)); // 8390
    const platformFeeGstPaise = platformFeePaise - platformFeeNetPaise; // 1510

    const finalPayablePaise = finalTherapyFeePaise + therapyGstPaise + platformFeePaise;

    const fundingSource: FundingSource = params.campaign?.funding_source || 'PLATFORM_FUNDED';
    const commRate = Number(params.therapistCommissionRate ?? 20);

    // PLATFORM_FUNDED: Therapist earnings basis remains the full original agreed therapy fee
    const therapistEarningsBasisPaise =
      fundingSource === 'PLATFORM_FUNDED' ? originalTherapyFeePaise : finalTherapyFeePaise;

    const baseCommissionPaise = Math.round((therapistEarningsBasisPaise * commRate) / 100);
    const promotionalExpensePaise = fundingSource === 'PLATFORM_FUNDED' ? therapyDiscountPaise : 0;
    const platformRevenuePaise = platformFeeNetPaise + baseCommissionPaise - promotionalExpensePaise;

    return {
      originalTherapyFeePaise,
      originalTherapyFeeInr: originalTherapyFeePaise / 100,
      therapyDiscountPaise,
      therapyDiscountInr: therapyDiscountPaise / 100,
      finalTherapyFeePaise,
      finalTherapyFeeInr: finalTherapyFeePaise / 100,
      therapyGstRate,
      therapyGstPaise,
      therapyGstInr: therapyGstPaise / 100,
      isTherapyGstExempt: isExempt,
      platformFeePaise,
      platformFeeInr: platformFeePaise / 100,
      platformFeeDiscountPaise: 0, // Enforced 0
      platformFeeNetPaise,
      platformFeeGstPaise,
      finalPayablePaise,
      finalPayableInr: finalPayablePaise / 100,
      fundingSource,
      therapistEarningsBasisPaise,
      platformRevenuePaise,
      promotionalExpensePaise,
      couponCode: params.campaign?.code || null,
      campaignId: params.campaign?.id || null,
      campaignName: params.campaign?.name || null,
      currency: 'INR',
    };
  }

  /**
   * Computes self-help product discount breakdown in integer paise.
   */
  public static computeSelfHelpDiscountBreakdown(params: {
    productPricePaise: number;
    gstRate?: number;
    isGstInclusive?: boolean;
    campaign?: DiscountCampaign | null;
  }): DiscountedSelfHelpPricingBreakdown {
    const originalPricePaise = Math.max(0, Math.round(params.productPricePaise));
    const gstRate = params.gstRate ?? 0.18;
    const isGstInclusive = params.isGstInclusive !== undefined ? params.isGstInclusive : true;

    const discountPaise = params.campaign
      ? this.computeDiscountPaise(originalPricePaise, params.campaign)
      : 0;

    let finalPayablePaise = 0;
    let subtotalPaise = 0;
    let gstPaise = 0;

    if (isGstInclusive) {
      finalPayablePaise = Math.max(0, originalPricePaise - discountPaise);
      subtotalPaise = Math.round(finalPayablePaise / (1 + gstRate));
      gstPaise = finalPayablePaise - subtotalPaise;
    } else {
      subtotalPaise = Math.max(0, originalPricePaise - discountPaise);
      gstPaise = Math.round(subtotalPaise * gstRate);
      finalPayablePaise = subtotalPaise + gstPaise;
    }

    return {
      originalPricePaise,
      originalPriceInr: originalPricePaise / 100,
      discountPaise,
      discountInr: discountPaise / 100,
      finalPayablePaise,
      finalPayableInr: finalPayablePaise / 100,
      subtotalPaise,
      gstPaise,
      gstRate,
      fundingSource: params.campaign?.funding_source || 'PLATFORM_FUNDED',
      promotionalExpensePaise: discountPaise,
      couponCode: params.campaign?.code || null,
      campaignId: params.campaign?.id || null,
      campaignName: params.campaign?.name || null,
      currency: 'INR',
    };
  }

  /**
   * Resolves effective runtime campaign status using server time and limits.
   */
  public static resolveEffectiveStatus(campaign: DiscountCampaign, now: Date = new Date()): CampaignStatus {
    if (campaign.archived_at || campaign.status === 'archived') return 'archived';
    if (campaign.status === 'draft') return 'draft';
    if (campaign.status === 'paused') return 'paused';

    const nowMs = now.getTime();
    if (campaign.starts_at && nowMs < new Date(campaign.starts_at).getTime()) {
      return 'scheduled';
    }
    if (campaign.expires_at && nowMs >= new Date(campaign.expires_at).getTime()) {
      return 'expired';
    }
    if (
      campaign.max_total_redemptions != null &&
      campaign.max_total_redemptions > 0 &&
      campaign.current_redemptions >= campaign.max_total_redemptions
    ) {
      return 'exhausted';
    }
    return 'active';
  }

  /**
   * Fetches a campaign by normalized coupon code.
   */
  public static async getCampaignByCode(code: string): Promise<DiscountCampaign | null> {
    const normalized = this.normalizeCouponCode(code);
    if (!normalized) return null;

    if (this.useInMemoryStore) {
      const candidates = Array.from(this.inMemoryCampaigns.values()).filter(
        (c) => !c.archived_at && this.normalizeCouponCode(c.code) === normalized
      );
      return candidates[0] || null;
    }

    const { data, error } = await supabase
      .from('discount_campaigns')
      .select('*')
      .ilike('code', normalized)
      .is('archived_at', null)
      .order('created_at', { ascending: false })
      .limit(5);

    if (error || !data || data.length === 0) return null;
    const exact = data.find((c: any) => this.normalizeCouponCode(c.code) === normalized);
    return (exact as DiscountCampaign) || null;
  }

  /**
   * Fetches automatic active campaigns for a category.
   */
  public static async getAutomaticCampaigns(category: 'therapy' | 'self_help'): Promise<DiscountCampaign[]> {
    if (this.useInMemoryStore) {
      return Array.from(this.inMemoryCampaigns.values()).filter(
        (c) =>
          c.is_automatic &&
          !c.archived_at &&
          (c.category === category || c.category === 'both') &&
          this.resolveEffectiveStatus(c) === 'active'
      );
    }

    const { data, error } = await supabase
      .from('discount_campaigns')
      .select('*')
      .eq('is_automatic', true)
      .in('category', [category, 'both'])
      .in('status', ['active', 'scheduled'])
      .is('archived_at', null);

    if (error || !data) return [];
    return (data as DiscountCampaign[]).filter((c) => this.resolveEffectiveStatus(c) === 'active');
  }

  /**
   * Evaluates all eligible Auto-Apply campaigns for the given checkout context
   * and deterministically selects the single best customer discount:
   *   1. Highest customer savings in integer paise.
   *   2. Lowest priority number (e.g. 1 beats 100).
   *   3. Earliest created_at, then campaign id.
   * Never stacks multiple discounts.
   */
  public static async selectBestAutomaticDiscount(
    ctx: Omit<ValidationContext, 'code' | 'campaignOverride'>
  ): Promise<
    | (DiscountValidationResult & {
        isAutomatic: true;
        savingsPaise: number;
        autoLabel: string;
      })
    | null
  > {
    const candidates = await this.getAutomaticCampaigns(ctx.category);
    if (!candidates.length) return null;

    const eligible: Array<{
      validation: DiscountValidationResult;
      savingsPaise: number;
      priority: number;
      createdAtMs: number;
      id: string;
    }> = [];

    for (const camp of candidates) {
      const validation = await this.validateCampaign({
        ...ctx,
        code: camp.code || undefined,
        campaignOverride: camp,
      });
      if (!validation.valid || !validation.campaign) continue;

      const savingsPaise =
        ctx.category === 'therapy'
          ? validation.therapyBreakdown?.therapyDiscountPaise || 0
          : validation.selfHelpBreakdown?.discountPaise || 0;

      if (savingsPaise <= 0) continue;

      eligible.push({
        validation,
        savingsPaise,
        priority: Number(camp.priority ?? 100),
        createdAtMs: new Date(camp.created_at || 0).getTime() || 0,
        id: camp.id,
      });
    }

    if (!eligible.length) return null;

    eligible.sort((a, b) => {
      if (b.savingsPaise !== a.savingsPaise) return b.savingsPaise - a.savingsPaise;
      if (a.priority !== b.priority) return a.priority - b.priority;
      if (a.createdAtMs !== b.createdAtMs) return a.createdAtMs - b.createdAtMs;
      return a.id.localeCompare(b.id);
    });

    const best = eligible[0];
    const savedInr = Math.round(best.savingsPaise / 100);
    const campName = best.validation.campaign!.name;

    return {
      ...best.validation,
      isAutomatic: true,
      savingsPaise: best.savingsPaise,
      autoLabel: `${campName} automatically applied — You saved ₹${savedInr.toLocaleString('en-IN')}.`,
    };
  }

  /**
   * Resolves checkout discount respecting manual-vs-auto fairness:
   * - If a manual coupon code is supplied, validates & preserves it (never silently replaced),
   *   and also surfaces `betterAlternative` if an auto-apply discount saves strictly more.
   * - If no manual coupon is supplied, selects the single best eligible auto-apply discount.
   */
  public static async resolveCheckoutDiscount(ctx: ValidationContext): Promise<{
    valid: boolean;
    isAutomatic: boolean;
    manualPreserved: boolean;
    campaign?: DiscountCampaign;
    therapyBreakdown?: DiscountedTherapyPricingBreakdown;
    selfHelpBreakdown?: DiscountedSelfHelpPricingBreakdown;
    remainingCustomerUses?: number | null;
    autoLabel?: string;
    reasonCode?: string;
    message?: string;
    betterAlternative?: {
      campaignId: string;
      name: string;
      code: string | null;
      savingsPaise: number;
      savingsInr: number;
      autoLabel: string;
    } | null;
  }> {
    const manualCode = this.normalizeCouponCode(ctx.code);

    if (manualCode) {
      const manualResult = await this.validateCampaign({ ...ctx, code: manualCode });
      if (!manualResult.valid || !manualResult.campaign) {
        return {
          valid: false,
          isAutomatic: false,
          manualPreserved: false,
          reasonCode: manualResult.reasonCode,
          message: manualResult.message,
        };
      }

      const manualSavings =
        ctx.category === 'therapy'
          ? manualResult.therapyBreakdown?.therapyDiscountPaise || 0
          : manualResult.selfHelpBreakdown?.discountPaise || 0;

      const bestAuto = await this.selectBestAutomaticDiscount(ctx);
      const betterAlternative =
        bestAuto &&
        bestAuto.campaign &&
        bestAuto.campaign.id !== manualResult.campaign.id &&
        bestAuto.savingsPaise > manualSavings
          ? {
              campaignId: bestAuto.campaign.id,
              name: bestAuto.campaign.name,
              code: bestAuto.campaign.code,
              savingsPaise: bestAuto.savingsPaise,
              savingsInr: Math.round(bestAuto.savingsPaise / 100),
              autoLabel: bestAuto.autoLabel,
            }
          : null;

      return {
        valid: true,
        isAutomatic: false,
        manualPreserved: true,
        campaign: manualResult.campaign,
        therapyBreakdown: manualResult.therapyBreakdown,
        selfHelpBreakdown: manualResult.selfHelpBreakdown,
        remainingCustomerUses: manualResult.remainingCustomerUses,
        message: manualResult.message,
        betterAlternative,
      };
    }

    const autoBest = await this.selectBestAutomaticDiscount(ctx);
    if (!autoBest || !autoBest.campaign) {
      return {
        valid: false,
        isAutomatic: false,
        manualPreserved: false,
        reasonCode: 'NO_AUTO_DISCOUNT',
        message: 'No automatic discount eligible for this checkout.',
      };
    }

    return {
      valid: true,
      isAutomatic: true,
      manualPreserved: false,
      campaign: autoBest.campaign,
      therapyBreakdown: autoBest.therapyBreakdown,
      selfHelpBreakdown: autoBest.selfHelpBreakdown,
      remainingCustomerUses: autoBest.remainingCustomerUses,
      autoLabel: autoBest.autoLabel,
      message: autoBest.autoLabel,
      betterAlternative: null,
    };
  }

  /**
   * Counts active/reserved/redeemed usages for a campaign and customer.
   */
  private static async getUsageCounts(params: {
    campaignId: string;
    customerKey: string;
    userId?: string | null;
    guestPhone?: string | null;
    guestEmail?: string | null;
    now: Date;
  }): Promise<{
    totalActiveOrRedeemed: number;
    customerRedeemedOrReserved: number;
    customerTodayCount: number;
  }> {
    const nowIso = params.now.toISOString();
    const dayStart = new Date(params.now);
    dayStart.setHours(0, 0, 0, 0);
    const dayStartIso = dayStart.toISOString();

    const normPhone = this.normalizePhone(params.guestPhone);
    const normEmail = params.guestEmail ? params.guestEmail.trim().toLowerCase() : '';

    const matchesCustomer = (r: any) => {
      if (r.customer_key === params.customerKey) return true;
      if (params.userId && r.user_id === params.userId) return true;
      if (normPhone && this.normalizePhone(r.guest_phone) === normPhone) return true;
      if (normEmail && (r.guest_email || '').trim().toLowerCase() === normEmail) return true;
      return false;
    };

    const isActiveUsage = (r: any) => {
      if (r.redemption_status === 'redeemed') return true;
      if (r.redemption_status === 'reserved') {
        return !r.expires_at || new Date(r.expires_at).getTime() > params.now.getTime();
      }
      return false;
    };

    if (this.useInMemoryStore) {
      const allForCampaign = Array.from(this.inMemoryRedemptions.values()).filter(
        (r) => r.campaign_id === params.campaignId && isActiveUsage(r)
      );
      const custUsages = allForCampaign.filter(matchesCustomer);
      const todayUsages = custUsages.filter((r) => new Date(r.reserved_at).getTime() >= dayStart.getTime());
      return {
        totalActiveOrRedeemed: allForCampaign.length,
        customerRedeemedOrReserved: custUsages.length,
        customerTodayCount: todayUsages.length,
      };
    }

    const { data: rows } = await supabase
      .from('discount_redemptions')
      .select('id, customer_key, user_id, guest_phone, guest_email, redemption_status, expires_at, reserved_at')
      .eq('campaign_id', params.campaignId)
      .in('redemption_status', ['reserved', 'redeemed']);

    const activeRows = (rows || []).filter(isActiveUsage);
    const custRows = activeRows.filter(matchesCustomer);
    const todayRows = custRows.filter((r: any) => r.reserved_at && r.reserved_at >= dayStartIso);

    return {
      totalActiveOrRedeemed: activeRows.length,
      customerRedeemedOrReserved: custRows.length,
      customerTodayCount: todayRows.length,
    };
  }

  /**
   * Counts completed/paid eligible therapy sessions for a customer (logged-in or guest).
   */
  private static async getPriorPaidTherapySessionsCount(ctx: ValidationContext): Promise<number> {
    if (ctx.priorPaidSessionsCountOverride !== undefined) {
      return ctx.priorPaidSessionsCountOverride;
    }

    if (this.useInMemoryStore) {
      const normPhone = this.normalizePhone(ctx.guestPhone);
      const normEmail = ctx.guestEmail ? ctx.guestEmail.trim().toLowerCase() : '';
      return Array.from(this.inMemoryRedemptions.values()).filter((r) => {
        if (r.category !== 'therapy' || r.redemption_status !== 'redeemed') return false;
        if (ctx.userId && r.user_id === ctx.userId) return true;
        if (normPhone && this.normalizePhone(r.guest_phone) === normPhone) return true;
        if (normEmail && (r.guest_email || '').trim().toLowerCase() === normEmail) return true;
        return false;
      }).length;
    }

    let count = 0;
    if (ctx.userId) {
      const { count: c } = await supabase
        .from('therapy_session_bookings')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', ctx.userId)
        .eq('payment_status', 'paid')
        .neq('booking_status', 'cancelled');
      count = c || 0;
    } else if (ctx.relationshipId) {
      const { count: c } = await supabase
        .from('therapy_session_bookings')
        .select('id', { count: 'exact', head: true })
        .eq('relationship_id', ctx.relationshipId)
        .eq('payment_status', 'paid')
        .neq('booking_status', 'cancelled');
      count = c || 0;
    }

    // Also check guest phone/email matches in metadata if userId had 0 (e.g. guest booked before claiming account)
    const normPhone = this.normalizePhone(ctx.guestPhone);
    if (normPhone && count === 0) {
      const { data: guestBookings } = await supabase
        .from('therapy_session_bookings')
        .select('id, metadata')
        .eq('payment_status', 'paid')
        .neq('booking_status', 'cancelled')
        .limit(100);
      if (guestBookings) {
        count = guestBookings.filter(
          (b: any) => this.normalizePhone(b.metadata?.guest_phone) === normPhone
        ).length;
      }
    }

    return count;
  }

  /**
   * Counts prior paid self-help orders for new/existing customer checks.
   */
  private static async getPriorPaidSelfHelpCount(ctx: ValidationContext): Promise<number> {
    if (ctx.priorPaidSelfHelpOrdersCountOverride !== undefined) {
      return ctx.priorPaidSelfHelpOrdersCountOverride;
    }
    if (this.useInMemoryStore || !ctx.userId) return 0;

    const { count } = await supabase
      .from('orders')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', ctx.userId)
      .eq('status', 'paid');
    return count || 0;
  }

  /**
   * Authoritative server-side coupon / campaign validation & pricing calculation.
   */
  public static async validateCampaign(ctx: ValidationContext): Promise<DiscountValidationResult> {
    const now = ctx.now || new Date();
    const code = this.normalizeCouponCode(ctx.code);

    let campaign: DiscountCampaign | null = ctx.campaignOverride || null;
    if (!campaign) {
      if (!code) {
        return {
          valid: false,
          reasonCode: 'INVALID_CODE',
          message: 'Please enter a valid promo code.',
        };
      }
      campaign = await this.getCampaignByCode(code);
    }

    if (!campaign) {
      return {
        valid: false,
        reasonCode: 'INVALID_CODE',
        message: 'This coupon code is not valid.',
      };
    }

    // 1. Category isolation check (never cross-apply therapy <-> self_help unless configured 'both')
    if (campaign.category !== 'both' && campaign.category !== ctx.category) {
      return {
        valid: false,
        reasonCode: 'CATEGORY_MISMATCH',
        message:
          ctx.category === 'therapy'
            ? 'This coupon code is only valid for Self-Help products.'
            : 'This coupon code is only valid for Therapy sessions.',
      };
    }

    // 2. Status & schedule check
    const effectiveStatus = this.resolveEffectiveStatus(campaign, now);
    if (effectiveStatus === 'draft') {
      return { valid: false, reasonCode: 'DRAFT', message: 'This promotion is not active yet.' };
    }
    if (effectiveStatus === 'archived') {
      return { valid: false, reasonCode: 'ARCHIVED', message: 'This coupon code is no longer valid.' };
    }
    if (effectiveStatus === 'paused') {
      return { valid: false, reasonCode: 'PAUSED', message: 'This promotion is currently paused.' };
    }
    if (effectiveStatus === 'scheduled') {
      return {
        valid: false,
        reasonCode: 'NOT_YET_ACTIVE',
        message: 'This promotion has not started yet.',
      };
    }
    if (effectiveStatus === 'expired') {
      return { valid: false, reasonCode: 'EXPIRED', message: 'This coupon code has expired.' };
    }
    if (effectiveStatus === 'exhausted') {
      return {
        valid: false,
        reasonCode: 'EXHAUSTED',
        message: 'This promotion has reached its maximum redemption limit.',
      };
    }

    // 3. Minimum order amount check (on eligible amount, excluding ₹99 platform fee)
    if (campaign.min_order_amount_paise > 0 && ctx.eligibleAmountPaise < campaign.min_order_amount_paise) {
      return {
        valid: false,
        reasonCode: 'MIN_ORDER_NOT_MET',
        message: `Minimum eligible amount of ₹${(campaign.min_order_amount_paise / 100).toFixed(0)} is required for this code.`,
      };
    }

    // 4. Scope checks (session types / product IDs)
    if (
      ctx.category === 'therapy' &&
      Array.isArray(campaign.applicable_session_types) &&
      campaign.applicable_session_types.length > 0 &&
      ctx.sessionType &&
      !campaign.applicable_session_types.includes(ctx.sessionType)
    ) {
      return {
        valid: false,
        reasonCode: 'SESSION_TYPE_NOT_ELIGIBLE',
        message: 'This coupon is not applicable to the selected session type.',
      };
    }

    if (
      ctx.category === 'self_help' &&
      Array.isArray(campaign.applicable_product_ids) &&
      campaign.applicable_product_ids.length > 0 &&
      ctx.productId &&
      !campaign.applicable_product_ids.includes(ctx.productId)
    ) {
      return {
        valid: false,
        reasonCode: 'PRODUCT_NOT_ELIGIBLE',
        message: 'This coupon is not applicable to the selected product.',
      };
    }

    // 5. Usage limits (global + per-customer + per-day)
    const customerKey = this.buildCustomerIdentityKey({
      userId: ctx.userId,
      guestPhone: ctx.guestPhone,
      guestEmail: ctx.guestEmail,
      relationshipId: ctx.relationshipId,
    });

    const usage = await this.getUsageCounts({
      campaignId: campaign.id,
      customerKey,
      userId: ctx.userId,
      guestPhone: ctx.guestPhone,
      guestEmail: ctx.guestEmail,
      now,
    });

    if (
      campaign.max_total_redemptions != null &&
      campaign.max_total_redemptions > 0 &&
      usage.totalActiveOrRedeemed >= campaign.max_total_redemptions
    ) {
      return {
        valid: false,
        reasonCode: 'EXHAUSTED',
        message: 'This promotion has reached its maximum redemption limit.',
      };
    }

    if (
      campaign.max_per_customer != null &&
      campaign.max_per_customer > 0 &&
      usage.customerRedeemedOrReserved >= campaign.max_per_customer
    ) {
      return {
        valid: false,
        reasonCode: 'CUSTOMER_LIMIT_REACHED',
        message: 'You have already used the maximum allowed redemptions for this code.',
      };
    }

    if (
      campaign.max_per_customer_per_day != null &&
      campaign.max_per_customer_per_day > 0 &&
      usage.customerTodayCount >= campaign.max_per_customer_per_day
    ) {
      return {
        valid: false,
        reasonCode: 'DAILY_LIMIT_REACHED',
        message: 'Daily usage limit reached for this coupon code. Please try again tomorrow.',
      };
    }

    // 6. Customer eligibility rules
    if (campaign.customer_eligibility === 'selected_customers') {
      const allowed = Array.isArray(campaign.allowed_customer_ids) ? campaign.allowed_customer_ids : [];
      if (!ctx.userId || !allowed.includes(ctx.userId)) {
        return {
          valid: false,
          reasonCode: 'ELIGIBILITY_NOT_MET',
          message: 'Your account is not eligible for this promotion.',
        };
      }
    }

    let remainingCustomerUses: number | null =
      campaign.max_per_customer != null ? Math.max(0, campaign.max_per_customer - usage.customerRedeemedOrReserved) : null;

    if (ctx.category === 'therapy') {
      const paidSessions = await this.getPriorPaidTherapySessionsCount(ctx);

      if (campaign.customer_eligibility === 'new_customers' && paidSessions > 0) {
        return {
          valid: false,
          reasonCode: 'ELIGIBILITY_NOT_MET',
          message: 'This promotion is valid for first-time therapy clients only.',
        };
      }
      if (campaign.customer_eligibility === 'existing_customers' && paidSessions === 0) {
        return {
          valid: false,
          reasonCode: 'ELIGIBILITY_NOT_MET',
          message: 'This promotion is valid for existing therapy clients only.',
        };
      }

      const maxSessions = campaign.max_eligible_sessions_per_customer;
      if (
        (campaign.customer_eligibility === 'first_n_sessions' || (maxSessions != null && maxSessions > 0)) &&
        maxSessions != null &&
        maxSessions > 0
      ) {
        if (paidSessions >= maxSessions) {
          return {
            valid: false,
            reasonCode: 'SESSION_LIMIT_REACHED',
            message: `This promotion applies only to your first ${maxSessions} eligible therapy sessions.`,
          };
        }
        const remainingBySessions = Math.max(0, maxSessions - paidSessions);
        remainingCustomerUses =
          remainingCustomerUses != null ? Math.min(remainingCustomerUses, remainingBySessions) : remainingBySessions;
      }

      const therapyBreakdown = this.computeTherapyDiscountBreakdown({
        therapyFeePaise: ctx.eligibleAmountPaise,
        therapyGstRate: ctx.therapyGstRate,
        isTherapyGstExempt: ctx.isTherapyGstExempt,
        isInterState: ctx.isInterState,
        campaign,
        therapistCommissionRate: ctx.therapistCommissionRate,
      });

      return {
        valid: true,
        message: campaign.customer_description || `${campaign.name} applied!`,
        campaign,
        remainingCustomerUses,
        therapyBreakdown,
      };
    }

    // Self-help eligibility
    const paidOrders = await this.getPriorPaidSelfHelpCount(ctx);
    if (campaign.customer_eligibility === 'new_customers' && paidOrders > 0) {
      return {
        valid: false,
        reasonCode: 'ELIGIBILITY_NOT_MET',
        message: 'This promotion is valid for new customers only.',
      };
    }
    if (campaign.customer_eligibility === 'existing_customers' && paidOrders === 0) {
      return {
        valid: false,
        reasonCode: 'ELIGIBILITY_NOT_MET',
        message: 'This promotion is valid for existing customers only.',
      };
    }

    const selfHelpBreakdown = this.computeSelfHelpDiscountBreakdown({
      productPricePaise: ctx.eligibleAmountPaise,
      gstRate: ctx.selfHelpGstRate,
      isGstInclusive: ctx.selfHelpGstInclusive,
      campaign,
    });

    return {
      valid: true,
      message: campaign.customer_description || `${campaign.name} applied!`,
      campaign,
      remainingCustomerUses,
      selfHelpBreakdown,
    };
  }

  /**
   * Reserves a redemption hold atomically during order creation.
   * Does NOT increment campaign.current_redemptions until payment is confirmed.
   */
  public static async reserveRedemption(params: {
    campaign: DiscountCampaign;
    category: 'therapy' | 'self_help';
    userId?: string | null;
    guestPhone?: string | null;
    guestEmail?: string | null;
    relationshipId?: string | null;
    bookingId?: string | null;
    orderId?: string | null;
    razorpayOrderId?: string | null;
    originalEligibleAmountPaise: number;
    discountAmountPaise: number;
    finalEligibleAmountPaise: number;
    platformFeePaise: number;
    taxPaise: number;
    finalPayablePaise: number;
    therapistEarningsBasisPaise?: number;
    platformRevenuePaise?: number;
    promotionalExpensePaise?: number;
    expiresAt: string;
    metadata?: Record<string, any>;
  }) {
    const customerKey = this.buildCustomerIdentityKey({
      userId: params.userId,
      guestPhone: params.guestPhone,
      guestEmail: params.guestEmail,
      relationshipId: params.relationshipId,
    });

    const lockKey = `${params.campaign.id}:${customerKey}`;
    if (this.reservationLocks.has(lockKey)) {
      const err: any = new Error('A checkout reservation for this promotion is already in progress. Please retry.');
      err.code = 'CONCURRENT_REDEMPTION';
      err.status = 409;
      throw err;
    }

    this.reservationLocks.add(lockKey);
    const prevQueue = this.campaignQueues.get(params.campaign.id) || Promise.resolve();
    let releaseQueue!: () => void;
    const nextQueue = new Promise<void>((resolve) => {
      releaseQueue = resolve;
    });
    this.campaignQueues.set(params.campaign.id, prevQueue.then(() => nextQueue));

    try {
      await prevQueue;
      const now = new Date();
      const usage = await this.getUsageCounts({
        campaignId: params.campaign.id,
        customerKey,
        userId: params.userId,
        guestPhone: params.guestPhone,
        guestEmail: params.guestEmail,
        now,
      });

      if (
        params.campaign.max_total_redemptions != null &&
        params.campaign.max_total_redemptions > 0 &&
        usage.totalActiveOrRedeemed >= params.campaign.max_total_redemptions
      ) {
        const err: any = new Error('This promotion has reached its maximum redemption limit.');
        err.code = 'PROMO_EXHAUSTED';
        err.status = 409;
        throw err;
      }

      if (
        params.campaign.max_per_customer != null &&
        params.campaign.max_per_customer > 0 &&
        usage.customerRedeemedOrReserved >= params.campaign.max_per_customer
      ) {
        const err: any = new Error('You have reached the maximum redemption limit for this promotion.');
        err.code = 'PROMO_CUSTOMER_LIMIT_REACHED';
        err.status = 409;
        throw err;
      }

      const nowIso = now.toISOString();
      const record = {
        id: crypto.randomUUID(),
        campaign_id: params.campaign.id,
        coupon_code: this.normalizeCouponCode(params.campaign.code) || 'AUTO',
        category: params.category,
        customer_key: customerKey,
        user_id: params.userId || null,
        guest_phone: params.guestPhone || null,
        guest_email: params.guestEmail ? params.guestEmail.trim().toLowerCase() : null,
        relationship_id: params.relationshipId || null,
        booking_id: params.bookingId || null,
        order_id: params.orderId || null,
        razorpay_order_id: params.razorpayOrderId || null,
        razorpay_payment_id: null,
        original_eligible_amount_paise: params.originalEligibleAmountPaise,
        discount_amount_paise: params.discountAmountPaise,
        final_eligible_amount_paise: params.finalEligibleAmountPaise,
        platform_fee_paise: params.platformFeePaise,
        tax_paise: params.taxPaise,
        final_payable_paise: params.finalPayablePaise,
        funding_source: params.campaign.funding_source,
        therapist_earnings_basis_paise: params.therapistEarningsBasisPaise ?? params.originalEligibleAmountPaise,
        platform_revenue_paise: params.platformRevenuePaise ?? 0,
        promotional_expense_paise: params.promotionalExpensePaise ?? params.discountAmountPaise,
        redemption_status: 'reserved' as RedemptionStatus,
        payment_status: 'pending',
        reserved_at: nowIso,
        expires_at: params.expiresAt,
        metadata: params.metadata || {},
        created_at: nowIso,
        updated_at: nowIso,
      };

      if (this.useInMemoryStore) {
        // Enforce one discount per booking/order
        for (const existing of this.inMemoryRedemptions.values()) {
          if (
            (existing.redemption_status === 'reserved' || existing.redemption_status === 'redeemed') &&
            ((params.bookingId && existing.booking_id === params.bookingId) ||
              (params.orderId && existing.order_id === params.orderId))
          ) {
            const err: any = new Error('A promotion is already applied to this booking/order.');
            err.code = 'DUPLICATE_PROMO_ON_ORDER';
            err.status = 409;
            throw err;
          }
        }
        this.inMemoryRedemptions.set(record.id, record);
        return record;
      }

      // Attempt atomic PostgreSQL row-locked reservation RPC first
      const { data: rpcData, error: rpcError } = await supabase.rpc('reserve_discount_redemption_atomic', {
        p_campaign_id: params.campaign.id,
        p_coupon_code: record.coupon_code,
        p_category: params.category,
        p_customer_key: customerKey,
        p_user_id: params.userId || null,
        p_guest_phone: params.guestPhone || null,
        p_guest_email: record.guest_email,
        p_relationship_id: params.relationshipId || null,
        p_booking_id: params.bookingId || null,
        p_order_id: params.orderId || null,
        p_razorpay_order_id: params.razorpayOrderId || null,
        p_original_eligible_amount_paise: params.originalEligibleAmountPaise,
        p_discount_amount_paise: params.discountAmountPaise,
        p_final_eligible_amount_paise: params.finalEligibleAmountPaise,
        p_platform_fee_paise: params.platformFeePaise,
        p_tax_paise: params.taxPaise,
        p_final_payable_paise: params.finalPayablePaise,
        p_funding_source: params.campaign.funding_source,
        p_therapist_earnings_basis_paise: record.therapist_earnings_basis_paise,
        p_platform_revenue_paise: record.platform_revenue_paise,
        p_promotional_expense_paise: record.promotional_expense_paise,
        p_expires_at: params.expiresAt,
        p_metadata: params.metadata || {},
      });

      if (!rpcError && rpcData) {
        if (!rpcData.ok) {
          const err: any = new Error(rpcData.message || 'Unable to reserve promotional discount.');
          err.code = rpcData.code || 'PROMO_RESERVE_FAILED';
          err.status = 409;
          throw err;
        }
        return { ...record, id: rpcData.redemption_id };
      }

      // Fallback if migration 005 RPC is not yet applied
      const { data, error } = await supabase
        .from('discount_redemptions')
        .insert(record)
        .select('*')
        .single();

      if (error) {
        if (error.code === '23505') {
          const err: any = new Error('A promotion is already applied to this booking/order.');
          err.code = 'DUPLICATE_PROMO_ON_ORDER';
          err.status = 409;
          throw err;
        }
        console.error('[DiscountService] Failed to reserve redemption:', error);
        throw new Error('Failed to reserve promotional discount.');
      }

      return data;
    } finally {
      releaseQueue();
      this.reservationLocks.delete(lockKey);
    }
  }

  /**
   * Updates razorpay_order_id on a reserved redemption after Razorpay order creation.
   */
  public static async attachRazorpayOrderId(redemptionId: string, razorpayOrderId: string) {
    if (!redemptionId || !razorpayOrderId) return;
    if (this.useInMemoryStore) {
      const rec = this.inMemoryRedemptions.get(redemptionId);
      if (rec) {
        rec.razorpay_order_id = razorpayOrderId;
        rec.updated_at = new Date().toISOString();
      }
      return;
    }
    await supabase
      .from('discount_redemptions')
      .update({ razorpay_order_id: razorpayOrderId, updated_at: new Date().toISOString() })
      .eq('id', redemptionId);
  }

  /**
   * Idempotently confirms a reserved redemption upon genuine Razorpay payment verification.
   * Repeated verification calls will NEVER double-increment counters.
   */
  public static async confirmRedemption(params: {
    bookingId?: string | null;
    orderId?: string | null;
    razorpayOrderId?: string | null;
    razorpayPaymentId: string;
  }) {
    const nowIso = new Date().toISOString();

    if (this.useInMemoryStore) {
      const match = Array.from(this.inMemoryRedemptions.values()).find(
        (r) =>
          (params.bookingId && r.booking_id === params.bookingId) ||
          (params.orderId && r.order_id === params.orderId) ||
          (params.razorpayOrderId && r.razorpay_order_id === params.razorpayOrderId)
      );
      if (!match) return null;
      if (match.redemption_status === 'redeemed') {
        return { alreadyRedeemed: true, redemption: match };
      }
      match.redemption_status = 'redeemed';
      match.payment_status = 'paid';
      match.razorpay_payment_id = params.razorpayPaymentId;
      match.redeemed_at = nowIso;
      match.updated_at = nowIso;

      const camp = this.inMemoryCampaigns.get(match.campaign_id);
      if (camp) {
        camp.current_redemptions += 1;
        camp.total_discount_granted_paise += match.discount_amount_paise;
        camp.total_collected_paise += match.final_payable_paise;
        camp.total_original_amount_paise += match.original_eligible_amount_paise;
        if (camp.max_total_redemptions && camp.current_redemptions >= camp.max_total_redemptions) {
          camp.status = 'exhausted';
        }
      }
      return { alreadyRedeemed: false, redemption: match };
    }

    let query = supabase.from('discount_redemptions').select('*');
    if (params.bookingId) {
      query = query.eq('booking_id', params.bookingId);
    } else if (params.orderId) {
      query = query.eq('order_id', params.orderId);
    } else if (params.razorpayOrderId) {
      query = query.eq('razorpay_order_id', params.razorpayOrderId);
    } else {
      return null;
    }

    const { data: redemptions } = await query.in('redemption_status', ['reserved', 'redeemed']).limit(1);
    const redemption = redemptions?.[0];
    if (!redemption) return null;

    if (redemption.redemption_status === 'redeemed') {
      return { alreadyRedeemed: true, redemption };
    }

    // Atomic conditional transition: only transition from 'reserved' -> 'redeemed' once
    const { data: updated, error: updErr } = await supabase
      .from('discount_redemptions')
      .update({
        redemption_status: 'redeemed',
        payment_status: 'paid',
        razorpay_payment_id: params.razorpayPaymentId,
        redeemed_at: nowIso,
        updated_at: nowIso,
      })
      .eq('id', redemption.id)
      .eq('redemption_status', 'reserved')
      .select('*')
      .maybeSingle();

    if (updErr || !updated) {
      return { alreadyRedeemed: true, redemption };
    }

    // Update campaign aggregate counters
    const { data: camp } = await supabase
      .from('discount_campaigns')
      .select('id, status, max_total_redemptions, current_redemptions, total_discount_granted_paise, total_collected_paise, total_original_amount_paise')
      .eq('id', redemption.campaign_id)
      .single();

    if (camp) {
      const nextCount = Number(camp.current_redemptions || 0) + 1;
      const nextStatus =
        camp.max_total_redemptions && nextCount >= camp.max_total_redemptions ? 'exhausted' : camp.status;

      await supabase
        .from('discount_campaigns')
        .update({
          current_redemptions: nextCount,
          total_discount_granted_paise: Number(camp.total_discount_granted_paise || 0) + Number(redemption.discount_amount_paise || 0),
          total_collected_paise: Number(camp.total_collected_paise || 0) + Number(redemption.final_payable_paise || 0),
          total_original_amount_paise: Number(camp.total_original_amount_paise || 0) + Number(redemption.original_eligible_amount_paise || 0),
          status: nextStatus,
          updated_at: nowIso,
        })
        .eq('id', camp.id);
    }

    return { alreadyRedeemed: false, redemption: updated };
  }

  /**
   * Safely releases an unpaid/abandoned/failed reservation without consuming quota.
   */
  public static async releaseReservation(params: {
    redemptionId?: string | null;
    bookingId?: string | null;
    orderId?: string | null;
    reason?: string;
  }) {
    const nowIso = new Date().toISOString();
    if (this.useInMemoryStore) {
      for (const r of this.inMemoryRedemptions.values()) {
        if (
          r.redemption_status === 'reserved' &&
          ((params.redemptionId && r.id === params.redemptionId) ||
            (params.bookingId && r.booking_id === params.bookingId) ||
            (params.orderId && r.order_id === params.orderId))
        ) {
          r.redemption_status = 'released';
          r.payment_status = 'failed';
          r.released_at = nowIso;
          r.updated_at = nowIso;
          r.metadata = { ...(r.metadata || {}), release_reason: params.reason || 'payment_not_completed' };
        }
      }
      return;
    }

    let query = supabase
      .from('discount_redemptions')
      .update({
        redemption_status: 'released',
        payment_status: 'failed',
        released_at: nowIso,
        updated_at: nowIso,
      })
      .eq('redemption_status', 'reserved');

    if (params.redemptionId) query = query.eq('id', params.redemptionId);
    else if (params.bookingId) query = query.eq('booking_id', params.bookingId);
    else if (params.orderId) query = query.eq('order_id', params.orderId);
    else return;

    await query;
  }

  /**
   * Marks a redeemed record as refunded or cancelled while preserving immutable financial history.
   */
  public static async markRedemptionRefundedOrCancelled(params: {
    bookingId?: string | null;
    orderId?: string | null;
    refunded: boolean;
  }) {
    const nowIso = new Date().toISOString();
    const targetStatus: RedemptionStatus = params.refunded ? 'refunded' : 'cancelled';
    const targetPaymentStatus = params.refunded ? 'refunded' : 'paid';

    if (this.useInMemoryStore) {
      for (const r of this.inMemoryRedemptions.values()) {
        if (
          r.redemption_status === 'redeemed' &&
          ((params.bookingId && r.booking_id === params.bookingId) ||
            (params.orderId && r.order_id === params.orderId))
        ) {
          r.redemption_status = targetStatus;
          r.payment_status = targetPaymentStatus;
          if (params.refunded) r.refunded_at = nowIso;
          r.updated_at = nowIso;
        }
      }
      return;
    }

    let query = supabase
      .from('discount_redemptions')
      .update({
        redemption_status: targetStatus,
        payment_status: targetPaymentStatus,
        ...(params.refunded ? { refunded_at: nowIso } : {}),
        updated_at: nowIso,
      })
      .eq('redemption_status', 'redeemed');

    if (params.bookingId) query = query.eq('booking_id', params.bookingId);
    else if (params.orderId) query = query.eq('order_id', params.orderId);
    else return;

    await query;
  }

  // =========================================================================
  // ADMIN CAMPAIGN MANAGEMENT & ANALYTICS
  // =========================================================================

  public static async listCampaigns(filters?: {
    category?: 'therapy' | 'self_help' | 'both' | 'all';
    status?: string;
    search?: string;
  }) {
    let campaigns: DiscountCampaign[] = [];

    if (this.useInMemoryStore) {
      campaigns = Array.from(this.inMemoryCampaigns.values());
    } else {
      const { data, error } = await supabase
        .from('discount_campaigns')
        .select('*')
        .is('archived_at', null)
        .order('created_at', { ascending: false });

      if (error) throw new Error(error.message);
      campaigns = (data || []) as DiscountCampaign[];
    }

    const now = new Date();
    const enriched = campaigns
      .filter((c) => !c.archived_at)
      .map((c) => ({
        ...c,
        effective_status: this.resolveEffectiveStatus(c, now),
      }));

    return enriched.filter((c) => {
      if (filters?.category && filters.category !== 'all') {
        if (c.category !== filters.category && c.category !== 'both') return false;
      }
      if (filters?.status && filters.status !== 'all') {
        if (c.effective_status !== filters.status && c.status !== filters.status) return false;
      }
      if (filters?.search && filters.search.trim()) {
        const q = filters.search.trim().toLowerCase();
        const hit =
          c.name.toLowerCase().includes(q) ||
          (c.code || '').toLowerCase().includes(q) ||
          (c.internal_description || '').toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }

  public static async createCampaign(
    input: Partial<DiscountCampaign>,
    actor: { adminId: string; email?: string }
  ): Promise<DiscountCampaign> {
    const code = input.code ? this.normalizeCouponCode(input.code) : this.generateCouponCode('IW');

    if (!input.name || !input.name.trim()) {
      throw new Error('Campaign name is required.');
    }
    if (!input.is_automatic && !code) {
      throw new Error('Coupon code is required for manual promotions.');
    }
    if (!['therapy', 'self_help', 'both'].includes(input.category || '')) {
      throw new Error('Valid category (therapy, self_help, or both) is required.');
    }

    // Check duplicate active/live code
    if (code) {
      const existing = await this.getCampaignByCode(code);
      if (existing && !existing.archived_at) {
        const err: any = new Error(`A campaign with code '${code}' already exists.`);
        err.code = 'DUPLICATE_CODE';
        err.status = 409;
        throw err;
      }
    }

    const nowIso = new Date().toISOString();
    const status: CampaignStatus = input.status || 'draft';

    const record: DiscountCampaign = {
      id: crypto.randomUUID(),
      name: input.name.trim(),
      internal_description: input.internal_description || null,
      customer_description: input.customer_description || null,
      code: code || null,
      category: input.category as DiscountCategory,
      status,
      is_automatic: Boolean(input.is_automatic),
      priority:
        input.priority != null && Number.isFinite(Number(input.priority))
          ? Math.round(Number(input.priority))
          : 100,
      discount_type: input.discount_type || 'percentage',
      discount_percentage: Number(input.discount_percentage) || 0,
      discount_amount_paise: Math.max(0, Math.round(Number(input.discount_amount_paise) || 0)),
      max_discount_paise:
        input.max_discount_paise != null && Number(input.max_discount_paise) > 0
          ? Math.round(Number(input.max_discount_paise))
          : null,
      min_order_amount_paise: Math.max(0, Math.round(Number(input.min_order_amount_paise) || 0)),
      currency: 'INR',
      funding_source: input.funding_source || 'PLATFORM_FUNDED',
      apply_to_platform_fee: false, // Mandatory server-side enforcement
      starts_at: input.starts_at || null,
      expires_at: input.expires_at || null,
      timezone: input.timezone || 'Asia/Kolkata',
      duration_hours: input.duration_hours || null,
      max_total_redemptions:
        input.max_total_redemptions != null && Number(input.max_total_redemptions) > 0
          ? Number(input.max_total_redemptions)
          : null,
      max_per_customer:
        input.max_per_customer != null && Number(input.max_per_customer) > 0
          ? Number(input.max_per_customer)
          : null,
      max_per_customer_per_day:
        input.max_per_customer_per_day != null && Number(input.max_per_customer_per_day) > 0
          ? Number(input.max_per_customer_per_day)
          : null,
      max_eligible_sessions_per_customer:
        input.max_eligible_sessions_per_customer != null &&
        Number(input.max_eligible_sessions_per_customer) > 0
          ? Number(input.max_eligible_sessions_per_customer)
          : null,
      customer_eligibility: input.customer_eligibility || 'all',
      allowed_customer_ids: Array.isArray(input.allowed_customer_ids) ? input.allowed_customer_ids : [],
      applicable_session_types: Array.isArray(input.applicable_session_types)
        ? input.applicable_session_types
        : [],
      applicable_product_ids: Array.isArray(input.applicable_product_ids) ? input.applicable_product_ids : [],
      allow_stacking: Boolean(input.allow_stacking),
      allow_stack_with_auto: Boolean(input.allow_stack_with_auto),
      allow_stack_global_and_product: Boolean(input.allow_stack_global_and_product),
      current_redemptions: 0,
      total_discount_granted_paise: 0,
      total_collected_paise: 0,
      total_original_amount_paise: 0,
      created_by: actor.adminId,
      updated_by: actor.adminId,
      archived_at: null,
      created_at: nowIso,
      updated_at: nowIso,
    };

    if (this.useInMemoryStore) {
      this.inMemoryCampaigns.set(record.id, record);
      this.inMemoryAuditLogs.push({
        id: crypto.randomUUID(),
        campaign_id: record.id,
        action: 'created',
        actor_id: actor.adminId,
        actor_email: actor.email || null,
        changes: { name: record.name, code: record.code, status: record.status },
        created_at: nowIso,
      });
      return record;
    }

    const { data, error } = await supabase
      .from('discount_campaigns')
      .insert(record)
      .select('*')
      .single();

    if (error) {
      throw new Error(error.message);
    }

    await this.recordCampaignAudit(record.id, 'created', actor, {
      name: record.name,
      code: record.code,
      category: record.category,
      status: record.status,
    });

    return data as DiscountCampaign;
  }

  public static async updateCampaign(
    id: string,
    updates: Partial<DiscountCampaign>,
    actor: { adminId: string; email?: string }
  ): Promise<DiscountCampaign> {
    const existing = await this.getCampaignById(id);
    if (!existing) {
      const err: any = new Error('Campaign not found.');
      err.status = 404;
      throw err;
    }

    const nextCode = updates.code !== undefined ? this.normalizeCouponCode(updates.code) : existing.code;
    if (nextCode && nextCode !== existing.code) {
      const dup = await this.getCampaignByCode(nextCode);
      if (dup && dup.id !== id && !dup.archived_at) {
        const err: any = new Error(`Code '${nextCode}' is already in use by another active campaign.`);
        err.status = 409;
        throw err;
      }
    }

    const nowIso = new Date().toISOString();
    const patch: any = {
      ...updates,
      code: nextCode || null,
      ...(updates.priority !== undefined
        ? {
            priority: Number.isFinite(Number(updates.priority))
              ? Math.round(Number(updates.priority))
              : 100,
          }
        : {}),
      apply_to_platform_fee: false, // Mandatory ₹99 protection
      updated_by: actor.adminId,
      updated_at: nowIso,
    };
    delete patch.id;
    delete patch.created_at;
    delete patch.created_by;
    delete patch.current_redemptions;
    delete patch.total_discount_granted_paise;
    delete patch.total_collected_paise;
    delete patch.total_original_amount_paise;

    if (this.useInMemoryStore) {
      const merged = { ...existing, ...patch };
      this.inMemoryCampaigns.set(id, merged);
      this.inMemoryAuditLogs.push({
        id: crypto.randomUUID(),
        campaign_id: id,
        action: 'updated',
        actor_id: actor.adminId,
        actor_email: actor.email || null,
        changes: patch,
        created_at: nowIso,
      });
      return merged;
    }

    const { data, error } = await supabase
      .from('discount_campaigns')
      .update(patch)
      .eq('id', id)
      .select('*')
      .single();

    if (error) throw new Error(error.message);

    await this.recordCampaignAudit(id, 'updated', actor, patch);
    return data as DiscountCampaign;
  }

  public static async transitionCampaignStatus(
    id: string,
    action: 'activate' | 'pause' | 'resume' | 'expire' | 'archive',
    actor: { adminId: string; email?: string }
  ): Promise<DiscountCampaign> {
    const existing = await this.getCampaignById(id);
    if (!existing) {
      const err: any = new Error('Campaign not found.');
      err.status = 404;
      throw err;
    }

    const nowIso = new Date().toISOString();
    let nextStatus: CampaignStatus = existing.status;
    let extra: any = {};

    if (action === 'activate' || action === 'resume') {
      nextStatus = existing.starts_at && new Date(existing.starts_at).getTime() > Date.now() ? 'scheduled' : 'active';
    } else if (action === 'pause') {
      nextStatus = 'paused';
    } else if (action === 'expire') {
      nextStatus = 'expired';
      extra.expires_at = nowIso;
    } else if (action === 'archive') {
      nextStatus = 'archived';
      extra.archived_at = nowIso;
    }

    const patch = {
      status: nextStatus,
      ...extra,
      updated_by: actor.adminId,
      updated_at: nowIso,
    };

    if (this.useInMemoryStore) {
      const merged = { ...existing, ...patch };
      this.inMemoryCampaigns.set(id, merged);
      this.inMemoryAuditLogs.push({
        id: crypto.randomUUID(),
        campaign_id: id,
        action,
        actor_id: actor.adminId,
        actor_email: actor.email || null,
        changes: { previous_status: existing.status, new_status: nextStatus },
        created_at: nowIso,
      });
      return merged;
    }

    const { data, error } = await supabase
      .from('discount_campaigns')
      .update(patch)
      .eq('id', id)
      .select('*')
      .single();

    if (error) throw new Error(error.message);

    await this.recordCampaignAudit(id, action, actor, {
      previous_status: existing.status,
      new_status: nextStatus,
    });

    return data as DiscountCampaign;
  }

  public static async getCampaignById(id: string): Promise<DiscountCampaign | null> {
    if (this.useInMemoryStore) {
      return this.inMemoryCampaigns.get(id) || null;
    }
    const { data } = await supabase
      .from('discount_campaigns')
      .select('*')
      .eq('id', id)
      .maybeSingle();
    return (data as DiscountCampaign) || null;
  }

  public static async getCampaignAnalytics(id: string) {
    const campaign = await this.getCampaignById(id);
    if (!campaign) return null;

    let redemptions: any[] = [];
    let auditLogs: any[] = [];

    if (this.useInMemoryStore) {
      redemptions = Array.from(this.inMemoryRedemptions.values()).filter((r) => r.campaign_id === id);
      auditLogs = this.inMemoryAuditLogs.filter((l) => l.campaign_id === id);
    } else {
      const { data: redRows } = await supabase
        .from('discount_redemptions')
        .select(
          'id, coupon_code, category, customer_key, booking_id, order_id, razorpay_order_id, razorpay_payment_id, original_eligible_amount_paise, discount_amount_paise, final_eligible_amount_paise, platform_fee_paise, tax_paise, final_payable_paise, funding_source, promotional_expense_paise, redemption_status, payment_status, reserved_at, redeemed_at, refunded_at'
        )
        .eq('campaign_id', id)
        .order('reserved_at', { ascending: false })
        .limit(200);
      redemptions = redRows || [];

      const { data: logRows } = await supabase
        .from('discount_campaign_audit_logs')
        .select('*')
        .eq('campaign_id', id)
        .order('created_at', { ascending: false })
        .limit(50);
      auditLogs = logRows || [];
    }

    const successful = redemptions.filter((r) => r.redemption_status === 'redeemed');
    const uniqueCustomers = new Set(successful.map((r) => r.customer_key)).size;
    const remaining =
      campaign.max_total_redemptions != null
        ? Math.max(0, campaign.max_total_redemptions - campaign.current_redemptions)
        : null;

    return {
      campaign: {
        ...campaign,
        effective_status: this.resolveEffectiveStatus(campaign),
      },
      summary: {
        successfulRedemptions: campaign.current_redemptions,
        remainingRedemptions: remaining,
        uniqueCustomers,
        totalOriginalAmountPaise: campaign.total_original_amount_paise,
        totalDiscountsGrantedPaise: campaign.total_discount_granted_paise,
        totalCollectedPaise: campaign.total_collected_paise,
        totalPromotionalExpensePaise: successful.reduce(
          (sum, r) => sum + Number(r.promotional_expense_paise || 0),
          0
        ),
      },
      redemptions,
      auditLogs,
    };
  }

  private static async recordCampaignAudit(
    campaignId: string,
    action: string,
    actor: { adminId: string; email?: string },
    changes: Record<string, any>
  ) {
    try {
      await supabase.from('discount_campaign_audit_logs').insert({
        campaign_id: campaignId,
        action,
        actor_id: actor.adminId,
        actor_email: actor.email || null,
        changes,
      });
    } catch {}

    try {
      await AdminAuditService.logAction({
        action: `discount_campaign_${action}`,
        resourceType: 'discount_campaign',
        resourceId: campaignId,
        actorType: 'admin',
        actorId: actor.adminId,
        metadata: { actorEmail: actor.email || null, changes },
      });
    } catch {}
  }
}
