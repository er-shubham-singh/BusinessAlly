"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ExternalLink, Pencil, Search, Star } from "lucide-react";
import { PanelAccessGate, PanelShell } from "@/components/PanelShell";
import { ADMIN_NAV } from "@/lib/panel-nav";
import { apiFetch } from "@/lib/api";
import { formatCompactINR } from "@/lib/format";
import { useUI } from "@/lib/ui-context";
import { AdminEditBusinessModal, type EditableBusiness } from "@/components/AdminEditBusinessModal";

interface BizRow extends EditableBusiness {
  slug: string;
  offeringType?: string;
  revenueInr?: number;
  valuationInr: number;
  hasPendingEdit?: boolean;
  isFeatured?: boolean;
  coverImage?: string;
  ownerId?: { _id?: string; name: string; email: string };
}

const STATUS_BADGE: Record<string, string> = {
  approved: "bg-emerald-50 text-[#124034] border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800",
  pending: "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800",
  rejected: "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800",
  draft: "bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700",
};

function Inner() {
  const { refreshCounts } = useUI();
  const [items, setItems] = useState<BizRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [editing, setEditing] = useState<BizRow | null>(null);

  const load = useCallback(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (query.trim()) params.set("q", query.trim());
    if (statusFilter) params.set("status", statusFilter);
    const qs = params.toString();
    apiFetch<{ items: BizRow[] }>(`/admin/businesses${qs ? `?${qs}` : ""}`)
      .then((d) => setItems(d.items || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [query, statusFilter]);

  useEffect(() => {
    const t = setTimeout(load, 180);
    return () => clearTimeout(t);
  }, [load]);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-[#0a2e24] dark:text-slate-50">All Businesses ({items.length})</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Manage and edit details for any business listed by business owners.
          </p>
        </div>

        <div className="flex h-9 w-full items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 sm:w-72 dark:border-slate-700 dark:bg-slate-900">
          <Search size={14} className="text-slate-400" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search name, industry, city, email..."
            className="min-w-0 flex-1 bg-transparent text-xs text-slate-900 outline-none dark:text-slate-100"
          />
        </div>
      </div>

      {/* Status filters */}
      <div className="flex flex-wrap gap-1.5">
        {[
          ["", "All"],
          ["approved", "Approved"],
          ["pending", "Pending"],
          ["rejected", "Rejected"],
          ["draft", "Draft"],
        ].map(([val, label]) => (
          <button
            key={val}
            type="button"
            onClick={() => setStatusFilter(val)}
            className={`h-7 rounded-full border px-3 text-[11px] font-semibold transition ${
              statusFilter === val
                ? "border-[#0a2e24] bg-[#0a2e24] text-[#dce4c9]"
                : "border-slate-200 bg-white text-slate-600 hover:bg-[#eef1e8] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="ba-card overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#faf8f4] text-[11px] text-slate-500 dark:bg-slate-900">
            <tr>
              <th className="px-4 py-2.5">Business</th>
              <th className="px-4 py-2.5">Owner</th>
              <th className="px-4 py-2.5">Industry</th>
              <th className="px-4 py-2.5">Stage</th>
              <th className="px-4 py-2.5">Valuation</th>
              <th className="px-4 py-2.5">Status</th>
              <th className="px-4 py-2.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {loading ? (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                  Loading businesses...
                </td>
              </tr>
            ) : items.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                  No businesses found.
                </td>
              </tr>
            ) : (
              items.map((b) => (
                <tr key={b._id} className="hover:bg-[#faf8f4]/60 dark:hover:bg-slate-900/40">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-9 w-11 shrink-0 items-center justify-center overflow-hidden rounded-md border border-slate-200 bg-[#eef1e8] text-xs font-bold text-[#0a2e24]">
                        {b.coverImage ? (
                          <img src={b.coverImage} alt={b.name} className="h-full w-full object-cover" />
                        ) : (
                          b.name?.charAt(0)
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate font-semibold text-slate-950 dark:text-slate-100">{b.name}</span>
                          {b.isFeatured && (
                            <Star size={12} className="shrink-0 fill-amber-400 text-amber-500" aria-label="Featured" />
                          )}
                        </div>
                        <p className="truncate text-[10px] text-slate-500">
                          {b.offeringType || "Products & Services"}
                          {b.hasPendingEdit ? " · Pending edit" : ""}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-medium text-slate-800 dark:text-slate-200">{b.ownerId?.name || "—"}</p>
                    <p className="text-[10px] text-slate-500">{b.ownerId?.email || ""}</p>
                  </td>
                  <td className="px-4 py-3 text-slate-700 dark:text-slate-300">{b.industry}</td>
                  <td className="px-4 py-3 text-slate-700 dark:text-slate-300">{b.lifecycleStage}</td>
                  <td className="px-4 py-3 font-bold text-[#0a2e24] dark:text-slate-100">
                    {formatCompactINR(b.valuationInr)}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase ${
                        STATUS_BADGE[b.status] || STATUS_BADGE.draft
                      }`}
                    >
                      {b.status}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1.5">
                      <Link
                        href={`/submit-startup?edit=${b._id}`}
                        className="inline-flex h-7 items-center gap-1 rounded-lg border border-[#1d5744]/30 bg-[#eef1e8] px-2.5 text-[11px] font-semibold text-[#0a2e24] hover:bg-[#dce4c9]"
                        title="Open full-page edit & approval studio"
                      >
                        <Pencil size={11} /> Edit
                      </Link>
                      <button
                        type="button"
                        onClick={() => setEditing(b)}
                        className="inline-flex h-7 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                        title="Quick modal edit"
                      >
                        Quick
                      </button>
                      {b.slug && (
                        <Link
                          href={`/businesses/${b.slug}`}
                          target="_blank"
                          className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                          title="View live listing"
                        >
                          <ExternalLink size={12} />
                        </Link>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <AdminEditBusinessModal
        business={editing}
        onClose={() => setEditing(null)}
        onSaved={() => {
          load();
          refreshCounts();
        }}
      />
    </div>
  );
}

export default function AdminBusinessesPage() {
  return (
    <PanelAccessGate allowedRoles={["admin"]} panelTitle="Admin Console">
      <PanelShell title="Admin Console" subtitle="Businesses directory" links={ADMIN_NAV}>
        <Inner />
      </PanelShell>
    </PanelAccessGate>
  );
}
