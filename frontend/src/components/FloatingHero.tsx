"use client";

import Link from "next/link";
import { Check, Plus } from "lucide-react";
import { useAuth } from "@/lib/auth-context";

const quickActions = [
  { label: "Discover businesses", href: "/businesses" },
  { label: "Browse products", href: "/businesses?offeringType=Products" },
  { label: "Browse services", href: "/businesses?offeringType=Services" },
  { label: "Explore founders", href: "/founders" },
  { label: "Find my co-founder", href: "/co-founders" },
  { label: "1:1 consultants", href: "/consultancy" },
  { label: "Networking events", href: "/events" },
  { label: "Courses", href: "/courses" },
  { label: "List your business", href: "/submit-startup" },
  { label: "Consultants dashboard", href: "/consultancy-panel" },
];

export function FloatingHero({ totalLive = 0 }: { totalLive?: number }) {
  const { user } = useAuth();

  return (
    <section className="section-white pb-6 pt-4 sm:pb-8 sm:pt-5">
      <div className="mx-auto max-w-[1440px] px-3 sm:px-6">
        <div className="ia-console-hero relative overflow-hidden rounded-2xl border border-slate-200/90 bg-[#f0f3ee]">
          <span aria-hidden="true" className="pointer-events-none absolute left-[49%] top-[14%] h-5 w-5 rounded-full bg-[#3b6fd8] opacity-90" />
          <span aria-hidden="true" className="pointer-events-none absolute left-[42%] top-[56%] h-6 w-6 rounded-full bg-[#f5bd2a] opacity-90" />
          <span aria-hidden="true" className="pointer-events-none absolute right-[10%] top-[28%] h-10 w-10 rounded-full bg-[#4fa068] opacity-85" />
          <span aria-hidden="true" className="pointer-events-none absolute bottom-[12%] right-[17%] h-3.5 w-3.5 rounded-full bg-[#dc533d] opacity-90" />
          <svg
            aria-hidden="true"
            viewBox="0 0 120 110"
            className="pointer-events-none absolute right-[14%] top-[4%] hidden h-28 w-28 text-slate-600/70 sm:block dark:text-[#dce4c9]/40"
            fill="none"
          >
            <path d="M58 10L98 62H18L58 10Z" stroke="currentColor" strokeWidth="1.2" />
            <path d="M58 10V92" stroke="currentColor" strokeWidth="1.2" />
            <path d="M58 92L98 62" stroke="currentColor" strokeWidth="1.2" strokeDasharray="2.5 3" />
          </svg>

          <div className="relative grid lg:grid-cols-[1.45fr_0.95fr]">
            <div className="px-6 py-8 sm:px-10 sm:py-11 lg:px-16 lg:py-14">
              <p className="text-sm font-medium text-slate-600">
                {user?.name ? `Welcome, ${user.name}` : "Welcome to BusinessAlly"}
              </p>

              <h1 className="mt-2.5 max-w-xl text-[1.95rem] font-normal leading-[1.18] tracking-tight text-slate-900 sm:text-[2.45rem]">
                {totalLive > 0
                  ? `Discover ${totalLive}+ verified businesses, products, services & consultants`
                  : "Discover verified businesses, products, services & consultants"}
              </h1>

              <ul className="mt-6 space-y-3 text-sm text-slate-700 sm:text-[15px]">
                <li className="flex items-center gap-3">
                  <Check size={17} strokeWidth={2.4} className="ia-console-check shrink-0 text-[#1d6f42]" />
                  <span>Showcase your business, products &amp; services to verified peers</span>
                </li>
                <li className="flex items-center gap-3">
                  <Check size={17} strokeWidth={2.4} className="ia-console-check shrink-0 text-[#1d6f42]" />
                  <span>Network with founders, business owners &amp; executive co-founders</span>
                </li>
                <li className="flex items-center gap-3">
                  <Check size={17} strokeWidth={2.4} className="ia-console-check shrink-0 text-[#1d6f42]" />
                  <span>Book 1-on-1 consultants with Google Meet &amp; Zoom scheduling</span>
                </li>
              </ul>

              <div className="mt-7 flex flex-wrap items-center gap-3">
                <Link
                  href="/businesses"
                  className="vuronix-gradient-btn inline-flex h-10 items-center justify-center rounded-full px-6 text-sm font-medium text-white transition hover:opacity-95"
                >
                  Discover businesses
                </Link>
              </div>
            </div>

            <div className="ia-console-divider flex flex-col justify-center border-t border-slate-300/70 px-6 py-7 sm:px-10 lg:border-l lg:border-t-0 lg:px-12 lg:py-14">
              <p className="text-xs font-medium text-slate-600">Other options</p>

              <div className="mt-4">
                <p className="max-w-xs text-sm text-slate-800">
                  List your business along with your products &amp; services catalog
                </p>
                <Link
                  href="/submit-startup"
                  className="ia-console-outline-btn mt-2.5 inline-flex h-9 items-center rounded-full border border-slate-300 bg-white/75 px-4 text-xs font-semibold text-[#124034] transition hover:border-[#124034] hover:bg-white"
                >
                  List your business
                </Link>
              </div>

              <div className="mt-6">
                <p className="max-w-xs text-sm text-slate-800">
                  Book 1-on-1 guidance from verified industry consultants
                </p>
                <Link
                  href="/consultancy"
                  className="ia-console-outline-btn mt-2.5 inline-flex h-9 items-center rounded-full border border-slate-300 bg-white/75 px-4 text-xs font-semibold text-[#124034] transition hover:border-[#124034] hover:bg-white"
                >
                  Explore consultants
                </Link>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-5 hidden flex-wrap items-center gap-2.5 px-1 md:flex">
          {quickActions.map((action) => (
            <Link
              key={action.label}
              href={action.href}
              className="ia-console-outline-btn inline-flex h-9 items-center gap-1.5 rounded-full border border-slate-300 bg-white px-4 text-xs font-medium text-slate-800 shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition hover:border-[#1d5744] hover:bg-[#f2f5ec]"
            >
              <Plus size={14} className="ia-console-check text-[#1d5744]" />
              <span>{action.label}</span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
