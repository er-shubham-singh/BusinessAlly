"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Bell,
  Briefcase,
  Building2,
  Check,
  CheckCircle2,
  CircleDollarSign,
  Globe2,
  Mail,
  RefreshCw,
  Search,
  Send,
  Smartphone,
  UserCheck,
  Users,
  Video,
} from "lucide-react";
import { PanelAccessGate, PanelShell } from "@/components/PanelShell";
import { ADMIN_NAV } from "@/lib/panel-nav";
import { apiFetch, ApiError } from "@/lib/api";
import { useUI } from "@/lib/ui-context";

interface SubStats {
  fcmConfigured: boolean;
  zohoEmailConfigured: boolean;
  googleMeetConfigured: boolean;
  zoomConfigured: boolean;
  totalDevices: number;
  guestDevices: number;
  businessDevices: number;
  investorDevices?: number;
  consultantDevices: number;
  clientDevices: number;
  mobileDevices: number;
  emailAccountsCount: number;
}

interface AdminUserRow {
  _id: string;
  name: string;
  email: string;
  role: string;
  fcmTokens?: string[];
}

interface BroadcastResult {
  inAppCount: number;
  push?: { sent?: number; failed?: number; skipped?: boolean; reason?: string; lastError?: string };
  email?: { sent?: number; failed?: number };
}

