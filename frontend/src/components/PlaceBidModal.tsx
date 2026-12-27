"use client";

import React, { useState } from "react";
import Link from "next/link";
import { createPortal } from "react-dom";
import {
  CheckCircle2,
  CircleDollarSign,
  Lock,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { FirebaseAuthButton } from "@/components/FirebaseAuthButton";
import { BID_TYPES, INVESTOR_TYPE_GROUPS } from "@/lib/constants";
import {
  formatBidderCount,
  formatCompactINR,
  formatINR,
  getBidStatusMeta,
  getStageBadgeStyle,
} from "@/lib/format";

export interface BidStatsUpdate {
  bidCount: number;
  totalBidAmountInr: number;
}

export function PlaceBidModal({
  businessId,
  businessName,
  businessSlug,
  stage = "Early Revenue",
  bidType: defaultBidType = "Equity",
  bidStatus = "open",
  bidCount = 0,
  totalBidAmountInr = 0,
  minBidAmountInr = 10000,
  triggerLabel = "Place Bid",
  triggerVariant = "primary",
  onBidSuccess,
}: {
  businessId: string;
  businessName: string;
  businessSlug?: string;
  stage?: string;
  bidType?: string;
  bidStatus?: string;
  bidCount?: number;
  totalBidAmountInr?: number;
  minBidAmountInr?: number;
  triggerLabel?: string;
  triggerVariant?: "primary" | "card";
  onBidSuccess?: (stats: BidStatsUpdate) => void;
}) {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState(false);

  const [bidAmount, setBidAmount] = useState(String(minBidAmountInr || 10000));
  const [selectedBidType, setSelectedBidType] = useState(defaultBidType || "Equity");
  const [investorType, setInvestorType] = useState("Angel Investor");
  const [equityPct, setEquityPct] = useState("");
  const [organization, setOrganization] = useState("");
  const [message, setMessage] = useState("");
  const [requestDataRoom, setRequestDataRoom] = useState(true);
  const [commitDirect, setCommitDirect] = useState(false);
  const [liveBidCount, setLiveBidCount] = useState(Number(bidCount || 0));
  const [liveTotalAmount, setLiveTotalAmount] = useState(Number(totalBidAmountInr || 0));

  const nextUrl = businessSlug ? `/businesses/${businessSlug}` : "/businesses";
  const statusMeta = getBidStatusMeta(bidStatus);
  const isClosed = bidStatus === "closed";

  const presetAmounts = Array.from(
    new Set([Math.max(10000, Number(minBidAmountInr || 10000)), 25000, 100000, 500000, 1000000])
  )
    .sort((a, b) => a - b)
    .slice(0, 5);

  const handleOpen = (e?: React.MouseEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    setSubmitted(false);
    setError("");
    setSelectedBidType(defaultBidType || "Equity");
    setBidAmount(String(minBidAmountInr || 10000));
    setLiveBidCount(Number(bidCount || 0));
    setLiveTotalAmount(Number(totalBidAmountInr || 0));
    setOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!user) return;
    const numericAmount = Number(bidAmount || 0);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setError("Please enter a valid bid amount greater than ₹0.");
      return;
    }

    setSubmitting(true);
    setError("");
    const form = new FormData(e.currentTarget);

    try {
      const res = await apiFetch<{ bidStats?: BidStatsUpdate; message?: string }>(
        `/businesses/${businessId}/bids`,
        {
          method: "POST",
          body: JSON.stringify({
            investorName: String(form.get("investorName") || user.name).trim(),
            investorEmail: String(form.get("investorEmail") || user.email).trim(),
            investorType,
            organization: organization.trim(),
            amountInr: numericAmount,
            bidType: selectedBidType,
            equityPct: Number(equityPct || 0),
            stageInterest: stage,
            commitDirect,
            requestDataRoom,
            message: message.trim(),
          }),
        }
      );

      const nextStats = res.bidStats || {
        bidCount: liveBidCount + 1,
        totalBidAmountInr: liveTotalAmount + numericAmount,
      };
      setLiveBidCount(nextStats.bidCount);
      setLiveTotalAmount(nextStats.totalBidAmountInr);
      onBidSuccess?.(nextStats);
      setSubmitted(true);
    } catch (err) {
      setError((err as ApiError).message || "Unable to place bid.");
    } finally {
      setSubmitting(false);
    }
  };

  const btnClass =
    triggerVariant === "card"
      ? isClosed
        ? "inline-flex h-8 cursor-not-allowed items-center justify-center gap-1 rounded-full border border-slate-200 bg-slate-100 px-3 text-[11px] font-semibold text-slate-500"
        : "vuronix-gradient-btn inline-flex h-8 items-center justify-center gap-1 rounded-full px-3 text-[11px] font-semibold text-white"
      : isClosed
        ? "flex h-11 w-full cursor-not-allowed items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-100 text-sm font-semibold text-slate-500"
        : "vuronix-gradient-btn flex h-11 w-full items-center justify-center gap-2 rounded-xl text-sm font-semibold text-white shadow-sm";

  const modalContent = open ? (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-sm"
      onClick={() => setOpen(false)}
    >
      <div
        className="relative max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl md:p-7 dark:border-slate-800 dark:bg-[#0e1f19]"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="absolute right-5 top-5 rounded-full border border-slate-200 p-2 text-slate-500 hover:bg-slate-100 dark:border-slate-700"
          aria-label="Close bid modal"
        >
          <X size={16} />
        </button>

        {!user ? (
          <div className="py-4 text-center">
            <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#eef1e8] text-[#0a2e24]">
              <Lock size={24} />
            </span>
            <h3 className="mt-5 text-2xl font-semibold text-slate-950">Login Required to Place a Bid</h3>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              Sign in with your Investor account to place a bid on <strong>{businessName}</strong> ({stage}).
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${getStageBadgeStyle(stage)}`}>
                {stage}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                <Users size={11} /> {formatBidderCount(liveBidCount)}
              </span>
              {liveTotalAmount > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-[#124034]">
                  {formatCompactINR(liveTotalAmount)} total bids
                </span>
              )}
            </div>
            <FirebaseAuthButton
              label="Continue with Google (Investor)"
              role="investor"
              onSuccess={() => setError("")}
              className="mt-5 text-left"
            />
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <Link
                href={`/login?mode=investor&next=${encodeURIComponent(nextUrl)}`}
                className="vuronix-gradient-btn inline-flex h-11 items-center justify-center rounded-xl px-5 text-sm font-semibold text-white"
              >
                Investor Login →
              </Link>
              <Link
                href={`/register?mode=investor&next=${encodeURIComponent(nextUrl)}`}
                className="inline-flex h-11 items-center justify-center rounded-xl border border-slate-300 bg-white px-5 text-sm font-semibold text-slate-800 hover:bg-slate-50"
              >
                Create Investor Account
              </Link>
            </div>
            <button type="button" onClick={() => setOpen(false)} className="mt-4 text-xs font-medium text-slate-500 hover:text-slate-800">
              Cancel
            </button>
          </div>
        ) : user.role !== "investor" && user.role !== "admin" ? (
          <div className="py-6 text-center">
            <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-50 text-amber-700">
              <ShieldCheck size={24} />
            </span>
            <h3 className="mt-5 text-2xl font-semibold text-slate-950">Investor Account Required</h3>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              Only <strong>Investor</strong> accounts can place investment bids. You are signed in as{" "}
              <strong className="capitalize text-slate-900">{user.role}</strong> ({user.email}).
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={async () => {
                  await logout();
                  window.location.href = `/login?mode=investor&next=${encodeURIComponent(nextUrl)}`;
                }}
                className="vuronix-gradient-btn inline-flex h-11 items-center justify-center rounded-xl px-5 text-sm font-semibold text-white"
              >
                Switch to Investor Account →
              </button>
            </div>
          </div>
        ) : submitted ? (
          <div className="py-8 text-center">
            <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-[#1d5744]">
              <CheckCircle2 size={28} />
            </span>
            <h3 className="mt-4 text-2xl font-semibold text-slate-950">Bid Placed Successfully</h3>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              Your <strong>{selectedBidType}</strong> bid of <strong>{formatINR(bidAmount)}</strong> on{" "}
              <strong>{businessName}</strong> has been recorded.
            </p>
            <div className="mt-4 inline-flex items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-semibold text-[#124034]">
              <span>{formatBidderCount(liveBidCount)}</span>
              <span>·</span>
              <span>Total: {formatCompactINR(liveTotalAmount)}</span>
            </div>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link
                href="/investor-panel?tab=investments"
                className="vuronix-gradient-btn inline-flex h-11 items-center rounded-xl px-5 text-sm font-semibold text-white"
              >
                View My Bids →
              </Link>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="h-11 rounded-xl border border-slate-300 px-5 text-sm font-semibold text-slate-800 hover:bg-slate-50"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-2 pr-8">
              <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${getStageBadgeStyle(stage)}`}>
                {stage}
              </span>
              <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${statusMeta.badgeClass}`}>
                <span className={`h-1.5 w-1.5 rounded-full ${statusMeta.dotClass}`} />
                {statusMeta.label}
              </span>
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                {defaultBidType}
              </span>
            </div>

            <h3 className="mt-3 text-2xl font-semibold text-slate-950">Place Bid on {businessName}</h3>
            <p className="mt-1 text-xs text-slate-500">
              {formatBidderCount(liveBidCount)} · Total bid volume{" "}
              <strong className="text-slate-800">{formatCompactINR(liveTotalAmount)}</strong> · Min suggested{" "}
              <strong className="text-slate-800">{formatINR(minBidAmountInr || 10000)}</strong>
            </p>

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="text-xs font-semibold text-slate-700">
                  Your Name
                  <input
                    name="investorName"
                    required
                    defaultValue={user?.name || ""}
                    className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-normal outline-none focus:border-[#1d5744]"
                  />
                </label>
                <label className="text-xs font-semibold text-slate-700">
                  Email Address
                  <input
                    name="investorEmail"
                    type="email"
                    required
                    defaultValue={user?.email || ""}
                    className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-normal outline-none focus:border-[#1d5744]"
                  />
                </label>
              </div>

              <div className="rounded-2xl border border-[#c8d4b4] bg-[#eef1e8]/50 p-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="text-xs font-semibold text-slate-800">
                    Your Bid Amount (₹ INR) *
                    <input
                      type="number"
                      min="1"
                      step="any"
                      required
                      value={bidAmount}
                      onChange={(e) => setBidAmount(e.target.value)}
                      placeholder="Enter any amount"
                      className="mt-1.5 h-11 w-full rounded-xl border border-[#1d5744]/40 bg-white px-3 text-sm font-semibold text-slate-950 outline-none focus:border-[#0a2e24]"
                    />
                  </label>
                  <label className="text-xs font-semibold text-slate-800">
                    Bid Type
                    <select
                      value={selectedBidType}
                      onChange={(e) => setSelectedBidType(e.target.value)}
                      className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-normal"
                    >
                      {BID_TYPES.map((type) => (
                        <option key={type} value={type}>{type}</option>
                      ))}
                    </select>
                  </label>
                </div>

                <div className="mt-3 flex flex-wrap gap-1.5">
                  {presetAmounts.map((preset) => (
                    <button
                      type="button"
                      key={preset}
                      onClick={() => setBidAmount(String(preset))}
                      className={`rounded-full border px-3 py-1 text-[11px] font-semibold transition ${
                        Number(bidAmount) === preset
                          ? "border-[#0a2e24] bg-[#0a2e24] text-white"
                          : "border-slate-200 bg-white text-slate-700 hover:border-[#1d5744]"
                      }`}
                    >
                      {formatCompactINR(preset)}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <label className="text-xs font-semibold text-slate-700">
                  Investor Type
                  <select
                    value={investorType}
                    onChange={(e) => setInvestorType(e.target.value)}
                    className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-normal"
                  >
                    {INVESTOR_TYPE_GROUPS.map((grp) => (
                      <optgroup key={grp.group} label={grp.group}>
                        {grp.types.map((t) => (
                          <option key={t} value={t}>{t}</option>
                        ))}
                      </optgroup>
                    ))}
                  </select>
                </label>
                <label className="text-xs font-semibold text-slate-700">
                  Equity % (opt.)
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="0.1"
                    value={equityPct}
                    onChange={(e) => setEquityPct(e.target.value)}
                    placeholder="e.g. 2.5"
                    className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-normal outline-none focus:border-[#1d5744]"
                  />
                </label>
                <label className="text-xs font-semibold text-slate-700">
                  Firm / Org (opt.)
                  <input
                    value={organization}
                    onChange={(e) => setOrganization(e.target.value)}
                    placeholder="Optional"
                    className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-normal outline-none focus:border-[#1d5744]"
                  />
                </label>
              </div>

              <label className="block text-xs font-semibold text-slate-700">
                Note / Bid Conditions (optional)
                <textarea
                  rows={2}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Share your investment terms, timeline, or diligence questions..."
                  className="mt-1.5 w-full rounded-xl border border-slate-200 p-3 text-sm font-normal outline-none focus:border-[#1d5744]"
                />
              </label>

              <label className="flex items-center gap-2.5 text-xs font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={requestDataRoom}
                  onChange={(e) => setRequestDataRoom(e.target.checked)}
                  className="h-4 w-4 accent-[#0a2e24]"
                />
                Request Brochure / Pitch Deck &amp; Financial Data Room Access
              </label>

              <label className="flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/60 p-3 text-xs font-semibold text-[#124034]">
                <input
                  type="checkbox"
                  checked={commitDirect}
                  onChange={(e) => setCommitDirect(e.target.checked)}
                  className="h-4 w-4 accent-[#0a2e24]"
                />
                Commit immediately as confirmed investment in my portfolio
              </label>

              {error && <p className="text-sm font-medium text-red-600">{error}</p>}

              <button
                type="submit"
                disabled={submitting}
                className="vuronix-gradient-btn h-12 w-full rounded-xl text-sm font-semibold text-white transition hover:brightness-105 disabled:opacity-65"
              >
                {submitting
                  ? "Submitting Bid..."
                  : commitDirect
                    ? `Commit ${formatINR(bidAmount || 0)} (${selectedBidType})`
                    : `Submit ${selectedBidType} Bid · ${formatINR(bidAmount || 0)}`}
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  ) : null;

  return (
    <>
      <button type="button" disabled={isClosed} onClick={handleOpen} className={btnClass}>
        {isClosed ? <Lock size={triggerVariant === "card" ? 12 : 15} /> : <CircleDollarSign size={triggerVariant === "card" ? 13 : 16} />}
        {isClosed ? "Bidding Closed" : triggerLabel}
      </button>
      {open && typeof document !== "undefined" ? createPortal(modalContent, document.body) : null}
    </>
  );
}
