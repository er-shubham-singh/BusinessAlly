"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowRight,
  Award,
  BadgeCheck,
  Briefcase,
  CalendarCheck2,
  CheckCircle2,
  Clock,
  GraduationCap,
  Lock,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Plus,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Star,
  X,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import { CONSULTANT_EXPERTISE_FIELDS } from "@/lib/constants";
import { formatINR, getInitials } from "@/lib/format";
import { FilterDrawer } from "@/components/FilterDrawer";
import { OutreachButtons } from "@/components/SharedBits";
import { CardSkeletonGrid } from "@/components/ui/Loader";
import { TiltCard3D } from "@/components/TiltCard3D";
import { useInfiniteScroll } from "@/hooks/useInfiniteScroll";

interface ConsultantItem {
  _id: string;
  name: string;
  slug: string;
  headline: string;
  expertiseField: string;
  skills: string[];
  experienceYears: number;
  education?: string;
  certifications?: { title: string; issuer?: string; year?: string }[];
  hourlyFeeInr: number;
  availability: string;
  responseTime: string;
  city?: string;
  rating: number;
  reviewsCount: number;
  hasOpenSlots: boolean;
  openSlotsCount: number;
  isContactUnlocked?: boolean;
  email?: string;
  phone?: string;
  whatsapp?: string;
  avatarUrl?: string;
  hasEmail?: boolean;
  hasWhatsapp?: boolean;
  canChat?: boolean;
  chatUserId?: string | null;
  creditCost?: number;
  creditTier?: string;
}

const AVAILABILITY_META: Record<string, { dot: string; bar: string }> = {
  Available: { dot: "bg-emerald-500", bar: "from-[#0a2e24] via-[#1d5744] to-[#4fa068]" },
  Limited: { dot: "bg-amber-500", bar: "from-amber-500 via-amber-400 to-[#1d5744]" },
  Unavailable: { dot: "bg-slate-400", bar: "from-slate-400 via-slate-300 to-slate-200" },
};

