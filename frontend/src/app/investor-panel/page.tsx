"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BellRing,
  Briefcase,
  Building2,
  Check,
  CheckCheck,
  CircleDollarSign,
  Clock,
  Eye,
  EyeOff,
  Filter,
  Globe,
  Globe2,
  LayoutDashboard,
  Link2,
  Lock,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Plus,
  Rocket,
  Search,
  Sparkles,
  TrendingDown,
  TrendingUp,
  User,
  UserCircle,
  X,
} from "lucide-react";
import { PanelAccessGate, PanelShell } from "@/components/PanelShell";
import { INVESTOR_NAV } from "@/lib/panel-nav";
import { apiFetch, ApiError } from "@/lib/api";
import { useAuth, type AuthUser } from "@/lib/auth-context";
import { useUI } from "@/lib/ui-context";
import { BID_TYPES, INDUSTRIES, INVESTOR_TYPE_GROUPS, LIFECYCLE_STAGES } from "@/lib/constants";
import {
  formatBidderCount,
  formatCompactINR,
  formatINR,
  getInitials,
  getStageBadgeStyle,
  normalizeBidStatus,
  timeAgo,
} from "@/lib/format";
import { BrandLoader } from "@/components/SharedBits";
import { FirebaseAuthButton } from "@/components/FirebaseAuthButton";

const CHART_COLORS = ["#0a2e24", "#1d5744", "#4fa068", "#d97706", "#0284c7", "#4f46e5"];

const STATUS_META: Record<string, { label: string; badge: string; dot: string }> = {
  invested: {
    label: "Invested",
    badge: "bg-emerald-50 text-[#124034] border-emerald-200",
    dot: "bg-[#1d5744]",
  },
  connected: {
    label: "Connected",
    badge: "bg-sky-50 text-sky-700 border-sky-200",
    dot: "bg-sky-500",
  },
  reviewed: {
    label: "Reviewed",
    badge: "bg-indigo-50 text-indigo-700 border-indigo-200",
    dot: "bg-indigo-500",
  },
  pending: {
    label: "Pending",
    badge: "bg-amber-50 text-amber-800 border-amber-200",
    dot: "bg-amber-500",
  },
  declined: {
    label: "Declined",
    badge: "bg-red-50 text-red-700 border-red-200",
    dot: "bg-red-500",
  },
};

interface BidRow {
  _id: string;
  businessId?: {
    _id: string;
    name: string;
    slug: string;
    industry?: string;
    lifecycleStage?: string;
    fundingRound?: string;
    coverImage?: string;
    askingAmountInr?: number;
    fundingRaisedInr?: number;
    bidCount?: number;
    bidType?: string;
  };
  investorName?: string;
  amountInr: number;
  equityPct?: number;
  bidType?: string;
  stageInterest?: string;
  status: string;
  createdAt?: string;
}

interface PortfolioSummary {
  totalInvested: number;
  activePipeline: number;
  totalBidVolume: number;
  investedCount: number;
  businessesBacked: number;
  byStage: { name: string; amount: number }[];
  byIndustry: { name: string; amount: number }[];
}

interface InvestorProfileData {
  _id?: string;
  name?: string;
  type?: string;
  location?: string;
  thesis?: string;
  industries?: string[];
  focusLifecycleStages?: string[];
  geographicPreferences?: string[];
  ticketSize?: { min?: number; max?: number };
}

interface BusinessOption {
  _id: string;
  name: string;
  slug: string;
  lifecycleStage?: string;
  askingAmountInr?: number;
  bidCount?: number;
  bidStatus?: string;
}

interface NotifItem {
  _id: string;
  type: string;
  title: string;
  body: string;
  linkUrl?: string;
  isRead: boolean;
  meta?: { comparison?: string };
  createdAt?: string;
}

type TabId = "investments" | "overview" | "thesis";

