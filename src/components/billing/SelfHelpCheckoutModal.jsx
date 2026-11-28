'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { X, Tag, Sparkles, ShieldCheck, Loader2 } from 'lucide-react';

export default function SelfHelpCheckoutModal({
  isOpen,
  onClose,
  product,
  onSuccess,
}) {
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState(null);
  const [isManualCoupon, setIsManualCoupon] = useState(false);
  const [couponError, setCouponError] = useState(null);
  const [isValidating, setIsValidating] = useState(false);
  const [isPaying, setIsPaying] = useState(false);
  const [error, setError] = useState(null);

  const productId = product?.sku || product?.id;
  const originalPriceInr = product?.price_inr != null ? Math.round(product.price_inr / 100) : 0;

  const discoverAutoDiscount = useCallback(async () => {
    if (!productId || isManualCoupon) return;
    try {
      const res = await fetch('/api/discounts/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'auto',
          category: 'self_help',
          productId,
        }),
      });
      const data = await res.json();
      if (res.ok && data.valid) {
        setAppliedCoupon(data);
        setCouponError(null);
      } else {
        setAppliedCoupon(null);
      }
    } catch {
      // Non-fatal; server re-evaluates on /api/billing/orders
    }
  }, [productId, isManualCoupon]);

  useEffect(() => {
    if (isOpen && productId && !isManualCoupon) {
      discoverAutoDiscount();
    }
  }, [isOpen, productId, isManualCoupon, discoverAutoDiscount]);

  if (!isOpen || !product) return null;

  const discountInr = appliedCoupon?.pricing?.discountInr || 0;
  const finalPayableInr =
    appliedCoupon?.pricing?.finalPayableInr != null
      ? appliedCoupon.pricing.finalPayableInr
      : originalPriceInr;

  const handleApplyCoupon = async () => {
    const trimmed = couponInput.trim().toUpperCase();
    if (!trimmed) {
      setCouponError('Please enter a coupon code.');
      return;
    }
    setIsValidating(true);
    setCouponError(null);
    try {
      const res = await fetch('/api/discounts/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: trimmed,
          category: 'self_help',
          productId,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.valid) {
        setCouponError(data.message || 'Invalid coupon code.');
        return;
      }
      setIsManualCoupon(true);
      setAppliedCoupon(data);
      setCouponInput(data.campaign?.code || trimmed);
    } catch {
      setCouponError('Unable to validate coupon code right now.');
    } finally {
      setIsValidating(false);
    }
  };

  const handleRemoveCoupon = () => {
    setIsManualCoupon(false);
    setAppliedCoupon(null);
    setCouponInput('');
    setCouponError(null);
  };

  const handlePayNow = async () => {
    setIsPaying(true);
    setError(null);
    try {
      const res = await fetch('/api/billing/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          product_id: productId,
          coupon_code: appliedCoupon && !appliedCoupon.isAutomatic ? appliedCoupon.campaign?.code : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error?.message || 'Unable to initialize checkout.');
      }

      if (typeof window !== 'undefined' && !window.Razorpay) {
        await new Promise((resolve, reject) => {
          const s = document.createElement('script');
          s.src = 'https://checkout.razorpay.com/v1/checkout.js';
          s.onload = resolve;
          s.onerror = reject;
          document.body.appendChild(s);
        });
      }

      const rzp = new window.Razorpay({
        key: data.key_id,
        amount: data.product?.pricing?.totalPaise,
        currency: 'INR',
        name: 'Ingress Within',
        description: product.name,
        order_id: data.gateway_order_id,
        handler: async (response) => {
          const verifyRes = await fetch('/api/billing/verify-payment', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
            }),
          });
          const verifyData = await verifyRes.json();
          if (verifyRes.ok && verifyData.success) {
            if (onSuccess) onSuccess(verifyData);
            onClose();
          } else {
            setError(verifyData.error?.message || 'Payment verification failed.');
          }
        },
        theme: { color: '#132A24' },
      });
      rzp.open();
    } catch (e) {
      setError(e?.message || 'Checkout failed.');
    } finally {
      setIsPaying(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#132A24]/40 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white border border-stone-200 rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="font-serif text-lg font-semibold text-[#132A24]">{product.name}</h3>
            <p className="text-xs text-stone-500">Self-Help Module &bull; Instant Access</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-stone-400 hover:text-stone-700 cursor-pointer"
            aria-label="Close checkout"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Pricing Breakdown */}
        <div className="bg-stone-50 border border-stone-200/80 rounded-xl p-4 space-y-2 text-xs">
          <div className="flex justify-between text-stone-600">
            <span>Original Price</span>
            <span>₹{originalPriceInr.toLocaleString('en-IN')}</span>
          </div>
          {discountInr > 0 && (
            <div className="flex justify-between text-emerald-700 font-medium">
              <span className="flex items-center gap-1">
                <Tag className="w-3.5 h-3.5" />
                Discount ({appliedCoupon?.campaign?.name})
              </span>
              <span>−₹{discountInr.toLocaleString('en-IN')}</span>
            </div>
          )}
          <div className="flex justify-between font-semibold text-[#132A24] pt-2 border-t border-stone-200 text-sm">
            <span>Final Payable (Incl. GST)</span>
            <span>₹{finalPayableInr.toLocaleString('en-IN')}</span>
          </div>
        </div>

        {appliedCoupon?.isAutomatic && (
          <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-[11px] text-emerald-800 font-medium">
            <Sparkles className="w-3.5 h-3.5 shrink-0" />
            <span>{appliedCoupon.autoLabel || `Limited-time offer automatically applied — You saved ₹${discountInr.toLocaleString('en-IN')}.`}</span>
          </div>
        )}

        {/* Manual Coupon Input */}
        <div className="space-y-1.5">
          <label className="block text-[11px] font-semibold text-stone-600">Have a coupon code?</label>
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={couponInput}
              onChange={(e) => {
                setCouponInput(e.target.value.toUpperCase());
                if (couponError) setCouponError(null);
              }}
              disabled={Boolean(appliedCoupon && !appliedCoupon.isAutomatic) || isValidating || isPaying}
              placeholder="Enter promo code"
              className="flex-1 px-3 py-2 text-xs uppercase rounded-xl border border-stone-200 bg-white focus:outline-hidden focus:ring-1 focus:ring-emerald-700 disabled:bg-stone-100"
            />
            {appliedCoupon && !appliedCoupon.isAutomatic ? (
              <button
                type="button"
                onClick={handleRemoveCoupon}
                className="px-3 py-2 text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl hover:bg-rose-100 cursor-pointer"
              >
                Remove
              </button>
            ) : (
              <button
                type="button"
                onClick={handleApplyCoupon}
                disabled={isValidating || !couponInput.trim() || isPaying}
                className="px-3 py-2 text-xs font-semibold text-white bg-emerald-800 rounded-xl hover:bg-emerald-900 disabled:opacity-50 cursor-pointer"
              >
                {isValidating ? 'Applying...' : 'Apply'}
              </button>
            )}
          </div>
          {couponError && <p className="text-[11px] text-rose-600 font-medium">{couponError}</p>}
          {appliedCoupon?.betterAlternative && (
            <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-amber-50 border border-amber-200 text-[11px] text-amber-900">
              <span>
                Better automatic offer: save ₹{appliedCoupon.betterAlternative.savingsInr.toLocaleString('en-IN')} with {appliedCoupon.betterAlternative.name}.
              </span>
              <button type="button" onClick={handleRemoveCoupon} className="font-semibold underline cursor-pointer">
                Use Auto Offer
              </button>
            </div>
          )}
        </div>

        {error && <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800">{error}</div>}

        <button
          type="button"
          onClick={handlePayNow}
          disabled={isPaying}
          className="w-full py-2.5 px-4 rounded-xl bg-[#132A24] hover:bg-[#1E3F36] text-white text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
        >
          {isPaying ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
          Pay ₹{finalPayableInr.toLocaleString('en-IN')}
        </button>
      </div>
    </div>
  );
}
