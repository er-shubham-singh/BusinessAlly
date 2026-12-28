"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  Bell,
  Briefcase,
  Building2,
  Check,
  CheckCircle2,
  Globe2,
  Handshake,
  Mail,
  RefreshCw,
  Search,
  Send,
  Smartphone,
  UserCheck,
  Users,
  Video,
  XCircle,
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
  phone?: string;
  whatsappNumber?: string;
  city?: string;
  isActive?: boolean;
  fcmTokens?: string[];
}

interface DeliveryDetail {
  userId: string;
  name: string;
  email: string;
  role: string;
  inApp: boolean;
  emailStatus: "delivered" | "failed" | "skipped" | "pending";
  emailReason?: string;
}

interface BroadcastResult {
  inAppCount: number;
  push?: { sent?: number; failed?: number; skipped?: boolean; reason?: string };
  email?: { sent?: number; failed?: number };
  deliverySummary?: {
    totalTargeted: number;
    delivered: number;
    notDelivered: number;
    emailDelivered: number;
    emailFailed: number;
    inAppDelivered: number;
    pushDelivered: number;
    pushFailed: number;
    details: DeliveryDetail[];
  };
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
  const [activeTab, setActiveTab] = useState<string>("all");
  const [channels, setChannels] = useState({ push: true, email: true });
  const [extraEmails, setExtraEmails] = useState("");
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([]);
  const [userSearch, setUserSearch] = useState("");
  const [lastResult, setLastResult] = useState<BroadcastResult | null>(null);

  const loadStats = () => {
    Promise.all([
      apiFetch<{ data: SubStats }>("/notifications/subscribers").catch(() => null),
      apiFetch<{ items: AdminUserRow[] }>("/admin/users?limit=500").catch(() => null),
    ]).then(([s, u]) => {
      if (s?.data) setStats(s.data);
      if (u?.items) {
        setUsers(u.items);
        setSelectedUserIds((prev) => (prev.length === 0 ? u.items.map((x) => x._id) : prev));
      }
    });
  };

  useEffect(() => {
    loadStats();
  }, []);

  // Users belonging to the currently active tab
  const tabUsers = useMemo(() => {
    if (activeTab === "guest") return [];
    if (activeTab === "all" || activeTab === "selected") return users;
    return users.filter((u) => u.role === activeTab);
  }, [users, activeTab]);

