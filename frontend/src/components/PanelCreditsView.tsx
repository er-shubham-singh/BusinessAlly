"use client";

import React, { useEffect, useState } from "react";
import { AlertTriangle, ArrowUpRight, Check, Coins, Layers, ShieldCheck, Sparkles, Tag, Zap } from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";
import { formatINR, formatDateIN } from "@/lib/format";
import { useAuth } from "@/lib/auth-context";
import { useUI } from "@/lib/ui-context";
import { BrandLoader } from "./SharedBits";

const LOW_CREDIT_THRESHOLD = 20;

interface RazorpayResponse {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

interface RazorpayInstance {
  open: () => void;
  on?: (event: string, cb: (resp: { error?: { description?: string } }) => void) => void;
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

interface Pack {
  id: string;
  name: string;
  amountInr: number;
  projectSlots: number;
  credits: number;
  badge: string;
  features: string[];
}

interface Tx {
  _id: string;
  type: string;
  amount: number;
  balanceAfter: number;
  reason: string;
  createdAt: string;
}

interface PlanSummary {
  activePlanName: string;
  totalSlots: number;
  purchasedSlotsTotal?: number;
  listedCount: number;
  remainingSlots: number;
  credits: number;
}

interface PurchasedPlan {
  packId: string;
  name: string;
  amountInr: number;
  projectSlots: number;
  credits: number;
  couponCode?: string;
  purchasedAt: string;
}

export function PanelCreditsView() {
  const { user, updateCredits } = useAuth();
  const { toast } = useUI();

  const [packs, setPacks] = useState<Pack[]>([]);
  const [credits, setCredits] = useState(0);
  const [slots, setSlots] = useState(0);
  const [planSummary, setPlanSummary] = useState<PlanSummary | null>(null);
  const [purchasedPlans, setPurchasedPlans] = useState<PurchasedPlan[]>([]);
  const [txs, setTxs] = useState<Tx[]>([]);
  const [coupon, setCoupon] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<{ code: string; discountType: string; value: number } | null>(null);
  const [checkingCoupon, setCheckingCoupon] = useState(false);
  const [busyId, setBusyId] = useState("");
  const [loading, setLoading] = useState(true);

  const load = async () => {
    try {
      const [pData, hData] = await Promise.all([
        apiFetch<{
          packs: Pack[];
          credits: number;
          projectSlots: number;
          planSummary?: PlanSummary;
          purchasedPlans?: PurchasedPlan[];
        }>("/credits/packs"),
        apiFetch<{ transactions: Tx[] }>("/credits/history"),
      ]);
      setPacks(pData.packs || []);
      setCredits(pData.credits || 0);
      setSlots(pData.projectSlots || 0);
      if (pData.planSummary) setPlanSummary(pData.planSummary);
      setPurchasedPlans(pData.purchasedPlans || []);
      setTxs(hData.transactions || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const calcPackFinal = (amountInr: number) => {
    if (!appliedCoupon) return amountInr;
    const disc =
      appliedCoupon.discountType === "percent"
        ? Math.round((amountInr * appliedCoupon.value) / 100)
        : Math.min(amountInr, appliedCoupon.value);
    return Math.max(0, amountInr - disc);
  };

  const applyCoupon = async () => {
    const code = coupon.trim().toUpperCase();
    if (!code) {
      setAppliedCoupon(null);
      return;
    }
    setCheckingCoupon(true);
    try {
      const refPack = packs[0];
      const res = await apiFetch<{
        coupon: { code: string; discountType: string; value: number };
      }>("/credits/validate-coupon", {
        method: "POST",
        body: JSON.stringify({
          code,
          amountInr: refPack?.amountInr || 3000,
          appliesTo: user?.role === "business" ? "business_plan" : "credit_pack",
        }),
      });
      setAppliedCoupon(res.coupon);
      setCoupon(res.coupon.code);
      toast(`Coupon ${res.coupon.code} applied!`, "success");
    } catch (err) {
      setAppliedCoupon(null);
      toast((err as ApiError).message || "Invalid coupon code.", "error");
    } finally {
      setCheckingCoupon(false);
    }
  };

  const finalizeCheckout = async (pack: Pack, paymentFields?: RazorpayResponse) => {
    const res = await apiFetch<{
      credits: number;
      projectSlots: number;
      planSummary?: PlanSummary;
      purchasedPlans?: PurchasedPlan[];
      message: string;
    }>("/credits/checkout", {
      method: "POST",
      body: JSON.stringify({
        packId: pack.id,
        couponCode: appliedCoupon?.code || "",
        razorpayOrderId: paymentFields?.razorpay_order_id || "",
        razorpayPaymentId: paymentFields?.razorpay_payment_id || "",
        razorpaySignature: paymentFields?.razorpay_signature || "",
      }),
    });
    setCredits(res.credits);
    setSlots(res.projectSlots);
    if (res.planSummary) setPlanSummary(res.planSummary);
    if (res.purchasedPlans) setPurchasedPlans(res.purchasedPlans);
    updateCredits(res.credits, res.projectSlots);
    toast(res.message, "success", { title: `Package Activated: ${pack.name}`, duration: 6000 });
    await load();
  };

  const buyPack = async (pack: Pack) => {
    setBusyId(pack.id);
    try {
      const purpose = pack.projectSlots > 0 ? "business_plan" : "credit_pack";
      const orderRes = await apiFetch<{
        free?: boolean;
        mock?: boolean;
        keyId?: string;
        orderId?: string;
        amountPaise?: number;
        currency?: string;
        finalAmountInr?: number;
      }>("/credits/create-order", {
        method: "POST",
        body: JSON.stringify({
          amountInr: pack.amountInr,
          purpose,
          referenceId: pack.id,
          couponCode: appliedCoupon?.code || "",
        }),
      });

      // Only skip Razorpay when a verified 100% coupon makes the order FREE
      if (orderRes.free) {
        await finalizeCheckout(pack);
        setBusyId("");
        return;
      }

      if (!orderRes.keyId || !orderRes.orderId) {
        toast("Razorpay payment gateway is not configured on the server.", "error");
        setBusyId("");
        return;
      }

      const loaded = await loadRazorpayScript();
      if (!loaded || !window.Razorpay) {
        toast("Unable to load Razorpay Checkout. Check your internet connection.", "error");
        setBusyId("");
        return;
      }

      const RzpCtor = window.Razorpay as unknown as new (opts: Record<string, unknown>) => RazorpayInstance;
      const rzp = new RzpCtor({
        key: orderRes.keyId,
        amount: orderRes.amountPaise,
        currency: orderRes.currency || "INR",
        name: "PairWork",
        description: `${pack.name} (${pack.credits.toLocaleString("en-IN")} credits${pack.projectSlots ? ` + ${pack.projectSlots} slot${pack.projectSlots > 1 ? "s" : ""}` : ""})`,
        order_id: orderRes.orderId,
        prefill: {
          name: user?.name || "",
          email: user?.email || "",
          contact: user?.phone || "",
        },
        theme: { color: "#0a2e24" },
        handler: async (response: RazorpayResponse) => {
          try {
            await finalizeCheckout(pack, response);
          } catch (err) {
            toast((err as ApiError).message || "Payment verification failed.", "error");
          } finally {
            setBusyId("");
          }
        },
        modal: {
          ondismiss: () => {
            setBusyId("");
          },
        },
      });
      rzp.on?.("payment.failed", (resp: { error?: { description?: string } }) => {
        toast(resp?.error?.description || "Payment failed or cancelled.", "error");
        setBusyId("");
      });
      rzp.open();
    } catch (err) {
      toast((err as ApiError).message || "Checkout failed.", "error");
      setBusyId("");
    }
  };

  if (loading) return <BrandLoader />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-[#0a2e24] dark:text-slate-50">
            {user?.role === "business" ? "Packages & Credits" : "Credits & Plans"}
          </h1>
          <p className="text-xs text-slate-500">
            One-time tiered contact unlock: Top Tier (10 cr) · Mid Tier (5 cr) · Entry Tier (2 cr). Follow-ups are free.
          </p>
        </div>
        <div className="flex items-center gap-3 rounded-xl border border-[#d7dec9] bg-[#eef3e8] px-4 py-2 text-xs font-bold text-[#0a2e24] dark:border-slate-700 dark:bg-slate-900 dark:text-emerald-300">
          <Coins className="h-4 w-4" />
          <span>{credits.toLocaleString("en-IN")} Credits</span>
          {slots > 0 && <span className="border-l border-[#0a2e24]/20 pl-3">{slots} Slots Left</span>}
        </div>
      </div>

      {/* Active Package & Listing Quota Summary */}
      {(planSummary?.activePlanName || purchasedPlans.length > 0 || user?.role === "business") && (
        <div className="ba-card space-y-3 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Your Active Package</p>
              <h2 className="text-base font-bold text-[#0a2e24] dark:text-white">
                {planSummary?.activePlanName || "No package purchased yet"}
              </h2>
            </div>
            <span className="rounded-full bg-[#eef3e8] px-3 py-1 text-[11px] font-bold text-[#0a2e24]">
              Upgrades stack onto current balance
            </span>
          </div>
          {user?.role === "business" && (
            <>
              <div className="grid grid-cols-3 gap-3 text-xs">
                <div className="rounded-xl bg-[#faf8f4] p-3 dark:bg-slate-900">
                  <p className="text-[10px] text-slate-500">Total Slots</p>
                  <p className="mt-0.5 text-lg font-bold text-[#0a2e24] dark:text-white">{planSummary?.totalSlots ?? slots}</p>
                </div>
                <div className="rounded-xl bg-[#faf8f4] p-3 dark:bg-slate-900">
                  <p className="text-[10px] text-slate-500">Businesses Listed</p>
                  <p className="mt-0.5 text-lg font-bold text-[#1d5744] dark:text-[#9ee0b5]">{planSummary?.listedCount ?? 0}</p>
                </div>
                <div className="rounded-xl bg-[#faf8f4] p-3 dark:bg-slate-900">
                  <p className="text-[10px] text-slate-500">Remaining Slots</p>
                  <p className="mt-0.5 text-lg font-bold text-amber-700 dark:text-amber-400">{planSummary?.remainingSlots ?? slots}</p>
                </div>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                <div
                  className="h-full rounded-full bg-[#1d5744] transition-all"
                  style={{
                    width: `${
                      (planSummary?.totalSlots || 0) > 0
                        ? Math.min(100, Math.round(((planSummary?.listedCount || 0) / (planSummary?.totalSlots || 1)) * 100))
                        : 0
                    }%`,
                  }}
                />
              </div>
            </>
          )}
          {purchasedPlans.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-1 text-[10px]">
              {purchasedPlans.slice(-6).reverse().map((pp, idx) => (
                <span key={`${pp.packId}-${idx}`} className="rounded-full border border-[#c8d4b4] bg-[#eef3e8] px-2.5 py-0.5 font-semibold text-[#0a2e24]">
                  {pp.name} (+{pp.credits} cr{pp.projectSlots ? `, +${pp.projectSlots} slot${pp.projectSlots > 1 ? "s" : ""}` : ""})
                </span>
              ))}
              {(() => {
                const purchasedTotal =
                  planSummary?.purchasedSlotsTotal ??
                  purchasedPlans.reduce((sum, p) => sum + Number(p.projectSlots || 0), 0);
                const extraSlots = (planSummary?.remainingSlots ?? slots) - purchasedTotal;
                if (extraSlots <= 0) return null;
                return (
                  <span className="rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 font-semibold text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                    Prior / Bonus (+{extraSlots} slot{extraSlots > 1 ? "s" : ""})
                  </span>
                );
              })()}
            </div>
          )}
        </div>
      )}

      {/* Low Credit Alert Banner */}
      {credits <= LOW_CREDIT_THRESHOLD && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-950 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
            <div>
              <p className="font-bold">Your credit balance is low ({credits} credits remaining)</p>
              <p className="text-[11px] text-amber-800 dark:text-amber-300/90">
                Renew your credits now to avoid interruptions when contacting businesses, founders, or advisors.
              </p>
            </div>
          </div>
          <span className="rounded-full bg-amber-200/70 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-amber-900 dark:bg-amber-900/60 dark:text-amber-200">
            Renew Required
          </span>
        </div>
      )}

      {/* Free Join Bonus Callout for Consultants */}
      {user?.role === "consultant" && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#c8d4b4] bg-[#eef3e8] px-4 py-3 text-xs text-[#0a2e24] dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">
          <div>
            <p className="font-bold">Consultant Free Join Plan — 100 Credits Included</p>
            <p className="text-[11px] opacity-85">
              Every new consultant starts with <strong>100 free credits</strong> to unlock business/founder details &amp; start one-time chats. Upgrade to ₹3k, ₹7k, or ₹10k packs for more credits and higher profit.
            </p>
          </div>
          <span className="rounded-full bg-[#0a2e24] px-3 py-1 text-[10px] font-bold text-[#dce4c9]">
            FREE · 100 CR
          </span>
        </div>
      )}

      {/* Coupon Bar with Apply Preview */}
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white p-3 text-xs dark:border-slate-800 dark:bg-slate-900">
        <Tag className="h-4 w-4 text-[#1d5744]" />
        <input
          value={coupon}
          onChange={(e) => {
            setCoupon(e.target.value.toUpperCase());
            if (appliedCoupon) setAppliedCoupon(null);
          }}
          placeholder="Have a coupon code? (e.g. FREE100, ALLY100)"
          className="h-9 flex-1 rounded-lg border border-slate-200 bg-white px-3 uppercase dark:border-slate-700 dark:bg-slate-950"
        />
        <button
          type="button"
          disabled={checkingCoupon}
          onClick={applyCoupon}
          className="h-9 rounded-lg border border-[#0a2e24] px-4 font-semibold text-[#0a2e24] hover:bg-[#eef1e8] disabled:opacity-50 dark:border-emerald-500 dark:text-emerald-300"
        >
          {checkingCoupon ? "Checking..." : "Apply"}
        </button>
        {appliedCoupon && (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-[#124034]">
            <Check className="h-3.5 w-3.5" /> {appliedCoupon.code} applied ({appliedCoupon.discountType === "percent" ? `${appliedCoupon.value}% off` : `₹${appliedCoupon.value} off`})
          </span>
        )}
      </div>

      {/* Packs — Job Card Compact Design */}
      <div className="grid gap-4 md:grid-cols-3">
        {packs.map((pack) => {
          const finalPrice = calcPackFinal(pack.amountInr);
          const isPopular = pack.badge === "Most Popular";
          const isBestValue = pack.badge === "Best Value";
          return (
            <article
              key={pack.id}
              className={`group relative flex h-full w-full min-w-0 max-w-full flex-col justify-between overflow-hidden rounded-2xl border bg-white p-4 shadow-[0_2px_10px_-4px_rgba(10,46,36,0.08)] transition duration-200 hover:-translate-y-0.5 hover:border-[#1d5744]/50 hover:shadow-[0_12px_28px_-12px_rgba(10,46,36,0.18)] sm:p-5 dark:bg-[#0e1f19] ${
                isPopular
                  ? "border-[#0a2e24]/60 ring-1 ring-[#0a2e24]/15 dark:border-emerald-500"
                  : "border-slate-200/90 dark:border-slate-800"
              }`}
            >
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -right-12 -top-12 h-36 w-36 rounded-full bg-gradient-to-br from-[#f0f3ee] via-[#f5f7f3]/70 to-transparent dark:from-emerald-900/20 dark:via-transparent"
              />

              <div className="relative flex flex-1 flex-col">
                {/* Top Row: Wordmark + Badge Pill */}
                <div className="flex items-center justify-between gap-2">
                  <span className="shrink-0 text-[13px] font-bold tracking-tight text-[#0a2e24] dark:text-[#dce4c9]">
                    PairWork
                  </span>
                  <span
                    className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-bold ${
                      isPopular
                        ? "border-amber-200 bg-amber-50 text-amber-800"
                        : isBestValue
                          ? "border-[#cdebe5] bg-[#eaf8f5] text-[#0e6b5e]"
                          : "border-[#d6e8d2] bg-[#edf6ea] text-[#155a36]"
                    }`}
                  >
                    {isPopular && <Sparkles size={10} className="shrink-0" />}
                    {pack.badge || "Starter"}
                  </span>
                </div>

                {/* Plan Title */}
                <h2 className="mt-3.5 text-[1.15rem] font-bold leading-snug tracking-tight text-slate-950 dark:text-white">
                  {pack.name}
                </h2>

                {/* Price */}
                <div className="mt-1.5 flex items-baseline gap-2">
                  <p className="text-3xl font-extrabold tracking-tight text-[#0a2e24] tabular-nums dark:text-emerald-300">
                    {finalPrice === 0 ? "FREE" : formatINR(finalPrice)}
                  </p>
                  {appliedCoupon && finalPrice < pack.amountInr && (
                    <span className="text-xs text-slate-400 line-through">{formatINR(pack.amountInr)}</span>
                  )}
                </div>

                {/* Single-row Attribute Chips (matching JobCardCompact) */}
                <div className="mt-3.5 flex flex-nowrap items-center gap-1.5 overflow-hidden">
                  {pack.projectSlots > 0 && (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#d9ebd4] bg-[#eef6ea] px-2.5 py-1 text-[11px] font-semibold text-[#155a36]">
                      <Layers size={11} className="shrink-0" />
                      {pack.projectSlots} Slot{pack.projectSlots > 1 ? "s" : ""}
                    </span>
                  )}
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#cdebe5] bg-[#eaf8f5] px-2.5 py-1 text-[11px] font-semibold text-[#0e6b5e]">
                    <Zap size={11} className="shrink-0" />
                    {pack.credits.toLocaleString("en-IN")} Credits
                  </span>
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#f5e3be] bg-[#fdf4df] px-2.5 py-1 text-[11px] font-semibold text-[#9a630d]">
                    Stacks
                  </span>
                </div>

                {/* Feature List */}
                <ul className="mt-4 flex-1 space-y-2 border-t border-slate-100 pt-4 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-300">
                  {pack.features.map((f) => (
                    <li key={f} className="flex items-start gap-2">
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#1d7a47] dark:text-emerald-400" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Footer Action */}
              <div className="relative mt-5 border-t border-slate-100 pt-4 dark:border-slate-800">
                <button
                  type="button"
                  disabled={busyId === pack.id}
                  onClick={() => buyPack(pack)}
                  className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-[#0a2e24] px-4 text-[13px] font-semibold text-white transition hover:bg-[#124536] disabled:opacity-60"
                >
                  <span>
                    {busyId === pack.id
                      ? "Opening Razorpay..."
                      : finalPrice === 0
                        ? `Activate Free (${appliedCoupon?.code})`
                        : `Pay ${formatINR(finalPrice)}`}
                  </span>
                  <ArrowUpRight size={15} className="shrink-0" />
                </button>
                <p className="mt-2 flex items-center justify-center gap-1 text-[10px] text-slate-400">
                  <ShieldCheck className="h-3 w-3 text-[#1d5744]" /> Secured by Razorpay Checkout
                </p>
              </div>
            </article>
          );
        })}
      </div>

      {/* Ledger */}
      <div className="ba-card overflow-hidden">
        <div className="border-b border-slate-200 px-5 py-3 text-xs font-bold text-[#0a2e24] dark:border-slate-800 dark:text-slate-100">
          Credit Transaction Ledger
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#faf8f4] text-[11px] text-slate-500 dark:bg-slate-900">
              <tr>
                <th className="px-5 py-2.5">Date</th>
                <th className="px-5 py-2.5">Description</th>
                <th className="px-5 py-2.5">Type</th>
                <th className="px-5 py-2.5 text-right">Amount</th>
                <th className="px-5 py-2.5 text-right">Balance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {txs.map((t) => (
                <tr key={t._id}>
                  <td className="px-5 py-2.5 text-slate-500">{formatDateIN(t.createdAt)}</td>
                  <td className="px-5 py-2.5 font-medium text-slate-800 dark:text-slate-200">{t.reason}</td>
                  <td className="px-5 py-2.5 capitalize">{t.type}</td>
                  <td className={`px-5 py-2.5 text-right font-bold ${t.amount >= 0 ? "text-[#1d5744]" : "text-red-600"}`}>
                    {t.amount >= 0 ? `+${t.amount}` : t.amount}
                  </td>
                  <td className="px-5 py-2.5 text-right font-semibold">{t.balanceAfter}</td>
                </tr>
              ))}
              {txs.length === 0 && (
                <tr><td colSpan={5} className="px-5 py-6 text-center text-slate-400">No credit transactions yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