function InvestorQuickLogin() {
  const { setSession } = useAuth();
  const { toast } = useUI();
  const router = useRouter();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const trimmed = identifier.trim();
  const isPhoneLike = trimmed.length > 0 && !trimmed.includes("@") && /^[\d+\s()-]+$/.test(trimmed);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await apiFetch<{ token: string; user: AuthUser }>("/auth/login", {
        method: "POST",
        body: JSON.stringify({ identifier: trimmed, password }),
      });
      if (res.user.role === "admin") {
        setSession(res.token, res.user);
        router.push("/admin");
        return;
      }
      if (res.user.role !== "investor") {
        toast("This account is not an Investor account. Please sign in with an Investor account.", "warning", {
          title: "Investor account required",
        });
        return;
      }
      setSession(res.token, res.user);
      toast("Welcome to your Investor Panel!", "success");
    } catch (err) {
      toast((err as ApiError).message || "Unable to sign in.", "error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="relative flex min-h-dvh flex-col items-center justify-center overflow-hidden bg-[#faf8f4] px-4 py-8">
      <div aria-hidden="true" className="pointer-events-none absolute -top-28 left-1/2 h-[360px] w-[640px] -translate-x-1/2 rounded-full bg-[#dce4c9]/60 blur-3xl" />
      <div className="relative z-10 w-full max-w-[440px]">
        <div className="mb-4 flex items-center justify-between px-1">
          <Link href="/" className="text-base font-bold tracking-tight text-[#0a2e24]">
            BusinessAlly
          </Link>
          <Link href="/" className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 shadow-sm hover:border-[#1d5744]">
            <ArrowLeft size={12} /> Home
          </Link>
        </div>

        <div className="overflow-hidden rounded-[26px] border border-slate-200 bg-white shadow-xl">
          <div className="h-1.5 w-full bg-gradient-to-r from-[#0a2e24] via-[#1d5744] to-[#4fa068]" />
          <div className="p-6 sm:p-8">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[10px] font-semibold text-[#124034]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#1d5744]" /> Investor View
                </span>
                <h1 className="mt-2.5 text-2xl font-bold tracking-tight text-slate-950">Investor Panel</h1>
                <p className="mt-1 text-xs leading-relaxed text-slate-500 sm:text-sm">
                  Sign in to bid in ₹ INR on verified businesses, track your portfolio, and receive live alerts.
                </p>
              </div>
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[#dce4c9] bg-[#eef1e8] text-[#0a2e24]">
                <CircleDollarSign size={20} />
              </span>
            </div>

            <FirebaseAuthButton
              label="Continue with Google (Investor)"
              role="investor"
              nextPath="/investor-panel"
              className="mt-5"
            />

            <div className="my-4 flex items-center gap-3 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              <span className="h-px flex-1 bg-slate-200" />
              <span>Or email / mobile number</span>
              <span className="h-px flex-1 bg-slate-200" />
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">Email or Mobile Number</label>
                <div className="relative">
                  {isPhoneLike ? (
                    <Phone size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#1d5744]" />
                  ) : (
                    <Mail size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  )}
                  <input
                    required
                    type="text"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="investor@meridianventures.in"
                    className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-10 pr-3.5 text-sm outline-none focus:border-[#1d5744] focus:bg-white"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">Password</label>
                <div className="relative">
                  <Lock size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    required
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-10 pr-11 text-sm outline-none focus:border-[#1d5744] focus:bg-white"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((p) => !p)}
                    className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-200/60"
                  >
                    {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </div>
              <button
                type="submit"
                disabled={loading}
                className="vuronix-gradient-btn h-11 w-full rounded-xl text-sm font-semibold text-white disabled:opacity-60"
              >
                {loading ? "Signing in..." : "Sign In as Investor →"}
              </button>
            </form>

            <div className="mt-5 space-y-2.5 border-t border-slate-100 pt-4 text-center">
              <p className="text-xs text-slate-500">
                New investor?{" "}
                <Link href="/register?mode=investor&next=/investor-panel" className="font-semibold text-[#124034] hover:underline">
                  Create investor account
                </Link>
              </p>
              <Link
                href="/business-panel"
                className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                <Rocket size={13} className="text-[#1d5744]" /> Switch to Business View
              </Link>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}

function InvestorPanelInner() {
  const { user, refreshUser } = useAuth();
  const { toast } = useUI();
  const sp = useSearchParams();
  const router = useRouter();

  const urlTab = sp.get("tab");
  const initialTab: TabId =
    urlTab === "overview" || urlTab === "thesis" || urlTab === "investments"
      ? urlTab
      : "investments";

  const [activeTab, setActiveTab] = useState<TabId>(initialTab);
  const [loading, setLoading] = useState(true);
  const [bids, setBids] = useState<BidRow[]>([]);
  const [summary, setSummary] = useState<PortfolioSummary | null>(null);
  const [bidMode, setBidMode] = useState("investor");
  const [investorProfile, setInvestorProfile] = useState<InvestorProfileData | null>(null);
  const [notifications, setNotifications] = useState<NotifItem[]>([]);
  const [availableBusinesses, setAvailableBusinesses] = useState<BusinessOption[]>([]);

  const [personalForm, setPersonalForm] = useState({
    name: "",
    email: "",
    phone: "",
    whatsappNumber: "",
    city: "",
    companyName: "",
    title: "",
    bio: "",
    linkedinUrl: "",
    website: "",
  });
  const [savingPersonal, setSavingPersonal] = useState(false);
  const [savingThesis, setSavingThesis] = useState(false);
  const [sendingVerify, setSendingVerify] = useState(false);

  const [statusFilter, setStatusFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState("newest");

  const [commitModalOpen, setCommitModalOpen] = useState(false);
  const [selectedBusinessId, setSelectedBusinessId] = useState("");
  const [committing, setCommitting] = useState(false);

  useEffect(() => {
    if (urlTab === "overview" || urlTab === "thesis" || urlTab === "investments") {
      setActiveTab(urlTab);
    }
  }, [urlTab]);

  const loadAll = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      setPersonalForm({
        name: user.name || "",
        email: user.email || "",
        phone: user.phone || "",
        whatsappNumber: user.whatsappNumber || "",
        city: user.city || "",
        companyName: user.companyName || "",
        title: user.title || "",
        bio: user.bio || "",
        linkedinUrl: user.linkedinUrl || "",
        website: user.website || "",
      });

      const [bidsRes, invRes, bizRes, notifRes] = await Promise.all([
        apiFetch<{ items: BidRow[]; summary: PortfolioSummary; mode: string }>("/bids/mine").catch(() => null),
        apiFetch<{ investor: InvestorProfileData | null }>("/investors/me").catch(() => null),
        apiFetch<{ items: BusinessOption[] }>("/businesses?limit=40").catch(() => null),
        apiFetch<{ items: NotifItem[] }>("/notifications?filter=bids").catch(() => null),
      ]);

      if (bidsRes) {
        setBids(bidsRes.items || []);
        setSummary(bidsRes.summary || null);
        setBidMode(bidsRes.mode || "investor");
      }
      if (invRes) setInvestorProfile(invRes.investor || null);
      if (bizRes?.items) {
        setAvailableBusinesses(bizRes.items);
        const firstOpen = bizRes.items.find((b) => b.bidStatus !== "closed");
        if (firstOpen) setSelectedBusinessId((prev) => prev || firstOpen._id);
      }
      if (notifRes?.items) setNotifications(notifRes.items);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const switchTab = (tabId: TabId) => {
    setActiveTab(tabId);
    router.replace(`/investor-panel?tab=${tabId}`, { scroll: false });
  };

  const focusProfileField = (key: string) => {
    const el = document.querySelector<HTMLElement>(`[data-investor-profile-field="${key}"]`);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      setTimeout(() => el.focus(), 180);
    }
  };

  const handleSendVerifyEmail = async () => {
    if (!user?.email) {
      toast("Save your email address first, then verify it.", "warning");
      focusProfileField("email");
      return;
    }
    setSendingVerify(true);
    try {
      const res = await apiFetch<{ alreadyVerified?: boolean; message: string }>("/auth/send-email-verification", {
        method: "POST",
      });
      if (res.alreadyVerified) {
        await refreshUser();
      }
      toast(res.message || "Verification email sent!", "success");
    } catch (err) {
      toast((err as ApiError).message || "Unable to send verification email.", "error");
    } finally {
      setSendingVerify(false);
    }
  };

  const savePersonalProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPersonal(true);
    try {
      const res = await apiFetch<{ message?: string; verificationEmailSent?: boolean }>("/auth/profile", {
        method: "PUT",
        body: JSON.stringify(personalForm),
      });
      await refreshUser();
      toast(res.message || "Your profile details are updated!", "success");
    } catch (err) {
      toast((err as ApiError).message || "Unable to save profile.", "error");
    } finally {
      setSavingPersonal(false);
    }
  };

  const saveInvestorThesis = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSavingThesis(true);
    const form = new FormData(e.currentTarget);
    try {
      const res = await apiFetch<{ investor: InvestorProfileData }>("/investors/profile", {
        method: "PUT",
        body: JSON.stringify({
          name: String(form.get("name") || "").trim(),
          type: String(form.get("type") || "Angel Investor"),
          location: String(form.get("location") || "").trim(),
          thesis: String(form.get("thesis") || "").trim(),
          industries: String(form.get("industries") || "")
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
          focusLifecycleStages: form.getAll("focusLifecycleStages").map(String),
          geographicPreferences: String(form.get("regions") || "India")
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
          ticketSize: {
            min: Number(form.get("minTicket") || 0),
            max: Number(form.get("maxTicket") || 0),
          },
        }),
      });
      setInvestorProfile(res.investor);
      toast("Your Investor Profile & thesis are published.", "success");
    } catch (err) {
      toast((err as ApiError).message || "Unable to save investor thesis.", "error");
    } finally {
      setSavingThesis(false);
    }
  };

  const markAllNotificationsRead = async () => {
    await apiFetch("/notifications/mark-read", { method: "POST", body: JSON.stringify({}) }).catch(() => {});
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    toast("All bid alerts marked as read.", "success");
  };

  const updateBidStatus = async (id: string, status: string) => {
    try {
      await apiFetch(`/bids/${id}/status`, { method: "PATCH", body: JSON.stringify({ status }) });
      setBids((prev) => prev.map((b) => (b._id === id ? { ...b, status } : b)));
      toast(`Bid marked as ${status}.`, "success");
    } catch {
      toast("Unable to update bid status.", "error");
    }
  };

  const handleQuickCommit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!user) return;
    setCommitting(true);
    const form = new FormData(e.currentTarget);
    const businessId = String(form.get("businessId") || "");
    const amountInr = Number(form.get("amountInr") || 0);
    const equityPct = Number(form.get("equityPct") || 0);
    const bidType = String(form.get("bidType") || "Equity");
    const commitDirect = form.get("commitDirect") === "on";
    const message = String(form.get("message") || "Bid placed via Investor Panel");

    if (!businessId || amountInr <= 0) {
      toast("Please choose a business and enter a valid bid amount.", "error");
      setCommitting(false);
      return;
    }

    try {
      await apiFetch(`/businesses/${businessId}/bids`, {
        method: "POST",
        body: JSON.stringify({
          investorName: investorProfile?.name || user.name,
          investorEmail: user.email || "",
          investorType: investorProfile?.type || "Angel Investor",
          organization: investorProfile?.name || user.companyName || user.name,
          location: investorProfile?.location || user.city || "India",
          amountInr,
          bidType,
          equityPct,
          commitDirect,
          message,
        }),
      });
      setCommitModalOpen(false);
      toast(
        commitDirect
          ? `Confirmed ${formatINR(amountInr)} investment in your portfolio.`
          : `Your ${formatINR(amountInr)} bid has been placed!`,
        "success"
      );
      await loadAll();
    } catch (err) {
      toast((err as ApiError).message || "Unable to place bid.", "error");
    } finally {
      setCommitting(false);
    }
  };

  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = { all: bids.length, invested: 0, connected: 0, reviewed: 0, pending: 0, declined: 0 };
    for (const item of bids) {
      const st = normalizeBidStatus(item.status);
      if (counts[st] !== undefined) counts[st] += 1;
    }
    return counts;
  }, [bids]);

  const filteredBids = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = bids.filter((item) => {
      const st = normalizeBidStatus(item.status);
      if (statusFilter !== "all" && st !== statusFilter) return false;
      if (!q) return true;
      return [
        item.businessId?.name,
        item.businessId?.industry,
        item.businessId?.lifecycleStage,
        item.bidType,
        item.investorName,
        st,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
    const sorted = [...list];
    if (sortBy === "amount_desc") sorted.sort((a, b) => Number(b.amountInr || 0) - Number(a.amountInr || 0));
    else if (sortBy === "amount_asc") sorted.sort((a, b) => Number(a.amountInr || 0) - Number(b.amountInr || 0));
    else sorted.sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());
    return sorted;
  }, [bids, statusFilter, searchQuery, sortBy]);

  const openBusinesses = useMemo(
    () => availableBusinesses.filter((b) => b.bidStatus !== "closed"),
    [availableBusinesses]
  );
  const selectedBusiness = useMemo(
    () => openBusinesses.find((b) => b._id === selectedBusinessId) || openBusinesses[0] || null,
    [openBusinesses, selectedBusinessId]
  );

  const unreadAlertCount = useMemo(() => notifications.filter((n) => !n.isRead).length, [notifications]);
  const totalInvested = summary?.totalInvested ?? 0;
  const activePipeline = summary?.activePipeline ?? 0;
  const activeCount = bids.filter((b) => normalizeBidStatus(b.status) !== "declined").length;
  const totalVolume = summary?.totalBidVolume ?? 0;
  const avgBid = activeCount > 0 ? Math.round(totalVolume / activeCount) : 0;

  const stageChartData = summary?.byStage?.length ? summary.byStage : [{ name: "No investments yet", amount: 0 }];
  const hasStageChartData = stageChartData.some((d) => Number(d.amount) > 0);
  const industryChartData = summary?.byIndustry?.length ? summary.byIndustry : [];

  const checklistItems = [
    { key: "name", label: "Full Name" },
    { key: "email", label: "Email Address" },
    { key: "phone", label: "Mobile Number" },
    { key: "whatsappNumber", label: "WhatsApp Number" },
    { key: "city", label: "City / Location" },
    { key: "companyName", label: "Company / Firm" },
    { key: "title", label: "Role / Designation" },
    { key: "linkedinUrl", label: "LinkedIn Profile" },
    { key: "bio", label: "Short Bio" },
  ];

  const tabItems: { id: TabId; label: string; icon: React.ComponentType<{ size?: number }> }[] = [
    { id: "investments", label: "Bids & Portfolio", icon: CircleDollarSign },
    { id: "overview", label: "Analytics", icon: LayoutDashboard },
    { id: "thesis", label: "Investor Profile", icon: Briefcase },
  ];

  if (!user) return null;
  if (loading) return <BrandLoader label="Loading Investor Panel..." />;

  return (
    <PanelShell
      title="Investor Panel"
      subtitle="Bids, portfolio, analytics & investor thesis"
      links={INVESTOR_NAV}
      activeHref={`/investor-panel?tab=${activeTab}`}
    >
      <div className="space-y-5 sm:space-y-6">
        {/* Top Bar with Tab Switcher & Quick Place Bid */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex flex-wrap gap-1 rounded-xl border border-slate-200 bg-white p-1 shadow-xs">
            {tabItems.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => switchTab(tab.id)}
                  className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold transition ${
                    active ? "bg-[#0a2e24] text-white shadow-sm" : "text-slate-600 hover:bg-slate-50 hover:text-slate-950"
                  }`}
                >
                  <Icon size={14} />
                  <span>{tab.label}</span>
                  {tab.id === "investments" && unreadAlertCount > 0 && (
                    <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${active ? "bg-amber-400 text-slate-950" : "bg-amber-100 text-amber-800"}`}>
                      {unreadAlertCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/businesses"
              className="hidden h-9 items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 sm:inline-flex"
            >
              Browse Deals <ArrowUpRight size={13} />
            </Link>
            <button
              type="button"
              onClick={() => setCommitModalOpen(true)}
              className="vuronix-gradient-btn inline-flex h-9 items-center gap-1 rounded-lg px-3.5 text-xs font-semibold text-white"
            >
              <Plus size={14} /> Place Bid
            </button>
          </div>
        </div>

        {/* Profile Completion Banner */}
        {typeof user.profileCompletion === "number" && user.profileCompletion < 100 && (
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#c8d4b4] bg-white p-4 shadow-sm">
            <div className="flex min-w-0 flex-1 items-center gap-3.5">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#eef1e8] text-[#0a2e24]">
                <UserCircle size={20} />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-semibold text-slate-950">Profile {user.profileCompletion}% complete</p>
                  {(user.missingProfileFields?.length || 0) > 0 && (
                    <span className="rounded-full bg-[#eef1e8] px-2 py-0.5 text-[10px] font-semibold text-[#0a2e24]">
                      {user.missingProfileFields?.length} left
                    </span>
                  )}
                </div>
                <p className="mt-0.5 truncate text-xs text-slate-500">
                  Add {(user.missingProfileFields || []).slice(0, 3).map((f) => f.label).join(", ") || "remaining details"} to build trust with business owners.
                </p>
                <div className="mt-2 h-1.5 max-w-xs overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#0a2e24] to-[#4fa068] transition-all"
                    style={{ width: `${user.profileCompletion}%` }}
                  />
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => switchTab("thesis")}
              className="inline-flex h-9 w-full shrink-0 items-center justify-center gap-1 rounded-full bg-[#0a2e24] px-4 text-xs font-semibold text-white transition hover:bg-[#1d5744] sm:w-auto"
            >
              Complete Profile <ArrowRight size={13} />
            </button>
          </div>
        )}

        {/* KPI Strip */}
        {(activeTab === "investments" || activeTab === "overview") && (
          <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
            <div className="ba-card p-4 shadow-sm sm:p-5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-slate-500">Total Invested</p>
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-[#1d5744]">
                  <CircleDollarSign size={18} />
                </span>
              </div>
              <p className="mt-3 text-2xl font-bold tracking-tight text-slate-950 tabular-nums">{formatINR(totalInvested)}</p>
              <p className="mt-1 text-xs text-slate-500">
                {summary?.investedCount ?? 0} confirmed investment{(summary?.investedCount ?? 0) === 1 ? "" : "s"}
              </p>
            </div>
            <div className="ba-card p-4 shadow-sm sm:p-5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-slate-500">Active Bid Pipeline</p>
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                  <Clock size={18} />
                </span>
              </div>
              <p className="mt-3 text-2xl font-bold tracking-tight text-slate-950 tabular-nums">{formatINR(activePipeline)}</p>
              <p className="mt-1 text-xs text-slate-500">
                {statusCounts.pending + statusCounts.reviewed + statusCounts.connected} active bid
                {statusCounts.pending + statusCounts.reviewed + statusCounts.connected === 1 ? "" : "s"}
              </p>
            </div>
            <div className="ba-card p-4 shadow-sm sm:p-5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-slate-500">Businesses Backed</p>
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#eef1e8] text-[#0a2e24]">
                  <Building2 size={18} />
                </span>
              </div>
              <p className="mt-3 text-2xl font-bold tracking-tight text-slate-950 tabular-nums">{summary?.businessesBacked ?? 0}</p>
              <p className="mt-1 text-xs text-slate-500">{bids.length} total bid record{bids.length === 1 ? "" : "s"}</p>
            </div>
            <div className="ba-card p-4 shadow-sm sm:p-5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-slate-500">Average Bid Size</p>
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-50 text-sky-700">
                  <TrendingUp size={18} />
                </span>
              </div>
              <p className="mt-3 text-2xl font-bold tracking-tight text-slate-950 tabular-nums">{formatINR(avgBid)}</p>
              <p className="mt-1 text-xs text-slate-500">
                {unreadAlertCount > 0 ? `${unreadAlertCount} unread bid alert${unreadAlertCount === 1 ? "" : "s"}` : "All bid alerts read"}
              </p>
            </div>
          </div>
        )}

        {/* INVESTMENTS TAB */}
        {activeTab === "investments" && (
          <>
            <div className="ba-card overflow-hidden shadow-sm">
              <div className="flex flex-col gap-4 border-b border-slate-100 p-5 md:flex-row md:items-center md:justify-between">
                <div>
                  <h2 className="text-base font-bold text-slate-950">
                    {bidMode === "business" ? "Incoming Investor Bids" : "My Bids & Portfolio Ledger"}
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Track every bid amount in ₹ INR, business stage, equity %, and live round status.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative flex-1 sm:flex-none">
                    <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search business or stage..."
                      className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 text-xs outline-none focus:border-[#1d5744] focus:bg-white sm:w-52"
                    />
                  </div>
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value)}
                    aria-label="Sort bids"
                    className="h-9 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-700"
                  >
                    <option value="newest">Newest First</option>
                    <option value="amount_desc">Highest Amount</option>
                    <option value="amount_asc">Lowest Amount</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto border-b border-slate-100 bg-slate-50/70 px-5 py-2.5">
                <Filter size={13} className="mr-1 shrink-0 text-slate-400" />
                {[
                  ["all", "All"],
                  ["invested", "Invested"],
                  ["connected", "Connected"],
                  ["reviewed", "Reviewed"],
                  ["pending", "Pending"],
                  ["declined", "Declined"],
                ].map(([key, label]) => {
                  const active = statusFilter === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setStatusFilter(key)}
                      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition ${
                        active ? "bg-[#0a2e24] text-white" : "bg-white text-slate-600 ring-1 ring-slate-200 hover:text-slate-950"
                      }`}
                    >
                      {label}
                      <span className={`rounded-full px-1.5 text-[10px] ${active ? "bg-white/20 text-white" : "bg-slate-100 text-slate-500"}`}>
                        {statusCounts[key]}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="overflow-x-auto">
                <table className="w-full min-w-[780px] text-left text-sm">
                  <thead className="border-b border-slate-100 bg-slate-50/60 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-5 py-3">Business</th>
                      <th className="px-5 py-3">Stage &amp; Type</th>
                      <th className="px-5 py-3 text-right">Bid Amount</th>
                      <th className="px-5 py-3 text-center">Equity</th>
                      <th className="px-5 py-3">Status</th>
                      <th className="px-5 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredBids.length ? (
                      filteredBids.map((item) => {
                        const st = normalizeBidStatus(item.status);
                        const meta = STATUS_META[st] || STATUS_META.pending;
                        const bizName = item.businessId?.name || "Business";
                        return (
                          <tr key={item._id} className="transition hover:bg-[#faf8f4]/80">
                            <td className="px-5 py-4">
                              <div className="flex items-center gap-3">
                                {item.businessId?.coverImage ? (
                                  <img src={item.businessId.coverImage} alt={bizName} className="h-10 w-10 shrink-0 rounded-xl border border-slate-200 object-cover" />
                                ) : (
                                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#eef1e8] text-xs font-bold text-[#0a2e24]">
                                    {getInitials(bizName)}
                                  </span>
                                )}
                                <div className="min-w-0">
                                  <p className="truncate font-semibold text-slate-950">
                                    {bidMode === "business" ? `${item.investorName} → ${bizName}` : bizName}
                                  </p>
                                  <p className="mt-0.5 text-xs text-slate-500">
                                    {item.businessId?.industry || "Business"} · {formatBidderCount(item.businessId?.bidCount || 0)}
                                  </p>
                                </div>
                              </div>
                            </td>
                            <td className="px-5 py-4">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${getStageBadgeStyle(item.businessId?.lifecycleStage)}`}>
                                  {item.businessId?.lifecycleStage || item.stageInterest || "Early Revenue"}
                                </span>
                                <span className="rounded-full bg-[#eef1e8] px-2.5 py-0.5 text-[11px] font-semibold text-[#0a2e24]">
                                  {item.bidType || item.businessId?.bidType || "Equity"}
                                </span>
                              </div>
                            </td>
                            <td className="px-5 py-4 text-right font-bold text-slate-950 tabular-nums">{formatINR(item.amountInr)}</td>
                            <td className="px-5 py-4 text-center text-xs font-medium text-slate-600 tabular-nums">
                              {item.equityPct ? `${item.equityPct}%` : "—"}
                            </td>
                            <td className="px-5 py-4">
                              <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${meta.badge}`}>
                                <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} />
                                {meta.label}
                              </span>
                            </td>
                            <td className="px-5 py-4 text-right whitespace-nowrap">
                              {bidMode === "business" && st === "pending" && (
                                <button
                                  type="button"
                                  onClick={() => updateBidStatus(item._id, "invested")}
                                  className="mr-3 text-xs font-semibold text-[#1d5744] hover:underline"
                                >
                                  Confirm
                                </button>
                              )}
                              {item.businessId?.slug ? (
                                <Link
                                  href={`/businesses/${item.businessId.slug}`}
                                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-[#1d5744] hover:bg-[#eef1e8] hover:text-[#0a2e24]"
                                >
                                  View Deal <ArrowUpRight size={12} />
                                </Link>
                              ) : (
                                <span className="text-xs text-slate-400">—</span>
                              )}
                            </td>
                          </tr>
                        );
                      })
                    ) : (
                      <tr>
                        <td colSpan={6} className="px-5 py-14 text-center">
                          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
                            <CircleDollarSign size={22} />
                          </span>
                          <p className="mt-3 text-sm font-semibold text-slate-900">
                            {bids.length === 0 ? "No bids placed yet" : "No bids match your filters"}
                          </p>
                          <p className="mt-1 text-xs text-slate-500">
                            {bids.length === 0
                              ? "Explore verified businesses and place your first bid in ₹ INR."
                              : "Try clearing the search query or choosing another status."}
                          </p>
                          <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
                            {bids.length > 0 ? (
                              <button
                                type="button"
                                onClick={() => { setSearchQuery(""); setStatusFilter("all"); }}
                                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                              >
                                Reset Filters
                              </button>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  onClick={() => setCommitModalOpen(true)}
                                  className="vuronix-gradient-btn rounded-xl px-4 py-2 text-xs font-semibold text-white"
                                >
                                  + Place First Bid
                                </button>
                                <Link href="/businesses" className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">
                                  Browse Businesses
                                </Link>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Alerts + Stage Allocation Grid */}
            <div className="grid gap-6 lg:grid-cols-12">
              <div className="ba-card overflow-hidden shadow-sm lg:col-span-7">
                <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-5 py-4">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                      <BellRing size={16} />
                    </span>
                    <div>
                      <h3 className="text-sm font-bold text-slate-950">Live Bid Alerts</h3>
                      <p className="text-[11px] text-slate-500">
                        {unreadAlertCount > 0 ? `${unreadAlertCount} unread update${unreadAlertCount === 1 ? "" : "s"}` : "Outbid & competing bid updates"}
                      </p>
                    </div>
                  </div>
                  {unreadAlertCount > 0 && (
                    <button
                      type="button"
                      onClick={markAllNotificationsRead}
                      className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-3 py-1 text-[11px] font-semibold text-[#0a2e24] hover:bg-[#eef1e8]"
                    >
                      <CheckCheck size={13} /> Mark all read
                    </button>
                  )}
                </div>

                <div className="max-h-[320px] divide-y divide-slate-100 overflow-y-auto">
                  {notifications.length > 0 ? (
                    notifications.slice(0, 8).map((n) => {
                      const isOutbid = n.type === "outbid";
                      const isLower = n.meta?.comparison === "lower";
                      return (
                        <Link
                          key={n._id}
                          href={n.linkUrl || "/businesses"}
                          onClick={() => {
                            if (!n.isRead) {
                              apiFetch("/notifications/mark-read", { method: "POST", body: JSON.stringify({ ids: [n._id] }) }).catch(() => {});
                              setNotifications((prev) => prev.map((x) => (x._id === n._id ? { ...x, isRead: true } : x)));
                            }
                          }}
                          className={`flex items-start gap-3 px-5 py-3.5 transition hover:bg-slate-50 ${!n.isRead ? "bg-[#eef1e8]/45" : ""}`}
                        >
                          <span className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${isOutbid ? "bg-red-50 text-red-600" : isLower ? "bg-emerald-50 text-[#1d5744]" : "bg-[#eef1e8] text-[#0a2e24]"}`}>
                            {isOutbid ? <TrendingUp size={15} /> : isLower ? <TrendingDown size={15} /> : <Sparkles size={15} />}
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <p className="truncate text-xs font-bold text-slate-950">{n.title}</p>
                              <span className="shrink-0 text-[10px] text-slate-400">{timeAgo(n.createdAt)}</span>
                            </div>
                            <p className="mt-0.5 text-xs leading-relaxed text-slate-600">{n.body}</p>
                          </div>
                        </Link>
                      );
                    })
                  ) : (
                    <div className="px-5 py-12 text-center">
                      <BellRing size={20} className="mx-auto text-slate-300" />
                      <p className="mt-2 text-xs font-semibold text-slate-700">No bid alerts yet</p>
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        You will be notified immediately when someone bids higher, matches, or goes lower on a business you backed.
                      </p>
                    </div>
                  )}
                </div>
              </div>

              <div className="ba-card flex flex-col p-5 shadow-sm lg:col-span-5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-slate-950">Capital by Stage</h3>
                    <p className="text-[11px] text-slate-500">Confirmed allocation across business stages</p>
                  </div>
                  <button type="button" onClick={() => switchTab("overview")} className="text-[11px] font-semibold text-[#1d5744] hover:underline">
                    Full Analytics →
                  </button>
                </div>

                {hasStageChartData ? (
                  <div className="mt-4 h-56 w-full flex-1">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={stageChartData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                        <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#64748b" }} axisLine={false} tickLine={false} />
                        <YAxis tick={{ fontSize: 11, fill: "#64748b" }} axisLine={false} tickLine={false} />
                        <Tooltip formatter={(val) => formatINR(Number(val))} />
                        <Bar dataKey="amount" fill="#1d5744" radius={[8, 8, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <div className="flex flex-1 flex-col items-center justify-center py-10 text-center">
                    <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-50 text-[#1d5744]">
                      <LayoutDashboard size={19} />
                    </span>
                    <p className="mt-3 text-xs font-semibold text-slate-800">No confirmed allocations yet</p>
                    <p className="mt-1 max-w-[240px] text-[11px] text-slate-500">
                      Once a bid is confirmed as invested, your stage chart appears automatically.
                    </p>
                  </div>
                )}
              </div>
            </div>
          </>
        )}

        {/* ANALYTICS TAB */}
        {activeTab === "overview" && (
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="ba-card p-6 shadow-sm">
              <h2 className="text-base font-bold text-slate-950">Capital Deployed by Business Stage</h2>
              <p className="mt-0.5 text-xs text-slate-500">Breakdown across Idea, MVP, Early Revenue, Growth &amp; Profitable stages</p>
              <div className="mt-4 h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={stageChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#64748b" }} />
                    <YAxis tick={{ fontSize: 11, fill: "#64748b" }} />
                    <Tooltip formatter={(val) => formatINR(Number(val))} />
                    <Bar dataKey="amount" fill="#1d5744" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="ba-card p-6 shadow-sm">
              <h2 className="text-base font-bold text-slate-950">Portfolio Allocation Share</h2>
              <p className="mt-0.5 text-xs text-slate-500">Proportional distribution of confirmed capital</p>
              {hasStageChartData ? (
                <div className="mt-4 h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={stageChartData} dataKey="amount" nameKey="name" cx="50%" cy="50%" innerRadius={52} outerRadius={92} paddingAngle={3} label>
                        {stageChartData.map((_, i) => (
                          <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(val) => formatINR(Number(val))} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="flex h-72 flex-col items-center justify-center text-center">
                  <Sparkles size={20} className="text-[#1d5744]" />
                  <p className="mt-3 text-sm font-semibold text-slate-800">No portfolio allocation data yet</p>
                  <p className="mt-1 text-xs text-slate-500">Commit an investment to visualize diversification.</p>
                </div>
              )}
            </div>

            {industryChartData.length > 0 && (
              <div className="ba-card p-6 shadow-sm lg:col-span-2">
                <h2 className="text-base font-bold text-slate-950">Sector Diversification</h2>
                <p className="mt-0.5 text-xs text-slate-500">Confirmed investments grouped by business sector</p>
                <div className="mt-4 h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={industryChartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                      <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#64748b" }} />
                      <YAxis tick={{ fontSize: 11, fill: "#64748b" }} />
                      <Tooltip formatter={(val) => formatINR(Number(val))} />
                      <Bar dataKey="amount" fill="#0a2e24" radius={[8, 8, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}
          </div>
        )}

        {/* INVESTOR PROFILE / THESIS TAB */}
        {activeTab === "thesis" && (
          <div className="grid gap-6 xl:grid-cols-12">
            <aside className="xl:col-span-4">
              <div className="ba-card overflow-hidden shadow-sm xl:sticky xl:top-20">
                <div className="h-1.5 w-full bg-gradient-to-r from-[#0a2e24] via-[#1d5744] to-[#4fa068]" />
                <div className="p-6">
                  <div className="flex items-center gap-3.5">
                    <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#0a2e24] text-base font-bold text-[#dce4c9]">
                      {getInitials(personalForm.name || user.name)}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-slate-950">{personalForm.name || user.name}</p>
                      <p className="truncate text-xs text-slate-500">
                        {personalForm.title || "Investor"}
                        {personalForm.companyName ? ` · ${personalForm.companyName}` : ""}
                      </p>
                    </div>
                  </div>

                  <div className="mt-5 rounded-xl border border-slate-100 bg-[#faf8f4] p-4">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-700">Profile strength</span>
                      <span className={`font-bold ${user.profileCompletion === 100 ? "text-[#1d5744]" : "text-slate-900"}`}>
                        {user.profileCompletion ?? 0}%
                      </span>
                    </div>
                    <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200/80">
                      <div className="h-full rounded-full bg-gradient-to-r from-[#0a2e24] to-[#4fa068] transition-all" style={{ width: `${user.profileCompletion ?? 0}%` }} />
                    </div>
                  </div>

                  <div className="mt-5 space-y-1">
                    <p className="mb-1.5 px-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Completion Checklist
                    </p>
                    {checklistItems.map((item) => {
                      const val = (personalForm as Record<string, string>)[item.key] || "";
                      const done = Boolean(val.trim());
                      return (
                        <button
                          key={item.key}
                          type="button"
                          onClick={() => focusProfileField(item.key)}
                          className="flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left text-xs hover:bg-slate-50"
                        >
                          <span className={`flex items-center gap-2.5 ${done ? "font-medium text-slate-700" : "text-slate-500"}`}>
                            <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${done ? "border-[#1d5744] bg-[#1d5744] text-white" : "border-slate-300 bg-white"}`}>
                              {done && <Check size={11} strokeWidth={3} />}
                            </span>
                            {item.label}
                          </span>
                          {!done && <span className="text-[10px] font-semibold text-[#1d5744]">Add →</span>}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </aside>

            <div className="space-y-6 xl:col-span-8">
              {!user.isEmailVerified && (
                <div className="flex flex-col justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50/90 px-5 py-3.5 sm:flex-row sm:items-center">
                  <div>
                    <p className="text-xs font-bold text-amber-950">Your email ({user.email}) is not verified yet</p>
                    <p className="mt-0.5 text-[11px] text-amber-800">
                      Verify your email to unlock live chat and receive bid notifications.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={sendingVerify}
                    onClick={handleSendVerifyEmail}
                    className="inline-flex h-9 shrink-0 items-center justify-center rounded-xl bg-amber-950 px-4 text-xs font-semibold text-white hover:bg-slate-900 disabled:opacity-60"
                  >
                    {sendingVerify ? "Sending..." : "Verify Email Now →"}
                  </button>
                </div>
              )}

              {/* 1. Personal Profile Details */}
              <form onSubmit={savePersonalProfile} className="ba-card overflow-hidden shadow-sm">
                <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
                  <div>
                    <h2 className="text-base font-bold text-slate-950">Personal Profile Details</h2>
                    <p className="mt-0.5 text-xs text-slate-500">Keep your contact and identity details updated for business owners.</p>
                  </div>
                  <UserCircle size={20} className="text-[#1d5744]" />
                </div>
                <div className="grid gap-4 p-6 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label className="mb-1.5 block text-xs font-semibold text-slate-700">Full Name *</label>
                    <input data-investor-profile-field="name" required value={personalForm.name} onChange={(e) => setPersonalForm((p) => ({ ...p, name: e.target.value }))} className="h-11 w-full rounded-xl border border-slate-200 px-3.5 text-sm outline-none focus:border-[#1d5744]" />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-700">Email Address</label>
                    <input data-investor-profile-field="email" type="email" value={personalForm.email} onChange={(e) => setPersonalForm((p) => ({ ...p, email: e.target.value }))} className="h-11 w-full rounded-xl border border-slate-200 px-3.5 text-sm outline-none focus:border-[#1d5744]" />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-700">Mobile Number</label>
                    <input data-investor-profile-field="phone" type="tel" value={personalForm.phone} onChange={(e) => setPersonalForm((p) => ({ ...p, phone: e.target.value }))} placeholder="+91 98765 43210" className="h-11 w-full rounded-xl border border-slate-200 px-3.5 text-sm outline-none focus:border-[#1d5744]" />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-700">WhatsApp Number</label>
                    <input data-investor-profile-field="whatsappNumber" type="tel" value={personalForm.whatsappNumber} onChange={(e) => setPersonalForm((p) => ({ ...p, whatsappNumber: e.target.value }))} placeholder="+91 98765 43210" className="h-11 w-full rounded-xl border border-slate-200 px-3.5 text-sm outline-none focus:border-[#1d5744]" />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-700">City / Location</label>
                    <input data-investor-profile-field="city" value={personalForm.city} onChange={(e) => setPersonalForm((p) => ({ ...p, city: e.target.value }))} placeholder="Mumbai, India" className="h-11 w-full rounded-xl border border-slate-200 px-3.5 text-sm outline-none focus:border-[#1d5744]" />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-700">Company / Firm</label>
                    <input data-investor-profile-field="companyName" value={personalForm.companyName} onChange={(e) => setPersonalForm((p) => ({ ...p, companyName: e.target.value }))} placeholder="Your fund or organization" className="h-11 w-full rounded-xl border border-slate-200 px-3.5 text-sm outline-none focus:border-[#1d5744]" />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-700">Role / Designation</label>
                    <input data-investor-profile-field="title" value={personalForm.title} onChange={(e) => setPersonalForm((p) => ({ ...p, title: e.target.value }))} placeholder="Angel Investor / Partner" className="h-11 w-full rounded-xl border border-slate-200 px-3.5 text-sm outline-none focus:border-[#1d5744]" />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-700">LinkedIn URL</label>
                    <input data-investor-profile-field="linkedinUrl" value={personalForm.linkedinUrl} onChange={(e) => setPersonalForm((p) => ({ ...p, linkedinUrl: e.target.value }))} placeholder="https://linkedin.com/in/..." className="h-11 w-full rounded-xl border border-slate-200 px-3.5 text-sm outline-none focus:border-[#1d5744]" />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-700">Website</label>
                    <input value={personalForm.website} onChange={(e) => setPersonalForm((p) => ({ ...p, website: e.target.value }))} placeholder="https://yourfirm.com" className="h-11 w-full rounded-xl border border-slate-200 px-3.5 text-sm outline-none focus:border-[#1d5744]" />
                  </div>
                  <div className="sm:col-span-2">
                    <div className="mb-1.5 flex items-center justify-between">
                      <label className="text-xs font-semibold text-slate-700">Short Bio</label>
                      <span className="text-[11px] text-slate-400 tabular-nums">{personalForm.bio.length} / 600</span>
                    </div>
                    <textarea data-investor-profile-field="bio" rows={3} maxLength={600} value={personalForm.bio} onChange={(e) => setPersonalForm((p) => ({ ...p, bio: e.target.value }))} placeholder="Share your investing background and what businesses you back..." className="w-full resize-none rounded-xl border border-slate-200 p-3.5 text-sm outline-none focus:border-[#1d5744]" />
                  </div>
                </div>
                <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50/70 px-6 py-4">
                  <p className="text-xs text-slate-500">Updates apply immediately across your Investor Panel.</p>
                  <button disabled={savingPersonal} className="vuronix-gradient-btn h-10 rounded-xl px-5 text-xs font-semibold text-white disabled:opacity-65">
                    {savingPersonal ? "Saving..." : "Save Personal Profile"}
                  </button>
                </div>
              </form>

              {/* 2. Investment Thesis & Ticket Size */}
              <form onSubmit={saveInvestorThesis} className="ba-card overflow-hidden shadow-sm">
                <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
                  <div>
                    <h2 className="text-base font-bold text-slate-950">Investment Thesis &amp; Ticket Size</h2>
                    <p className="mt-0.5 text-xs text-slate-500">Shown in the public Investors directory so verified businesses know your focus.</p>
                  </div>
                  <Globe2 size={19} className="text-[#1d5744]" />
                </div>
                <div className="grid gap-4 p-6 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-700">Investor / Firm Name *</label>
                    <input name="name" required defaultValue={investorProfile?.name || user.name} className="h-11 w-full rounded-xl border border-slate-200 px-3.5 text-sm outline-none focus:border-[#1d5744]" />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-700">Investor Type</label>
                    <select name="type" defaultValue={investorProfile?.type || "Angel Investor"} className="h-11 w-full rounded-xl border border-slate-200 px-3.5 text-sm outline-none focus:border-[#1d5744]">
                      {INVESTOR_TYPE_GROUPS.map((grp) => (
                        <optgroup key={grp.group} label={grp.group}>
                          {grp.types.map((t) => <option key={t} value={t}>{t}</option>)}
                        </optgroup>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-700">Base Location</label>
                    <input name="location" defaultValue={investorProfile?.location || user.city || ""} placeholder="Mumbai / Bengaluru / Delhi" className="h-11 w-full rounded-xl border border-slate-200 px-3.5 text-sm outline-none focus:border-[#1d5744]" />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-700">Geographic Preferences</label>
                    <input name="regions" defaultValue={(investorProfile?.geographicPreferences || ["India", "Global"]).join(", ")} className="h-11 w-full rounded-xl border border-slate-200 px-3.5 text-sm outline-none focus:border-[#1d5744]" />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-700">Min Ticket (₹ INR)</label>
                    <input name="minTicket" type="number" defaultValue={investorProfile?.ticketSize?.min || 500000} className="h-11 w-full rounded-xl border border-slate-200 px-3.5 text-sm outline-none focus:border-[#1d5744]" />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-700">Max Ticket (₹ INR)</label>
                    <input name="maxTicket" type="number" defaultValue={investorProfile?.ticketSize?.max || 10000000} className="h-11 w-full rounded-xl border border-slate-200 px-3.5 text-sm outline-none focus:border-[#1d5744]" />
                  </div>
                  <div className="sm:col-span-2">
                    <p className="mb-2 text-xs font-semibold text-slate-700">Target Business Lifecycle Stages</p>
                    <div className="flex flex-wrap gap-2">
                      {LIFECYCLE_STAGES.map((st) => (
                        <label key={st} className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3.5 py-1.5 text-xs font-semibold text-slate-700 has-[:checked]:border-[#1d5744] has-[:checked]:bg-[#eef1e8] has-[:checked]:text-[#0a2e24]">
                          <input
                            type="checkbox"
                            name="focusLifecycleStages"
                            value={st}
                            defaultChecked={
                              investorProfile?.focusLifecycleStages?.length
                                ? investorProfile.focusLifecycleStages.includes(st)
                                : ["Early Revenue", "Growth", "Profitable"].includes(st)
                            }
                            className="h-3.5 w-3.5 accent-[#0a2e24]"
                          />
                          {st}
                        </label>
                      ))}
                    </div>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1.5 block text-xs font-semibold text-slate-700">Preferred Industries (comma separated)</label>
                    <input name="industries" defaultValue={(investorProfile?.industries || INDUSTRIES.slice(0, 4)).join(", ")} className="h-11 w-full rounded-xl border border-slate-200 px-3.5 text-sm outline-none focus:border-[#1d5744]" />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1.5 block text-xs font-semibold text-slate-700">Investment Thesis</label>
                    <textarea name="thesis" rows={3} defaultValue={investorProfile?.thesis || ""} placeholder="Describe the business models, stages, and sectors you like to back..." className="w-full resize-none rounded-xl border border-slate-200 p-3.5 text-sm outline-none focus:border-[#1d5744]" />
                  </div>
                </div>
                <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50/70 px-6 py-4">
                  <p className="text-xs text-slate-500">Published on /investors for verified business owners.</p>
                  <button disabled={savingThesis} className="vuronix-gradient-btn h-10 rounded-xl px-5 text-xs font-semibold text-white disabled:opacity-65">
                    {savingThesis ? "Publishing..." : "Save Investor Thesis"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>

      {/* Quick Place Bid Modal */}
      {commitModalOpen && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
          <div className="relative max-h-[92vh] w-full max-w-md overflow-y-auto rounded-[24px] border border-slate-200 bg-white shadow-2xl">
            <div className="h-1.5 w-full bg-gradient-to-r from-[#0a2e24] via-[#1d5744] to-[#4fa068]" />
            <div className="p-6">
              <button type="button" onClick={() => setCommitModalOpen(false)} className="absolute right-5 top-5 flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 text-slate-500 hover:bg-slate-100">
                <X size={15} />
              </button>
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#eef1e8] text-[#0a2e24]">
                  <CircleDollarSign size={20} />
                </span>
                <div>
                  <h3 className="text-lg font-bold text-slate-950">Place a Bid</h3>
                  <p className="text-xs text-slate-500">Submit your bid amount in ₹ INR on any open business.</p>
                </div>
              </div>

              <form onSubmit={handleQuickCommit} className="mt-5 space-y-4">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">Select Business</label>
                  <select name="businessId" required value={selectedBusinessId} onChange={(e) => setSelectedBusinessId(e.target.value)} className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 text-sm">
                    {openBusinesses.map((b) => (
                      <option key={b._id} value={b._id}>
                        {b.name} ({b.lifecycleStage || "Early Revenue"} · {formatBidderCount(b.bidCount || 0)})
                      </option>
                    ))}
                  </select>
                </div>

                {selectedBusiness && (
                  <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-[#faf8f4] px-3.5 py-2.5 text-xs">
                    <div>
                      <p className="font-semibold text-slate-900">{selectedBusiness.name}</p>
                      <p className="text-[11px] text-slate-500">
                        {selectedBusiness.lifecycleStage} · {formatBidderCount(selectedBusiness.bidCount || 0)}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-[10px] font-semibold uppercase text-slate-400">Funding Ask</p>
                      <p className="font-bold text-[#1d5744]">{formatCompactINR(selectedBusiness.askingAmountInr || 0)}</p>
                    </div>
                  </div>
                )}

                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block text-xs font-semibold text-slate-700">
                    Bid Amount (₹ INR) *
                    <input name="amountInr" type="number" min="1" step="any" defaultValue={500000} required className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 text-sm font-medium" />
                  </label>
                  <label className="block text-xs font-semibold text-slate-700">
                    Bid Type
                    <select name="bidType" defaultValue="Equity" className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 text-sm font-normal">
                      {BID_TYPES.map((bt) => <option key={bt} value={bt}>{bt}</option>)}
                    </select>
                  </label>
                </div>

                <label className="block text-xs font-semibold text-slate-700">
                  Equity % (Optional)
                  <input name="equityPct" type="number" step="0.1" min="0" max="100" placeholder="e.g. 2.5" className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 text-sm font-normal" />
                </label>

                <label className="block text-xs font-semibold text-slate-700">
                  Note (Optional)
                  <textarea name="message" rows={2} placeholder="Share your investment terms or note..." className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-sm font-normal" />
                </label>

                <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/60 p-3 text-xs font-medium text-[#124034]">
                  <input name="commitDirect" type="checkbox" className="h-4 w-4 accent-[#0a2e24]" />
                  Mark immediately as confirmed investment
                </label>

                <button disabled={committing} className="vuronix-gradient-btn h-11 w-full rounded-xl text-sm font-semibold text-white disabled:opacity-65">
                  {committing ? "Submitting bid..." : "Submit Bid →"}
                </button>
              </form>
            </div>
          </div>
        </div>
      )}
    </PanelShell>
  );
}

function InvestorPanelGateWrapper() {
  const { user, loading } = useAuth();
  if (loading) return <BrandLoader label="Checking session..." />;
  if (!user) return <InvestorQuickLogin />;
  return (
    <PanelAccessGate allowedRoles={["investor", "admin"]} panelTitle="Investor Panel">
      <InvestorPanelInner />
    </PanelAccessGate>
  );
}

export default function InvestorPanelPage() {
  return (
    <Suspense fallback={<BrandLoader label="Loading Investor Panel..." />}>
      <InvestorPanelGateWrapper />
    </Suspense>
  );
}
