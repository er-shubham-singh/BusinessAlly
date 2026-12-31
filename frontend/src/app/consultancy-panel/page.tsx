"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Calendar,
  Clock,
  Landmark,
  LayoutDashboard,
  Link2,
  MessageCircle,
  Plus,
  RefreshCw,
  Trash2,
  UserCog,
  Users,
  Wallet,
} from "lucide-react";
import { PanelAccessGate, PanelShell } from "@/components/PanelShell";
import { CONSULTANT_NAV } from "@/lib/panel-nav";
import { DeleteAccountCard } from "@/components/DeleteAccountCard";
import { CONSULTANT_EXPERTISE_FIELDS, INDUSTRIES } from "@/lib/constants";
import { apiFetch, ApiError } from "@/lib/api";
import { useUI } from "@/lib/ui-context";
import { formatDateIN, formatINR } from "@/lib/format";
import { MeetingJoinControl } from "@/components/MeetingJoinControl";
import { UpcomingMeetingPopup } from "@/components/UpcomingMeetingPopup";
import { BookingChatPanel } from "@/components/BookingChatPanel";

interface Slot {
  _id: string;
  date: string;
  startTime: string;
  endTime: string;
  allowedPlatform: string;
  isBooked: boolean;
  bookedByName?: string;
  meetingPlatform?: string;
  meetingStatus?: string;
  canJoin?: boolean;
  meetingUrl?: string;
  calendarUrl?: string;
  scheduledStart?: string;
}

interface BookingRow {
  _id: string;
  scheduledStart: string;
  platform: string;
  amountInr: number;
  commissionInr: number;
  payoutInr: number;
  hours?: number;
  agenda?: string;
  status: string;
  canJoin: boolean;
  meetingUrl: string;
  calendarUrl?: string;
  meetingStatus?: string;
  unreadCount?: number;
  chatOpen?: boolean;
  clientId?: { name: string; email: string; phone?: string; companyName?: string };
}

interface PayoutRow {
  _id: string;
  weekLabel: string;
  grossAmountInr: number;
  commissionInr: number;
  netAmountInr: number;
  status: string;
  referenceNote?: string;
  paidAt?: string;
  createdAt?: string;
}

interface WalletSummary {
  commissionPct: number;
  grossEarnedInr: number;
  platformFeeInr: number;
  netEarnedInr: number;
  paidOutInr: number;
  pendingInr: number;
  availableBalanceInr: number;
  totalHours: number;
  totalSubscribers: number;
  totalBookings: number;
}

const TABS = [
  { id: "overview", label: "Overview & Graphs", icon: LayoutDashboard },
  { id: "slots", label: "Time Slots", icon: Calendar },
  { id: "subscribers", label: "Subscribers", icon: Users },
  { id: "chat", label: "Session Chat", icon: MessageCircle },
  { id: "payouts", label: "Earnings & Payouts", icon: Wallet },
  { id: "profile", label: "Profile & Credentials", icon: UserCog },
  { id: "bank", label: "Bank / UPI Details", icon: Landmark },
] as const;

type TabId = (typeof TABS)[number]["id"];

const CONSULTATION_MODES = ["Google Meet", "Zoom", "Phone Call", "WhatsApp"];
const RESPONSE_TIMES = ["Within 1 hr", "Within 2 hrs", "Within 6 hrs", "Within 24 hrs", "Within 2 days"];

function getTomorrowIso() {
  const d = new Date(Date.now() + 24 * 60 * 60 * 1000);
  return d.toISOString().slice(0, 10);
}

