"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Building2,
  CheckCircle2,
  Globe2,
  RefreshCw,
  Server,
  TrendingUp,
  UserPlus,
  Users,
  Wallet,
} from "lucide-react";
import { PanelAccessGate, PanelShell } from "@/components/PanelShell";
import { TiltCard3D } from "@/components/TiltCard3D";
import { ADMIN_NAV } from "@/lib/panel-nav";
import { apiFetch } from "@/lib/api";
import { formatINR } from "@/lib/format";

const COLORS = ["#0a2e24", "#1d5744", "#0284c7", "#d97706", "#7c3aed", "#e11d48"];

function formatUptime(seconds: number) {
  const s = Math.max(0, Number(seconds || 0));
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (d > 0) return `${d}d ${h}h ${m}m`;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m ${s % 60}s`;
}

interface AnalyticsPayload {
  kpis: {
    usersCount: number;
    businessesCount: number;
    pendingApprovals: number;
    consultantsCount: number;
    partnersCount?: number;
    totalLogins?: number;
    newUsersLast7d?: number;
    totalRevenueInr: number;
    totalCommissionInr: number;
    pendingPayouts: number;
    newInquiries: number;
  };
  usersByRole: { role: string; count: number }[];
  revenueByPurpose: { purpose: string; total: number; count: number }[];
  byIndustry?: { _id: string; count: number }[];
  byLifecycleStage?: { _id: string; count: number }[];
  dailyAcquisition?: { label: string; businesses: number; consultants: number; partners: number; clients: number }[];
  systemHealth?: { status: string; uptimeSeconds: number; dbStatus: string; memoryRssMB: number; nodeVersion: string };
  readiness?: { zohoEmail: boolean; razorpay: boolean; cloudinary: boolean; firebase: boolean };
}

function AdminAnalyticsInner() {
  const [data, setData] = useState<AnalyticsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"overview" | "acquisition" | "health">("overview");

  const load = useCallback(async (force = false) => {
    setLoading(true);
    try {
      const res = await apiFetch<AnalyticsPayload>(`/admin/analytics${force ? "?refresh=1" : ""}`);
      setData(res);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(false); }, [load]);

  const stageData = (data?.byLifecycleStage || []).map((item) => ({
    name: item._id || "Unspecified",
    businesses: item.count,
  }));

  const industryPie = (data?.byIndustry || []).slice(0, 6).map((item) => ({
    name: item._id || "Other",
    value: item.count,
  }));

  const industryBar = (data?.byIndustry || []).map((item) => ({
    name: (item._id || "Other").length > 18 ? `${item._id.slice(0, 18)}…` : item._id || "Other",
    businesses: item.count,
  }));

  const k = data?.kpis;
  const h = data?.systemHealth;

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-xl font-semibold text-slate-950 dark:text-white">Analytics, Reports &amp; Monitoring</h1>
          <p className="text-xs text-slate-500">Ecosystem sectors, daily user acquisition, revenue sources, uptime &amp; service readiness.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {h && (
            <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-bold ${h.status === "healthy" ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-amber-200 bg-amber-50 text-amber-800"}`}>
              <span className={`h-2 w-2 rounded-full ${h.status === "healthy" ? "bg-emerald-500" : "bg-amber-500"}`} />
              {h.status === "healthy" ? "API Healthy" : "Degraded"} · {formatUptime(h.uptimeSeconds)}
            </span>
          )}
          <button type="button" onClick={() => load(true)} className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:border-[#1d5744]">
            <RefreshCw size={13} className={loading ? "animate-spin" : ""} /> Refresh
          </button>
        </div>
      </header>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {([
          ["overview", "Overview & Sectors"],
          ["acquisition", "Daily Acquisition & Revenue"],
          ["health", "Health & Readiness"],
        ] as const).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setActiveTab(id)}
            className={`h-9 rounded-xl border px-3.5 text-xs font-semibold transition ${activeTab === id ? "border-[#0a2e24] bg-[#0a2e24] text-white" : "border-slate-200 bg-white text-slate-700 hover:border-[#1d5744]"}`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* 5-Card KPI Strip */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-5">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Live Businesses</span>
            <Building2 size={15} className="text-[#1d5744]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-950 tabular-nums">{Number(k?.businessesCount || 0).toLocaleString("en-IN")}</p>
          <p className="text-[11px] text-slate-500">{k?.pendingApprovals || 0} pending review</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Registered Users</span>
            <UserPlus size={15} className="text-emerald-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-950 tabular-nums">{k?.usersCount || 0}</p>
          <p className="text-[11px] text-emerald-700">+{k?.newUsersLast7d || 0} last 7 days</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Total Sign-Ins</span>
            <TrendingUp size={15} className="text-sky-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-950 tabular-nums">{k?.totalLogins || 0}</p>
          <p className="text-[11px] text-slate-500">{k?.consultantsCount || 0} consultants · {k?.partnersCount || 0} partners</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Escrow Revenue</span>
            <Wallet size={15} className="text-[#0a2e24]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-950 tabular-nums">{formatINR(k?.totalRevenueInr || 0)}</p>
          <p className="text-[11px] text-emerald-700">{formatINR(k?.totalCommissionInr || 0)} commission</p>
        </div>

        <div className="col-span-2 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm xl:col-span-1">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Pending Queue</span>
            <Users size={15} className="text-amber-500" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-950 tabular-nums">{(k?.pendingApprovals || 0) + (k?.pendingPayouts || 0) + (k?.newInquiries || 0)}</p>
          <p className="text-[11px] text-slate-500">{k?.pendingPayouts || 0} payouts · {k?.newInquiries || 0} inquiries</p>
        </div>
      </div>

      {loading && !data ? (
        <div className="rounded-2xl border border-slate-200 bg-white px-5 py-12 text-center text-sm text-slate-500">Loading live analytics...</div>
      ) : activeTab === "overview" ? (
        <div className="grid gap-6 lg:grid-cols-2">
          <TiltCard3D className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-base font-semibold text-slate-950">Businesses by Lifecycle Stage</h2>
            <p className="text-xs text-slate-500">Distribution across Idea, MVP, Growth, Mature, etc.</p>
            <div className="mt-4 h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stageData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="businesses" fill="#1d5744" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </TiltCard3D>

          <TiltCard3D className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-base font-semibold text-slate-950">Top Industries Share</h2>
            <p className="text-xs text-slate-500">Top 6 approved directory categories</p>
            <div className="mt-4 h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={industryPie} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={92} label>
                    {industryPie.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </TiltCard3D>

          <TiltCard3D className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-2">
            <h2 className="text-base font-semibold text-slate-950">Top 10 Business Categories</h2>
            <div className="mt-4 h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={industryBar}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="businesses" fill="#0a2e24" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </TiltCard3D>
        </div>
      ) : activeTab === "acquisition" ? (
        <div className="space-y-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-base font-semibold text-slate-950">Daily User Acquisition (Last 14 Days · IST)</h2>
            <p className="text-xs text-slate-500">New Business, Consultant, Partner &amp; Client accounts per day</p>
            <div className="mt-4 h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data?.dailyAcquisition || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="businesses" name="Businesses" stackId="a" fill="#0a2e24" />
                  <Bar dataKey="consultants" name="Consultants" stackId="a" fill="#7c3aed" />
                  <Bar dataKey="partners" name="Partners" stackId="a" fill="#1d5744" />
                  <Bar dataKey="clients" name="Clients" stackId="a" fill="#0284c7" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="mb-3 text-base font-semibold text-slate-950">Users by Role</h2>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data?.usersByRole || []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="role" tick={{ fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="count" fill="#0a2e24" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="mb-3 text-base font-semibold text-slate-950">Revenue by Source (₹ INR)</h2>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data?.revenueByPurpose || []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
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
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-950">
              <Server size={16} className="text-emerald-600" /> Server Uptime &amp; Health
            </div>
            <dl className="mt-3 grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl bg-slate-50 p-3">
                <dt className="text-slate-500">Status</dt>
                <dd className="mt-1 font-bold uppercase text-emerald-700">{h?.status || "unknown"}</dd>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <dt className="text-slate-500">Uptime</dt>
                <dd className="mt-1 font-bold text-slate-950">{formatUptime(h?.uptimeSeconds || 0)}</dd>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <dt className="text-slate-500">MongoDB</dt>
                <dd className="mt-1 font-bold capitalize text-emerald-700">{h?.dbStatus || "unknown"}</dd>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <dt className="text-slate-500">Memory (RSS)</dt>
                <dd className="mt-1 font-bold text-slate-950">{h?.memoryRssMB || 0} MB</dd>
              </div>
            </dl>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-950">
              <Globe2 size={16} className="text-[#1d5744]" /> Integration Readiness
            </div>
            <ul className="mt-3 space-y-2 text-xs text-slate-700">
              {[
                { label: "Zoho CPaaS Email", ok: Boolean(data?.readiness?.zohoEmail) },
                { label: "Razorpay Checkout", ok: Boolean(data?.readiness?.razorpay) },
                { label: "Cloudinary Storage", ok: Boolean(data?.readiness?.cloudinary) },
                { label: "Firebase Auth & FCM", ok: Boolean(data?.readiness?.firebase) },
              ].map((item) => (
                <li key={item.label} className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2">
                  <span>{item.label}</span>
                  <span className={`inline-flex items-center gap-1 font-bold ${item.ok ? "text-emerald-700" : "text-amber-700"}`}>
                    <CheckCircle2 size={13} /> {item.ok ? "Configured" : "Not Set"}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}

export default function AdminAnalyticsPage() {
  return (
    <PanelAccessGate allowedRoles={["admin"]} panelTitle="Admin Console">
      <PanelShell title="Admin" subtitle="Analytics & Monitoring" links={ADMIN_NAV}>
        <AdminAnalyticsInner />
      </PanelShell>
    </PanelAccessGate>
  );
}
