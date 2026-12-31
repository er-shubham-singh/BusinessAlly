"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Bell,
  Briefcase,
  Calendar,
  Check,
  ChevronDown,
  LayoutGrid,
  LayoutList,
  Plus,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { PanelAccessGate, PanelShell } from "@/components/PanelShell";
import { ADMIN_NAV } from "@/lib/panel-nav";
import { apiFetch } from "@/lib/api";
import { formatINR } from "@/lib/format";

interface OverviewData {
  kpis: {
    usersCount: number;
    businessesCount: number;
    totalBusinessesCount?: number;
    pendingApprovals: number;
    consultantsCount: number;
    partnersCount?: number;
    businessUsersCount?: number;
    consultantUsersCount?: number;
    partnerUsersCount?: number;
    clientUsersCount?: number;
    totalLogins?: number;
    newUsersLast7d?: number;
    coursesCount: number;
    eventsCount: number;
    blogsCount: number;
    totalRevenueInr: number;
    totalCommissionInr: number;
    pendingPayouts: number;
    newInquiries: number;
  };
  recentBusinesses?: {
    _id: string;
    name: string;
    slug: string;
    industry?: string;
    lifecycleStage?: string;
    city?: string;
    status: string;
    reviewStatus?: string;
    hasPendingEdit?: boolean;
    changedFields?: unknown[];
  }[];
  recentInquiries?: {
    _id: string;
    name: string;
    email: string;
    subject: string;
    type: string;
    status: string;
    createdAt: string;
  }[];
  recentPayments?: {
    _id: string;
    purpose: string;
    amountInr: number;
    status: string;
    createdAt: string;
  }[];
}

function MiniRing({ pct = 65, color = "#1d6f42" }: { pct?: number; color?: string }) {
  const r = 6.5;
  const c = 2 * Math.PI * r;
  const dash = c * (Math.min(Math.max(pct, 6), 100) / 100);
  return (
    <svg width="16" height="16" viewBox="0 0 18 18" className="shrink-0 -rotate-90" aria-hidden="true">
      <circle cx="9" cy="9" r={r} fill="none" stroke="currentColor" strokeOpacity="0.16" strokeWidth="2" />
      <circle cx="9" cy="9" r={r} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeDasharray={`${dash} ${c}`} />
    </svg>
  );
}

