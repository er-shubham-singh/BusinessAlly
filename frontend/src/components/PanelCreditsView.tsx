"use client";

import React, { useEffect, useState } from "react";
import { Check, Coins, Tag } from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";
import { formatINR, formatDateIN } from "@/lib/format";
import { useAuth } from "@/lib/auth-context";
import { useUI } from "@/lib/ui-context";
import { BrandLoader } from "./SharedBits";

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

export function PanelCreditsView() {
  const { updateCredits } = useAuth();
  const { toast } = useUI();

  const [packs, setPacks] = useState<Pack[]>([]);
  const [credits, setCredits] = useState(0);
  const [slots, setSlots] = useState(0);
  const [txs, setTxs] = useState<Tx[]>([]);
  const [coupon, setCoupon] = useState("");
  const [busyId, setBusyId] = useState("");
  const [loading, setLoading] = useState(true);

  const load = async () => {
    try {
      const [pData, hData] = await Promise.all([
        apiFetch<{ packs: Pack[]; credits: number; projectSlots: number }>("/credits/packs"),
        apiFetch<{ transactions: Tx[] }>("/credits/history"),
      ]);
      setPacks(pData.packs || []);
      setCredits(pData.credits || 0);
      setSlots(pData.projectSlots || 0);
      setTxs(hData.transactions || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const buyPack = async (pack: Pack) => {
    setBusyId(pack.id);
    try {
      const res = await apiFetch<{ credits: number; projectSlots: number; message: string }>("/credits/checkout", {
        method: "POST",
        body: JSON.stringify({ packId: pack.id, couponCode: coupon }),
      });
      setCredits(res.credits);
      setSlots(res.projectSlots);
      updateCredits(res.credits, res.projectSlots);
      toast(res.message, "success");
      load();
    } catch (err) {
      toast((err as ApiError).message || "Checkout failed.", "error");
    } finally {
      setBusyId("");
    }
  };

  if (loading) return <BrandLoader />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-[#0a2e24] dark:text-slate-50">Credits &amp; Plans</h1>
          <p className="text-xs text-slate-500">
            One-time tiered contact unlock: Top Tier (10 cr) · Mid Tier (5 cr) · Entry Tier (2 cr). Follow-ups are free.
          </p>
        </div>
        <div className="flex items-center gap-3 rounded-xl border border-[#d7dec9] bg-[#eef3e8] px-4 py-2 text-xs font-bold text-[#0a2e24] dark:border-slate-700 dark:bg-slate-900 dark:text-emerald-300">
          <Coins className="h-4 w-4" />
          <span>{credits.toLocaleString("en-IN")} Credits</span>
          {slots > 0 && <span className="border-l border-[#0a2e24]/20 pl-3">{slots} Slots</span>}
        </div>
      </div>

      {/* Coupon Bar */}
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white p-3 text-xs dark:border-slate-800 dark:bg-slate-900">
        <Tag className="h-4 w-4 text-[#1d5744]" />
        <input
          value={coupon}
          onChange={(e) => setCoupon(e.target.value.toUpperCase())}
          placeholder="Have a coupon code? Try ALLY100 (100% off) or LAUNCH20"
          className="h-9 flex-1 rounded-lg border border-slate-200 bg-white px-3 uppercase dark:border-slate-700 dark:bg-slate-950"
        />
      </div>

      {/* Packs */}
      <div className="grid gap-5 md:grid-cols-3">
        {packs.map((pack) => (
          <div
            key={pack.id}
            className={`ba-card flex flex-col p-5 ${pack.badge === "Most Popular" ? "border-2 border-[#0a2e24] dark:border-emerald-500" : ""}`}
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-[#0a2e24] dark:text-slate-50">{pack.name}</h2>
              {pack.badge && (
                <span className="rounded-full bg-[#0a2e24] px-2.5 py-0.5 text-[10px] font-bold text-[#dce4c9] dark:bg-emerald-600 dark:text-white">
                  {pack.badge}
                </span>
              )}
            </div>
            <p className="mt-3 text-3xl font-extrabold text-[#0a2e24] dark:text-slate-50">
              {formatINR(pack.amountInr)}
            </p>
            <p className="mt-1 text-xs font-semibold text-[#1d5744] dark:text-emerald-400">
              {pack.projectSlots > 0 ? `${pack.projectSlots} Project Slot + ` : ""}
              {pack.credits.toLocaleString("en-IN")} Credits
            </p>
            <ul className="mt-4 space-y-2 text-xs text-slate-600 dark:text-slate-300">
              {pack.features.map((f) => (
                <li key={f} className="flex items-start gap-2">
                  <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#1d5744] dark:text-emerald-400" /> {f}
                </li>
              ))}
            </ul>
            <button
              type="button"
              disabled={busyId === pack.id}
              onClick={() => buyPack(pack)}
              className="ba-btn-primary mt-6 w-full rounded-lg py-2.5 text-xs font-semibold disabled:opacity-60"
            >
              {busyId === pack.id ? "Processing..." : coupon === "ALLY100" ? "Unlock Free (ALLY100)" : `Pay ${formatINR(pack.amountInr)}`}
            </button>
          </div>
        ))}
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
