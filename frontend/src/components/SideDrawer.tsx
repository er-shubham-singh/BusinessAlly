"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  X,
  Home,
  Building2,
  CircleDollarSign,
  Briefcase,
  Users,
  GraduationCap,
  Calendar,
  Handshake,
  PlusCircle,
  MessageSquare,
  Layers,
  Info,
  FileText,
  UserPlus,
  Award,
  Quote,
  HelpCircle,
  Mail,
  Sun,
  Moon,
  LogOut,
} from "lucide-react";
import { useUI } from "@/lib/ui-context";
import { useTheme } from "@/lib/theme-context";
import { useAuth } from "@/lib/auth-context";

export function SideDrawer() {
  const { drawerOpen, setDrawerOpen, counts } = useUI();
  const { theme, toggleTheme } = useTheme();
  const { user, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    if (drawerOpen) {
      document.body.style.overflow = "hidden";
      const onEsc = (e: KeyboardEvent) => {
        if (e.key === "Escape") setDrawerOpen(false);
      };
      window.addEventListener("keydown", onEsc);
      return () => {
        document.body.style.overflow = "";
        window.removeEventListener("keydown", onEsc);
      };
    }
    document.body.style.overflow = "";
  }, [drawerOpen, setDrawerOpen]);

  if (!drawerOpen) return null;

  const navItems = [
    { label: "Home", href: "/", icon: Home },
    { label: `Explore Business (${counts.businesses})`, href: "/businesses", icon: Building2 },
    { label: `Explore Investors (${counts.investors})`, href: "/investors", icon: CircleDollarSign },
    { label: `Explore Consultants (${counts.consultants})`, href: "/consultancy", icon: Briefcase },
    { label: `Explore Founder (${counts.founders})`, href: "/founders", icon: Users },
    { label: `Courses (${counts.courses})`, href: "/courses", icon: GraduationCap },
    { label: `Networking Events (${counts.events})`, href: "/events", icon: Calendar },
    { label: `Find My Co-Founder (${counts.cofounders})`, href: "/co-founders", icon: Handshake },
    { label: "Add Project", href: "/submit-startup", icon: PlusCircle },
    { label: "Messages / Chat", href: "/chat", icon: MessageSquare },
  ];

  const infoItems = [
    { label: "Services", href: "/services", icon: Layers },
    { label: "About Us", href: "/about", icon: Info },
    { label: `Blog / Insights (${counts.blogs})`, href: "/blog", icon: FileText },
    { label: "Careers", href: "/careers", icon: UserPlus },
    { label: "Clients & Partners", href: "/partners", icon: Award },
    { label: "Testimonials", href: "/testimonials", icon: Quote },
    { label: "FAQs", href: "/faqs", icon: HelpCircle },
    { label: "Contact Us", href: "/contact", icon: Mail },
  ];

  return (
    <div className="fixed inset-0 z-[100] flex">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-950/50 backdrop-blur-[2px]"
        onClick={() => setDrawerOpen(false)}
      />

      {/* Drawer Panel */}
      <aside className="animate-slide-left relative z-10 flex h-dvh w-[290px] max-w-[86vw] flex-col border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950">
        {/* Top Wordmark */}
        <div className="flex h-14 shrink-0 items-center justify-between border-b border-slate-200 px-4 dark:border-slate-800">
          <Link
            href="/"
            onClick={() => setDrawerOpen(false)}
            className="text-base font-bold tracking-tight text-[#0a2e24] dark:text-slate-50"
          >
            BusinessAlly
          </Link>
          <button
            type="button"
            onClick={() => setDrawerOpen(false)}
            aria-label="Close navigation"
            className="flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 text-slate-600 hover:bg-[#eef3e8] hover:text-[#0a2e24] dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Nav */}
        <nav className="flex-1 overflow-y-auto px-3 py-3">
          <p className="px-2 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Platform Directory
          </p>
          <div className="space-y-0.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active =
                item.href === "/" ? pathname === "/" : pathname?.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setDrawerOpen(false)}
                  className={`flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium transition ${
                    active
                      ? "bg-[#eef3e8] text-[#0a2e24] dark:bg-emerald-950/60 dark:text-emerald-300"
                      : "text-slate-700 hover:bg-[#f0f3ee] hover:text-[#0a2e24] dark:text-slate-300 dark:hover:bg-slate-900"
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0 text-[#1d5744] dark:text-emerald-400" />
                  <span className="truncate">{item.label}</span>
                </Link>
              );
            })}
          </div>

          <div className="my-3 border-t border-slate-100 dark:border-slate-800" />
          <p className="px-2 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Company & Resources
          </p>
          <div className="space-y-0.5">
            {infoItems.map((item) => {
              const Icon = item.icon;
              const active = pathname?.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setDrawerOpen(false)}
                  className={`flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium transition ${
                    active
                      ? "bg-[#eef3e8] text-[#0a2e24] dark:bg-emerald-950/60 dark:text-emerald-300"
                      : "text-slate-600 hover:bg-[#f0f3ee] hover:text-[#0a2e24] dark:text-slate-300 dark:hover:bg-slate-900"
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0 opacity-75" />
                  <span className="truncate">{item.label}</span>
                </Link>
              );
            })}
          </div>
        </nav>

        {/* Pinned Footer: Theme Toggle + Auth Action */}
        <div className="shrink-0 space-y-2 border-t border-slate-200 bg-[#faf8f4] p-3 dark:border-slate-800 dark:bg-slate-900/80">
          <button
            type="button"
            onClick={toggleTheme}
            className="flex w-full items-center justify-between rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:border-[#1d5744] dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
          >
            <span className="flex items-center gap-2">
              {theme === "light" ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
              Appearance
            </span>
            <span className="rounded bg-[#eef3e8] px-2 py-0.5 text-[11px] font-semibold text-[#0a2e24] dark:bg-slate-800 dark:text-emerald-300">
              {theme === "light" ? "Light" : "Dark"}
            </span>
          </button>

          {user ? (
            <button
              type="button"
              onClick={async () => {
                setDrawerOpen(false);
                await logout();
                router.push("/");
              }}
              className="flex w-full items-center justify-center gap-2 rounded-lg border border-red-200 bg-white px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 dark:border-red-900/60 dark:bg-slate-950 dark:text-red-400"
            >
              <LogOut className="h-3.5 w-3.5" /> Log out
            </button>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <Link
                href="/login"
                onClick={() => setDrawerOpen(false)}
                className="rounded-full border border-slate-300 bg-white px-3 py-2 text-center text-xs font-semibold text-[#0a2e24] hover:bg-[#eef3e8] dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                Log in
              </Link>
              <Link
                href="/register"
                onClick={() => setDrawerOpen(false)}
                className="vuronix-gradient-btn rounded-full px-3 py-2 text-center text-xs font-semibold"
              >
                Start free
              </Link>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
