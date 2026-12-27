"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, CheckCircle2, Clock, HandCoins, Search } from "lucide-react";
import { PanelAccessGate, PanelShell } from "@/components/PanelShell";
import { BUSINESS_NAV } from "@/lib/panel-nav";
import { apiFetch } from "@/lib/api";
import { formatINR, normalizeBidStatus } from "@/lib/format";
import { useUI } from "@/lib/ui-context";

interface IncomingBid {
  _id: string;
  businessId?: { _id: string; name: string; slug: string; industry: string; lifecycleStage: string };
  investorName?: string;
  investorEmail?: string;
  investorType?: string;
  organization?: string;
  amountInr: number;
  equityPct?: number;
  bidType?: string;
  message?: string;
  status: string;
  createdAt: string;
}

const STATUS_BADGE: Record<string, string> = {
  invested: "bg-emerald-50 text-[#124034] border-emerald-200",
  connected: "bg-sky-50 text-sky-700 border-sky-200",
  reviewed: "bg-indigo-50 text-indigo-700 border-indigo-200",
  pending: "bg-amber-50 text-amber-800 border-amber-200",
  declined: "bg-red-50 text-red-700 border-red-200",
};

function Inner() {
  const { toast } = useUI();
  const [bids, setBids] = useState<IncomingBid[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const load = () => {
    setLoading(true);
    apiFetch<{ items: IncomingBid[] }>("/bids/mine")
      .then((d) => setBids(d.items || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const updateStatus = async (id: string, status: string) => {
    try {
      await apiFetch(`/bids/${id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      setBids((prev) => prev.map((b) => (b._id === id ? { ...b, status } : b)));
      toast(`Bid marked as ${status}. Investor notified!`, "success");
    } catch {
      toast("Unable to update bid status.", "error");
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return bids.filter((b) => {
      const st = normalizeBidStatus(b.status);
      if (statusFilter !== "all" && st !== statusFilter) return false;
      if (!q) return true;
      return `${b.investorName || ""} ${b.organization || ""} ${b.businessId?.name || ""} ${b.bidType || ""}`
        .toLowerCase()
        .includes(q);
    });
  }, [bids, statusFilter, search]);

  const totalConfirmed = bids
    .filter((b) => normalizeBidStatus(b.status) === "invested")
    .reduce((s, b) => s + Number(b.amountInr || 0), 0);
  const totalPipeline = bids
    .filter((b) => ["pending", "reviewed", "connected"].includes(normalizeBidStatus(b.status)))
    .reduce((s, b) => s + Number(b.amountInr || 0), 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-[#0a2e24] dark:text-slate-50">Incoming Investor Bids</h1>
        <p className="text-xs text-slate-500">
          Review offers placed on your businesses, connect for diligence, or confirm investments.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="ba-card p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Total Bids Received</span>
            <HandCoins size={16} className="text-[#1d5744]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-[#0a2e24]">{bids.length}</p>
        </div>
        <div className="ba-card p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Active Bid Pipeline</span>
            <Clock size={16} className="text-amber-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-[#0a2e24]">{formatINR(totalPipeline)}</p>
        </div>
        <div className="ba-card p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Confirmed Invested</span>
            <CheckCircle2 size={16} className="text-[#1d5744]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-[#1d5744]">{formatINR(totalConfirmed)}</p>
        </div>
      </div>

      <div className="ba-card overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-1.5">
            {["all", "pending", "reviewed", "connected", "invested", "declined"].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`rounded-full px-3 py-1 text-[11px] font-semibold capitalize ${
                  statusFilter === st ? "bg-[#0a2e24] text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {st}
              </button>
            ))}
          </div>
          <div className="relative">
            <Search size={13} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search investor or business..."
              className="h-9 rounded-xl border border-slate-200 bg-slate-50 pl-8 pr-3 text-xs outline-none focus:border-[#1d5744]"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-xs">
            <thead className="bg-[#faf8f4] text-[11px] uppercase text-slate-500">
              <tr>
                <th className="px-5 py-3">Investor</th>
                <th className="px-5 py-3">Business</th>
                <th className="px-5 py-3">Type</th>
                <th className="px-5 py-3 text-right">Amount</th>
                <th className="px-5 py-3 text-center">Equity</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td colSpan={7} className="px-5 py-12 text-center text-slate-500">Loading bids...</td></tr>
              ) : filtered.length === 0 ? (
                <tr><td colSpan={7} className="px-5 py-12 text-center text-slate-500">No incoming bids yet.</td></tr>
              ) : (
                filtered.map((b) => {
                  const st = normalizeBidStatus(b.status);
                  return (
                    <tr key={b._id} className="hover:bg-[#faf8f4]/60">
                      <td className="px-5 py-4">
                        <p className="font-semibold text-slate-950">{b.investorName || "Investor"}</p>
                        <p className="text-[10px] text-slate-500">
                          {b.investorType || "Angel Investor"}
                          {b.organization ? ` · ${b.organization}` : ""}
                        </p>
                      </td>
                      <td className="px-5 py-4">
                        {b.businessId?.slug ? (
                          <Link href={`/businesses/${b.businessId.slug}`} className="inline-flex items-center gap-1 font-semibold text-[#0a2e24] hover:underline">
                            {b.businessId.name} <ArrowUpRight size={11} />
                          </Link>
                        ) : (
                          b.businessId?.name || "Business"
                        )}
                      </td>
                      <td className="px-5 py-4">
                        <span className="rounded-full bg-[#eef1e8] px-2.5 py-0.5 text-[10px] font-semibold text-[#0a2e24]">
                          {b.bidType || "Equity"}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-right font-bold text-slate-950 tabular-nums">
                        {formatINR(b.amountInr)}
                      </td>
                      <td className="px-5 py-4 text-center text-slate-600 tabular-nums">
                        {b.equityPct ? `${b.equityPct}%` : "—"}
                      </td>
                      <td className="px-5 py-4">
                        <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase ${STATUS_BADGE[st] || STATUS_BADGE.pending}`}>
                          {st}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-right">
                        <select
                          value={st}
                          onChange={(e) => updateStatus(b._id, e.target.value)}
                          className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-semibold text-slate-800"
                        >
                          <option value="pending">Pending</option>
                          <option value="reviewed">Reviewed</option>
                          <option value="connected">Connected</option>
                          <option value="invested">Invested</option>
                          <option value="declined">Declined</option>
                        </select>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export default function BusinessBidsPage() {
  return (
    <PanelAccessGate allowedRoles={["business", "admin"]} panelTitle="Business / Startup Panel">
      <PanelShell title="Business Panel" subtitle="Incoming investor bids" links={BUSINESS_NAV}>
        <Inner />
      </PanelShell>
    </PanelAccessGate>
  );
}
