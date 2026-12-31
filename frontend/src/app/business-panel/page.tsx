"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { LayoutDashboard, PlusCircle, HandCoins, Coins, MessageSquare, Building2 } from "lucide-react";
import { PanelAccessGate, PanelShell } from "@/components/PanelShell";
import { BUSINESS_NAV } from "@/lib/panel-nav";
import { apiFetch } from "@/lib/api";
import { formatCompactINR } from "@/lib/format";
import { useAuth } from "@/lib/auth-context";
import { useUI } from "@/lib/ui-context";
import { BusinessListingPaymentModal } from "@/components/BusinessListingPaymentModal";
import { DeleteAccountCard } from "@/components/DeleteAccountCard";

interface Biz {
  _id: string;
  name: string;
  slug: string;
  industry: string;
  lifecycleStage: string;
  fundingRound: string;
  valuationInr: number;
  status: string;
  paymentStatus?: "unpaid" | "paid" | "free_coupon";
  listingFeeInr?: number;
  listingCouponCode?: string;
  reviewStatus?: string;
  flaggedFields?: string[];
  hasPendingEdit: boolean;
  adminComment: string;
  viewCount: number;
}

interface PlanSummary {
  activePlanName: string;
  totalSlots: number;
  listedCount: number;
  remainingSlots: number;
  credits: number;
  purchasedPlans?: { name: string; projectSlots: number; credits: number }[];
}

