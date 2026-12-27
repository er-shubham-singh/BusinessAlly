"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import {
  Bell,
  BookOpen,
  Briefcase,
  CalendarDays,
  ChevronDown,
  CircleDollarSign,
  ExternalLink,
  Gift,
  LogIn,
  LogOut,
  Mail,
  Menu,
  MessageCircle,
  Moon,
  Rocket,
  Search,
  ShieldCheck,
  Sparkles,
  Sun,
  User,
  UserPlus,
} from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { useTheme } from "@/lib/theme-context";
import { useUI } from "@/lib/ui-context";
import { NotificationBell } from "@/components/NotificationBell";

export function Header() {
  const router = useRouter();
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { setDrawerOpen } = useUI();

  const [query, setQuery] = useState("");
  const [wsOpen, setWsOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [bannerDismissed, setBannerDismissed] = useState(false);

  const searchRef = useRef<HTMLInputElement>(null);
  const wsRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      if (window.sessionStorage.getItem("ba_top_banner_dismissed") === "1") {
        setBannerDismissed(true);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setWsOpen(false);
        setMenuOpen(false);
      }
      if (
        e.key === "/" &&
        !["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName || "")
      ) {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    const onClick = (e: MouseEvent) => {
      if (wsRef.current && !wsRef.current.contains(e.target as Node)) setWsOpen(false);
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onClick);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onClick);
    };
  }, []);

  useEffect(() => {
    setWsOpen(false);
    setMenuOpen(false);
  }, [pathname]);

  // Hide global header inside Udemy player or panel/auth/chat pages matching investorBuddy
  if (
    pathname?.endsWith("/learn") ||
    pathname === "/login" ||
    pathname === "/register" ||
    pathname?.startsWith("/auth/") ||
    pathname?.startsWith("/admin") ||
    pathname?.startsWith("/business-panel") ||
    pathname?.startsWith("/investor-panel") ||
    pathname?.startsWith("/consultancy-panel") ||
    pathname?.startsWith("/client-panel") ||
    pathname?.startsWith("/chat")
  ) {
    return null;
  }

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = query.trim();
    if (!clean) {
      router.push("/businesses");
      return;
    }
    if (/consult|expert|mentor|advisor|ca\b|tax/i.test(clean)) {
      router.push(`/consultancy?q=${encodeURIComponent(clean)}`);
    } else if (/founder|yc\b|ceo\b|wtfund/i.test(clean)) {
      router.push(`/founders?q=${encodeURIComponent(clean)}`);
    } else {
      router.push(`/businesses?q=${encodeURIComponent(clean)}`);
    }
  };

  const dismissBanner = () => {
    setBannerDismissed(true);
    try {
      window.sessionStorage.setItem("ba_top_banner_dismissed", "1");
    } catch {
      // ignore
    }
  };

  const workspaceLabel = user
    ? user.role === "admin"
      ? "Admin Console"
      : user.role === "investor"
        ? "Investor Panel"
        : user.role === "consultant"
          ? "Consultant Panel"
          : user.role === "client"
            ? "User Panel"
            : "Business Workspace"
    : "Explore Workspace";

  const showBanner = !bannerDismissed && pathname === "/";

  return (
    <div className="sticky top-0 z-50 w-full">
      {/* Top Announcement Strip — exact match to investorBuddy */}
      {showBanner && (
        <div className="border-b border-slate-200 bg-white px-3 py-1.5 sm:px-5">
          <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2.5 text-xs text-slate-700">
              <Gift size={15} className="ia-console-check shrink-0 text-[#0a2e24]" />
              <p className="truncate sm:whitespace-normal">
                Discover verified businesses, listed products &amp; services, peer networking &amp; 1-on-1 consulting.{" "}
                <Link
                  href="/about"
                  className="ia-console-check inline-flex items-center gap-0.5 font-medium text-[#124034] underline decoration-[#124034]/40 underline-offset-2 hover:decoration-[#124034]"
                >
                  Learn more <ExternalLink size={11} />
                </Link>
              </p>
            </div>
            <div className="hidden shrink-0 items-center gap-2 sm:flex">
              <button
                type="button"
                onClick={dismissBanner}
                className="inline-flex h-7 items-center rounded-full border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
              >
                Dismiss
              </button>
              <Link
                href={user ? "/businesses" : "/register"}
                className="vuronix-gradient-btn inline-flex h-7 items-center rounded-full px-3.5 text-xs font-semibold text-white"
              >
                {user ? "Explore" : "Start free"}
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Main Console-Style Header */}
      <header className="w-full overflow-x-clip border-b border-slate-200 bg-white/98 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-[1600px] min-w-0 items-center justify-between gap-2 px-3 sm:gap-3 sm:px-4">
          {/* Left: Menu Icon + Wordmark + Workspace Pill */}
          <div className="flex min-w-0 shrink-0 items-center gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open navigation menu"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-slate-300 bg-white text-slate-700 transition hover:bg-slate-50"
            >
              <Menu size={16} />
            </button>

            <Link href="/" className="flex shrink-0 items-center whitespace-nowrap pr-1">
              <span className="text-[15px] font-semibold tracking-tight text-slate-900">
                BusinessAlly
              </span>
            </Link>

            {/* Workspace Selector Pill */}
            <div ref={wsRef} className="relative hidden md:block">
              <button
                type="button"
                onClick={() => setWsOpen((p) => !p)}
                className="inline-flex h-8 items-center gap-2 rounded-full border border-slate-300 bg-white px-3 text-xs font-medium text-slate-800 transition hover:border-[#1d5744] hover:bg-slate-50"
              >
                <Sparkles size={13} className="text-[#1d5744]" />
                <span className="max-w-[140px] truncate">{workspaceLabel}</span>
                <ChevronDown size={12} className="opacity-70" />
              </button>

              {wsOpen && (
                <div className="vuronix-surface absolute left-0 top-10 z-[80] w-60 overflow-hidden rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xl">
                  <p className="px-2.5 pb-1 pt-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Quick Workspace
                  </p>
                  {[
                    { href: "/businesses", label: "Explore Business", icon: Rocket },
                    { href: "/investors", label: "Explore Investors", icon: CircleDollarSign },
                    { href: "/consultancy", label: "Explore Consultants", icon: Sparkles },
                    { href: "/founders", label: "Explore Founder", icon: User },
                    { href: "/courses", label: "Courses & Syllabus", icon: BookOpen },
                    { href: "/events", label: "Networking Events", icon: CalendarDays },
                    { href: "/co-founders", label: "Find My Co-Founder", icon: UserPlus },
                  ].map((item) => {
                    const Icon = item.icon;
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => setWsOpen(false)}
                        className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50"
                      >
                        <Icon size={14} className="text-[#1d5744]" /> {item.label}
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Center: Wide Console Search Bar */}
          <form
            onSubmit={handleSearch}
            className="ia-console-search mx-2 hidden max-w-2xl flex-1 items-center rounded-full border border-slate-300/80 bg-[#f1f3f0] px-3.5 transition focus-within:border-[#1d5744] focus-within:bg-white focus-within:shadow-sm lg:flex"
          >
            <input
              ref={searchRef}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search (/) for businesses, consultants, founders and more"
              className="h-9 flex-1 bg-transparent text-[13px] text-slate-800 outline-none placeholder:text-slate-500"
            />
            <button
              type="submit"
              className="inline-flex shrink-0 items-center gap-1.5 pl-2 text-xs font-medium text-slate-700 hover:text-[#0a2e24]"
            >
              <Search size={15} />
              <span>Search</span>
            </button>
          </form>

          {/* Right: Utility Icons (Desktop) + Notification Bell + Account Avatar Dropdown */}
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <Link href="/consultancy" title="Explore Consultants" className="hidden h-9 w-9 items-center justify-center rounded-full text-slate-600 transition hover:bg-slate-100 hover:text-[#0a2e24] md:flex">
              <Sparkles size={17} />
            </Link>
            <Link href="/chat" title="Messages / Chat" className="hidden h-9 w-9 items-center justify-center rounded-full text-slate-600 transition hover:bg-slate-100 hover:text-[#0a2e24] md:flex">
              <MessageCircle size={17} />
            </Link>
            <Link href="/chat?compose=mail" title="Send Email Outreach" className="hidden h-9 w-9 items-center justify-center rounded-full text-slate-600 transition hover:bg-slate-100 hover:text-[#0a2e24] md:flex">
              <Mail size={17} />
            </Link>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle color theme"
              className="hidden h-9 w-9 items-center justify-center rounded-full text-slate-600 transition hover:bg-slate-100 hover:text-[#0a2e24] md:flex"
            >
              {theme === "dark" ? <Sun size={17} /> : <Moon size={17} />}
            </button>

            {user ? (
              <NotificationBell />
            ) : (
              <Link
                href="/login"
                aria-label="Notifications"
                className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-slate-600 transition hover:bg-slate-100 hover:text-[#0a2e24]"
              >
                <Bell size={17} />
              </Link>
            )}

            {/* Compact Account & Panels Dropdown */}
            <div ref={menuRef} className="relative shrink-0">
              <button
                type="button"
                onClick={() => setMenuOpen((p) => !p)}
                aria-label="Open panels and account menu"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full p-0.5 transition hover:bg-slate-100"
              >
                {user ? (
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#0a2e24] text-xs font-bold text-white ring-2 ring-[#dce4c9]">
                    {user.name?.charAt(0)?.toUpperCase() || "U"}
                  </span>
                ) : (
                  <span className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-300 bg-[#f3f5ef] text-[#0a2e24]">
                    <User size={15} />
                  </span>
                )}
              </button>

              {menuOpen && (
                <div className="vuronix-surface absolute right-0 top-11 z-[80] w-64 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_20px_50px_-15px_rgba(15,23,42,0.22)]">
                  {user && (
                    <div className="border-b border-slate-100 bg-slate-50/80 px-4 py-3">
                      <p className="truncate text-xs font-bold text-slate-950">{user.name}</p>
                      <p className="truncate text-[11px] text-slate-500">{user.email}</p>
                    </div>
                  )}

                  <div className="p-2">
                    <p className="px-2.5 pb-1 pt-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Switch Workspace
                    </p>
                    {[
                      { href: "/business-panel", title: "Business Owner Panel", sub: "Businesses, bids & services", icon: Rocket },
                      { href: "/investor-panel", title: "Investor Panel", sub: "Portfolio, bids & analytics", icon: CircleDollarSign },
                      { href: "/consultancy", title: "Explore Consultants", sub: "Experts & hourly booking", icon: Sparkles },
                      { href: "/consultancy-panel", title: "Consultants Dashboard", sub: "Slots, earnings & payouts", icon: Briefcase },
                      { href: "/client-panel", title: "User Panel (Bookings)", sub: "Meetings, links & chat", icon: User },
                    ].map((row) => {
                      const Icon = row.icon;
                      return (
                        <Link
                          key={row.href}
                          href={row.href}
                          onClick={() => setMenuOpen(false)}
                          className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-semibold text-slate-800 transition hover:bg-emerald-50"
                        >
                          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#f3f5ef] text-[#0a2e24]">
                            <Icon size={14} />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block leading-tight">{row.title}</span>
                            <span className="block text-[10px] font-normal text-slate-500">{row.sub}</span>
                          </span>
                        </Link>
                      );
                    })}

                    {user?.role === "admin" && (
                      <Link
                        href="/admin"
                        onClick={() => setMenuOpen(false)}
                        className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-semibold text-slate-800 transition hover:bg-amber-50"
                      >
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-700">
                          <ShieldCheck size={14} />
                        </span>
                        <span>Admin Console</span>
                      </Link>
                    )}
                  </div>

                  <div className="border-t border-slate-100 p-2">
                    {user ? (
                      <button
                        type="button"
                        onClick={async () => {
                          setMenuOpen(false);
                          await logout();
                          router.push("/");
                        }}
                        className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-semibold text-red-600 transition hover:bg-red-50"
                      >
                        <LogOut size={14} />
                        <span>Log out</span>
                      </button>
                    ) : (
                      <div className="space-y-1">
                        <Link
                          href="/login"
                          onClick={() => setMenuOpen(false)}
                          className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-semibold text-slate-800 transition hover:bg-slate-100"
                        >
                          <LogIn size={14} className="text-[#1d5744]" />
                          <span>Log in</span>
                        </Link>
                        <Link
                          href="/register"
                          onClick={() => setMenuOpen(false)}
                          className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-semibold text-[#124034] transition hover:bg-emerald-50"
                        >
                          <UserPlus size={14} />
                          <span>Create Account</span>
                        </Link>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Always-Visible Mobile Search Bar Below Header */}
        <form
          onSubmit={handleSearch}
          className="flex items-center gap-2 border-t border-slate-100 bg-white px-3 py-2 lg:hidden"
        >
          <div className="ia-console-search flex flex-1 items-center rounded-full border border-slate-300/80 bg-[#f1f3f0] px-3 transition focus-within:border-[#1d5744] focus-within:bg-white">
            <Search size={15} className="shrink-0 text-slate-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search businesses, consultants, founders..."
              className="h-9 min-w-0 flex-1 bg-transparent px-2 text-xs text-slate-800 outline-none placeholder:text-slate-500"
            />
          </div>
          <button
            type="submit"
            className="vuronix-gradient-btn h-9 shrink-0 rounded-full px-4 text-xs font-semibold text-white"
          >
            Search
          </button>
        </form>
      </header>
    </div>
  );
}
