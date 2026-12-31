"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Globe2,
  LogOut,
  Mail,
  Menu,
  MessageCircle,
  Moon,
  Search,
  ShieldAlert,
  Sun,
  X,
  Zap,
} from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { useTheme } from "@/lib/theme-context";
import { useUI } from "@/lib/ui-context";
import { getPanelPathForRole, getRoleLabel } from "@/lib/format";
import { NotificationBell } from "@/components/NotificationBell";
import { ADMIN_JOBS_NAV } from "@/lib/panel-nav";

export interface PanelNavLink {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string; size?: number }>;
}

export function PanelAccessGate({
  allowedRoles,
  panelTitle,
  children,
}: {
  allowedRoles: string[];
  panelTitle: string;
  children: React.ReactNode;
}) {
  const { user, loading, logout } = useAuth();
  const router = useRouter();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#faf8f4]">
        <div className="h-9 w-9 animate-spin rounded-full border-2 border-[#dce4c9] border-t-[#0a2e24]" />
      </div>
    );
  }

  if (!user) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#faf8f4] px-4 py-10">
        <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-lg">
          <p className="text-lg font-semibold text-slate-900">PairWork</p>
          <h1 className="mt-3 text-xl font-bold text-slate-950">Sign in to access {panelTitle}</h1>
          <p className="mt-2 text-sm text-slate-600">
            This workspace is protected by role-based access control.
          </p>
          <div className="mt-6 flex flex-col gap-2.5">
            <Link href="/login" className="vuronix-gradient-btn inline-flex h-11 items-center justify-center rounded-full px-5 text-sm font-semibold text-white">
              Log in to Continue
            </Link>
            <Link href="/register" className="inline-flex h-11 items-center justify-center rounded-full border border-slate-300 bg-white px-5 text-sm font-semibold text-slate-800 hover:bg-slate-50">
              Create an Account
            </Link>
          </div>
        </div>
      </main>
    );
  }

  if (!allowedRoles.includes(user.role)) {
    const myPanelHref = getPanelPathForRole(user.role);
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#faf8f4] px-4 py-10">
        <div className="w-full max-w-lg rounded-3xl border border-amber-200 bg-white p-8 text-center shadow-lg">
          <span className="mx-auto inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-[11px] font-bold text-amber-800">
            <ShieldAlert size={13} />
            Signed in as {getRoleLabel(user.role)}
          </span>
          <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-950">
            Appropriate Account Required
          </h1>
          <p className="mt-2 text-sm leading-6 text-slate-600">
            You are currently logged in as <strong>{getRoleLabel(user.role)}</strong> ({user.email}).
            Each role panel is kept strictly separate — please log out first to sign in to <strong>{panelTitle}</strong>.
          </p>
          <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
            <Link href={myPanelHref} className="vuronix-gradient-btn inline-flex h-11 items-center justify-center rounded-full px-5 text-xs font-semibold text-white sm:text-sm">
              Go to My Workspace →
            </Link>
            <button
              type="button"
              onClick={async () => {
                await logout();
                router.push("/login");
              }}
              className="inline-flex h-11 items-center justify-center gap-1.5 rounded-full border border-slate-300 bg-white px-5 text-xs font-semibold text-slate-800 hover:border-red-300 hover:bg-red-50 hover:text-red-700 sm:text-sm"
            >
              <LogOut size={14} /> Log out &amp; Switch
            </button>
          </div>
        </div>
      </main>
    );
  }

  return <>{children}</>;
}