function Inner() {
  const { toast } = useUI();
  const [stats, setStats] = useState<SubStats>({
    fcmConfigured: false,
    zohoEmailConfigured: false,
    googleMeetConfigured: false,
    zoomConfigured: false,
    totalDevices: 0,
    guestDevices: 0,
    businessDevices: 0,
    investorDevices: 0,
    consultantDevices: 0,
    clientDevices: 0,
    mobileDevices: 0,
    emailAccountsCount: 0,
  });
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [sending, setSending] = useState(false);

  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [linkUrl, setLinkUrl] = useState("/");
  const [targets, setTargets] = useState<string[]>(["all"]);
  const [channels, setChannels] = useState({ push: true, email: true });
  const [extraEmails, setExtraEmails] = useState("");
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([]);
  const [userSearch, setUserSearch] = useState("");
  const [lastResult, setLastResult] = useState<BroadcastResult | null>(null);

  const loadStats = () => {
    Promise.all([
      apiFetch<{ data: SubStats }>("/notifications/subscribers").catch(() => null),
      apiFetch<{ items: AdminUserRow[] }>("/admin/users").catch(() => null),
    ]).then(([s, u]) => {
      if (s?.data) setStats(s.data);
      if (u?.items) setUsers(u.items);
    });
  };

  useEffect(() => {
    loadStats();
  }, []);

  const toggleCategory = (id: string) => {
    if (id === "all" || id === "selected") {
      setTargets([id]);
      return;
    }
    const base = targets.filter((t) => t !== "all" && t !== "selected");
    const next = base.includes(id) ? base.filter((t) => t !== id) : [...base, id];
    setTargets(next.length ? next : ["all"]);
  };

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return users;
    return users.filter((u) => `${u.name} ${u.email} ${u.role}`.toLowerCase().includes(q));
  }, [users, userSearch]);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!channels.push && !channels.email) {
      toast("Select at least one delivery channel.", "error");
      return;
    }
    const extraList = extraEmails
      .split(/[\s,;]+/)
      .map((em) => em.trim())
      .filter((em) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em));
    if (targets.includes("selected") && selectedUserIds.length === 0 && extraList.length === 0) {
      toast("Select at least one user or enter an email address.", "error");
      return;
    }
    setSending(true);
    setLastResult(null);
    try {
      const res = await apiFetch<BroadcastResult & { notified: number }>("/notifications/broadcast", {
        method: "POST",
        body: JSON.stringify({
          title: title.trim(),
          body: body.trim(),
          linkUrl: linkUrl.trim() || "/",
          audienceTargets: targets,
          userIds: targets.includes("selected") ? selectedUserIds : [],
          extraEmails: channels.email ? extraList : [],
          channels,
        }),
      });
      setLastResult(res);
      toast(`Broadcast delivered (${res.inAppCount} in-app, ${res.push?.sent || 0} push, ${res.email?.sent || 0} email)!`, "success");
      setTitle("");
      setBody("");
      setExtraEmails("");
      if (targets.includes("selected")) setSelectedUserIds([]);
      loadStats();
    } catch (err) {
      toast((err as ApiError).message, "error");
    } finally {
      setSending(false);
    }
  };

  const CATEGORIES = [
    { id: "all", label: "All (+ Guests)", icon: Globe2 },
    { id: "business", label: "Businesses", icon: Building2 },
    { id: "investor", label: "Investors", icon: CircleDollarSign },
    { id: "consultant", label: "Consultants", icon: Briefcase },
    { id: "client", label: "Users / Clients", icon: UserCheck },
    { id: "guest", label: "Guests Only", icon: Smartphone },
    { id: "selected", label: "Selected Users", icon: Users },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#1d5744]">
            <Bell size={12} /> Firebase FCM (Web + React Native) · Zoho Email · Google Meet
          </p>
          <h1 className="mt-1 text-xl font-bold text-[#0a2e24] dark:text-slate-50">
            Notification Broadcast Center
          </h1>
          <p className="text-xs text-slate-500">
            Send real-time mobile notification bar pushes, in-app alerts, and Zoho emails by category.
          </p>
        </div>
        <button
          type="button"
          onClick={loadStats}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
        >
          <RefreshCw size={13} /> Refresh
        </button>
      </div>

      {/* Live Channel & Subscriber KPIs */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="ba-card p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Subscribed Devices</span>
            <Smartphone size={15} className="text-[#1d5744]" />
          </div>
          <p className="mt-2 text-2xl font-bold tabular-nums">{stats.totalDevices}</p>
          <p className={`mt-0.5 text-[10px] font-bold ${stats.fcmConfigured ? "text-[#1d5744]" : "text-amber-700"}`}>
            {stats.fcmConfigured ? `FCM Ready ✓ (${stats.mobileDevices} mobile)` : "FCM Keys Missing"}
          </p>
        </div>
        <div className="ba-card p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Business Devices</span>
            <Building2 size={15} className="text-[#0a2e24]" />
          </div>
          <p className="mt-2 text-2xl font-bold tabular-nums">{stats.businessDevices}</p>
          <p className="mt-0.5 text-[10px] text-slate-500">Guests: {stats.guestDevices}</p>
        </div>
        <div className="ba-card p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Consultants / Clients</span>
            <Briefcase size={15} className="text-[#1d5744]" />
          </div>
          <p className="mt-2 text-2xl font-bold tabular-nums">
            {stats.consultantDevices} / {stats.clientDevices}
          </p>
          <p className={`mt-0.5 text-[10px] font-bold ${stats.zohoEmailConfigured ? "text-[#1d5744]" : "text-amber-700"}`}>
            {stats.zohoEmailConfigured ? `Zoho Email Ready (${stats.emailAccountsCount})` : "Zoho Email Missing"}
          </p>
        </div>
        <div className="ba-card p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Video Conferencing</span>
            <Video size={15} className="text-[#0a2e24]" />
          </div>
          <p className="mt-2 text-sm font-bold text-[#0a2e24] dark:text-slate-100">
            {stats.googleMeetConfigured ? "Google Meet Live ✓" : "Room Fallback"}
          </p>
          <p className="mt-0.5 text-[10px] text-slate-500">
            Zoom: {stats.zoomConfigured ? "Connected" : "Fallback Room"}
          </p>
        </div>
      </div>

      {/* Composer */}
      <form onSubmit={send} className="ba-card space-y-5 p-5 text-xs sm:p-6">
        {/* Delivery Channels */}
        <div>
          <p className="mb-2 font-bold text-[#0a2e24] dark:text-slate-100">1. Delivery Channels</p>
          <div className="grid gap-2.5 sm:grid-cols-2">
            {[
              {
                key: "push" as const,
                label: "In-App + Push (Web & React Native)",
                sub: "Shows inside mobile notification bar & live bell",
                Icon: Bell,
                ready: stats.fcmConfigured,
              },
              {
                key: "email" as const,
                label: "Email (Zoho ZeptoMail)",
                sub: `${stats.emailAccountsCount} active account(s) with email`,
                Icon: Mail,
                ready: stats.zohoEmailConfigured,
              },
            ].map((ch) => {
              const on = channels[ch.key];
              const Icon = ch.Icon;
              return (
                <button
                  key={ch.key}
                  type="button"
                  onClick={() => setChannels((prev) => ({ ...prev, [ch.key]: !prev[ch.key] }))}
                  className={`flex items-start justify-between gap-3 rounded-xl border p-3.5 text-left transition ${
                    on
                      ? "border-[#0a2e24] bg-[#eef1e8]/70 dark:border-emerald-500 dark:bg-emerald-950/40"
                      : "border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900"
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    <span className={`mt-0.5 flex h-8 w-8 items-center justify-center rounded-lg ${on ? "bg-[#0a2e24] text-[#dce4c9]" : "bg-slate-100 text-slate-500"}`}>
                      <Icon size={15} />
                    </span>
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="font-bold text-slate-950 dark:text-slate-100">{ch.label}</span>
                        <span className={`rounded-full px-1.5 py-0.5 text-[9px] font-bold uppercase ${ch.ready ? "bg-emerald-100 text-[#124034]" : "bg-amber-100 text-amber-800"}`}>
                          {ch.ready ? "Ready" : "Keys Missing"}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-slate-500">{ch.sub}</p>
                    </div>
                  </div>
                  <span className={`mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded border ${on ? "border-[#0a2e24] bg-[#0a2e24] text-white" : "border-slate-300"}`}>
                    {on && <Check size={12} strokeWidth={3} />}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Category Targeting */}
        <div>
          <p className="mb-2 font-bold text-[#0a2e24] dark:text-slate-100">2. Target Category / Audience</p>
          <div className="flex flex-wrap gap-2">
            {CATEGORIES.map((c) => {
              const Icon = c.icon;
              const active = targets.includes(c.id);
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => toggleCategory(c.id)}
                  className={`inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-[11px] font-semibold transition ${
                    active
                      ? "border-[#0a2e24] bg-[#0a2e24] text-[#dce4c9]"
                      : "border-slate-200 bg-white text-slate-700 hover:bg-[#eef1e8] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                  }`}
                >
                  <Icon size={13} /> {c.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected User Picker */}
        {targets.includes("selected") && (
          <div className="space-y-2.5 rounded-xl border border-[#c8d4b4] bg-[#faf8f4] p-4 dark:border-slate-700 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <p className="font-bold text-[#0a2e24] dark:text-slate-100">Pick Users ({selectedUserIds.length} selected)</p>
              {selectedUserIds.length > 0 && (
                <button type="button" onClick={() => setSelectedUserIds([])} className="text-[11px] font-semibold text-rose-600 hover:underline">
                  Clear
                </button>
              )}
            </div>
            <div className="flex h-9 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 dark:border-slate-700 dark:bg-slate-950">
              <Search size={13} className="text-slate-400" />
              <input value={userSearch} onChange={(e) => setUserSearch(e.target.value)} placeholder="Search name, email, or role..." className="min-w-0 flex-1 bg-transparent outline-none" />
            </div>
            <div className="max-h-48 divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-700 dark:bg-slate-950">
              {filteredUsers.map((u) => {
                const checked = selectedUserIds.includes(u._id);
                return (
                  <button
                    key={u._id}
                    type="button"
                    onClick={() =>
                      setSelectedUserIds((prev) =>
                        prev.includes(u._id) ? prev.filter((id) => id !== u._id) : [...prev, u._id]
                      )
                    }
                    className={`flex w-full items-center justify-between px-3 py-2 text-left ${checked ? "bg-[#eef1e8]/70" : "hover:bg-slate-50"}`}
                  >
                    <div>
                      <p className="font-semibold text-slate-900 dark:text-slate-100">{u.name}</p>
                      <p className="text-[10px] text-slate-500">{u.email} · {u.role}</p>
                    </div>
                    <span className={`flex h-4 w-4 items-center justify-center rounded border ${checked ? "border-[#0a2e24] bg-[#0a2e24] text-white" : "border-slate-300"}`}>
                      {checked && <Check size={10} strokeWidth={3} />}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="grid gap-3 sm:grid-cols-2">
          <input
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Notification Title *"
            className="h-10 rounded-lg border border-slate-200 bg-white px-3 dark:border-slate-700 dark:bg-slate-900"
          />
          <input
            value={linkUrl}
            onChange={(e) => setLinkUrl(e.target.value)}
            placeholder="Open link when tapped (e.g. /events, /businesses)"
            className="h-10 rounded-lg border border-slate-200 bg-white px-3 dark:border-slate-700 dark:bg-slate-900"
          />
        </div>

        <textarea
          required
          rows={3}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="Message shown in mobile notification bar, in-app bell & email..."
          className="w-full rounded-lg border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-900"
        />

        {channels.email && (
          <input
            value={extraEmails}
            onChange={(e) => setExtraEmails(e.target.value)}
            placeholder="Extra email(s) optional, comma separated (e.g. partner@domain.com)"
            className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 dark:border-slate-700 dark:bg-slate-900"
          />
        )}

        {lastResult && (
          <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-emerald-900">
            <CheckCircle2 size={15} className="mt-0.5 shrink-0 text-[#1d5744]" />
            <div className="space-y-0.5 text-[11px]">
              <p className="font-bold">Last Broadcast Summary</p>
              <p>
                In-App: <strong>{lastResult.inAppCount}</strong> · Push:{" "}
                <strong>{lastResult.push?.sent || 0}</strong> device(s)
                {lastResult.push?.reason ? ` (${lastResult.push.reason})` : ""} · Email (Zoho):{" "}
                <strong>{lastResult.email?.sent || 0}</strong> sent
                {lastResult.email?.failed ? ` (${lastResult.email.failed} failed)` : ""}
              </p>
            </div>
          </div>
        )}

        <button
          type="submit"
          disabled={sending}
          className="ba-btn-primary inline-flex h-10 items-center gap-1.5 rounded-lg px-6 font-semibold disabled:opacity-60"
        >
          <Send className="h-3.5 w-3.5" /> {sending ? "Sending..." : "Send Notification Now"}
        </button>
      </form>
    </div>
  );
}

export default function AdminNotificationsPage() {
  return (
    <PanelAccessGate allowedRoles={["admin"]} panelTitle="Admin Console">
      <PanelShell title="Admin Console" subtitle="Category push & email broadcasts" links={ADMIN_NAV}>
        <Inner />
      </PanelShell>
    </PanelAccessGate>
  );
}
