import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedUser } from '../../../../lib/auth-helper';
import { DiscountService } from '../../../../lib/discounts/discountService';
import { SessionBookingService } from '../../../../lib/therapy/sessionBookingService';
import { RelationshipBookingLinkService } from '../../../../lib/therapy/relationshipBookingLinkService';
import { BillingService } from '../../../../lib/billing/billingService';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const {
      code,
      mode,
      category,
      therapistAccountId,
      bookingToken,
      sessionType,
      productId,
      guestPhone,
      guestEmail,
    } = body;

    const isAutoDiscovery = mode === 'auto' || !code || typeof code !== 'string' || !code.trim();
    if (!isAutoDiscovery && typeof code !== 'string') {
      return NextResponse.json(
        { valid: false, message: 'Please enter a coupon code.' },
        { status: 400 }
      );
    }

    if (category !== 'therapy' && category !== 'self_help') {
      return NextResponse.json(
        { valid: false, message: 'Invalid discount category.' },
        { status: 400 }
      );
    }

    const authUser = await getAuthenticatedUser(request);

    if (category === 'therapy') {
      let resolvedTherapistId = therapistAccountId;
      let resolvedUserId = authUser?.userId || null;
      let resolvedRelationshipId: string | null = null;
      let resolvedPhone = guestPhone || null;
      let resolvedEmail = guestEmail || null;

      if (bookingToken && typeof bookingToken === 'string') {
        const resolved = await RelationshipBookingLinkService.resolveBookingLinkByToken(bookingToken.trim());
        if (!resolved.valid || !resolved.relationshipId || !resolved.therapistAccountId) {
          return NextResponse.json(
            { valid: false, message: 'Invalid or expired booking link.' },
            { status: 404 }
          );
        }
        resolvedTherapistId = resolved.therapistAccountId;
        resolvedRelationshipId = resolved.relationshipId;
        resolvedUserId = resolvedUserId || resolved.userId || null;
        resolvedPhone = resolvedPhone || (resolved as any).clientPhone || null;
        resolvedEmail = resolvedEmail || (resolved as any).clientEmail || null;
      }

      if (!resolvedTherapistId) {
        return NextResponse.json(
          { valid: false, message: 'Therapist selection is required to calculate discount.' },
          { status: 400 }
        );
      }

      const authPricing = await SessionBookingService.getAuthoritativePricing(resolvedTherapistId);

      const validation = await DiscountService.resolveCheckoutDiscount({
        category: 'therapy',
        code: isAutoDiscovery ? undefined : code,
        eligibleAmountPaise: authPricing.therapyFeePaise,
        userId: resolvedUserId,
        guestPhone: resolvedPhone,
        guestEmail: resolvedEmail,
        relationshipId: resolvedRelationshipId,
        sessionType: sessionType || 'video',
        isTherapyGstExempt: authPricing.isTherapyGstExempt,
        therapyGstRate: authPricing.therapyGstRate,
      });

      if (!validation.valid || !validation.campaign) {
        return NextResponse.json({
          valid: false,
          isAutomatic: false,
          reasonCode: validation.reasonCode,
          message: validation.message,
        });
      }

      return NextResponse.json({
        valid: true,
        isAutomatic: validation.isAutomatic,
        manualPreserved: validation.manualPreserved,
        autoLabel: validation.autoLabel || null,
        betterAlternative: validation.betterAlternative || null,
        message: validation.message,
        remainingCustomerUses: validation.remainingCustomerUses,
        campaign: {
          id: validation.campaign.id,
          name: validation.campaign.name,
          code: validation.campaign.code,
          isAutomatic: validation.campaign.is_automatic,
          discountType: validation.campaign.discount_type,
          discountPercentage: validation.campaign.discount_percentage,
          discountAmountPaise: validation.campaign.discount_amount_paise,
          customerDescription: validation.campaign.customer_description,
        },
        pricing: validation.therapyBreakdown,
      });
    }

    // Self-help validation
    if (!productId) {
      return NextResponse.json(
        { valid: false, message: 'Product ID is required.' },
        { status: 400 }
      );
    }

    const product = await BillingService.getProductById(productId);
    const validation = await DiscountService.resolveCheckoutDiscount({
      category: 'self_help',
      code: isAutoDiscovery ? undefined : code,
      eligibleAmountPaise: product.price_inr,
      userId: authUser?.userId || null,
      productId: product.sku || product.id,
      selfHelpGstRate: product.gst_rate,
      selfHelpGstInclusive: true,
    });

    if (!validation.valid || !validation.campaign) {
      return NextResponse.json({
        valid: false,
        isAutomatic: false,
        reasonCode: validation.reasonCode,
        message: validation.message,
      });
    }

    return NextResponse.json({
      valid: true,
      isAutomatic: validation.isAutomatic,
      manualPreserved: validation.manualPreserved,
      autoLabel: validation.autoLabel || null,
      betterAlternative: validation.betterAlternative || null,
      message: validation.message,
      remainingCustomerUses: validation.remainingCustomerUses,
      campaign: {
        id: validation.campaign.id,
        name: validation.campaign.name,
        code: validation.campaign.code,
        isAutomatic: validation.campaign.is_automatic,
        discountType: validation.campaign.discount_type,
        discountPercentage: validation.campaign.discount_percentage,
        discountAmountPaise: validation.campaign.discount_amount_paise,
        customerDescription: validation.campaign.customer_description,
      },
      pricing: validation.selfHelpBreakdown,
    });
  } catch (err: any) {
    return NextResponse.json(
      { valid: false, message: err.message || 'Unable to validate coupon code.' },
      { status: 500 }
    );
  }
}
