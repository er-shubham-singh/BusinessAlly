"use client";

import React, { useEffect, useState } from "react";
import { CheckCircle2, CreditCard, Sparkles, Tag, X } from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";
import { useUI } from "@/lib/ui-context";
import { useAuth } from "@/lib/auth-context";
import { formatINR } from "@/lib/format";

interface RazorpayResponse {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
  }
}

function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof window === "undefined") return resolve(false);
    if (window.Razorpay) return resolve(true);
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export function BusinessListingPaymentModal({
  open,
  business,
  baseFeeInr = 3000,
  onClose,
  onSuccess,
}: {
  open: boolean;
  business: { _id: string; name: string } | null;
  baseFeeInr?: number;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const { user } = useAuth();
  const { toast } = useUI();
  const [couponInput, setCouponInput] = useState("FREE100");
  const [appliedCoupon, setAppliedCoupon] = useState("");
  const [discountInr, setDiscountInr] = useState(0);
  const [finalAmountInr, setFinalAmountInr] = useState(baseFeeInr);
  const [checking, setChecking] = useState(false);
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setError("");
    setCouponInput("FREE100");
    setAppliedCoupon("");
    setDiscountInr(0);
    setFinalAmountInr(baseFeeInr);
  }, [open, baseFeeInr]);

  if (!open || !business) return null;

  const applyCoupon = async (overrideCode?: string) => {
    const code = (overrideCode ?? couponInput).toUpperCase().trim();
    if (!code) {
      setAppliedCoupon("");
      setDiscountInr(0);
      setFinalAmountInr(baseFeeInr);
      return;
    }
    setError("");
    setChecking(true);
    try {
      const res = await apiFetch<{
        coupon: { code: string; value: number; discountType: string };
        discountInr: number;
        finalAmountInr: number;
      }>("/credits/validate-coupon", {
        method: "POST",
        body: JSON.stringify({ code, amountInr: baseFeeInr, appliesTo: "business_plan" }),
      });
      setCouponInput(res.coupon.code);
      setAppliedCoupon(res.coupon.code);
      setDiscountInr(res.discountInr);
      setFinalAmountInr(res.finalAmountInr);
      toast(`Coupon ${res.coupon.code} applied!`, "success");
    } catch (err) {
      setAppliedCoupon("");
      setDiscountInr(0);
      setFinalAmountInr(baseFeeInr);
      setError((err as ApiError).message || "Invalid coupon code.");
    } finally {
      setChecking(false);
    }
  };

  const completeCheckout = async () => {
    setError("");
    setPaying(true);
    try {
      const orderRes = await apiFetch<{
        free: boolean;
        mock?: boolean;
        keyId?: string;
        orderId?: string;
        amountPaise?: number;
        currency?: string;
        finalAmountInr: number;
        couponCode?: string;
      }>("/credits/create-order", {
        method: "POST",
        body: JSON.stringify({
          amountInr: baseFeeInr,
          purpose: "business_plan",
          referenceId: business._id,
          couponCode: appliedCoupon,
        }),
      });

      // Zero-cost free unlock (e.g., FREE100) -> goes straight to Admin Approval!
      if (orderRes.free || orderRes.finalAmountInr <= 0) {
        const paid = await apiFetch<{ message: string }>("/credits/pay-business-listing", {
          method: "POST",
          body: JSON.stringify({
            businessId: business._id,
            couponCode: appliedCoupon,
          }),
        });
        toast(paid.message || "Listing unlocked free & sent for Admin Approval!", "success");
        onSuccess();
        onClose();
        return;
      }

      // Live Razorpay checkout when keys are configured
      if (!orderRes.mock && orderRes.keyId && orderRes.orderId) {
        const loaded = await loadRazorpayScript();
        if (!loaded || !window.Razorpay) {
          throw new Error("Could not load Razorpay Checkout. Please check your internet connection.");
        }
        const rzp = new window.Razorpay({
          key: orderRes.keyId,
          amount: orderRes.amountPaise,
          currency: orderRes.currency || "INR",
          name: "BusinessAlly",
          description: `Business Listing Fee — ${business.name}`,
          order_id: orderRes.orderId,
          prefill: { name: user?.name || "", email: user?.email || "" },
          theme: { color: "#0a2e24" },
          handler: async (response: RazorpayResponse) => {
            try {
              const paid = await apiFetch<{ message: string }>("/credits/pay-business-listing", {
                method: "POST",
                body: JSON.stringify({
                  businessId: business._id,
                  couponCode: appliedCoupon,
                  razorpayOrderId: response.razorpay_order_id,
                  razorpayPaymentId: response.razorpay_payment_id,
                  razorpaySignature: response.razorpay_signature,
                }),
              });
              toast(paid.message || "Payment confirmed & sent for Admin Approval!", "success");
              onSuccess();
              onClose();
            } catch (err) {
              setError((err as ApiError).message || "Payment verification failed.");
            } finally {
              setPaying(false);
            }
          },
          modal: {
            ondismiss: () => setPaying(false),
          },
        });
        rzp.open();
        return;
      }

      // Fallback dev mock when Razorpay keys are empty
      const paid = await apiFetch<{ message: string }>("/credits/pay-business-listing", {
        method: "POST",
        body: JSON.stringify({
          businessId: business._id,
          couponCode: appliedCoupon,
          razorpayOrderId: orderRes.orderId,
          razorpayPaymentId: `pay_dev_${Date.now()}`,
          razorpaySignature: "dev_mock",
        }),
      });
      toast(paid.message || "Submitted for Admin Approval!", "success");
      onSuccess();
      onClose();
    } catch (err) {
      setError((err as ApiError).message || "Checkout failed.");
      setPaying(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[140] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-[#0f172a]"
      >
        <div className="flex items-start justify-between gap-2 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div>
            <h2 className="text-base font-bold text-[#0a2e24] dark:text-slate-50">Complete Listing Checkout</h2>
            <p className="mt-0.5 text-[11px] text-slate-500">
              For <strong>{business.name}</strong> — goes straight to Admin Approval
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50"
          >
            <X size={15} />
          </button>
        </div>

        <div className="space-y-4 p-5">
          {/* Coupon Box */}
          <div className="rounded-xl border border-[#c8d4b4] bg-[#eef1e8]/60 p-3.5">
            <div className="flex items-center justify-between gap-2">
              <label className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0a2e24]">
                <Tag size={13} /> Have a Coupon Code?
              </label>
              <button
                type="button"
                onClick={() => applyCoupon("FREE100")}
                className="inline-flex items-center gap-1 rounded-full border border-[#1d5744]/30 bg-white px-2.5 py-0.5 text-[10px] font-bold text-[#0a2e24] hover:bg-[#dce4c9]"
              >
                <Sparkles size={10} /> Apply FREE100
              </button>
            </div>
            <div className="mt-2 flex gap-2">
              <input
                value={couponInput}
                onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                placeholder="FREE100"
                className="h-9 flex-1 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold uppercase outline-none focus:border-[#1d5744]"
              />
              <button
                type="button"
                disabled={checking}
                onClick={() => applyCoupon()}
                className="h-9 rounded-lg bg-[#0a2e24] px-3.5 text-xs font-semibold text-white hover:bg-[#124034] disabled:opacity-60"
              >
                {checking ? "..." : "Apply"}
              </button>
            </div>
            {appliedCoupon && (
              <p className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-[#1d5744]">
                <CheckCircle2 size={12} /> {appliedCoupon} applied — saving {formatINR(discountInr)}!
              </p>
            )}
          </div>

          {/* Summary */}
          <div className="space-y-2 rounded-xl border border-slate-200 bg-[#faf8f4] p-4 text-xs dark:border-slate-700 dark:bg-slate-900">
            <div className="flex justify-between text-slate-600 dark:text-slate-400">
              <span>Business Listing Fee</span>
              <span className="font-semibold text-slate-900 dark:text-slate-100">{formatINR(baseFeeInr)}</span>
            </div>
            {discountInr > 0 && (
              <div className="flex justify-between text-[#1d5744]">
                <span>Coupon Discount ({appliedCoupon})</span>
                <span className="font-bold">−{formatINR(discountInr)}</span>
              </div>
            )}
            <div className="flex justify-between border-t border-slate-200 pt-2 text-sm font-bold text-[#0a2e24] dark:border-slate-700 dark:text-slate-50">
              <span>Total Payable</span>
              <span>{finalAmountInr === 0 ? "₹0 (FREE)" : formatINR(finalAmountInr)}</span>
            </div>
          </div>

          {error && <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">{error}</p>}

          <button
            type="button"
            disabled={paying}
            onClick={completeCheckout}
            className="vuronix-gradient-btn inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl text-xs font-semibold text-white disabled:opacity-60"
          >
            {finalAmountInr === 0 ? (
              <>
                <CheckCircle2 size={14} /> {paying ? "Submitting..." : "Unlock Free (₹0) & Submit for Approval"}
              </>
            ) : (
              <>
                <CreditCard size={14} /> {paying ? "Opening Razorpay..." : `Pay ${formatINR(finalAmountInr)} with Razorpay`}
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
