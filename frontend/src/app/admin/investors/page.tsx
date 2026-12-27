"use client";

import React, { useEffect, useMemo, useState } from "react";
import { BadgeCheck, Search } from "lucide-react";
import { PanelAccessGate, PanelShell } from "@/components/PanelShell";
import { ADMIN_NAV } from "@/lib/panel-nav";
import { apiFetch } from "@/lib/api";
import { INVESTOR_TYPE_GROUPS } from "@/lib/constants";
import { formatCompactINR } from "@/lib/format";
import { useUI } from "@/lib/ui-context";

interface AdminInvestor {
  _id: string;
  name: string;
  type: string;
  email?: string;
  location?: string;
  focusLifecycleStages?: string[];
  stages?: string[];
  ticketSize?: { min?: number; max?: number };
  isVerified?: boolean;
}

function Inner() {
  const { toast } = useUI();
  const [investors, setInvestors] = useState<AdminInvestor[]>([]);
  const [loading, setLoading] = useState(true);
  const [typeFilter, setTypeFilter] = useState("");
  const [search, setSearch] = useState("");

  useEffect(() => {
    apiFetch<{ items?: AdminInvestor[]; investors?: AdminInvestor[] }>("/admin/investors")
      .then((d) => setInvestors(d.items || d.investors || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const toggleVerified = async (id: string, current?: boolean) => {
    try {
      await apiFetch(`/admin/investors/${id}/verified`, {
        method: "PATCH",
        body: JSON.stringify({ isVerified: !current }),
      });
      setInvestors((prev) => prev.map((inv) => (inv._id === id ? { ...inv, isVerified: !current } : inv)));
      toast(!current ? "Investor marked verified." : "Verification removed.", "success");
    } catch {
      toast("Unable to update verification.", "error");
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return investors.filter((inv) => {
      if (typeFilter && inv.type !== typeFilter) return false;
      if (!q) return true;
      return `${inv.name || ""} ${inv.type || ""} ${inv.location || ""} ${inv.email || ""}`.toLowerCase().includes(q);
    });
  }, [investors, typeFilter, search]);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold text-[#0a2e24] dark:text-slate-50">Investors Network ({investors.length})</h1>
        <p className="text-xs text-slate-500">
          Categorized by investor type — verify angels, VCs, PE funds, family offices, RBF lenders, banks/NBFCs &amp; syndicates.
        </p>
      </div>

      <div className="ba-card flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search investor name, type, email, or location..."
            className="h-10 w-full rounded-xl border border-slate-200 pl-9 pr-3.5 text-xs outline-none focus:border-[#1d5744]"
          />
        </div>
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="h-10 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium outline-none focus:border-[#1d5744]"
        >
          <option value="">All Investor Types ({investors.length})</option>
          {INVESTOR_TYPE_GROUPS.map((grp) => (
            <optgroup key={grp.group} label={grp.group}>
              {grp.types.map((t) => (
                <option key={t} value={t}>
                  {t} ({investors.filter((i) => i.type === t).length})
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </div>

      <div className="ba-card overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#faf8f4] text-[11px] uppercase text-slate-500">
            <tr>
              <th className="px-5 py-3">Investor / Firm</th>
              <th className="px-5 py-3">Type</th>
              <th className="px-5 py-3">Stage Focus</th>
              <th className="px-5 py-3">Ticket Range</th>
              <th className="px-5 py-3">Location</th>
              <th className="px-5 py-3 text-right">Verification</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr><td colSpan={6} className="px-5 py-12 text-center text-slate-500">Loading...</td></tr>
            ) : filtered.length ? (
              filtered.map((inv) => (
                <tr key={inv._id} className="hover:bg-[#faf8f4]/60">
                  <td className="px-5 py-4 font-semibold text-slate-950">
                    <span className="inline-flex items-center gap-1.5">
                      {inv.name}
                      {inv.isVerified && <BadgeCheck size={15} className="text-[#1d5744]" />}
                    </span>
                    {inv.email && <p className="text-[10px] font-normal text-slate-500">{inv.email}</p>}
                  </td>
                  <td className="px-5 py-4">
                    <span className="inline-flex rounded-full border border-[#c8d4b4] bg-[#eef1e8] px-2.5 py-0.5 text-[11px] font-semibold text-[#0a2e24]">
                      {inv.type}
                    </span>
                  </td>
                  <td className="px-5 py-4 text-slate-600">
                    {(inv.focusLifecycleStages || inv.stages || []).join(", ") || "All stages"}
                  </td>
                  <td className="px-5 py-4 font-medium text-slate-800">
                    {formatCompactINR(inv.ticketSize?.min || 0)} – {formatCompactINR(inv.ticketSize?.max || 0)}
                  </td>
                  <td className="px-5 py-4 text-slate-500">{inv.location || "India"}</td>
                  <td className="px-5 py-4 text-right">
                    <button
                      type="button"
                      onClick={() => toggleVerified(inv._id, inv.isVerified)}
                      className={`rounded-lg px-3 py-1.5 text-[11px] font-semibold ${
                        inv.isVerified
                          ? "bg-emerald-50 text-[#124034] hover:bg-emerald-100"
                          : "bg-[#0a2e24] text-white hover:bg-[#1d5744]"
                      }`}
                    >
                      {inv.isVerified ? "Verified ✓" : "Verify Investor"}
                    </button>
                  </td>
                </tr>
              ))
            ) : (
              <tr><td colSpan={6} className="px-5 py-12 text-center text-slate-500">No investors match the selected filter.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function AdminInvestorsPage() {
  return (
    <PanelAccessGate allowedRoles={["admin"]} panelTitle="Admin Console">
      <PanelShell title="Admin Console" subtitle="Investors network & verification" links={ADMIN_NAV}>
        <Inner />
      </PanelShell>
    </PanelAccessGate>
  );
}