  // Search-filtered users within current tab
  const visibleUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return tabUsers;
    return tabUsers.filter((u) =>
      `${u.name} ${u.email} ${u.role} ${u.city || ""} ${u.whatsappNumber || ""} ${u.phone || ""}`
        .toLowerCase()
        .includes(q)
    );
  }, [tabUsers, userSearch]);

  const selectTab = (id: string) => {
    setActiveTab(id);
    setUserSearch("");
    if (id === "guest") {
      setSelectedUserIds([]);
      return;
    }
    if (id === "selected") {
      return; // keep admin's manual selection
    }
    const matching = id === "all" ? users : users.filter((u) => u.role === id);
    setSelectedUserIds(matching.map((u) => u._id));
  };

  const allVisibleSelected =
    visibleUsers.length > 0 && visibleUsers.every((u) => selectedUserIds.includes(u._id));

  const toggleAllVisible = () => {
    const visibleIds = visibleUsers.map((u) => u._id);
    if (allVisibleSelected) {
      setSelectedUserIds((prev) => prev.filter((id) => !visibleIds.includes(id)));
    } else {
      setSelectedUserIds((prev) => Array.from(new Set([...prev, ...visibleIds])));
    }
  };

  const toggleUser = (id: string) => {
    setSelectedUserIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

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

    if (activeTab !== "guest" && selectedUserIds.length === 0 && extraList.length === 0) {
      toast("Select at least one user checkbox or enter an email address.", "error");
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
          audienceTargets: activeTab === "guest" ? ["guest"] : ["selected"],
          userIds: activeTab === "guest" ? [] : selectedUserIds,
          extraEmails: channels.email ? extraList : [],
          channels,
        }),
      });
      setLastResult(res);
      const sum = res.deliverySummary;
      toast(
        sum
          ? `Sent to ${sum.delivered}/${sum.totalTargeted} user(s) · Email: ${sum.emailDelivered} delivered, ${sum.emailFailed} failed`
          : `Broadcast sent (${res.inAppCount} in-app, ${res.email?.sent || 0} email)!`,
        "success"
      );
      setTitle("");
      setBody("");
      setExtraEmails("");
      loadStats();
    } catch (err) {
      toast((err as ApiError).message || "Broadcast failed.", "error");
    } finally {
      setSending(false);
    }
  };

  const CATEGORIES = [
    { id: "all", label: "All (+ Guests)", icon: Globe2, count: users.length },
    { id: "business", label: "Businesses", icon: Building2, count: users.filter((u) => u.role === "business").length },
    { id: "consultant", label: "Consultants", icon: Briefcase, count: users.filter((u) => u.role === "consultant").length },
    { id: "partner", label: "Partners", icon: Handshake, count: users.filter((u) => u.role === "partner").length },
    { id: "client", label: "Users / Clients", icon: UserCheck, count: users.filter((u) => u.role === "client").length },
    { id: "guest", label: "Guests Only", icon: Smartphone, count: stats.guestDevices },
    { id: "selected", label: "Custom Selection", icon: Users, count: selectedUserIds.length },
  ];

  const ds = lastResult?.deliverySummary;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#1d5744]">
            <Bell size={12} /> Firebase FCM (Web + React Native) · Zoho Email · In-App Bell
          </p>
          <h1 className="mt-1 text-xl font-bold text-[#0a2e24] dark:text-slate-50">
            Notification Broadcast Center
          </h1>
          <p className="text-xs text-slate-500">
            Switch tabs to view matching users, check/uncheck recipients, send mail or notifications, and inspect exact delivery counts.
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
            <span>Total Accounts</span>
            <Users size={15} className="text-[#0a2e24]" />
          </div>
          <p className="mt-2 text-2xl font-bold tabular-nums">{users.length}</p>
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
          <p className="mt-0.5 text-[10px] text-slate-500">Zoom: {stats.zoomConfigured ? "Connected" : "Fallback Room"}</p>
        </div>
      </div>

      {/* Composer */}
      <form onSubmit={send} className="ba-card space-y-5 p-5 text-xs sm:p-6">
        {/* 1. Delivery Channels */}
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

        {/* 2. Target Category Tabs */}
        <div>
          <p className="mb-2 font-bold text-[#0a2e24] dark:text-slate-100">2. Target Category / Audience</p>
          <div className="flex flex-wrap gap-2">
            {CATEGORIES.map((c) => {
              const Icon = c.icon;
              const active = activeTab === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => selectTab(c.id)}
                  className={`inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-[11px] font-semibold transition ${
                    active
                      ? "border-[#0a2e24] bg-[#0a2e24] text-[#dce4c9]"
                      : "border-slate-200 bg-white text-slate-700 hover:bg-[#eef1e8] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                  }`}
                >
                  <Icon size={13} />
                  <span>{c.label}</span>
                  <span className={`rounded-full px-1.5 py-0.5 text-[9px] font-bold ${active ? "bg-white/20 text-white" : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"}`}>
                    {c.count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 3. Related Users Table with Checkboxes (updates live per selected tab!) */}
        {activeTab !== "guest" && (
          <div className="space-y-2.5 rounded-xl border border-[#c8d4b4] bg-[#faf8f4] p-4 dark:border-slate-700 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-bold text-[#0a2e24] dark:text-slate-100">
                  Recipients ({selectedUserIds.length} selected of {users.length} total · {visibleUsers.length} shown in this tab)
                </p>
                <p className="text-[10px] text-slate-500">
                  Check/uncheck individual users to send email or notifications only to selected accounts.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={toggleAllVisible}
                  className="rounded-lg border border-[#c8d4b4] bg-[#eef3e8] px-2.5 py-1 text-[11px] font-bold text-[#0a2e24]"
                >
                  {allVisibleSelected ? "Uncheck All Shown" : "Check All Shown"}
                </button>
                {selectedUserIds.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSelectedUserIds([])}
                    className="text-[11px] font-semibold text-rose-600 hover:underline"
                  >
                    Clear All
                  </button>
                )}
              </div>
            </div>

            <div className="flex h-9 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 dark:border-slate-700 dark:bg-slate-950">
              <Search size={13} className="text-slate-400" />
              <input
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Search by name, email, city, phone, or role..."
                className="min-w-0 flex-1 bg-transparent outline-none"
              />
            </div>

            <div className="max-h-72 overflow-y-auto rounded-lg border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-950">
              <table className="w-full text-left text-[11px]">
                <thead className="sticky top-0 bg-slate-50 text-[10px] uppercase tracking-wider text-slate-500 dark:bg-slate-900">
                  <tr>
                    <th className="w-10 px-3 py-2">
                      <input type="checkbox" checked={allVisibleSelected} onChange={toggleAllVisible} />
                    </th>
                    <th className="px-3 py-2">Name &amp; Email</th>
                    <th className="px-3 py-2">Role</th>
                    <th className="hidden px-3 py-2 sm:table-cell">Phone / WhatsApp</th>
                    <th className="hidden px-3 py-2 md:table-cell">City</th>
                    <th className="px-3 py-2 text-right">Devices</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {visibleUsers.map((u) => {
                    const checked = selectedUserIds.includes(u._id);
                    const phoneVal = u.whatsappNumber || u.phone || "—";
                    const devCount = u.fcmTokens?.length || 0;
                    return (
                      <tr
                        key={u._id}
                        onClick={() => toggleUser(u._id)}
                        className={`cursor-pointer transition ${checked ? "bg-[#eef3e8]/70 dark:bg-emerald-950/30" : "hover:bg-slate-50 dark:hover:bg-slate-900"}`}
                      >
                        <td className="px-3 py-2.5" onClick={(e) => e.stopPropagation()}>
                          <input type="checkbox" checked={checked} onChange={() => toggleUser(u._id)} />
                        </td>
                        <td className="px-3 py-2.5">
                          <p className="font-semibold text-[#0a2e24] dark:text-white">{u.name}</p>
                          <p className="text-[10px] text-slate-500">{u.email}</p>
                        </td>
                        <td className="px-3 py-2.5">
                          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                            {u.role}
                          </span>
                        </td>
                        <td className="hidden px-3 py-2.5 text-slate-600 sm:table-cell dark:text-slate-300">{phoneVal}</td>
                        <td className="hidden px-3 py-2.5 text-slate-500 md:table-cell">{u.city || "—"}</td>
                        <td className="px-3 py-2.5 text-right font-semibold tabular-nums text-[#1d5744]">
                          {devCount > 0 ? `${devCount} ✓` : "0"}
                        </td>
                      </tr>
                    );
                  })}
                  {visibleUsers.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-4 py-6 text-center text-slate-400">
                        No users found in this tab.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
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

        <button
          type="submit"
          disabled={sending}
          className="ba-btn-primary inline-flex h-10 items-center gap-1.5 rounded-lg px-6 font-semibold disabled:opacity-60"
        >
          <Send className="h-3.5 w-3.5" />
          {sending
            ? "Sending Broadcast..."
            : activeTab === "guest"
              ? "Send to Guest Devices"
              : `Send to ${selectedUserIds.length} Selected User${selectedUserIds.length === 1 ? "" : "s"}`}
        </button>
      </form>

      {/* Detailed Delivery Report */}
      {ds && (
        <div className="ba-card space-y-4 p-5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-sm font-bold text-[#0a2e24] dark:text-white">
              <CheckCircle2 className="h-4 w-4 text-[#1d5744]" /> Broadcast Delivery Report
            </h2>
            <span className="text-[11px] text-slate-500">
              Total Targeted: <strong>{ds.totalTargeted}</strong>
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3">
              <p className="text-[10px] font-bold uppercase text-emerald-800">Delivered Users</p>
              <p className="mt-1 text-2xl font-extrabold text-[#124034]">{ds.delivered}</p>
            </div>
            <div className="rounded-xl border border-red-200 bg-red-50 p-3">
              <p className="text-[10px] font-bold uppercase text-red-700">Not Delivered</p>
              <p className="mt-1 text-2xl font-extrabold text-red-700">{ds.notDelivered}</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-[#faf8f4] p-3">
              <p className="text-[10px] font-bold uppercase text-slate-500">Email Sent / Failed</p>
              <p className="mt-1 text-lg font-bold text-[#0a2e24]">
                {ds.emailDelivered} <span className="text-slate-400">/</span>{" "}
                <span className={ds.emailFailed > 0 ? "text-red-600" : "text-slate-500"}>{ds.emailFailed}</span>
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-[#faf8f4] p-3">
              <p className="text-[10px] font-bold uppercase text-slate-500">In-App / Push Sent</p>
              <p className="mt-1 text-lg font-bold text-[#0a2e24]">
                {ds.inAppDelivered} <span className="text-slate-400">/</span> {ds.pushDelivered}
              </p>
            </div>
          </div>

          {ds.details.length > 0 && (
            <div className="max-h-64 overflow-y-auto rounded-lg border border-slate-200 dark:border-slate-700">
              <table className="w-full text-left text-[11px]">
                <thead className="sticky top-0 bg-slate-50 text-[10px] uppercase text-slate-500 dark:bg-slate-900">
                  <tr>
                    <th className="px-3 py-2">Recipient</th>
                    <th className="px-3 py-2">Role</th>
                    <th className="px-3 py-2">In-App</th>
                    <th className="px-3 py-2">Email Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {ds.details.map((r, i) => (
                    <tr key={`${r.email}-${i}`}>
                      <td className="px-3 py-2">
                        <p className="font-semibold text-[#0a2e24] dark:text-white">{r.name}</p>
                        <p className="text-[10px] text-slate-500">{r.email}</p>
                      </td>
                      <td className="px-3 py-2 uppercase text-slate-500">{r.role}</td>
                      <td className="px-3 py-2">
                        {r.inApp ? (
                          <span className="inline-flex items-center gap-1 font-bold text-[#1d5744]">
                            <CheckCircle2 className="h-3.5 w-3.5" /> Sent
                          </span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="px-3 py-2">
                        {r.emailStatus === "delivered" ? (
                          <span className="inline-flex items-center gap-1 font-bold text-[#1d5744]">
                            <CheckCircle2 className="h-3.5 w-3.5" /> Delivered
                          </span>
                        ) : r.emailStatus === "failed" ? (
                          <span className="inline-flex items-center gap-1 font-bold text-red-600">
                            <XCircle className="h-3.5 w-3.5" /> Failed {r.emailReason ? `(${r.emailReason})` : ""}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-slate-400">
                            <AlertCircle className="h-3 w-3" /> Skipped
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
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
