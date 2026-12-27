"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Tag } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";
import { PanelAccessGate, PanelShell } from "@/components/PanelShell";
import { ADMIN_NAV } from "@/lib/panel-nav";
import { apiFetch } from "@/lib/api";
import { formatINR } from "@/lib/format";

interface Analytics {
  kpis: {
    usersCount: number;
    businessCount?: number;
    businessesCount: number;
    pendingApprovals: number;
    investorsCount?: number;
    activeBidsCount?: number;
    consultantsCount: number;
    coursesCount: number;
    eventsCount: number;
    blogsCount: number;
    totalRevenueInr: number;
    totalCommissionInr: number;
    pendingPayouts: number;
    newInquiries: number;
  };
  usersByRole: { role: string; count: number }[];
  revenueByPurpose: { purpose: string; total: number; count: number }[];
}

function AdminOverview() {
  const [data, setData] = useState<Analytics | null>(null);
  useEffect(() => {
    apiFetch<Analytics>("/admin/analytics")
      .then((d) => setData(d))
      .catch(() => {});
  }, []);

  const k = data?.kpis;
  const cards = [
    { label: "Total Revenue (Escrow)", value: formatINR(k?.totalRevenueInr || 0) },
    { label: "Platform Commission", value: formatINR(k?.totalCommissionInr || 0) },
    { label: "Pending Approvals", value: k?.pendingApprovals || 0 },
    { label: "Registered Users", value: k?.usersCount || 0 },
    { label: "Live Businesses", value: k?.businessesCount || 0 },
    { label: "Investors Network", value: k?.investorsCount || 0 },
    { label: "Active Bids", value: k?.activeBidsCount || 0 },
    { label: "Consultants", value: k?.consultantsCount || 0 },
    { label: "Pending Payouts", value: k?.pendingPayouts || 0 },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#0a2e24] dark:text-slate-50">BusinessAlly Admin Console</h1>
          <p className="text-xs text-slate-500">Executive platform metrics, approvals, escrow ledger &amp; publishing.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/admin/investors"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#c8d4b4] bg-white px-3.5 text-xs font-semibold text-[#0a2e24] hover:bg-[#eef1e8]"
          >
            Investors ({k?.investorsCount || 0})
          </Link>
          <Link
            href="/admin/coupons"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#c8d4b4] bg-[#eef1e8] px-3.5 text-xs font-semibold text-[#0a2e24] hover:bg-[#dce4c9]"
          >
            <Tag size={13} /> Manage Coupons (FREE100)
          </Link>
          <Link
            href="/admin/approvals"
            className="ba-btn-primary inline-flex h-9 items-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold"
          >
            Approval Queue ({k?.pendingApprovals || 0})
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {cards.map((c) => (
          <div key={c.label} className="ba-card p-4">
            <p className="text-[11px] text-slate-500">{c.label}</p>
            <p className="mt-1 text-xl font-bold text-[#0a2e24] dark:text-slate-50">{c.value}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <div className="ba-card p-5">
          <h2 className="mb-3 text-xs font-bold text-[#0a2e24] dark:text-slate-100">Users by Role</h2>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data?.usersByRole || []}>
                <XAxis dataKey="role" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="count" fill="#0a2e24" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className="ba-card p-5">
          <h2 className="mb-3 text-xs font-bold text-[#0a2e24] dark:text-slate-100">Revenue by Source (₹ INR)</h2>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data?.revenueByPurpose || []}>
                <XAxis dataKey="purpose" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="total" fill="#1d5744" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function AdminDashboardPage() {
  return (
    <PanelAccessGate allowedRoles={["admin"]} panelTitle="Admin Console">
      <PanelShell title="Admin Console" subtitle="Full platform control" links={ADMIN_NAV}>
        <AdminOverview />
      </PanelShell>
    </PanelAccessGate>
  );
}