function Inner() {
  const { toast, unreadConsultancyMessages, unreadConsultancyByBooking } = useUI();
  const [activeTab, setActiveTab] = useState<TabId>("overview");
  const [selectedChatBookingId, setSelectedChatBookingId] = useState("");
  const [bookings, setBookings] = useState<BookingRow[]>([]);
  const [slots, setSlots] = useState<Slot[]>([]);
  const [payouts, setPayouts] = useState<PayoutRow[]>([]);
  const [chartSeries, setChartSeries] = useState<{ label: string; gross: number; net: number; bookings: number }[]>([]);
  const [weekLabel, setWeekLabel] = useState("Weekly Payout Cycle");
  const [wallet, setWallet] = useState<WalletSummary>({
    commissionPct: 20,
    grossEarnedInr: 0,
    platformFeeInr: 0,
    netEarnedInr: 0,
    paidOutInr: 0,
    pendingInr: 0,
    availableBalanceInr: 0,
    totalHours: 0,
    totalSubscribers: 0,
    totalBookings: 0,
  });
  const [stats, setStats] = useState({ totalBookings: 0, upcomingCount: 0, totalEarnings: 0, openSlots: 0 });

  // Custom meeting URL editor
  const [editingId, setEditingId] = useState("");
  const [customUrl, setCustomUrl] = useState("");
  const [savingId, setSavingId] = useState("");

  // Time slots
  const [slotForm, setSlotForm] = useState({ date: "", startTime: "10:00", endTime: "11:00", allowedPlatform: "both" });
  const [addingSlot, setAddingSlot] = useState(false);

  // Payout / withdrawal
  const [bankForm, setBankForm] = useState({ upiId: "", accountHolder: "", accountNumber: "", ifscCode: "", bankName: "" });
  const [savingBank, setSavingBank] = useState(false);
  const [withdrawAmount, setWithdrawAmount] = useState("");
  const [withdrawNote, setWithdrawNote] = useState("");
  const [requestingWithdraw, setRequestingWithdraw] = useState(false);

  // Profile & 5 structured sections (matching investorBuddy)
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileForm, setProfileForm] = useState({
    name: "",
    headline: "",
    expertiseField: CONSULTANT_EXPERTISE_FIELDS[0],
    currentRole: "",
    company: "",
    hourlyFeeInr: 1500,
    minHours: 1,
    experienceYears: 5,
    availability: "Available",
    responseTime: "Within 24 hrs",
    timezone: "IST (UTC+5:30)",
    city: "",
    languages: "English, Hindi",
    avatarUrl: "",
    portfolioUrl: "",
    skills: "",
    consultationModes: ["Google Meet", "Zoom"],
    industriesServed: [] as string[],
    bio: "",
    highlights: "",
    education: "",
    workExperience: [] as { title: string; company: string; startYear: string; endYear: string; description: string }[],
    educationHistory: [] as { degree: string; institution: string; fieldOfStudy: string; graduationYear: string }[],
    certifications: [] as { title: string; issuer: string; year: string; credentialUrl: string }[],
    email: "",
    phone: "",
    whatsapp: "",
    linkedinUrl: "",
    meetingBaseUrl: "",
  });

  const load = useCallback(() => {
    apiFetch<{
      profile: Record<string, unknown> | null;
      bookings: BookingRow[];
      payouts: PayoutRow[];
      payoutDetails: Record<string, string>;
      currentWeekLabel: string;
      wallet: WalletSummary;
      chartSeries: typeof chartSeries;
      stats: typeof stats;
    }>("/consultants/me/dashboard")
      .then((d) => {
        setBookings(d.bookings || []);
        setPayouts(d.payouts || []);
        setChartSeries(d.chartSeries || []);
        if (d.currentWeekLabel) setWeekLabel(d.currentWeekLabel);
        if (d.wallet) {
          setWallet(d.wallet);
          if (d.wallet.availableBalanceInr > 0) {
            setWithdrawAmount(String(d.wallet.availableBalanceInr));
          }
        }
        if (d.stats) setStats(d.stats);
        const p = d.profile as Record<string, unknown> | null;
        if (p) {
          setSlots((p.timeSlots as Slot[]) || []);
          setProfileForm({
            name: String(p.name || ""),
            headline: String(p.headline || ""),
            expertiseField: String(p.expertiseField || CONSULTANT_EXPERTISE_FIELDS[0]),
            currentRole: String(p.currentRole || ""),
            company: String(p.company || ""),
            hourlyFeeInr: Number(p.hourlyFeeInr || 1500),
            minHours: Number(p.minHours || 1),
            experienceYears: Number(p.experienceYears || 5),
            availability: String(p.availability || "Available"),
            responseTime: String(p.responseTime || "Within 24 hrs"),
            timezone: String(p.timezone || "IST (UTC+5:30)"),
            city: String(p.city || ""),
            languages: Array.isArray(p.languages) ? p.languages.join(", ") : "English, Hindi",
            avatarUrl: String(p.avatarUrl || ""),
            portfolioUrl: String(p.portfolioUrl || ""),
            skills: Array.isArray(p.skills) ? p.skills.join(", ") : "",
            consultationModes: Array.isArray(p.consultationModes) && p.consultationModes.length ? (p.consultationModes as string[]) : ["Google Meet", "Zoom"],
            industriesServed: Array.isArray(p.industriesServed) ? (p.industriesServed as string[]) : [],
            bio: String(p.bio || ""),
            highlights: String(p.highlights || ""),
            education: String(p.education || ""),
            workExperience: Array.isArray(p.workExperience) ? (p.workExperience as typeof profileForm.workExperience) : [],
            educationHistory: Array.isArray(p.educationHistory) ? (p.educationHistory as typeof profileForm.educationHistory) : [],
            certifications: Array.isArray(p.certifications) ? (p.certifications as typeof profileForm.certifications) : [],
            email: String(p.email || ""),
            phone: String(p.phone || ""),
            whatsapp: String(p.whatsapp || ""),
            linkedinUrl: String(p.linkedinUrl || ""),
            meetingBaseUrl: String(p.meetingBaseUrl || ""),
          });
        }
        const pd = d.payoutDetails || {};
        setBankForm({
          upiId: pd.upiId || "",
          accountHolder: pd.accountHolder || "",
          accountNumber: pd.accountNumber || "",
          ifscCode: pd.ifscCode || "",
          bankName: pd.bankName || "",
        });
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    load();
    if (typeof window !== "undefined") {
      const sp = new URLSearchParams(window.location.search);
      const t = sp.get("tab") as TabId | null;
      const b = sp.get("booking");
      if (t && TABS.some((x) => x.id === t)) setActiveTab(t);
      if (b) setSelectedChatBookingId(b);
    }
  }, [load]);

  const addSlot = async (e: React.FormEvent | null, quick?: typeof slotForm) => {
    if (e) e.preventDefault();
    const payload = quick || slotForm;
    if (!payload.date || !payload.startTime || !payload.endTime) {
      toast("Select date, start time & end time.", "error");
      return;
    }
    setAddingSlot(true);
    try {
      await apiFetch("/consultants/me/slots", { method: "POST", body: JSON.stringify(payload) });
      toast("Time slot published!", "success");
      load();
    } catch (err) {
      toast((err as ApiError).message, "error");
    } finally {
      setAddingSlot(false);
    }
  };

  const deleteSlot = async (id: string) => {
    try {
      await apiFetch(`/consultants/me/slots/${id}`, { method: "DELETE" });
      toast("Slot removed.", "info");
      load();
    } catch (err) {
      toast((err as ApiError).message, "error");
    }
  };

  const updateMeetingLink = async (bookingId: string, opts: { regenerate?: boolean; meetingUrl?: string }) => {
    setSavingId(bookingId);
    try {
      const res = await apiFetch<{ message: string }>(`/consultants/bookings/${bookingId}/meeting`, {
        method: "PATCH",
        body: JSON.stringify(opts),
      });
      toast(res.message || "Meeting link updated!", "success");
      setEditingId("");
      setCustomUrl("");
      load();
    } catch (err) {
      toast((err as ApiError).message || "Unable to update meeting link.", "error");
    } finally {
      setSavingId("");
    }
  };

  const saveBank = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingBank(true);
    try {
      const res = await apiFetch<{ message: string }>("/consultants/me/payout-details", {
        method: "PUT",
        body: JSON.stringify(bankForm),
      });
      toast(res.message || "Bank / UPI details saved!", "success");
      load();
    } catch (err) {
      toast((err as ApiError).message || "Failed to save payout details.", "error");
    } finally {
      setSavingBank(false);
    }
  };

  const requestWithdrawal = async (e: React.FormEvent) => {
    e.preventDefault();
    setRequestingWithdraw(true);
    try {
      const res = await apiFetch<{ message: string }>("/consultants/me/withdrawals", {
        method: "POST",
        body: JSON.stringify({ amountInr: Number(withdrawAmount || 0), notes: withdrawNote.trim() }),
      });
      toast(res.message || "Withdrawal request submitted!", "success");
      setWithdrawNote("");
      load();
    } catch (err) {
      toast((err as ApiError).message || "Withdrawal failed.", "error");
    } finally {
      setRequestingWithdraw(false);
    }
  };

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await apiFetch("/consultants/me/profile", {
        method: "PUT",
        body: JSON.stringify({
          ...profileForm,
          hourlyFeeInr: Number(profileForm.hourlyFeeInr || 1000),
          minHours: Number(profileForm.minHours || 1),
          experienceYears: Number(profileForm.experienceYears || 0),
          skills: profileForm.skills.split(",").map((s) => s.trim()).filter(Boolean),
          languages: profileForm.languages.split(",").map((s) => s.trim()).filter(Boolean),
        }),
      });
      toast("Full consultancy profile saved!", "success");
      load();
    } catch (err) {
      toast((err as ApiError).message || "Failed to save profile.", "error");
    } finally {
      setSavingProfile(false);
    }
  };

  const toggleArr = (field: "consultationModes" | "industriesServed", val: string) => {
    setProfileForm((f) => ({
      ...f,
      [field]: f[field].includes(val) ? f[field].filter((x) => x !== val) : [...f[field], val],
    }));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#0a2e24] dark:text-slate-50">Consultant Dashboard</h1>
          <p className="text-xs text-slate-500">
            Escrow-protected weekly payouts · 30-min link unlock · 30m &amp; 5m dual reminders.
          </p>
        </div>
        <span className="rounded-full border border-[#c8d4b4] bg-[#eef1e8] px-3 py-1 text-[11px] font-semibold text-[#0a2e24]">
          {weekLabel}
        </span>
      </div>

      {/* Profile Approval Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-xs dark:border-slate-800 dark:bg-[#0e1f19]">
        <span className="font-medium text-slate-700 dark:text-slate-200">
          Keep your credentials up to date so clients trust and book you. Approval is required before appearing on the main Consultants panel.
        </span>
        <Link
          href="/consultancy-panel/profile"
          className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg bg-[#0a2e24] px-3.5 text-[11px] font-bold text-[#dce4c9] hover:opacity-95"
        >
          Manage Profile &amp; Approval →
        </Link>
      </div>

      {/* Tab Bar (investorBuddy parity) */}
      <div className="flex flex-wrap gap-1.5 rounded-2xl border border-slate-200 bg-white p-1.5 dark:border-slate-800 dark:bg-[#0e1f19]">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex h-9 items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold transition ${
                active
                  ? "bg-[#0a2e24] text-[#dce4c9]"
                  : "text-slate-600 hover:bg-[#eef1e8] hover:text-[#0a2e24] dark:text-slate-300"
              }`}
            >
              <Icon size={14} /> {tab.label}
              {tab.id === "chat" && unreadConsultancyMessages > 0 && (
                <span className="ml-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-400 px-1 text-[10px] font-bold text-[#0a2e24]">
                  {unreadConsultancyMessages}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* OVERVIEW */}
      {activeTab === "overview" && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <div className="ba-card p-4">
              <p className="text-[11px] text-slate-500">Gross Revenue (Escrow)</p>
              <p className="mt-1 text-2xl font-bold">{formatINR(wallet.grossEarnedInr)}</p>
              <p className="mt-0.5 text-[10px] text-amber-700">-{formatINR(wallet.platformFeeInr)} ({wallet.commissionPct}% fee)</p>
            </div>
            <div className="ba-card p-4">
              <p className="text-[11px] text-slate-500">Available to Withdraw</p>
              <p className="mt-1 text-2xl font-bold text-[#1d5744] dark:text-emerald-400">
                {formatINR(wallet.availableBalanceInr)}
              </p>
              <p className="mt-0.5 text-[10px] text-slate-500">Pending: {formatINR(wallet.pendingInr)}</p>
            </div>
            <div className="ba-card p-4">
              <p className="text-[11px] text-slate-500">Total Paid Out</p>
              <p className="mt-1 text-2xl font-bold">{formatINR(wallet.paidOutInr)}</p>
              <p className="mt-0.5 text-[10px] text-slate-500">{wallet.totalBookings} paid sessions</p>
            </div>
            <div className="ba-card p-4">
              <p className="text-[11px] text-slate-500">Open Time Slots</p>
              <p className="mt-1 text-2xl font-bold">{stats.openSlots}</p>
              <p className="mt-0.5 text-[10px] text-slate-500">{stats.upcomingCount} upcoming</p>
            </div>
          </div>

          {/* Weekly Payout Banner */}
          <div className="flex flex-col justify-between gap-4 rounded-2xl border border-[#c8d4b4] bg-[#eef1e8]/70 p-5 sm:flex-row sm:items-center dark:border-emerald-800 dark:bg-emerald-950/30">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#1d5744] dark:text-[#9ee0b5]">
                {weekLabel}
              </p>
              <p className="mt-1 text-sm font-bold text-[#0a2e24] dark:text-white">
                Available for weekly withdrawal: {formatINR(wallet.availableBalanceInr)}
              </p>
              <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                PairWork holds <strong>{wallet.commissionPct}%</strong> platform fee on each booking; you receive <strong>{100 - wallet.commissionPct}%</strong> net payout weekly to your saved UPI or Bank account whenever you request withdrawal.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab("payouts")}
              className="ba-btn-primary h-10 shrink-0 rounded-xl px-5 text-xs font-semibold"
            >
              Request Weekly Payout →
            </button>
          </div>

          {/* 14-day Revenue Chart */}
          <div className="ba-card p-5">
            <h2 className="mb-4 text-xs font-bold text-[#0a2e24] dark:text-slate-100">
              14-Day Gross vs Net Earnings (₹ INR)
            </h2>
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartSeries}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.25} />
                  <XAxis dataKey="label" tick={{ fontSize: 10 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="gross" name="Gross (INR)" fill="#0a2e24" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="net" name="Your Net (INR)" fill="#4fa068" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {/* TIME SLOTS (exact investorBuddy 2-col layout) */}
      {activeTab === "slots" && (
        <div className="grid gap-6 lg:grid-cols-[0.9fr_1.1fr]">
          <form onSubmit={(e) => addSlot(e)} className="ba-card h-fit space-y-4 p-6">
            <div>
              <h2 className="text-base font-bold text-[#0a2e24] dark:text-white">Add Available Time Slot</h2>
              <p className="text-xs text-slate-500">
                Both parties get a shared Google Meet or Zoom link <strong>30 min before start</strong> with 30m &amp; 5m reminders.
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {[
                { label: "Tomorrow 10–11 AM", startTime: "10:00", endTime: "11:00" },
                { label: "Tomorrow 3–4 PM", startTime: "15:00", endTime: "16:00" },
                { label: "Tomorrow 6–7 PM", startTime: "18:00", endTime: "19:00" },
              ].map((q) => (
                <button
                  key={q.label}
                  type="button"
                  disabled={addingSlot}
                  onClick={() => addSlot(null, { date: getTomorrowIso(), startTime: q.startTime, endTime: q.endTime, allowedPlatform: slotForm.allowedPlatform })}
                  className="rounded-full border border-slate-200 bg-[#faf8f4] px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:border-[#1d5744] hover:bg-[#eef1e8]"
                >
                  + {q.label}
                </button>
              ))}
            </div>
            <label className="block text-xs font-semibold">
              Date *
              <input required type="date" value={slotForm.date} onChange={(e) => setSlotForm({ ...slotForm, date: e.target.value })} className="mt-1.5 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs dark:border-slate-700 dark:bg-slate-900" />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block text-xs font-semibold">
                Start Time *
                <input required type="time" value={slotForm.startTime} onChange={(e) => setSlotForm({ ...slotForm, startTime: e.target.value })} className="mt-1.5 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs dark:border-slate-700 dark:bg-slate-900" />
              </label>
              <label className="block text-xs font-semibold">
                End Time *
                <input required type="time" value={slotForm.endTime} onChange={(e) => setSlotForm({ ...slotForm, endTime: e.target.value })} className="mt-1.5 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs dark:border-slate-700 dark:bg-slate-900" />
              </label>
            </div>
            <label className="block text-xs font-semibold">
              Allowed Meeting Platform
              <select value={slotForm.allowedPlatform} onChange={(e) => setSlotForm({ ...slotForm, allowedPlatform: e.target.value })} className="mt-1.5 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-900">
                <option value="both">Client chooses (Google Meet or Zoom)</option>
                <option value="google_meet">Google Meet only</option>
                <option value="zoom">Zoom only</option>
              </select>
            </label>
            <button disabled={addingSlot} className="ba-btn-primary h-10 w-full rounded-xl text-xs font-semibold disabled:opacity-50">
              {addingSlot ? "Adding slot..." : "Add Time Slot"}
            </button>
          </form>

          <div className="ba-card p-6">
            <h2 className="text-base font-bold text-[#0a2e24] dark:text-white">Your Time Slots ({slots.length})</h2>
            <div className="mt-3 space-y-2.5">
              {slots.length === 0 ? (
                <p className="py-10 text-center text-xs text-slate-500">No slots published yet. Add one on the left!</p>
              ) : (
                slots.map((s) => (
                  <div key={s._id} className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3.5 text-xs ${s.isBooked ? "border-emerald-200 bg-emerald-50/70 dark:border-emerald-800 dark:bg-emerald-950/30" : "border-slate-200 bg-[#faf8f4] dark:border-slate-700 dark:bg-slate-900"}`}>
                    <div>
                      <p className="flex items-center gap-1.5 font-bold text-[#0a2e24] dark:text-white">
                        <Calendar size={13} className="text-[#1d5744]" /> {s.date} · {s.startTime} – {s.endTime} IST
                      </p>
                      <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-300">
                        <Clock size={11} />{" "}
                        {s.isBooked ? `Booked by ${s.bookedByName || "Client"}` : `Open · ${s.allowedPlatform.replace("_", " ")}`}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {s.isBooked && s.scheduledStart && (
                        <MeetingJoinControl booking={{ _id: s._id, scheduledStart: s.scheduledStart, platform: s.meetingPlatform || "google_meet", meetingUrl: s.meetingUrl, calendarUrl: s.calendarUrl, canJoin: s.canJoin }} onUnlockDue={load} />
                      )}
                      {!s.isBooked && (
                        <button type="button" onClick={() => deleteSlot(s._id)} className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-400 hover:border-red-200 hover:text-red-600" title="Delete slot">
                          <Trash2 size={13} />
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* SUBSCRIBERS */}
      {activeTab === "subscribers" && (
        <div className="ba-card overflow-x-auto">
          <div className="border-b border-slate-200 px-5 py-3 text-xs font-bold dark:border-slate-800">
            Booked Client Sessions ({bookings.length})
          </div>
          <table className="w-full text-left text-xs">
            <thead className="bg-[#faf8f4] text-[11px] text-slate-500 dark:bg-slate-900">
              <tr>
                <th className="px-4 py-2.5">Client</th>
                <th className="px-4 py-2.5">Date &amp; Agenda</th>
                <th className="px-4 py-2.5">Gross / Fee</th>
                <th className="px-4 py-2.5">Your Net</th>
                <th className="px-4 py-2.5">Meeting Link</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {bookings.map((b) => {
                const ended = b.meetingStatus === "ended" || b.status === "completed";
                return (
                  <tr key={b._id}>
                    <td className="px-4 py-3">
                      <p className="font-semibold">{b.clientId?.name || "Client"}</p>
                      <p className="text-[11px] text-slate-500">{b.clientId?.email}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium">{formatDateIN(b.scheduledStart)}</p>
                      {b.agenda && <p className="max-w-xs truncate text-[11px] text-slate-500">{b.agenda}</p>}
                    </td>
                    <td className="px-4 py-3">
                      <p>{formatINR(b.amountInr)}</p>
                      <p className="text-[10px] text-amber-700">-{formatINR(b.commissionInr)} fee</p>
                    </td>
                    <td className="px-4 py-3 font-bold text-[#1d5744] dark:text-emerald-400">{formatINR(b.payoutInr)}</td>
                    <td className="px-4 py-3">
                      <div className="space-y-2">
                        <MeetingJoinControl booking={b} onUnlockDue={load} />
                        {!ended && (
                          <div className="flex flex-wrap gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedChatBookingId(b._id);
                                setActiveTab("chat");
                              }}
                              className="inline-flex items-center gap-1 rounded-md border border-[#c8d4b4] bg-[#eef1e8] px-2 py-1 text-[10px] font-bold text-[#0a2e24]"
                            >
                              <MessageCircle size={11} /> Chat
                              {(unreadConsultancyByBooking[b._id] ?? b.unreadCount ?? 0) > 0 && (
                                <span className="ml-0.5 rounded-full bg-[#0a2e24] px-1.5 text-[9px] text-[#dce4c9]">
                                  {unreadConsultancyByBooking[b._id] ?? b.unreadCount}
                                </span>
                              )}
                            </button>
                            <button type="button" onClick={() => { setEditingId(editingId === b._id ? "" : b._id); setCustomUrl(b.meetingUrl || ""); }} className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1 text-[10px] font-semibold">
                              <Link2 size={11} /> Custom URL
                            </button>
                            <button type="button" disabled={savingId === b._id} onClick={() => updateMeetingLink(b._id, { regenerate: true })} className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1 text-[10px] font-semibold disabled:opacity-50">
                              <RefreshCw size={11} /> Regenerate
                            </button>
                          </div>
                        )}
                        {editingId === b._id && (
                          <div className="flex items-center gap-1.5">
                            <input value={customUrl} onChange={(e) => setCustomUrl(e.target.value)} placeholder="https://meet.google.com/..." className="h-8 w-48 rounded-md border border-slate-300 px-2 text-[11px] dark:bg-slate-900" />
                            <button type="button" disabled={savingId === b._id} onClick={() => updateMeetingLink(b._id, { meetingUrl: customUrl })} className="ba-btn-primary h-8 rounded-md px-2.5 text-[11px] font-semibold">Save</button>
                          </div>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
              {bookings.length === 0 && (
                <tr><td colSpan={5} className="px-4 py-8 text-center text-slate-400">No bookings yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* SESSION CHAT (expires 30 min after meeting end) */}
      {activeTab === "chat" && (
        <div className="grid gap-5 lg:grid-cols-[260px_1fr]">
          <div className="ba-card h-fit space-y-1.5 p-3">
            <p className="px-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Booked Clients ({bookings.length})
            </p>
            {bookings.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-400">No booked sessions yet.</p>
            ) : (
              bookings.map((b) => {
                const count = unreadConsultancyByBooking[b._id] ?? b.unreadCount ?? 0;
                const active = selectedChatBookingId === b._id;
                return (
                  <button
                    key={b._id}
                    type="button"
                    onClick={() => setSelectedChatBookingId(b._id)}
                    className={`flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-xs transition ${
                      active ? "border-[#0a2e24] bg-[#eef1e8] font-bold text-[#0a2e24]" : "border-transparent hover:bg-[#faf8f4]"
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="truncate font-semibold">{b.clientId?.name || "Client"}</p>
                      <p className="truncate text-[10px] text-slate-500">{formatDateIN(b.scheduledStart)}</p>
                    </div>
                    {count > 0 && (
                      <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[#0a2e24] px-1.5 text-[10px] font-bold text-[#dce4c9]">
                        {count}
                      </span>
                    )}
                  </button>
                );
              })
            )}
          </div>
          <BookingChatPanel
            bookingId={selectedChatBookingId || bookings[0]?._id || ""}
            onRead={load}
          />
        </div>
      )}

      {/* EARNINGS & WEEKLY PAYOUTS */}
      {activeTab === "payouts" && (
        <div className="grid gap-6 lg:grid-cols-[0.9fr_1.1fr]">
          <form onSubmit={requestWithdrawal} className="ba-card h-fit space-y-4 p-6">
            <div>
              <h2 className="text-base font-bold text-[#0a2e24] dark:text-white">Request Weekly Withdrawal</h2>
              <p className="text-xs text-slate-500">
                PairWork holds a <strong>{wallet.commissionPct}%</strong> platform fee per booking ({100 - wallet.commissionPct}% net to you). Request payout anytime from your available escrow balance (min ₹100).
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3 rounded-xl bg-[#faf8f4] p-3.5 text-xs dark:bg-slate-900">
              <div>
                <p className="text-slate-500">Available</p>
                <p className="mt-0.5 text-lg font-bold text-[#1d5744] dark:text-emerald-400">{formatINR(wallet.availableBalanceInr)}</p>
              </div>
              <div>
                <p className="text-slate-500">Pending Request</p>
                <p className="mt-0.5 text-lg font-bold text-amber-700">{formatINR(wallet.pendingInr)}</p>
              </div>
            </div>
            {!bankForm.upiId && !bankForm.accountNumber && (
              <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                Save your UPI ID or Bank Account in{" "}
                <button type="button" onClick={() => setActiveTab("bank")} className="font-bold underline">Bank / UPI Details</button>{" "}
                first.
              </p>
            )}
            <label className="block text-xs font-semibold">
              Withdrawal Amount (₹ INR)
              <input type="number" min={100} max={Math.max(100, wallet.availableBalanceInr)} value={withdrawAmount} onChange={(e) => setWithdrawAmount(e.target.value)} className="mt-1.5 h-10 w-full rounded-xl border border-slate-200 px-3 text-sm font-bold dark:border-slate-700 dark:bg-slate-900" />
            </label>
            <label className="block text-xs font-semibold">
              Note (Optional)
              <input value={withdrawNote} onChange={(e) => setWithdrawNote(e.target.value)} placeholder="e.g., Weekly settlement" className="mt-1.5 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs dark:border-slate-700 dark:bg-slate-900" />
            </label>
            <button disabled={requestingWithdraw || wallet.availableBalanceInr < 100} className="ba-btn-primary h-10 w-full rounded-xl text-xs font-semibold disabled:opacity-50">
              {requestingWithdraw ? "Submitting..." : "Submit Withdrawal Request"}
            </button>
          </form>

          <div className="ba-card p-6">
            <h2 className="text-base font-bold text-[#0a2e24] dark:text-white">Payout History</h2>
            <div className="mt-3 divide-y divide-slate-100 text-xs dark:divide-slate-800">
              {payouts.length === 0 ? (
                <p className="py-10 text-center text-slate-500">No withdrawal requests yet.</p>
              ) : (
                payouts.map((p) => (
                  <div key={p._id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                    <div>
                      <p className="font-bold text-[#0a2e24] dark:text-white">{formatINR(p.netAmountInr)} · {p.weekLabel}</p>
                      <p className="text-[11px] text-slate-500">
                        {p.referenceNote || "Weekly payout"}
                        {p.paidAt ? ` · Paid ${formatDateIN(p.paidAt)}` : ""}
                      </p>
                    </div>
                    <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${p.status === "paid" ? "bg-emerald-100 text-emerald-800" : p.status === "held" ? "bg-red-100 text-red-700" : "bg-amber-100 text-amber-800"}`}>
                      {p.status}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* PROFILE & CREDENTIALS (all 5 investorBuddy sections) */}
      {activeTab === "profile" && (
        <form onSubmit={saveProfile} className="space-y-6">
          {/* 1. Identity & Fee */}
          <div className="ba-card space-y-4 p-6">
            <h2 className="text-base font-bold text-[#0a2e24] dark:text-white">1. Identity, Expertise &amp; Hourly Fee</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="text-xs font-semibold">Full Name *<input required value={profileForm.name} onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })} className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs dark:border-slate-700 dark:bg-slate-900" /></label>
              <label className="text-xs font-semibold">Primary Field<select value={profileForm.expertiseField} onChange={(e) => setProfileForm({ ...profileForm, expertiseField: e.target.value })} className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-900">{CONSULTANT_EXPERTISE_FIELDS.map((f) => <option key={f}>{f}</option>)}</select></label>
              <label className="text-xs font-semibold sm:col-span-2">Headline *<input required value={profileForm.headline} onChange={(e) => setProfileForm({ ...profileForm, headline: e.target.value })} className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs dark:border-slate-700 dark:bg-slate-900" /></label>
              <label className="text-xs font-semibold">Current Role<input value={profileForm.currentRole} onChange={(e) => setProfileForm({ ...profileForm, currentRole: e.target.value })} className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs dark:border-slate-700 dark:bg-slate-900" /></label>
              <label className="text-xs font-semibold">Company / Firm<input value={profileForm.company} onChange={(e) => setProfileForm({ ...profileForm, company: e.target.value })} className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs dark:border-slate-700 dark:bg-slate-900" /></label>
              <label className="text-xs font-semibold">Hourly Fee (₹ INR) *<input required type="number" min={100} value={profileForm.hourlyFeeInr} onChange={(e) => setProfileForm({ ...profileForm, hourlyFeeInr: Number(e.target.value) })} className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs font-bold dark:border-slate-700 dark:bg-slate-900" /></label>
              <label className="text-xs font-semibold">Experience (Years)<input type="number" min={0} max={60} value={profileForm.experienceYears} onChange={(e) => setProfileForm({ ...profileForm, experienceYears: Number(e.target.value) })} className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs dark:border-slate-700 dark:bg-slate-900" /></label>
              <label className="text-xs font-semibold">Min Booking Hours<input type="number" min={1} max={10} value={profileForm.minHours} onChange={(e) => setProfileForm({ ...profileForm, minHours: Number(e.target.value) })} className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs dark:border-slate-700 dark:bg-slate-900" /></label>
              <label className="text-xs font-semibold">Response Time<select value={profileForm.responseTime} onChange={(e) => setProfileForm({ ...profileForm, responseTime: e.target.value })} className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-900">{RESPONSE_TIMES.map((r) => <option key={r}>{r}</option>)}</select></label>
              <label className="text-xs font-semibold">City / Location<input value={profileForm.city} onChange={(e) => setProfileForm({ ...profileForm, city: e.target.value })} className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs dark:border-slate-700 dark:bg-slate-900" /></label>
              <label className="text-xs font-semibold">Languages<input value={profileForm.languages} onChange={(e) => setProfileForm({ ...profileForm, languages: e.target.value })} className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs dark:border-slate-700 dark:bg-slate-900" /></label>
              <label className="text-xs font-semibold">Photo URL<input value={profileForm.avatarUrl} onChange={(e) => setProfileForm({ ...profileForm, avatarUrl: e.target.value })} placeholder="https://..." className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs dark:border-slate-700 dark:bg-slate-900" /></label>
              <label className="text-xs font-semibold">Portfolio URL<input value={profileForm.portfolioUrl} onChange={(e) => setProfileForm({ ...profileForm, portfolioUrl: e.target.value })} placeholder="https://..." className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs dark:border-slate-700 dark:bg-slate-900" /></label>
              <label className="text-xs font-semibold sm:col-span-2">Skills (comma separated)<input value={profileForm.skills} onChange={(e) => setProfileForm({ ...profileForm, skills: e.target.value })} className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs dark:border-slate-700 dark:bg-slate-900" /></label>
              <div className="sm:col-span-2">
                <p className="mb-1.5 text-xs font-semibold">Consultation Modes</p>
                <div className="flex flex-wrap gap-2">
                  {CONSULTATION_MODES.map((m) => (
                    <button key={m} type="button" onClick={() => toggleArr("consultationModes", m)} className={`rounded-full border px-3 py-1 text-xs font-semibold ${profileForm.consultationModes.includes(m) ? "border-[#0a2e24] bg-[#eef1e8] text-[#0a2e24]" : "border-slate-200 text-slate-600"}`}>
                      {profileForm.consultationModes.includes(m) ? "✓ " : ""}{m}
                    </button>
                  ))}
                </div>
              </div>
              <div className="sm:col-span-2">
                <p className="mb-1.5 text-xs font-semibold">Industries Served</p>
                <div className="flex flex-wrap gap-1.5">
                  {INDUSTRIES.slice(0, 12).map((ind) => (
                    <button key={ind} type="button" onClick={() => toggleArr("industriesServed", ind)} className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold ${profileForm.industriesServed.includes(ind) ? "border-[#1d5744] bg-[#eef1e8] text-[#0a2e24]" : "border-slate-200 text-slate-600"}`}>
                      {profileForm.industriesServed.includes(ind) ? "✓ " : ""}{ind}
                    </button>
                  ))}
                </div>
              </div>
              <label className="text-xs font-semibold sm:col-span-2">About / Bio<textarea rows={3} value={profileForm.bio} onChange={(e) => setProfileForm({ ...profileForm, bio: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 p-3 text-xs dark:border-slate-700 dark:bg-slate-900" /></label>
              <label className="text-xs font-semibold sm:col-span-2">Key Achievements<textarea rows={2} value={profileForm.highlights} onChange={(e) => setProfileForm({ ...profileForm, highlights: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 p-3 text-xs dark:border-slate-700 dark:bg-slate-900" /></label>
            </div>
          </div>

          {/* 2. Work Experience */}
          <div className="ba-card space-y-3 p-6">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[#0a2e24] dark:text-white">2. Work Experience</h2>
              <button type="button" onClick={() => setProfileForm((f) => ({ ...f, workExperience: [...f.workExperience, { title: "", company: "", startYear: "", endYear: "Present", description: "" }] }))} className="inline-flex items-center gap-1 rounded-lg border border-[#c8d4b4] bg-[#eef1e8] px-3 py-1.5 text-xs font-semibold text-[#0a2e24]">
                <Plus size={13} /> Add Role
              </button>
            </div>
            {profileForm.workExperience.map((exp, idx) => (
              <div key={idx} className="relative grid gap-2 rounded-xl border border-slate-200 bg-[#faf8f4] p-3 sm:grid-cols-2 dark:border-slate-700 dark:bg-slate-900">
                <button type="button" onClick={() => setProfileForm((f) => ({ ...f, workExperience: f.workExperience.filter((_, i) => i !== idx) }))} className="absolute right-2 top-2 text-red-500"><Trash2 size={13} /></button>
                <input value={exp.title} onChange={(e) => setProfileForm((f) => ({ ...f, workExperience: f.workExperience.map((r, i) => (i === idx ? { ...r, title: e.target.value } : r)) }))} placeholder="Title / Role" className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs dark:bg-slate-950" />
                <input value={exp.company} onChange={(e) => setProfileForm((f) => ({ ...f, workExperience: f.workExperience.map((r, i) => (i === idx ? { ...r, company: e.target.value } : r)) }))} placeholder="Company" className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs dark:bg-slate-950" />
                <input value={exp.startYear} onChange={(e) => setProfileForm((f) => ({ ...f, workExperience: f.workExperience.map((r, i) => (i === idx ? { ...r, startYear: e.target.value } : r)) }))} placeholder="Start Year" className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs dark:bg-slate-950" />
                <input value={exp.endYear} onChange={(e) => setProfileForm((f) => ({ ...f, workExperience: f.workExperience.map((r, i) => (i === idx ? { ...r, endYear: e.target.value } : r)) }))} placeholder="End Year / Present" className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs dark:bg-slate-950" />
              </div>
            ))}
          </div>

          {/* 3. Education */}
          <div className="ba-card space-y-3 p-6">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[#0a2e24] dark:text-white">3. Education &amp; Qualifications</h2>
              <button type="button" onClick={() => setProfileForm((f) => ({ ...f, educationHistory: [...f.educationHistory, { degree: "", institution: "", fieldOfStudy: "", graduationYear: "" }] }))} className="inline-flex items-center gap-1 rounded-lg border border-[#c8d4b4] bg-[#eef1e8] px-3 py-1.5 text-xs font-semibold text-[#0a2e24]">
                <Plus size={13} /> Add Degree
              </button>
            </div>
            <input value={profileForm.education} onChange={(e) => setProfileForm({ ...profileForm, education: e.target.value })} placeholder="Summary line (e.g. MBA, IIM Ahmedabad · CA)" className="h-9 w-full rounded-lg border border-slate-200 px-3 text-xs dark:bg-slate-900" />
            {profileForm.educationHistory.map((ed, idx) => (
              <div key={idx} className="relative grid gap-2 rounded-xl border border-slate-200 bg-[#faf8f4] p-3 sm:grid-cols-2 dark:border-slate-700 dark:bg-slate-900">
                <button type="button" onClick={() => setProfileForm((f) => ({ ...f, educationHistory: f.educationHistory.filter((_, i) => i !== idx) }))} className="absolute right-2 top-2 text-red-500"><Trash2 size={13} /></button>
                <input value={ed.degree} onChange={(e) => setProfileForm((f) => ({ ...f, educationHistory: f.educationHistory.map((r, i) => (i === idx ? { ...r, degree: e.target.value } : r)) }))} placeholder="Degree (MBA, B.Tech, CA)" className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs dark:bg-slate-950" />
                <input value={ed.institution} onChange={(e) => setProfileForm((f) => ({ ...f, educationHistory: f.educationHistory.map((r, i) => (i === idx ? { ...r, institution: e.target.value } : r)) }))} placeholder="Institution" className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs dark:bg-slate-950" />
                <input value={ed.fieldOfStudy} onChange={(e) => setProfileForm((f) => ({ ...f, educationHistory: f.educationHistory.map((r, i) => (i === idx ? { ...r, fieldOfStudy: e.target.value } : r)) }))} placeholder="Field of Study" className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs dark:bg-slate-950" />
                <input value={ed.graduationYear} onChange={(e) => setProfileForm((f) => ({ ...f, educationHistory: f.educationHistory.map((r, i) => (i === idx ? { ...r, graduationYear: e.target.value } : r)) }))} placeholder="Year" className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs dark:bg-slate-950" />
              </div>
            ))}
          </div>

          {/* 4. Certifications & Licenses */}
          <div className="ba-card space-y-3 p-6">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[#0a2e24] dark:text-white">4. Certifications &amp; Licenses</h2>
              <button type="button" onClick={() => setProfileForm((f) => ({ ...f, certifications: [...f.certifications, { title: "", issuer: "", year: "", credentialUrl: "" }] }))} className="inline-flex items-center gap-1 rounded-lg border border-[#c8d4b4] bg-[#eef1e8] px-3 py-1.5 text-xs font-semibold text-[#0a2e24]">
                <Plus size={13} /> Add Certificate
              </button>
            </div>
            {profileForm.certifications.map((cert, idx) => (
              <div key={idx} className="relative grid gap-2 rounded-xl border border-slate-200 bg-[#faf8f4] p-3 sm:grid-cols-2 dark:border-slate-700 dark:bg-slate-900">
                <button type="button" onClick={() => setProfileForm((f) => ({ ...f, certifications: f.certifications.filter((_, i) => i !== idx) }))} className="absolute right-2 top-2 text-red-500"><Trash2 size={13} /></button>
                <input value={cert.title} onChange={(e) => setProfileForm((f) => ({ ...f, certifications: f.certifications.map((r, i) => (i === idx ? { ...r, title: e.target.value } : r)) }))} placeholder="Certificate / License Name" className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs dark:bg-slate-950" />
                <input value={cert.issuer} onChange={(e) => setProfileForm((f) => ({ ...f, certifications: f.certifications.map((r, i) => (i === idx ? { ...r, issuer: e.target.value } : r)) }))} placeholder="Issuer (ICAI, Bar, AWS)" className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs dark:bg-slate-950" />
                <input value={cert.year} onChange={(e) => setProfileForm((f) => ({ ...f, certifications: f.certifications.map((r, i) => (i === idx ? { ...r, year: e.target.value } : r)) }))} placeholder="Year" className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs dark:bg-slate-950" />
                <input value={cert.credentialUrl} onChange={(e) => setProfileForm((f) => ({ ...f, certifications: f.certifications.map((r, i) => (i === idx ? { ...r, credentialUrl: e.target.value } : r)) }))} placeholder="Verification URL (optional)" className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs dark:bg-slate-950" />
              </div>
            ))}
          </div>

          {/* 5. Private Contact Details */}
          <div className="ba-card space-y-4 p-6">
            <div>
              <h2 className="text-base font-bold text-[#0a2e24] dark:text-white">5. Private Contact Details</h2>
              <p className="text-xs text-slate-500">Strictly blurred &amp; hidden until a client pays to book a slot.</p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="text-xs font-semibold">Email<input type="email" value={profileForm.email} onChange={(e) => setProfileForm({ ...profileForm, email: e.target.value })} className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs dark:bg-slate-900" /></label>
              <label className="text-xs font-semibold">Phone<input value={profileForm.phone} onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })} className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs dark:bg-slate-900" /></label>
              <label className="text-xs font-semibold">WhatsApp<input value={profileForm.whatsapp} onChange={(e) => setProfileForm({ ...profileForm, whatsapp: e.target.value })} className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs dark:bg-slate-900" /></label>
              <label className="text-xs font-semibold">LinkedIn URL<input value={profileForm.linkedinUrl} onChange={(e) => setProfileForm({ ...profileForm, linkedinUrl: e.target.value })} className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs dark:bg-slate-900" /></label>
              <label className="text-xs font-semibold sm:col-span-2">Default Meeting URL (optional)<input value={profileForm.meetingBaseUrl} onChange={(e) => setProfileForm({ ...profileForm, meetingBaseUrl: e.target.value })} placeholder="https://meet.google.com/..." className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs dark:bg-slate-900" /></label>
            </div>
          </div>

          <button disabled={savingProfile} className="ba-btn-primary h-11 rounded-xl px-8 text-xs font-semibold disabled:opacity-50">
            {savingProfile ? "Saving Profile..." : "Save Full Consultancy Profile"}
          </button>
        </form>
      )}

      {/* BANK / UPI DETAILS */}
      {activeTab === "bank" && (
        <form onSubmit={saveBank} className="ba-card max-w-2xl space-y-4 p-6">
          <div>
            <h2 className="text-base font-bold text-[#0a2e24] dark:text-white">Weekly Payout Account (UPI / Bank)</h2>
            <p className="text-xs text-slate-500">
              Admin transfers your approved weekly consultation withdrawals to this UPI ID or Bank account.
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="text-xs font-semibold sm:col-span-2">UPI ID (Fastest Weekly Transfer)<input value={bankForm.upiId} onChange={(e) => setBankForm({ ...bankForm, upiId: e.target.value })} placeholder="yourname@okhdfcbank" className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs dark:border-slate-700 dark:bg-slate-900" /></label>
            <label className="text-xs font-semibold">Account Holder Name<input value={bankForm.accountHolder} onChange={(e) => setBankForm({ ...bankForm, accountHolder: e.target.value })} className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs dark:border-slate-700 dark:bg-slate-900" /></label>
            <label className="text-xs font-semibold">Bank Name<input value={bankForm.bankName} onChange={(e) => setBankForm({ ...bankForm, bankName: e.target.value })} className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs dark:border-slate-700 dark:bg-slate-900" /></label>
            <label className="text-xs font-semibold">Account Number<input value={bankForm.accountNumber} onChange={(e) => setBankForm({ ...bankForm, accountNumber: e.target.value })} className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs dark:border-slate-700 dark:bg-slate-900" /></label>
            <label className="text-xs font-semibold">IFSC Code<input value={bankForm.ifscCode} onChange={(e) => setBankForm({ ...bankForm, ifscCode: e.target.value.toUpperCase() })} placeholder="HDFC0001234" className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs uppercase dark:border-slate-700 dark:bg-slate-900" /></label>
          </div>
          <button disabled={savingBank} className="ba-btn-primary h-10 rounded-xl px-6 text-xs font-semibold disabled:opacity-50">
            {savingBank ? "Saving..." : "Save Payout Details"}
          </button>
        </form>
      )}

      <UpcomingMeetingPopup role="consultant" onRefresh={load} />
    </div>
  );
}

export default function ConsultancyPanelPage() {
  return (
    <PanelAccessGate allowedRoles={["consultant", "admin"]} panelTitle="Consultant Dashboard">
      <PanelShell title="Consultant Panel" subtitle="Profile, slots & weekly payouts" links={CONSULTANT_NAV}>
        <div className="space-y-6">
          <Inner />
          <DeleteAccountCard sourcePanel="consultancy-panel" />
        </div>
      </PanelShell>
    </PanelAccessGate>
  );
}
