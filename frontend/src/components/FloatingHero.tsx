"use client";

import Link from "next/link";
import {
  Award,
  Briefcase,
  Building2,
  CheckCircle2,
  ChevronRight,
  CircleDollarSign,
  Plus,
  Sparkles,
  Star,
} from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { useUI } from "@/lib/ui-context";

const quickActions = [
  { label: "Explore businesses", href: "/businesses" },
  { label: "Browse products", href: "/businesses?offeringType=Products" },
  { label: "Browse services", href: "/businesses?offeringType=Services" },
  { label: "1:1 consultants", href: "/consultancy" },
  { label: "Courses", href: "/courses" },
  { label: "Networking events", href: "/events" },
  { label: "Business partners", href: "/business-partners" },
];

export function FloatingHero({ totalLive = 0 }: { totalLive?: number }) {
  const { user } = useAuth();
  const { counts } = useUI();

  const businessCount = totalLive || counts.businesses || 0;
  const memberTotal = Math.max(
    businessCount + (counts.founders || 0) + (counts.investors || 0) + (counts.consultants || 0),
    10
  );

  return (
    <section className="section-white">
      {/* Clean Breadcrumb / Status Strip matching reference */}
      <div className="border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-[#0b1914]">
        <div className="mx-auto flex max-w-7xl items-center gap-2 overflow-x-auto px-4 py-2 text-xs text-slate-500 sm:px-6 lg:px-8">
          <span className="shrink-0 font-medium text-[#0a2e24] dark:text-[#dce4c9]">Home</span>
          <ChevronRight size={12} className="shrink-0 text-slate-400" />
          <span className="shrink-0">Verified Ecosystem</span>
          <ChevronRight size={12} className="shrink-0 text-slate-400" />
          <span className="truncate font-semibold text-slate-800 dark:text-slate-100">
            {user?.name
              ? `Welcome back, ${user.name}`
              : "Businesses, Investors, Founders & Consultants"}
          </span>
        </div>
      </div>

      {/* Full-Bleed Dark Forest Pine Hero Banner matching reference */}
      <div className="relative overflow-hidden bg-[#061f18] text-white">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-20"
          style={{
            backgroundImage:
              "radial-gradient(circle at 75% 30%, rgba(158, 224, 181, 0.38), transparent 42%), radial-gradient(circle at 18% 80%, rgba(79, 160, 104, 0.28), transparent 45%), linear-gradient(rgba(220,228,201,0.08) 1px, transparent 1px), linear-gradient(90deg, rgba(220,228,201,0.08) 1px, transparent 1px)",
            backgroundSize: "100% 100%, 100% 100%, 44px 44px, 44px 44px",
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#061f18] via-[#0a2e24]/92 to-[#061f18]/80"
        />

        <div className="relative mx-auto grid max-w-7xl items-center gap-6 px-4 py-8 sm:gap-8 sm:px-6 sm:py-12 md:py-16 lg:grid-cols-[1.25fr_390px] lg:gap-12 lg:px-8">
          {/* Left Hero Column */}
          <div className="min-w-0">
            {/* Brand Crest Card + Accolade Pills (hidden on mobile) */}
            <div className="hidden flex-wrap items-center gap-3 sm:flex">
              <div className="inline-flex items-center gap-2 rounded-xl bg-white px-3.5 py-2 text-[#0a2e24] shadow-md">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#0a2e24] text-xs font-extrabold text-[#dce4c9]">
                  PW
                </span>
                <div className="leading-tight">
                  <p className="text-[11px] font-extrabold tracking-tight">PairWork</p>
                  <p className="text-[9px] font-semibold uppercase tracking-wider text-[#1d5744]">
                    All-Business Network
                  </p>
                </div>
              </div>

              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#dce4c9]/35 bg-white/[0.06] px-3 py-1.5 text-[11px] font-semibold text-[#dce4c9] backdrop-blur-xs">
                <Award size={13} /> Admin-Verified Listings
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#dce4c9]/35 bg-white/[0.06] px-3 py-1.5 text-[11px] font-semibold text-[#dce4c9] backdrop-blur-xs">
                <Sparkles size={13} className="text-amber-300" /> Built for Every Industry
              </span>
            </div>

            {/* Category Pill */}
            <div className="sm:mt-6">
              <span className="inline-flex items-center rounded-full border border-white/20 bg-white/10 px-3.5 py-1 text-xs font-semibold text-white backdrop-blur-xs">
                India&apos;s Business, Investor &amp; Advisory Hub
              </span>
            </div>

            {/* Big Two-Tone Headline */}
            <h1 className="mt-4 max-w-2xl text-3xl font-bold leading-[1.15] tracking-tight text-white sm:text-4xl lg:text-[42px]">
              One Verified Platform for{" "}
              <span className="text-[#9ee0b5]">
                Businesses, Investors &amp; Consultants
              </span>
            </h1>

            {/* 2 Crisp Checkmark Highlights */}
            <ul className="mt-5 max-w-xl space-y-3">
              <li className="flex items-start gap-2.5 text-sm leading-6 text-slate-200">
                <CheckCircle2 size={17} className="mt-1 shrink-0 text-[#9ee0b5]" />
                <span>
                  Register any business with products &amp; services, receive verified investor bids, and get instant email &amp; mobile alerts.
                </span>
              </li>
              <li className="flex items-start gap-2.5 text-sm leading-6 text-slate-200">
                <CheckCircle2 size={17} className="mt-1 shrink-0 text-[#9ee0b5]" />
                <span>
                  Connect directly with founders, angels, VCs, family offices, RBF lenders, banks/NBFCs &amp; 1-on-1 specialist advisors.
                </span>
              </li>
            </ul>

            {/* Social Proof Strip */}
            <div className="mt-7 flex flex-wrap items-center gap-4 text-xs text-slate-200">
              <div className="flex items-center gap-2.5">
                <div className="flex -space-x-2">
                  {["KN", "RD", "MI"].map((ini, idx) => (
                    <span
                      key={ini}
                      className={`flex h-7 w-7 items-center justify-center rounded-full text-[10px] font-bold text-[#0a2e24] ring-2 ring-[#0a2e24] ${
                        idx === 0 ? "bg-[#dce4c9]" : idx === 1 ? "bg-[#9ee0b5]" : "bg-amber-200"
                      }`}
                    >
                      {ini}
                    </span>
                  ))}
                </div>
                <span>
                  Join <strong className="text-white">{memberTotal.toLocaleString("en-IN")}+</strong> verified members
                </span>
              </div>

              <span className="hidden h-4 w-px bg-white/25 sm:inline-block" />

              <div className="flex items-center gap-1.5">
                <div className="flex items-center gap-0.5">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <Star key={n} size={14} className="fill-amber-400 text-amber-400" />
                  ))}
                </div>
                <strong className="text-white">4.8/5</strong>
                <span className="text-slate-300">network rating</span>
              </div>
            </div>
          </div>

          {/* Right Floating White Action Card (matching reference) */}
          <div className="rounded-3xl border border-slate-200/80 bg-white p-6 text-slate-900 shadow-[0_24px_64px_-16px_rgba(0,0,0,0.45)] sm:p-7 dark:border-white/15 dark:bg-[#0e1f19] dark:text-slate-100">
            <h2 className="text-xl font-bold tracking-tight text-slate-950 dark:text-white">
              Grow your business today!
            </h2>

            <div className="mt-5 space-y-4">
              <div className="flex items-center gap-3.5">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#eef1e8] text-[#0a2e24] dark:bg-white/10 dark:text-[#dce4c9]">
                  <Building2 size={18} />
                </span>
                <div>
                  <p className="text-[11px] font-medium text-slate-500">Verified Businesses</p>
                  <p className="text-sm font-bold text-slate-950 dark:text-white">
                    {businessCount}+ Registered Listings
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3.5">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#eef1e8] text-[#0a2e24] dark:bg-white/10 dark:text-[#dce4c9]">
                  <CircleDollarSign size={18} />
                </span>
                <div>
                  <p className="text-[11px] font-medium text-slate-500">Active Investors</p>
                  <p className="text-sm font-bold text-slate-950 dark:text-white">
                    {counts.investors || 0}+ Capital Partners
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3.5">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#eef1e8] text-[#0a2e24] dark:bg-white/10 dark:text-[#dce4c9]">
                  <Briefcase size={18} />
                </span>
                <div>
                  <p className="text-[11px] font-medium text-slate-500">Specialist Advisors</p>
                  <p className="text-sm font-bold text-slate-950 dark:text-white">
                    {counts.consultants || 0}+ Experts Ready
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-6 grid grid-cols-2 gap-2.5">
              <Link
                href="/businesses"
                className="inline-flex h-11 items-center justify-center rounded-xl border border-slate-300 bg-white px-3 text-xs font-bold text-slate-950 transition hover:border-[#0a2e24] hover:bg-[#eef1e8]/60 dark:border-slate-700 dark:bg-transparent dark:text-white"
              >
                Explore Deals
              </Link>
              <Link
                href="/submit-startup"
                className="vuronix-gradient-btn inline-flex h-11 items-center justify-center gap-1 rounded-xl px-3 text-xs font-bold text-white transition hover:-translate-y-0.5"
              >
                <Plus size={14} /> List Business
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* Quick Action Pill Strip (hidden on mobile) */}
      <div className="hidden border-b border-slate-200 bg-white py-3.5 sm:block dark:border-slate-800 dark:bg-[#0b1914]">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-2 px-4 sm:px-6 lg:px-8">
          {quickActions.map((action) => (
            <Link
              key={action.label}
              href={action.href}
              className="ia-console-outline-btn inline-flex h-8 items-center gap-1.5 rounded-full border border-slate-200 bg-[#faf8f4] px-3.5 text-xs font-medium text-slate-800 transition hover:border-[#1d5744] hover:bg-[#eef1e8]"
            >
              <Plus size={13} className="text-[#1d5744]" />
              <span>{action.label}</span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