function AdminOverviewInner() {
  const [data, setData] = useState<OverviewData | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "pending" | "approved">("all");
  const [showFilters, setShowFilters] = useState(false);
  const [viewMode, setViewMode] = useState<"list" | "grid">("list");
  const [createOpen, setCreateOpen] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);
  const createRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    apiFetch<OverviewData>("/admin/analytics")
      .then((d) => setData(d))
      .catch(() => {});
  }, []);

  useEffect(() => {
    function onOutside(e: MouseEvent) {
      if (createRef.current && !createRef.current.contains(e.target as Node)) setCreateOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setCreateOpen(false);
      if (["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName || "")) return;
      if (e.key === "/") {
        e.preventDefault();
        searchRef.current?.focus();
      }
    }
    document.addEventListener("mousedown", onOutside);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onOutside);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  const k = data?.kpis;
  const recentBusinesses = data?.recentBusinesses || [];
  const recentInquiries = data?.recentInquiries || [];
  const recentPayments = data?.recentPayments || [];

  const filteredBusinesses = useMemo(() => {
    const q = search.trim().toLowerCase();
    return recentBusinesses.filter((b) => {
      if (statusFilter !== "all" && b.status !== statusFilter) return false;
      if (!q) return true;
      return `${b.name || ""} ${b.industry || ""} ${b.lifecycleStage || ""} ${b.city || ""} ${b.status || ""}`.toLowerCase().includes(q);
    });
  }, [recentBusinesses, search, statusFilter]);

  const totalBiz = k?.totalBusinessesCount || k?.businessesCount || 0;
  const usageRows = [
    {
      label: "Total Businesses",
      value: Number(totalBiz).toLocaleString("en-IN"),
      sub: `${Number(k?.businessesCount || 0).toLocaleString("en-IN")} live`,
      pct: totalBiz ? Math.round(((k?.businessesCount || 0) / totalBiz) * 100) : 10,
      href: "/admin/businesses",
    },
    {
      label: "Pending Approvals",
      value: k?.pendingApprovals ?? 0,
      sub: "review queue",
      pct: (k?.pendingApprovals || 0) > 0 ? 75 : 8,
      color: (k?.pendingApprovals || 0) > 0 ? "#d97706" : "#1d6f42",
      href: "/admin/approvals",
    },
    {
      label: "Consultants",
      value: k?.consultantsCount ?? 0,
      sub: "active",
      pct: 72,
      href: "/admin/consultants",
    },
    {
      label: "Business Partners",
      value: k?.partnersCount ?? 0,
      sub: "listed",
      pct: 55,
      href: "/business-partners",
    },
    {
      label: "Business Accounts",
      value: k?.businessUsersCount ?? 0,
      sub: "owners",
      pct: 62,
      href: "/admin/users",
    },
    {
      label: "Total Sign-Ins",
      value: k?.totalLogins ?? 0,
      sub: `${k?.usersCount ?? 0} total users`,
      pct: 70,
      href: "/admin/users",
    },
    {
      label: "Escrow Revenue",
      value: formatINR(k?.totalRevenueInr ?? 0),
      sub: `${formatINR(k?.totalCommissionInr ?? 0)} comm.`,
      pct: 60,
      href: "/admin/analytics",
    },
  ];

  return (
    <div className="space-y-5">
      {/* Slim Vercel-style Overview Context Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-900 dark:text-white">
            All Businesses <ChevronDown size={13} className="text-slate-400" />
          </span>
          <span className="hidden text-xs text-slate-400 md:inline">· Overview</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex h-8 items-center rounded-lg border border-slate-200 bg-slate-100 p-0.5">
            <span className="inline-flex h-7 items-center gap-1 rounded-md bg-[#0a2e24] px-2.5 text-[11px] font-semibold text-white">
              Admin
            </span>
            <Link
              href="/admin/jobs"
              className="inline-flex h-7 items-center gap-1 rounded-md px-2.5 text-[11px] font-semibold text-slate-700 transition hover:bg-white hover:text-[#0a2e24]"
            >
              <Briefcase size={12} /> Jobs
            </Link>
          </div>

          <div ref={createRef} className="relative">
            <button
              type="button"
              onClick={() => setCreateOpen((p) => !p)}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-800 hover:border-[#1d5744] hover:bg-slate-50"
            >
              <Plus size={14} /> Create New
            </button>
            {createOpen && (
              <div className="vuronix-surface absolute right-0 top-9 z-40 w-52 rounded-xl border border-slate-200 bg-white p-1 shadow-xl">
                <Link href="/admin/businesses" onClick={() => setCreateOpen(false)} className="block rounded-lg px-2.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50">
                  Manage Businesses
                </Link>
                <Link href="/admin/welcome-mail" onClick={() => setCreateOpen(false)} className="block rounded-lg px-2.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50">
                  Welcome Mail Studio
                </Link>
                <Link href="/admin/notifications" onClick={() => setCreateOpen(false)} className="block rounded-lg px-2.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50">
                  Send Push Broadcast
                </Link>
                <Link href="/admin/jobs?tab=new" onClick={() => setCreateOpen(false)} className="block rounded-lg px-2.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50">
                  Post New Job
                </Link>
                <Link href="/admin/coupons" onClick={() => setCreateOpen(false)} className="block rounded-lg px-2.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50">
                  Manage Coupons
                </Link>
              </div>
            )}
          </div>

          <Link
            href="/admin/payouts"
            className="hidden h-8 items-center rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 sm:inline-flex"
          >
            Payouts
          </Link>
        </div>
      </div>

      {/* Search + Filter + Grid/List + Approvals CTA */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="ia-console-search flex h-10 flex-1 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 focus-within:border-[#1d5744]">
          <Search size={15} className="shrink-0 text-slate-400" />
          <input
            ref={searchRef}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search Recent Businesses..."
            className="min-w-0 flex-1 bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-400"
          />
          {search ? (
            <button type="button" onClick={() => setSearch("")} className="text-slate-400 hover:text-slate-700">
              <X size={14} />
            </button>
          ) : (
            <kbd className="hidden rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-medium text-slate-400 sm:inline">/</kbd>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowFilters((p) => !p)}
            className={`inline-flex h-10 w-10 items-center justify-center rounded-lg border transition ${
              showFilters ? "border-[#1d5744] bg-[#e9eee0] text-[#0a2e24]" : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
            }`}
            title="Filter status"
          >
            <SlidersHorizontal size={15} />
          </button>

          <div className="flex h-10 items-center rounded-lg border border-slate-200 bg-white p-0.5">
            <button
              type="button"
              onClick={() => setViewMode("grid")}
              className={`flex h-8 w-8 items-center justify-center rounded-md ${viewMode === "grid" ? "bg-slate-100 text-slate-950" : "text-slate-400 hover:text-slate-700"}`}
              aria-label="Grid view"
            >
              <LayoutGrid size={15} />
            </button>
            <button
              type="button"
              onClick={() => setViewMode("list")}
              className={`flex h-8 w-8 items-center justify-center rounded-md ${viewMode === "list" ? "bg-slate-100 text-slate-950" : "text-slate-400 hover:text-slate-700"}`}
              aria-label="List view"
            >
              <LayoutList size={15} />
            </button>
          </div>

          <Link
            href="/admin/approvals"
            className="inline-flex h-10 items-center gap-2 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-medium text-slate-800 hover:border-[#1d5744]"
          >
            <span>Approvals</span>
            <span className="rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800 tabular-nums">
              {k?.pendingApprovals ?? 0}
            </span>
          </Link>
        </div>
      </div>

      {showFilters && (
        <div className="flex flex-wrap gap-1.5">
          {([
            ["all", "All Statuses"],
            ["pending", "Pending Review"],
            ["approved", "Approved"],
          ] as const).map(([val, lbl]) => (
            <button
              key={val}
              type="button"
              onClick={() => setStatusFilter(val)}
              className={`h-7 rounded-full border px-3 text-xs font-medium ${
                statusFilter === val ? "border-[#0a2e24] bg-[#0a2e24] text-white" : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              {lbl}
            </button>
          ))}
        </div>
      )}

      {/* Two-Column Organized Grid */}
      <div className="grid gap-6 lg:grid-cols-[316px_1fr]">
        {/* Left Rail */}
        <div className="space-y-5">
          <div>
            <h2 className="mb-2.5 text-xs font-semibold text-slate-600">Usage &amp; Scale</h2>
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
              <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700">
                  <Calendar size={13} className="text-slate-400" /> Live Overview
                </span>
                <Link href="/admin/analytics" className="vuronix-gradient-btn inline-flex h-6 items-center rounded-md px-2.5 text-[11px] font-semibold text-white">
                  Analytics
                </Link>
              </div>
              <div className="divide-y divide-slate-100 text-xs">
                {usageRows.map((row) => (
                  <Link key={row.label} href={row.href} className="flex items-center justify-between gap-2 px-4 py-2.5 transition hover:bg-slate-50">
                    <span className="flex min-w-0 items-center gap-2 text-slate-700">
                      <MiniRing pct={row.pct} color={row.color} />
                      <span className="truncate">{row.label}</span>
                    </span>
                    <span className="shrink-0 text-right tabular-nums">
                      <strong className="text-slate-950">{row.value}</strong>
                      <span className="ml-1 text-[10px] text-slate-400">{row.sub}</span>
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          </div>

          <div>
            <h2 className="mb-2.5 text-xs font-semibold text-slate-600">Alerts</h2>
            <div className="rounded-xl border border-slate-200 bg-white px-5 py-7 text-center">
              <span className="mx-auto flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-600">
                <Bell size={16} />
              </span>
              <p className="mt-3 text-xs leading-relaxed text-slate-600">
                {(k?.pendingApprovals || 0) > 0 || (k?.newInquiries || 0) > 0
                  ? `${k?.pendingApprovals || 0} business submission(s) and ${k?.newInquiries || 0} new inquiry(s) waiting for admin action.`
                  : "All clear — no submissions or inquiries waiting in the queue."}
              </p>
              <Link href="/admin/approvals" className="ia-console-outline-btn mt-4 inline-flex h-8 items-center rounded-lg border border-slate-300 bg-white px-3.5 text-xs font-medium text-slate-800 hover:bg-slate-50">
                Open Approvals
              </Link>
            </div>
          </div>

          <div>
            <h2 className="mb-2.5 text-xs font-semibold text-slate-600">Quick Controls</h2>
            <div className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white text-xs">
              {[
                ["Welcome Mail Studio", "13 categories & Zoho logs", "/admin/welcome-mail"],
                ["Weekly Payouts", "Consultants & ledger", "/admin/payouts"],
                ["Push Broadcast", "Web, mobile & email", "/admin/notifications"],
                ["Consultancy", "Experts & bookings", "/admin/consultants"],
                ["Courses", "Udemy-style library", "/admin/courses"],
                ["Settings", "Platform configuration", "/admin/settings"],
              ].map(([title, sub, href]) => (
                <Link key={href} href={href} className="flex items-center justify-between px-4 py-2.5 transition hover:bg-slate-50">
                  <div>
                    <p className="font-semibold text-slate-900">{title}</p>
                    <p className="text-[11px] text-slate-500">{sub}</p>
                  </div>
                  <ArrowUpRight size={13} className="text-slate-400" />
                </Link>
              ))}
            </div>
          </div>
        </div>

        {/* Right Feed */}
        <div className="min-w-0 space-y-6">
          <div>
            <div className="mb-2.5 flex items-center justify-between">
              <h2 className="text-xs font-semibold text-slate-600">Recent Businesses</h2>
              <Link href="/admin/businesses" className="inline-flex items-center gap-1 text-xs font-semibold text-[#1d5744] hover:underline">
                Manage all <ArrowUpRight size={13} />
              </Link>
            </div>

            {filteredBusinesses.length ? (
              <div className={viewMode === "grid" ? "grid gap-3 sm:grid-cols-2" : "space-y-3"}>
                {filteredBusinesses.map((b) => (
                  <div key={b._id} className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 transition hover:border-[#1d5744]">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-[#f0f3ee] text-xs font-bold text-[#0a2e24]">
                          {b.name?.charAt(0)?.toUpperCase() || "B"}
                        </span>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <p className="truncate text-sm font-semibold text-slate-950">{b.name}</p>
                            {b.hasPendingEdit && (
                              <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-700">
                                Updated{b.changedFields?.length ? ` (${b.changedFields.length})` : ""}
                              </span>
                            )}
                          </div>
                          <p className="truncate text-xs text-slate-500">
                            {b.industry || "Business"} · {b.city || b.lifecycleStage || "India"}
                          </p>
                        </div>
                      </div>

                      {b.status === "pending" || b.hasPendingEdit ? (
                        <Link href="/admin/approvals" className="shrink-0 rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-semibold text-amber-800 hover:bg-amber-200">
                          Review →
                        </Link>
                      ) : (
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-emerald-200 bg-emerald-50 text-[#1d6f42]" title={b.status}>
                          <Check size={14} strokeWidth={2.5} />
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-slate-300 bg-white px-5 py-12 text-center text-xs text-slate-500">
                No matching businesses found.
              </div>
            )}
          </div>

          <div>
            <div className="mb-2.5 flex items-center justify-between">
              <h2 className="text-xs font-semibold text-slate-600">Latest Inquiries &amp; Revenue</h2>
              <Link href="/admin/inquiries" className="inline-flex items-center gap-1 text-xs font-semibold text-[#1d5744] hover:underline">
                All inquiries <ArrowUpRight size={13} />
              </Link>
            </div>
            <div className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white">
              {recentInquiries.length > 0 ? (
                recentInquiries.map((inq) => (
                  <Link key={inq._id} href="/admin/inquiries" className="flex items-center justify-between gap-3 px-4 py-3 text-xs hover:bg-slate-50">
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-slate-950">{inq.subject || inq.name}</p>
                      <p className="truncate text-[11px] text-slate-500">{inq.name} · {inq.email}</p>
                    </div>
                    <span className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase ${inq.status === "new" ? "bg-amber-100 text-amber-800" : "bg-emerald-50 text-emerald-700"}`}>
                      {inq.status}
                    </span>
                  </Link>
                ))
              ) : recentPayments.length > 0 ? (
                recentPayments.map((p) => (
                  <div key={p._id} className="flex items-center justify-between gap-3 px-4 py-3 text-xs">
                    <div className="min-w-0">
                      <p className="truncate font-semibold capitalize text-slate-950">{String(p.purpose || "payment").replace(/_/g, " ")}</p>
                      <p className="text-[11px] text-slate-500">{new Date(p.createdAt).toLocaleString("en-IN")}</p>
                    </div>
                    <span className="shrink-0 rounded-full bg-emerald-50 px-2.5 py-1 font-semibold text-emerald-700 tabular-nums">
                      {formatINR(p.amountInr)}
                    </span>
                  </div>
                ))
              ) : (
                <p className="px-5 py-10 text-center text-xs text-slate-500">No recent inquiries or payments yet.</p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function AdminDashboardPage() {
  return (
    <PanelAccessGate allowedRoles={["admin"]} panelTitle="Admin Console">
      <PanelShell title="Admin" subtitle="Overview" links={ADMIN_NAV}>
        <AdminOverviewInner />
      </PanelShell>
    </PanelAccessGate>
  );
}