function Inner() {
  const { user } = useAuth();
  const { refreshCounts } = useUI();
  const [items, setItems] = useState<Biz[]>([]);
  const [planSummary, setPlanSummary] = useState<PlanSummary | null>(null);
  const [payTarget, setPayTarget] = useState<Biz | null>(null);

  const load = () => {
    apiFetch<{ items: Biz[]; planSummary?: PlanSummary }>("/businesses/mine")
      .then((d) => {
        setItems(d.items || []);
        if (d.planSummary) setPlanSummary(d.planSummary);
      })
      .catch(() => {});
  };

  useEffect(() => {
    load();
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#0a2e24] dark:text-slate-50">Business / Startup Console</h1>
          <p className="text-xs text-slate-500">
            Profile completion: <strong>{user?.profileCompletion || 40}%</strong> · Available slots: <strong>{user?.projectSlots || 0}</strong>
          </p>
        </div>
        <Link href="/business-panel/projects/new" className="ba-btn-primary inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold">
          <PlusCircle className="h-4 w-4" /> Add New Business
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div className="ba-card p-4">
          <p className="text-[11px] text-slate-500">Active Package</p>
          <p className="mt-1 truncate text-lg font-bold text-[#0a2e24] dark:text-slate-50">
            {planSummary?.activePlanName || "No Package Yet"}
          </p>
        </div>
        <div className="ba-card p-4">
          <p className="text-[11px] text-slate-500">Businesses Listed</p>
          <p className="mt-1 text-2xl font-bold text-[#0a2e24] dark:text-slate-50">
            {planSummary?.listedCount ?? items.length}
            <span className="ml-1 text-xs font-medium text-slate-400">/ {planSummary?.totalSlots ?? user?.projectSlots ?? 0}</span>
          </p>
        </div>
        <div className="ba-card p-4">
          <p className="text-[11px] text-slate-500">Remaining Slots</p>
          <p className="mt-1 text-2xl font-bold text-[#1d5744] dark:text-emerald-400">
            {planSummary?.remainingSlots ?? Math.max(0, (user?.projectSlots || 0) - items.length)}
          </p>
        </div>
        <div className="ba-card p-4">
          <p className="text-[11px] text-slate-500">Outreach Credits</p>
          <p className="mt-1 text-2xl font-bold text-[#0a2e24] dark:text-slate-50">
            {planSummary?.credits ?? user?.credits ?? 0}
          </p>
        </div>
      </div>

      {/* 3 Business Listing Packages */}
      <div className="ba-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-[#0a2e24] dark:text-white">Business Listing Packages</h2>
            <p className="text-[11px] text-slate-500">Choose a package to list more verified businesses, products &amp; services and unlock higher reach.</p>
          </div>
          <Link href="/business-panel/credits" className="ba-btn-primary inline-flex h-8 items-center rounded-lg px-3.5 text-[11px] font-semibold">
            Upgrade Package →
          </Link>
        </div>
        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          {[
            { name: "Basic Plan", price: "₹3,000", slots: "1 Slot", cr: "500 Credits", badge: "Starter", note: "Catalog listing + Verified business badge included." },
            { name: "Growth Plan", price: "₹7,000", slots: "3 Slots", cr: "1,500 Credits", badge: "Most Popular", note: "Priority directory reach & higher partner visibility.", featured: true },
            { name: "Enterprise Plan", price: "₹10,000", slots: "10 Slots", cr: "3,000 Credits", badge: "Best Value", note: "Homepage featured placement & maximum outreach credits." },
          ].map((pkg) => (
            <Link
              key={pkg.name}
              href="/business-panel/credits"
              className={`group relative flex h-full w-full min-w-0 flex-col justify-between overflow-hidden rounded-2xl border bg-white p-4 shadow-[0_2px_10px_-4px_rgba(10,46,36,0.08)] transition duration-200 hover:-translate-y-0.5 hover:border-[#1d5744]/50 hover:shadow-[0_12px_28px_-12px_rgba(10,46,36,0.18)] sm:p-5 dark:bg-[#0e1f19] ${
                pkg.featured ? "border-[#0a2e24]/60 ring-1 ring-[#0a2e24]/15 dark:border-emerald-500" : "border-slate-200/90 dark:border-slate-800"
              }`}
            >
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -right-12 -top-12 h-32 w-32 rounded-full bg-gradient-to-br from-[#f0f3ee] via-[#f5f7f3]/70 to-transparent dark:from-emerald-900/20 dark:via-transparent"
              />
              <div className="relative">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[12px] font-bold tracking-tight text-[#0a2e24] dark:text-[#dce4c9]">PairWork</span>
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${
                      pkg.featured
                        ? "border-amber-200 bg-amber-50 text-amber-800"
                        : pkg.badge === "Best Value"
                          ? "border-[#cdebe5] bg-[#eaf8f5] text-[#0e6b5e]"
                          : "border-[#d6e8d2] bg-[#edf6ea] text-[#155a36]"
                    }`}
                  >
                    {pkg.badge}
                  </span>
                </div>
                <p className="mt-3 text-[1.05rem] font-bold text-slate-950 dark:text-white">{pkg.name}</p>
                <p className="mt-1 text-2xl font-extrabold text-[#0a2e24] tabular-nums dark:text-emerald-300">{pkg.price}</p>
                <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-slate-500">{pkg.note}</p>
                <div className="mt-3 flex flex-nowrap items-center gap-1.5 overflow-hidden">
                  <span className="shrink-0 rounded-full border border-[#d9ebd4] bg-[#eef6ea] px-2.5 py-0.5 text-[10px] font-semibold text-[#155a36]">
                    {pkg.slots}
                  </span>
                  <span className="shrink-0 rounded-full border border-[#cdebe5] bg-[#eaf8f5] px-2.5 py-0.5 text-[10px] font-semibold text-[#0e6b5e]">
                    {pkg.cr}
                  </span>
                </div>
              </div>
              <div className="relative mt-4 border-t border-slate-100 pt-3 dark:border-slate-800">
                <span className="inline-flex h-9 w-full items-center justify-center rounded-xl bg-[#0a2e24] text-xs font-semibold text-white transition group-hover:bg-[#124536]">
                  Choose Plan →
                </span>
              </div>
            </Link>
          ))}
        </div>
      </div>

      {items.length === 0 ? (
        <div className="ba-card p-10 text-center text-xs text-slate-500">
          <Building2 className="mx-auto h-8 w-8 text-slate-400" />
          <p className="mt-2 font-semibold">No businesses submitted yet</p>
          <Link href="/business-panel/projects/new" className="ba-btn-primary mt-4 inline-block rounded-lg px-4 py-2 font-semibold">
            Submit Your First Venture
          </Link>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {items.map((b) => (
            <div key={b._id} className="ba-card p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-[#0a2e24] dark:text-slate-50">{b.name}</h2>
                  <p className="text-xs text-slate-500">{b.industry} · {b.lifecycleStage} · {b.fundingRound}</p>
                </div>
                <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                  b.status === "approved"
                    ? "bg-[#eef3e8] text-[#0a2e24] dark:bg-emerald-950 dark:text-emerald-300"
                    : b.status === "pending"
                    ? "bg-amber-50 text-amber-800 dark:bg-amber-950 dark:text-amber-300"
                    : "bg-red-50 text-red-700"
                }`}>
                  {b.hasPendingEdit ? "Edit in Review" : b.status}
                </span>
              </div>
              <div className="mt-3 flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
                <span>Valuation: {formatCompactINR(b.valuationInr)}</span>
                <span>{b.viewCount || 0} views</span>
              </div>
              {b.adminComment && (
                <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-[11px] text-amber-900">
                  <p className="font-bold">Admin Feedback — {b.reviewStatus === "needs_changes" ? "Action Needed" : "Note"}:</p>
                  <p className="mt-0.5 leading-relaxed">{b.adminComment}</p>
                  {b.flaggedFields && b.flaggedFields.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1">
                      {b.flaggedFields.map((f) => (
                        <span key={f} className="rounded-full border border-red-300 bg-white px-2 py-0.5 text-[10px] font-semibold text-red-700">
                          {f}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )}
              <div className="mt-3 flex flex-wrap gap-2">
                {b.paymentStatus === "unpaid" && b.status === "draft" && (
                  <button
                    type="button"
                    onClick={() => setPayTarget(b)}
                    className="vuronix-gradient-btn rounded-lg px-3 py-1.5 text-[11px] font-semibold text-white"
                  >
                    Pay / Apply FREE100
                  </button>
                )}
                <Link
                  href={`/submit-startup?edit=${b._id}`}
                  className="rounded-lg border border-[#1d5744]/30 bg-[#eef1e8] px-3 py-1.5 text-[11px] font-semibold text-[#0a2e24] hover:bg-[#dce4c9]"
                >
                  Edit Details
                </Link>
                <Link href={`/businesses/${b.slug}`} className="rounded-lg border border-slate-200 px-3 py-1.5 text-[11px] font-semibold hover:bg-[#eef3e8] dark:border-slate-700">
                  View Listing
                </Link>
              </div>
              {b.paymentStatus && (
                <p className="mt-2 text-[10px] font-semibold text-slate-500">
                  Payment:{" "}
                  <span className={b.paymentStatus === "unpaid" ? "text-amber-700" : "text-[#1d5744]"}>
                    {b.paymentStatus === "free_coupon"
                      ? `FREE (${b.listingCouponCode || "Coupon"})`
                      : b.paymentStatus.toUpperCase()}
                  </span>
                </p>
              )}
            </div>
          ))}
        </div>
      )}

      <BusinessListingPaymentModal
        open={Boolean(payTarget)}
        business={payTarget ? { _id: payTarget._id, name: payTarget.name } : null}
        baseFeeInr={payTarget?.listingFeeInr || 3000}
        onClose={() => setPayTarget(null)}
        onSuccess={() => {
          load();
          refreshCounts();
        }}
      />
    </div>
  );
}

export default function BusinessPanelPage() {
  return (
    <PanelAccessGate allowedRoles={["business", "admin"]} panelTitle="Business / Startup Panel">
      <PanelShell title="Business Panel" subtitle="Manage listings, bids & credits" links={BUSINESS_NAV}>
        <div className="space-y-6">
          <Inner />
          <DeleteAccountCard sourcePanel="business-panel" />
        </div>
      </PanelShell>
    </PanelAccessGate>
  );
}
