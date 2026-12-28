"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import {
  BookOpen,
  Briefcase,
  CalendarDays,
  ChevronDown,
  CircleDollarSign,
  Handshake,
  LogIn,
  LogOut,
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
  const { setDrawerOpen, counts } = useUI();

  const [query, setQuery] = useState("");
  const [exploreOpen, setExploreOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  const searchRef = useRef<HTMLInputElement>(null);
  const exploreRef = useRef<HTMLDivElement>(null);
  const moreRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setExploreOpen(false);
        setMoreOpen(false);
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
      const target = e.target as Node;
      if (exploreRef.current && !exploreRef.current.contains(target)) setExploreOpen(false);
      if (moreRef.current && !moreRef.current.contains(target)) setMoreOpen(false);
      if (menuRef.current && !menuRef.current.contains(target)) setMenuOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onClick);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onClick);
    };
  }, []);

  useEffect(() => {
    setExploreOpen(false);
    setMoreOpen(false);
    setMenuOpen(false);
  }, [pathname]);

  if (
    pathname?.endsWith("/learn") ||
    pathname === "/login" ||
    pathname === "/register" ||
    pathname?.startsWith("/auth/") ||
    pathname?.startsWith("/admin") ||
    pathname?.startsWith("/business-panel") ||
    pathname?.startsWith("/investor-panel") ||
    pathname?.startsWith("/consultancy-panel") ||
    pathname?.startsWith("/partner-panel") ||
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
    } else if (/founder|ceo\b/i.test(clean)) {
      router.push(`/founders?q=${encodeURIComponent(clean)}`);
    } else if (/course|class|learn/i.test(clean)) {
      router.push(`/courses?q=${encodeURIComponent(clean)}`);
    } else {
      router.push(`/businesses?q=${encodeURIComponent(clean)}`);
    }
  };

  return (
    <header className="sticky top-0 z-50 w-full border-b border-slate-200 bg-white/98 backdrop-blur-md dark:border-slate-800 dark:bg-[#0b1914]/98">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        {/* Left: Always-Visible Menu Button + Brand Wordmark + Search Pill with square Pine Search Button */}
        <div className="flex min-w-0 flex-1 items-center gap-3 sm:gap-5">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label="Open navigation menu"
            title="Menu & directory counts"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 transition hover:border-[#1d5744] hover:bg-[#eef1e8] hover:text-[#0a2e24] dark:border-slate-700 dark:bg-transparent dark:text-slate-200 dark:hover:bg-white/10"
          >
            <Menu size={17} />
          </button>

          <Link href="/" className="shrink-0 whitespace-nowrap">
            <span className="text-xl font-extrabold tracking-tight text-[#0a2e24] dark:text-[#dce4c9]">
              PairWork
            </span>
          </Link>

          {/* Compact Search Bar matching reference */}
          <form
            onSubmit={handleSearch}
            className="ia-console-search hidden h-10 w-full max-w-[290px] items-center overflow-hidden rounded-xl border border-slate-200 bg-white pl-3.5 pr-1 shadow-xs transition focus-within:border-[#1d5744] md:flex dark:border-slate-700 dark:bg-[#132821]"
          >
            <input
              ref={searchRef}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Explore Businesses..."
              className="min-w-0 flex-1 bg-transparent text-xs text-slate-800 outline-none placeholder:text-slate-400 dark:text-white"
            />
            <button
              type="submit"
              aria-label="Search"
              className="vuronix-gradient-btn flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-white transition hover:opacity-95"
            >
              <Search size={14} />
            </button>
          </form>
        </div>

        {/* Right: Clean Horizontal Nav Links + Action Buttons (matching reference) */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5 lg:gap-4">
          <nav className="hidden items-center gap-4 text-[13px] font-medium text-slate-700 lg:flex dark:text-slate-200">
            {/* Explore Dropdown */}
            <div ref={exploreRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setExploreOpen((p) => !p);
                  setMoreOpen(false);
                }}
                className="inline-flex items-center gap-1 transition hover:text-[#0a2e24] dark:hover:text-[#dce4c9]"
              >
                <span>All Businesses</span>
                <ChevronDown size={14} className="opacity-70" />
              </button>
              {exploreOpen && (
                <div className="vuronix-surface absolute right-0 top-9 z-[80] w-64 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xl dark:border-slate-700 dark:bg-[#0e1f19]">
                  {[
                    { href: "/businesses", label: "Explore Businesses", icon: Rocket, count: counts.businesses },
                    { href: "/businesses?offeringType=Products", label: "Products Catalog", icon: Sparkles },
                    { href: "/businesses?offeringType=Services", label: "Services Directory", icon: Briefcase },
                    { href: "/consultancy", label: "Explore Consultants", icon: Briefcase, count: counts.consultants },
                    { href: "/founders", label: "Founders Network", icon: User, count: counts.founders },
                    { href: "/co-founders", label: "Find My Co-Founder", icon: UserPlus, count: counts.cofounders },
                    { href: "/business-partners", label: "Business Partners", icon: Handshake, count: counts.partners ?? 0 },
                  ].map((item) => {
                    const Icon = item.icon;
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => setExploreOpen(false)}
                        className="flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-xs font-medium text-slate-800 hover:bg-[#eef1e8] hover:text-[#0a2e24] dark:text-slate-200 dark:hover:bg-white/10"
                      >
                        <span className="flex items-center gap-2.5">
                          <Icon size={14} className="text-[#1d5744] dark:text-[#9ee0b5]" /> {item.label}
                        </span>
                        {typeof item.count === "number" && (
                          <span className="rounded-full bg-[#eef1e8] px-2 py-0.5 text-[10px] font-bold text-[#0a2e24] dark:bg-white/10 dark:text-[#dce4c9]">
                            {item.count}
                          </span>
                        )}
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>

            <Link href="/consultancy" className="transition hover:text-[#0a2e24] dark:hover:text-[#dce4c9]">
              Consultants
            </Link>
            <Link href="/courses" className="transition hover:text-[#0a2e24] dark:hover:text-[#dce4c9]">
              Courses
            </Link>

            {/* More Dropdown */}
            <div ref={moreRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setMoreOpen((p) => !p);
                  setExploreOpen(false);
                }}
                className="inline-flex items-center gap-1 transition hover:text-[#0a2e24] dark:hover:text-[#dce4c9]"
              >
                <span>More</span>
                <ChevronDown size={14} className="opacity-70" />
              </button>
              {moreOpen && (
                <div className="vuronix-surface absolute right-0 top-9 z-[80] w-60 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xl dark:border-slate-700 dark:bg-[#0e1f19]">
                  {[
                    { href: "/courses", label: "Courses & Syllabus", icon: BookOpen, count: counts.courses },
                    { href: "/events", label: "Networking Events", icon: CalendarDays, count: counts.events },
                    { href: "/blog", label: "Blog & Insights", icon: BookOpen, count: counts.blogs },
                    { href: "/services", label: "Services", icon: Sparkles },
                    { href: "/about", label: "About Us", icon: Rocket },
                    { href: "/contact", label: "Contact Us", icon: MessageCircle },
                  ].map((item) => {
                    const Icon = item.icon;
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => setMoreOpen(false)}
                        className="flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-xs font-medium text-slate-800 hover:bg-[#eef1e8] hover:text-[#0a2e24] dark:text-slate-200 dark:hover:bg-white/10"
                      >
                        <span className="flex items-center gap-2.5">
                          <Icon size={14} className="text-[#1d5744] dark:text-[#9ee0b5]" /> {item.label}
                        </span>
                        {typeof item.count === "number" && (
                          <span className="rounded-full bg-[#eef1e8] px-2 py-0.5 text-[10px] font-bold text-[#0a2e24] dark:bg-white/10 dark:text-[#dce4c9]">
                            {item.count}
                          </span>
                        )}
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          </nav>

          {/* Theme Toggle */}
          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle color theme"
            className="hidden h-9 w-9 items-center justify-center rounded-lg text-slate-600 transition hover:bg-slate-100 hover:text-[#0a2e24] sm:flex dark:text-slate-300 dark:hover:bg-white/10"
          >
            {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
          </button>

          {user ? (
            <div className="flex items-center gap-1.5">
              <Link
                href="/chat"
                title="Messages / Chat"
                className="hidden h-9 w-9 items-center justify-center rounded-full text-slate-600 transition hover:bg-slate-100 hover:text-[#0a2e24] md:flex"
              >
                <MessageCircle size={17} />
              </Link>
              <NotificationBell />
              <div ref={menuRef} className="relative">
                <button
                  type="button"
                  onClick={() => setMenuOpen((p) => !p)}
                  aria-label="Open workspace menu"
                  className="inline-flex h-9 items-center gap-2 rounded-xl border border-slate-200 bg-white pl-1.5 pr-2.5 text-xs font-semibold text-slate-800 hover:border-[#1d5744]"
                >
                  <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-[#0a2e24] text-[11px] font-bold text-[#dce4c9]">
                    {user.name?.charAt(0)?.toUpperCase() || "U"}
                  </span>
                  <span className="hidden max-w-[90px] truncate sm:inline">{user.name.split(" ")[0]}</span>
                  <ChevronDown size={13} className="opacity-70" />
                </button>

                {menuOpen && (
                  <div className="vuronix-surface absolute right-0 top-11 z-[80] w-64 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
                    <div className="border-b border-slate-100 bg-[#faf8f4] px-4 py-3">
                      <p className="truncate text-xs font-bold text-slate-950">{user.name}</p>
                      <p className="truncate text-[11px] text-slate-500">{user.email}</p>
                    </div>
                    <div className="p-2">
                      {[
                        { href: "/business-panel", title: "Business Owner Panel", icon: Rocket },
                        { href: "/consultancy-panel", title: "Consultants Dashboard", icon: Briefcase },
                        { href: "/partner-panel", title: "Business Partner Panel", icon: Handshake },
                        { href: "/client-panel", title: "User Panel", icon: User },
                      ].map((row) => {
                        const Icon = row.icon;
                        return (
                          <Link
                            key={row.href}
                            href={row.href}
                            onClick={() => setMenuOpen(false)}
                            className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-semibold text-slate-800 hover:bg-[#eef1e8]"
                          >
                            <Icon size={14} className="text-[#1d5744]" />
                            <span>{row.title}</span>
                          </Link>
                        );
                      })}
                      {user.role === "admin" && (
                        <Link
                          href="/admin"
                          onClick={() => setMenuOpen(false)}
                          className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-50"
                        >
                          <ShieldCheck size={14} /> Admin Console
                        </Link>
                      )}
                    </div>
                    <div className="border-t border-slate-100 p-2">
                      <button
                        type="button"
                        onClick={async () => {
                          setMenuOpen(false);
                          await logout();
                          router.push("/");
                        }}
                        className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-semibold text-red-600 hover:bg-red-50"
                      >
                        <LogOut size={14} /> Log out
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                href="/consultancy"
                className="hidden h-9 items-center justify-center rounded-lg border border-[#0a2e24]/30 bg-white px-3.5 text-xs font-bold text-[#0a2e24] transition hover:bg-[#eef1e8] sm:inline-flex dark:border-white/25 dark:bg-transparent dark:text-[#dce4c9]"
              >
                Free Advisory
              </Link>
              <Link
                href="/login"
                className="inline-flex h-9 items-center justify-center rounded-lg border border-slate-300 bg-white px-3.5 text-xs font-bold text-slate-900 transition hover:bg-slate-50 sm:hidden"
              >
                <LogIn size={13} className="mr-1" /> Log in
              </Link>
              <Link
                href="/login"
                className="vuronix-gradient-btn inline-flex h-9 items-center justify-center rounded-lg px-4 text-xs font-bold text-white transition hover:opacity-95"
              >
                Sign Up
              </Link>
            </div>
          )}
        </div>
      </div>

      {/* Mobile Search Bar */}
      <form
        onSubmit={handleSearch}
        className="flex items-center gap-2 border-t border-slate-100 bg-white px-4 py-2 md:hidden dark:border-slate-800 dark:bg-[#0b1914]"
      >
        <div className="ia-console-search flex h-9 flex-1 items-center overflow-hidden rounded-xl border border-slate-200 bg-slate-50 pl-3 pr-1">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Explore businesses, investors, courses..."
            className="min-w-0 flex-1 bg-transparent text-xs text-slate-800 outline-none"
          />
          <button
            type="submit"
            aria-label="Search"
            className="vuronix-gradient-btn flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-white"
          >
            <Search size={13} />
          </button>
        </div>
      </form>
    </header>
  );
}