function ConsultancyContent() {
  const sp = useSearchParams();
  const [q, setQ] = useState(sp.get("q") || "");
  const [expertise, setExpertise] = useState("");
  const [availability, setAvailability] = useState("");
  const [maxFee, setMaxFee] = useState("");
  const [minExp, setMinExp] = useState("");
  const [sort, setSort] = useState("featured");
  const [page, setPage] = useState(1);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [draft, setDraft] = useState({
    expertise: "",
    availability: "",
    maxFee: "",
    minExp: "",
    sort: "featured",
  });

  const [items, setItems] = useState<ConsultantItem[]>([]);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);

  const load = useCallback(async () => {
    if (page === 1) setLoading(true);
    else setLoadingMore(true);
    try {
      const p = new URLSearchParams({ page: String(page), limit: "15", sort });
      if (q.trim()) p.set("q", q.trim());
      if (expertise) p.set("expertise", expertise);
      if (availability) p.set("availability", availability);
      if (maxFee) p.set("maxFee", maxFee);
      if (minExp) p.set("minExp", minExp);
      const data = await apiFetch<{ items: ConsultantItem[]; pagination: { totalPages: number } }>(
        `/consultants?${p.toString()}`
      );
      const next = data.items || [];
      setItems((prev) => {
        if (page === 1) return next;
        const seen = new Set(prev.map((x) => x._id));
        return [...prev, ...next.filter((x) => !seen.has(x._id))];
      });
      setTotalPages(data.pagination?.totalPages || 1);
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, [q, expertise, availability, maxFee, minExp, sort, page]);

  useEffect(() => {
    load();
  }, [load]);

  const sentinelRef = useInfiniteScroll({
    hasMore: page < totalPages,
    loading: loading || loadingMore,
    onLoadMore: useCallback(() => setPage((p) => p + 1), []),
  });

  const activeFilters = [
    expertise && { key: "expertise", label: expertise, clear: () => { setExpertise(""); setPage(1); } },
    availability && { key: "availability", label: availability, clear: () => { setAvailability(""); setPage(1); } },
    maxFee && { key: "maxFee", label: `≤ ₹${Number(maxFee).toLocaleString("en-IN")}/hr`, clear: () => { setMaxFee(""); setPage(1); } },
    minExp && { key: "minExp", label: `${minExp}+ yrs exp`, clear: () => { setMinExp(""); setPage(1); } },
  ].filter(Boolean) as { key: string; label: string; clear: () => void }[];

  const minFee = useMemo(() => {
    const fees = items.map((c) => Number(c.hourlyFeeInr || 0)).filter((n) => n > 0);
    return fees.length ? Math.min(...fees) : 0;
  }, [items]);

  const uniqueDomainsCount = useMemo(
    () => new Set(items.map((c) => c.expertiseField).filter(Boolean)).size,
    [items]
  );

  return (
    <main className="min-h-screen bg-[#faf8f4] dark:bg-[#081511]">
      {/* Elevated Hero Section (investorBuddy layout in PairWork Forest Pine / Sage theme) */}
      <section className="relative overflow-hidden border-b border-slate-200/80 bg-white dark:border-slate-800 dark:bg-[#0b1914]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-32 left-1/4 h-80 w-[620px] rounded-full bg-[#1d5744]/10 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 right-1/4 h-64 w-96 rounded-full bg-[#dce4c9]/45 blur-3xl dark:bg-[#4fa068]/10"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.28]"
          style={{
            backgroundImage: "radial-gradient(rgba(10,46,36,0.22) 1px, transparent 1px)",
            backgroundSize: "24px 24px",
          }}
        />

        <div className="relative mx-auto max-w-7xl px-5 py-10 md:px-8 md:py-12">
          <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
            <div className="max-w-2xl">
              <span className="inline-flex items-center gap-2 rounded-full border border-[#c8d4b4] bg-[#eef1e8] px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#0a2e24] dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-[#dce4c9]">
                <Sparkles size={13} className="text-[#1d5744] dark:text-[#9ee0b5]" />
                Verified Expert Consultancy
              </span>
              <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-slate-950 sm:text-4xl lg:text-[42px] lg:leading-[1.12] dark:text-white">
                Book industry experts{" "}
                <span className="text-[#1d5744] dark:text-[#9ee0b5]">by the hour.</span>
              </h1>
              <p className="mt-3 text-sm leading-6 text-slate-600 sm:text-[15px] dark:text-slate-300">
                Direct 1-on-1 guidance from startup CAs, ex-VC principals, CTOs, legal counsel, and growth leaders.
                Every expert&apos;s contact stays privately locked until you book a slot and complete payment.
              </p>
            </div>

            <div className="w-full lg:w-auto">
              <Link
                href="/consultancy/register"
                className="vuronix-gradient-btn inline-flex h-11 w-full items-center justify-center gap-2 rounded-full px-6 text-xs font-semibold text-white shadow-md transition hover:-translate-y-0.5 sm:text-sm lg:w-auto"
              >
                <Plus size={16} /> Become a Consultant
              </Link>
            </div>
          </div>
        </div>

        {/* Infinite Right-to-Left Trust Marquee Ticker */}
        <div className="marquee-mask relative overflow-hidden border-t border-slate-200/70 bg-[#faf8f4]/80 py-2.5 dark:border-slate-800 dark:bg-[#081511]/80">
          <div className="marquee-track items-center gap-4 text-xs font-semibold text-[#0a2e24] dark:text-[#dce4c9]">
            {[...Array(2)].flatMap((_, dup) =>
              [
                { icon: ShieldCheck, label: "Admin-Verified Experts" },
                { icon: Lock, label: "Direct Contact Privately Locked" },
                { icon: Clock, label: "Instant 1:1 Slot Booking" },
                { icon: BadgeCheck, label: "Razorpay Protected Payments" },
              ].map((item, idx) => {
                const Icon = item.icon;
                return (
                  <span
                    key={`${dup}-${idx}`}
                    className="mx-2 inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#dce4c9] bg-white px-3.5 py-1 shadow-xs dark:border-emerald-900/50 dark:bg-[#0e1f19]"
                  >
                    <Icon size={13} className="text-[#1d5744] dark:text-[#9ee0b5]" />
                    {item.label}
                  </span>
                );
              })
            )}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl space-y-6 px-5 py-8 md:px-8">
        {/* Search Bar */}
        <div className="space-y-3">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setPage(1);
              load();
            }}
            className="flex flex-col gap-2 rounded-2xl border border-slate-200/90 bg-white p-2 shadow-sm sm:flex-row sm:items-center dark:border-slate-800 dark:bg-[#0e1f19]"
          >
            <div className="relative flex flex-1 items-center">
              <Search size={16} className="pointer-events-none absolute left-3.5 text-slate-400" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search by name, expertise, skill (e.g., GST, Pitch Deck, Strategy, Legal)..."
                className="h-11 w-full rounded-xl bg-transparent pl-10 pr-3 text-sm text-slate-900 outline-none placeholder:text-slate-400 dark:text-white"
              />
            </div>
            <button
              type="submit"
              className="vuronix-gradient-btn h-10 rounded-xl px-5 text-xs font-semibold text-white transition hover:-translate-y-0.5"
            >
              Search
            </button>
          </form>

          {/* Active Chips + Opposite Right Filter Trigger */}
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              {activeFilters.length === 0 ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#0a2e24] px-3.5 py-1.5 text-xs font-semibold text-[#dce4c9] dark:bg-[#1d5744] dark:text-white">
                  All Fields
                </span>
              ) : (
                <>
                  {activeFilters.map((f) => (
                    <button
                      key={f.key}
                      type="button"
                      onClick={f.clear}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#c8d4b4] bg-[#eef1e8] px-3 py-1 text-xs font-semibold text-[#0a2e24] transition hover:bg-[#dce4c9] dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200"
                    >
                      <span>{f.label}</span>
                      <X size={12} />
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => {
                      setExpertise("");
                      setAvailability("");
                      setMaxFee("");
                      setMinExp("");
                      setSort("featured");
                      setPage(1);
                    }}
                    className="text-xs font-semibold text-[#1d5744] hover:underline dark:text-emerald-400"
                  >
                    Clear all
                  </button>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                setDraft({ expertise, availability, maxFee, minExp, sort });
                setDrawerOpen(true);
              }}
              className="inline-flex h-10 shrink-0 items-center gap-2 rounded-full border border-slate-200 bg-white px-4 text-xs font-semibold text-[#0a2e24] shadow-xs transition hover:border-[#1d5744] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            >
              <SlidersHorizontal size={14} className="text-[#1d5744] dark:text-[#9ee0b5]" />
              <span>Filters</span>
              {activeFilters.length > 0 && (
                <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[#0a2e24] px-1.5 text-[10px] font-bold text-[#dce4c9] dark:bg-emerald-500 dark:text-slate-950">
                  {activeFilters.length}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Result Count */}
        {!loading && items.length > 0 && (
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>
              Showing <strong className="text-[#0a2e24] dark:text-slate-100">{items.length}</strong>{" "}
              {expertise ? `${expertise} ` : ""}expert{items.length === 1 ? "" : "s"}
            </span>
          </div>
        )}

        {/* Cards Grid */}
        {loading ? (
          <CardSkeletonGrid count={6} />
        ) : items.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center dark:border-slate-700 dark:bg-[#0e1f19]">
            <Briefcase size={28} className="mx-auto text-[#1d5744] opacity-70" />
            <h2 className="mt-4 text-lg font-bold text-[#0a2e24] dark:text-slate-50">No consultants found</h2>
            <p className="mt-1.5 text-sm text-slate-500">
              Try adjusting your search or register your expertise to accept paid hourly bookings.
            </p>
            <div className="mt-5 flex justify-center gap-2.5">
              {activeFilters.length > 0 && (
                <button
                  type="button"
                  onClick={() => { setExpertise(""); setAvailability(""); setMaxFee(""); setMinExp(""); setPage(1); }}
                  className="h-10 rounded-full border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-700"
                >
                  Show All Fields
                </button>
              )}
              <Link
                href="/consultancy/register"
                className="vuronix-gradient-btn inline-flex h-10 items-center gap-1.5 rounded-full px-5 text-xs font-semibold text-white"
              >
                <Plus size={14} /> Register as Consultant
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {items.map((c) => {
              const locked = !c.isContactUnlocked;
              const avail = AVAILABILITY_META[c.availability] || AVAILABILITY_META.Available;
              const certCount = c.certifications?.length || 0;
              const extraSkills = Math.max(0, (c.skills?.length || 0) - 3);

              return (
                <TiltCard3D key={c._id}>
                  <article className="group flex h-full flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm transition hover:border-[#1d5744] hover:shadow-xl dark:border-slate-800 dark:bg-[#0e1f19]">
                    {/* Top Accent Bar */}
                    <div className={`h-1 w-full bg-gradient-to-r ${avail.bar}`} />

                    <div className="flex flex-1 flex-col p-3.5 sm:p-5">
                      {/* Header: Avatar + Name + Verified + Rating */}
                      <div className="flex items-start gap-3 sm:gap-3.5">
                        <div className="relative shrink-0">
                          <div className="flex h-11 w-11 items-center justify-center overflow-hidden rounded-xl border border-slate-200/80 bg-[#0a2e24] text-sm font-extrabold text-[#dce4c9] shadow-sm sm:h-14 sm:w-14 sm:text-base">
                            {c.avatarUrl ? (
                              <img src={c.avatarUrl} alt={c.name} className="h-full w-full object-cover" />
                            ) : (
                              getInitials(c.name)
                            )}
                          </div>
                          <span
                            title={c.availability}
                            className={`absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-white sm:h-3.5 sm:w-3.5 dark:border-[#0e1f19] ${avail.dot}`}
                          />
                        </div>

                        <div className="min-w-0 flex-1">
                          <Link
                            href={`/consultancy/${c.slug}`}
                            className="group/name inline-flex max-w-full items-center gap-1 rounded-lg bg-[#eef3e8]/70 px-1.5 py-0.5 transition hover:bg-[#dce4c9]"
                          >
                            <h2 className="truncate text-sm font-bold tracking-tight text-[#0a2e24] group-hover/name:underline sm:text-[15px] dark:text-white">
                              {c.name}
                            </h2>
                            <BadgeCheck size={14} className="shrink-0 text-[#1d5744] dark:text-[#9ee0b5]" />
                            <ArrowRight size={12} className="shrink-0 text-[#1d5744]" />
                          </Link>
                          <p className="mt-0.5 truncate text-[11px] font-semibold text-[#1d5744] sm:text-xs dark:text-[#9ee0b5]">
                            {c.expertiseField}
                          </p>
                          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] text-slate-500 sm:mt-1 sm:text-[11px]">
                            <span className="inline-flex items-center gap-0.5 font-semibold text-amber-600">
                              <Star size={10} className="fill-amber-500 text-amber-500" />
                              {c.rating} ({c.reviewsCount})
                            </span>
                            <span className="font-medium text-slate-700 dark:text-slate-300">
                              {c.experienceYears}+ yrs exp
                            </span>
                            {c.city && (
                              <span className="inline-flex items-center gap-0.5 truncate">
                                <MapPin size={10} /> {c.city}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Headline */}
                      <p className="mt-2 line-clamp-1 text-xs leading-4 text-slate-700 sm:mt-3 sm:line-clamp-2 sm:text-[13px] sm:leading-5 dark:text-slate-300">
                        {c.headline}
                      </p>

                      {/* Education / Certs / Slot Status Badges */}
                      <div className="mt-2 flex flex-wrap gap-1 text-[10px] sm:mt-3 sm:gap-1.5 sm:text-[11px]">
                        {c.education && (
                          <span className="inline-flex max-w-full items-center gap-1 truncate rounded-lg border border-slate-200/80 bg-[#faf8f4] px-2 py-0.5 font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300">
                            <GraduationCap size={12} className="shrink-0 text-[#1d5744]" />
                            <span className="truncate">{c.education}</span>
                          </span>
                        )}
                        {certCount > 0 && (
                          <span className="inline-flex items-center gap-1 rounded-lg border border-[#c8d4b4] bg-[#eef1e8] px-2 py-0.5 font-semibold text-[#0a2e24] dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200">
                            <Award size={11} /> {certCount} Cert{certCount > 1 ? "s" : ""}
                          </span>
                        )}
                        {c.hasOpenSlots ? (
                          <span className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300">
                            <CalendarCheck2 size={11} /> {c.openSlotsCount} Open Slot{c.openSlotsCount > 1 ? "s" : ""}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2 py-0.5 font-semibold text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300">
                            <Clock size={11} /> Unscheduled
                          </span>
                        )}
                      </div>

                      {/* Skills Row */}
                      {c.skills?.length > 0 && (
                        <div className="mt-3 hidden flex-wrap gap-1.5 sm:flex">
                          {c.skills.slice(0, 3).map((skill) => (
                            <span
                              key={skill}
                              className="rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-[11px] font-medium text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                            >
                              {skill}
                            </span>
                          ))}
                          {extraSkills > 0 && (
                            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-500 dark:bg-slate-800">
                              +{extraSkills}
                            </span>
                          )}
                        </div>
                      )}

                      {/* Frosted Blurred Contact Privacy Strip */}
                      <div className="relative mt-auto pt-2.5 sm:pt-4">
                        <div className="relative overflow-hidden rounded-xl border border-slate-200/80 bg-[#faf8f4] px-3 py-2 sm:py-2.5 dark:border-slate-800 dark:bg-slate-900/70">
                          {locked ? (
                            <>
                              <div
                                className="flex select-none items-center justify-between gap-2 text-[11px] text-slate-500 blur-[4px] opacity-70"
                                aria-hidden="true"
                              >
                                <span className="inline-flex items-center gap-1 truncate">
                                  <Mail size={12} className="text-[#1d5744]" />
                                  {c.email || "e••••@••••.com"}
                                </span>
                                <span className="inline-flex shrink-0 items-center gap-1">
                                  <Phone size={12} className="text-[#1d5744]" />
                                  {c.phone || "+91 ••••• •••00"}
                                </span>
                              </div>
                              <div className="absolute inset-0 flex items-center justify-center bg-white/45 backdrop-blur-[2px] dark:bg-slate-950/50">
                                <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200/90 bg-white/90 px-3 py-1 text-[11px] font-bold text-[#0a2e24] shadow-xs dark:border-slate-700 dark:bg-slate-900 dark:text-[#dce4c9]">
                                  <Lock size={11} className="text-amber-600" />
                                  Direct contact locked
                                </span>
                              </div>
                            </>
                          ) : (
                            <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-[#1d5744] dark:text-[#9ee0b5]">
                              <span className="inline-flex items-center gap-1.5">
                                <CheckCircle2 size={13} /> Unlocked — Contact Ready
                              </span>
                              <div className="flex items-center gap-1.5">
                                {c.hasEmail && <Mail size={12} />}
                                {c.phone && <Phone size={12} />}
                                {c.whatsapp && <MessageCircle size={12} />}
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Footer: Row 1 = Fee + Book CTA | Row 2 = WhatsApp / Mail / Chat */}
                    <div className="space-y-2.5 border-t border-slate-100 bg-[#faf8f4] px-3.5 py-3 sm:px-5 sm:py-3.5 dark:border-slate-800 dark:bg-slate-900/60">
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-baseline gap-1">
                            <span className="text-lg font-extrabold tracking-tight text-[#0a2e24] tabular-nums dark:text-white">
                              {formatINR(c.hourlyFeeInr)}
                            </span>
                            <span className="text-[11px] font-semibold text-slate-400">/hr</span>
                          </div>
                          <p className="flex items-center gap-1 text-[10px] font-medium text-slate-500">
                            <Clock size={10} /> {c.responseTime || "Within 24 hrs"}
                          </p>
                        </div>

                        <Link
                          href={`/consultancy/${c.slug}`}
                          className={`inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-full px-4 text-xs font-semibold transition ${
                            locked
                              ? "vuronix-gradient-btn text-white shadow-sm hover:-translate-y-0.5"
                              : "border border-emerald-300 bg-emerald-50 text-[#0a2e24] hover:bg-emerald-100"
                          }`}
                        >
                          <span>{locked ? "Book & Unlock" : "View Session"}</span>
                          <ArrowRight size={13} />
                        </Link>
                      </div>

                      {(c.hasEmail || c.hasWhatsapp || (c.canChat && c.chatUserId)) && (
                        <div className="flex items-center justify-between gap-2 border-t border-slate-200/70 pt-2.5 dark:border-slate-800">
                          <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                            Quick Connect
                          </span>
                          <OutreachButtons
                            targetType="consultant"
                            targetId={c._id}
                            name={c.name}
                            hasEmail={c.hasEmail}
                            hasWhatsapp={c.hasWhatsapp}
                            canChat={c.canChat}
                            chatUserId={c.chatUserId}
                            creditCost={c.creditCost || 5}
                            creditTier={c.creditTier || "Mid Tier"}
                            compact
                          />
                        </div>
                      )}
                    </div>
                  </article>
                </TiltCard3D>
              );
            })}
          </div>
        )}

        <div ref={sentinelRef} className="mt-6">
          {loadingMore && <CardSkeletonGrid count={3} />}
        </div>

        {/* 3-Step How It Works Trust Strip (exact investorBuddy pattern) */}
        <div className="mt-10 grid gap-4 rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm sm:grid-cols-3 sm:p-6 dark:border-slate-800 dark:bg-[#0e1f19]">
          {[
            {
              step: "01",
              title: "Choose a Verified Expert",
              desc: "Filter by expertise, experience, availability, and hourly fee.",
              Icon: Search,
            },
            {
              step: "02",
              title: "Pick Slot & Pay via Razorpay",
              desc: "Payments stay protected while both parties get instant email confirmations.",
              Icon: ShieldCheck,
            },
            {
              step: "03",
              title: "Auto URL & Dual Reminders",
              desc: "Direct contact unlocks instantly. Meeting link unlocks 30 min prior with 30m & 5m reminders.",
              Icon: CheckCircle2,
            },
          ].map(({ step, title, desc, Icon }) => (
            <div key={step} className="flex items-start gap-3.5">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[#c8d4b4] bg-[#eef1e8] text-[#0a2e24] dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-[#9ee0b5]">
                <Icon size={18} />
              </span>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Step {step}
                </p>
                <p className="mt-0.5 text-sm font-bold text-[#0a2e24] dark:text-white">{title}</p>
                <p className="mt-0.5 text-xs leading-5 text-slate-500 dark:text-slate-400">{desc}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Filter Drawer with Pill Controls (exact investorBuddy UX) */}
      <FilterDrawer
        open={drawerOpen}
        title="Filter Consultants"
        onClose={() => setDrawerOpen(false)}
        onReset={() => {
          setDraft({ expertise: "", availability: "", maxFee: "", minExp: "", sort: "featured" });
          setExpertise("");
          setAvailability("");
          setMaxFee("");
          setMinExp("");
          setSort("featured");
          setPage(1);
          setDrawerOpen(false);
        }}
        onApply={() => {
          setExpertise(draft.expertise);
          setAvailability(draft.availability);
          setMaxFee(draft.maxFee);
          setMinExp(draft.minExp);
          setSort(draft.sort);
          setPage(1);
          setDrawerOpen(false);
        }}
      >
        <div>
          <p className="mb-2.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Expertise Field
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setDraft({ ...draft, expertise: "" })}
              className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                draft.expertise === ""
                  ? "border-[#0a2e24] bg-[#0a2e24] text-[#dce4c9]"
                  : "border-slate-200 bg-[#faf8f4] text-slate-700 hover:border-[#1d5744]"
              }`}
            >
              All Fields
            </button>
            {CONSULTANT_EXPERTISE_FIELDS.map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDraft({ ...draft, expertise: d })}
                className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                  draft.expertise === d
                    ? "border-[#1d5744] bg-[#eef1e8] text-[#0a2e24]"
                    : "border-slate-200 bg-[#faf8f4] text-slate-700 hover:border-[#1d5744]"
                }`}
              >
                {d}
              </button>
            ))}
          </div>
        </div>

        <div>
          <p className="mb-2.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Availability
          </p>
          <div className="grid grid-cols-3 gap-2">
            {[
              ["", "Any"],
              ["Available", "Available"],
              ["Limited", "Limited"],
            ].map(([val, lbl]) => (
              <button
                key={lbl}
                type="button"
                onClick={() => setDraft({ ...draft, availability: val })}
                className={`h-9 rounded-xl border text-xs font-semibold transition ${
                  draft.availability === val
                    ? "border-[#1d5744] bg-[#eef1e8] text-[#0a2e24]"
                    : "border-slate-200 bg-[#faf8f4] text-slate-700 hover:border-[#1d5744]"
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
        </div>

        <div>
          <p className="mb-2.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Max Hourly Fee (₹ INR)
          </p>
          <div className="flex flex-wrap gap-2">
            {[
              ["", "Any fee"],
              ["1500", "≤ ₹1,500"],
              ["3000", "≤ ₹3,000"],
              ["5000", "≤ ₹5,000"],
              ["10000", "≤ ₹10,000"],
            ].map(([val, lbl]) => (
              <button
                key={lbl}
                type="button"
                onClick={() => setDraft({ ...draft, maxFee: val })}
                className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                  draft.maxFee === val
                    ? "border-[#1d5744] bg-[#eef1e8] text-[#0a2e24]"
                    : "border-slate-200 bg-[#faf8f4] text-slate-700 hover:border-[#1d5744]"
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
        </div>

        <div>
          <p className="mb-2.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Minimum Experience
          </p>
          <div className="flex flex-wrap gap-2">
            {[
              ["", "Any"],
              ["3", "3+ yrs"],
              ["5", "5+ yrs"],
              ["8", "8+ yrs"],
              ["10", "10+ yrs"],
            ].map(([val, lbl]) => (
              <button
                key={lbl}
                type="button"
                onClick={() => setDraft({ ...draft, minExp: val })}
                className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                  draft.minExp === val
                    ? "border-[#1d5744] bg-[#eef1e8] text-[#0a2e24]"
                    : "border-slate-200 bg-[#faf8f4] text-slate-700 hover:border-[#1d5744]"
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
        </div>

        <div>
          <p className="mb-2.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Sort Results By
          </p>
          <select
            value={draft.sort}
            onChange={(e) => setDraft({ ...draft, sort: e.target.value })}
            className="h-11 w-full rounded-xl border border-slate-200 bg-[#faf8f4] px-3 text-xs font-semibold text-slate-800 outline-none focus:border-[#1d5744] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          >
            <option value="featured">Featured &amp; Verified</option>
            <option value="fee_asc">Hourly Fee: Low → High</option>
            <option value="fee_desc">Hourly Fee: High → Low</option>
            <option value="exp_desc">Most Experienced</option>
            <option value="rating">Highest Rated</option>
          </select>
        </div>
      </FilterDrawer>
    </main>
  );
}

export default function ConsultancyPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl px-5 py-8 md:px-8">
          <CardSkeletonGrid count={6} />
        </div>
      }
    >
      <ConsultancyContent />
    </Suspense>
  );
}