export function PanelShell({
  title,
  subtitle,
  links,
  activeHref,
  contentClassName,
  children,
}: {
  title: string;
  subtitle: string;
  links: PanelNavLink[];
  activeHref?: string;
  contentClassName?: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { unreadConsultancyMessages, adminNewInquiries } = useUI();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [filterText, setFilterText] = useState("");
  const filterRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileOpen(false);
      if (["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName || "")) return;
      if (e.key.toLowerCase() === "f" && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        filterRef.current?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  const isAdminPanel = pathname.startsWith("/admin");
  const isJobsWorkspace = pathname.startsWith("/admin/jobs");
  const effectiveLinks = isAdminPanel && isJobsWorkspace ? ADMIN_JOBS_NAV : links;

  const visibleLinks = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    if (!q) return effectiveLinks;
    return effectiveLinks.filter((l) => l.label.toLowerCase().includes(q));
  }, [effectiveLinks, filterText]);

  const creditsHref = user ? `${getPanelPathForRole(user.role)}/credits` : "/login";

  const renderSidebar = (isMobile = false) => (
    <div className="flex h-full min-h-0 flex-col justify-between overflow-hidden">
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
        <div className="flex shrink-0 items-center justify-between gap-2 px-3 pb-2.5 pt-3">
          <Link href="/" onClick={() => setMobileOpen(false)} className="flex min-w-0 items-center gap-2 rounded-lg px-1 py-1 hover:bg-slate-100">
            <span className="truncate text-sm font-semibold tracking-tight text-slate-900">PairWork</span>
            <span className="shrink-0 rounded-full border border-slate-200 bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
              {isAdminPanel && isJobsWorkspace ? "Jobs" : title}
            </span>
          </Link>
          {isMobile && (
            <button type="button" onClick={() => setMobileOpen(false)} className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600">
              <X size={16} />
            </button>
          )}
        </div>

        {/* Admin | Jobs Workspace Switcher */}
        {isAdminPanel && (
          <div className="shrink-0 px-3 pb-2">
            <div className="grid grid-cols-2 gap-1 rounded-lg border border-slate-200 bg-slate-50 p-1">
              <Link
                href="/admin"
                onClick={() => setMobileOpen(false)}
                className={`flex h-7 items-center justify-center rounded-md text-[11px] font-semibold transition ${
                  !isJobsWorkspace ? "bg-[#0a2e24] text-[#dce4c9] shadow-sm" : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Admin
              </Link>
              <Link
                href="/admin/jobs"
                onClick={() => setMobileOpen(false)}
                className={`flex h-7 items-center justify-center rounded-md text-[11px] font-semibold transition ${
                  isJobsWorkspace ? "bg-[#0a2e24] text-[#dce4c9] shadow-sm" : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Jobs
              </Link>
            </div>
          </div>
        )}

        {/* Quick Find [F] */}
        <div className="shrink-0 px-3 pb-2">
          <div className="ia-console-search flex h-8 items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs">
            <Search size={13} className="shrink-0 text-slate-400" />
            <input
              ref={isMobile ? undefined : filterRef}
              value={filterText}
              onChange={(e) => setFilterText(e.target.value)}
              placeholder="Find"
              className="min-w-0 flex-1 bg-transparent text-xs text-slate-800 outline-none placeholder:text-slate-400"
            />
            <kbd className="hidden rounded border border-slate-200 bg-white px-1 py-0.5 text-[10px] font-medium text-slate-400 sm:inline">F</kbd>
          </div>
        </div>

        <nav className="min-h-0 flex-1 space-y-0.5 overflow-y-auto overscroll-contain px-2 pb-2 [scrollbar-width:thin]">
          {visibleLinks.map((item) => {
            const Icon = item.icon;
            const active = activeHref ? activeHref === item.href : pathname === item.href;
            const isInquiriesLink = item.href === "/admin/inquiries";
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-[13px] transition ${
                  active
                    ? "bg-[#e9eee0] font-semibold text-[#0a2e24]"
                    : "font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-950"
                }`}
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  <Icon size={14} className="shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                {isInquiriesLink && adminNewInquiries > 0 && (
                  <span className="shrink-0 rounded-full bg-red-600 px-1.5 py-0.5 text-[10px] font-bold leading-none text-white">
                    {adminNewInquiries > 99 ? "99+" : adminNewInquiries}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Bottom Controls pinned at bottom of h-screen / h-dvh */}
      <div className="shrink-0 space-y-1.5 border-t border-slate-200 p-2.5">
        {/* Mobile drawer hosts Messages & Credits so mobile header stays uncrowded */}
        {isMobile && user && (
          <div className="grid grid-cols-2 gap-1.5">
            <Link
              href="/chat"
              onClick={() => setMobileOpen(false)}
              className="relative flex h-8 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-700"
            >
              <MessageCircle size={12} /> Chat
              {unreadConsultancyMessages > 0 && (
                <span className="rounded-full bg-[#0a2e24] px-1.5 text-[9px] font-bold text-[#dce4c9]">
                  {unreadConsultancyMessages}
                </span>
              )}
            </Link>
            <Link
              href="/chat?compose=mail"
              onClick={() => setMobileOpen(false)}
              className="flex h-8 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-700"
            >
              <Mail size={12} /> Outreach
            </Link>
          </div>
        )}

        <Link
          href={creditsHref}
          onClick={() => setMobileOpen(false)}
          className="flex h-8 items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 text-[11px] font-semibold text-[#124034] hover:bg-emerald-100"
        >
          <Zap size={12} />
          <span className="truncate">
            Credits &amp; Plans · {user?.credits ?? 0} cr
          </span>
        </Link>

        <div className="flex items-center gap-1.5">
          <Link
            href="/"
            onClick={() => setMobileOpen(false)}
            className="flex h-8 flex-1 items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
          >
            <Globe2 size={13} /> Home
          </Link>
          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle theme"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
          >
            {theme === "dark" ? <Sun size={13} /> : <Moon size={13} />}
          </button>
        </div>

        <button
          type="button"
          onClick={async () => {
            setMobileOpen(false);
            await logout();
            router.push("/");
          }}
          className="flex h-8 w-full items-center justify-center gap-1.5 rounded-lg border border-red-200 bg-red-50 text-xs font-semibold text-red-700 transition hover:bg-red-100"
        >
          <LogOut size={13} /> Log out
        </button>
      </div>
    </div>
  );

  return (
    <div className="ia-workspace-shell min-h-screen bg-[#fafafa] lg:grid lg:grid-cols-[240px_1fr]">
      {mobileOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/45 backdrop-blur-xs lg:hidden" onClick={() => setMobileOpen(false)} />
      )}
      <aside className={`fixed inset-y-0 left-0 z-50 h-dvh w-64 border-r border-slate-200 bg-white shadow-2xl transition-transform duration-200 lg:hidden ${mobileOpen ? "translate-x-0" : "-translate-x-full pointer-events-none"}`}>
        {renderSidebar(true)}
      </aside>

      <aside className="hidden border-r border-slate-200 bg-white lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col lg:overflow-hidden">
        {renderSidebar(false)}
      </aside>

      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-30 flex h-13 items-center justify-between gap-3 border-b border-slate-200 bg-white/95 px-4 backdrop-blur md:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 lg:hidden"
              aria-label="Open menu"
            >
              <Menu size={17} />
            </button>
            <span className="truncate text-sm font-semibold text-slate-900">{title}</span>
          </div>

          <p className="hidden truncate text-xs font-medium text-slate-500 md:block">{subtitle}</p>

          <div className="flex shrink-0 items-center gap-2">
            {user && (
              <Link
                href={creditsHref}
                className="hidden h-8 items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 text-[11px] font-bold text-[#124034] hover:border-[#1d5744] sm:inline-flex"
              >
                <Zap size={11} />
                <span className="tabular-nums">{user.credits}</span>
                <span>cr</span>
              </Link>
            )}
            <Link
              href={
                unreadConsultancyMessages > 0
                  ? user?.role === "consultant"
                    ? "/consultancy-panel?tab=chat"
                    : "/client-panel"
                  : "/chat"
              }
              title={
                unreadConsultancyMessages > 0
                  ? `${unreadConsultancyMessages} unread session message(s)`
                  : "Messages / Chat"
              }
              className="relative hidden h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:border-[#1d5744] hover:text-[#0a2e24] sm:flex"
            >
              <MessageCircle size={15} />
              {unreadConsultancyMessages > 0 && (
                <span className="absolute -right-1.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#0a2e24] px-1 text-[9px] font-bold text-[#dce4c9] ring-2 ring-white">
                  {unreadConsultancyMessages}
                </span>
              )}
            </Link>
            <Link href="/chat?compose=mail" title="Email Outreach" className="hidden h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:border-[#1d5744] hover:text-[#0a2e24] sm:flex">
              <Mail size={15} />
            </Link>
            <NotificationBell />
          </div>
        </header>

        <main className={contentClassName || "mx-auto w-full max-w-[1380px] flex-1 px-4 py-5 md:px-6"}>{children}</main>
      </div>
    </div>
  );
}
