"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  CircleDollarSign,
  Eye,
  EyeOff,
  Lock,
  Mail,
  Phone,
  Rocket,
  ShieldCheck,
  Sparkles,
  User,
} from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";
import { useAuth, type AuthUser } from "@/lib/auth-context";
import { useUI } from "@/lib/ui-context";
import { getPanelPathForRole } from "@/lib/format";
import { BrandLoader } from "@/components/SharedBits";
import { FirebaseAuthButton } from "@/components/FirebaseAuthButton";

type LoginMode = "business" | "investor" | "consultant" | "client";

function getRoleMeta(role: string): { label: string; mode: LoginMode } {
  if (role === "investor") return { label: "Investor", mode: "investor" };
  if (role === "consultant") return { label: "Consultancy", mode: "consultant" };
  if (role === "client") return { label: "User (Client)", mode: "client" };
  return { label: "Business", mode: "business" };
}

function LoginInner() {
  const sp = useSearchParams();
  const router = useRouter();
  const { setSession, logout } = useAuth();
  const { toast } = useUI();

  const modeParam = sp.get("mode");
  const nextPath = sp.get("next") || "";
  const initialMode: LoginMode =
    modeParam === "investor"
      ? "investor"
      : modeParam === "client"
        ? "client"
        : modeParam === "consultant"
          ? "consultant"
          : "business";

  const [loginMode, setLoginMode] = useState<LoginMode>(initialMode);
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const isInvestorMode = loginMode === "investor";
  const isConsultancyMode = loginMode === "consultant";
  const isClientMode = loginMode === "client";

  const trimmed = identifier.trim();
  const isPhoneLike = trimmed.length > 0 && !trimmed.includes("@") && /^[\d+\s()-]+$/.test(trimmed);
  const isEmailLike = trimmed.includes("@");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await apiFetch<{ token: string; user: AuthUser }>("/auth/login", {
        method: "POST",
        body: JSON.stringify({ identifier: trimmed, password }),
      });

      const loggedUser = res.user;
      if (loggedUser.role === "admin") {
        setSession(res.token, loggedUser);
        toast("Welcome back, Admin!", "success", { title: "Signed in" });
        router.push("/admin");
        return;
      }

      if (loggedUser.role !== loginMode) {
        const actual = getRoleMeta(loggedUser.role);
        await logout();
        toast(`This account is registered as a ${actual.label} account.`, "warning", {
          title: "Wrong login tab",
          duration: 6500,
          action: {
            label: `Switch to ${actual.label} Login →`,
            onClick: () => setLoginMode(actual.mode),
          },
        });
        return;
      }

      setSession(res.token, loggedUser);
      toast("Signed in successfully!", "success", { title: "Welcome back" });
      router.push(nextPath || getPanelPathForRole(loggedUser.role));
    } catch (err) {
      toast((err as ApiError).message || "Invalid email or password", "error", { title: "Sign in failed" });
    } finally {
      setLoading(false);
    }
  };

  const demoAccounts: { label: string; email: string; mode: LoginMode }[] = [
    { label: "Business", email: "founder@kavyafin.in", mode: "business" },
    { label: "Investor", email: "investor@meridianventures.in", mode: "investor" },
    { label: "Consultant", email: "meera@iyeradvisory.in", mode: "consultant" },
    { label: "User", email: "siddharth@example.com", mode: "client" },
    { label: "Admin", email: "admin@businessally.in", mode: "business" },
  ];

  return (
    <main className="relative flex min-h-dvh flex-col items-center justify-center overflow-hidden bg-[#faf8f4] px-4 py-8">
      <div aria-hidden="true" className="pointer-events-none absolute -top-32 left-1/2 h-[420px] w-[720px] -translate-x-1/2 rounded-full bg-[#dce4c9]/55 blur-3xl" />
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 opacity-[0.35]" style={{ backgroundImage: "radial-gradient(rgba(10,46,36,0.22) 1px, transparent 1px)", backgroundSize: "24px 24px" }} />

      <div className="relative z-10 w-full max-w-[460px]">
        <div className="mb-5 flex items-center justify-between px-1">
          <Link href="/" className="text-lg font-semibold tracking-tight text-slate-900">BusinessAlly</Link>
          <Link href="/" className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white/90 px-3 py-1.5 text-xs font-medium text-slate-600 shadow-sm hover:border-[#1d5744] hover:text-[#0a2e24]">
            <ArrowLeft size={12} /> Home
          </Link>
        </div>

        <div className="overflow-hidden rounded-[24px] border border-slate-200/90 bg-white/95 shadow-[0_20px_50px_-20px_rgba(10,46,36,0.16)] backdrop-blur-xl sm:rounded-[28px]">
          <div className="h-1.5 w-full bg-gradient-to-r from-[#0a2e24] via-[#1d5744] to-[#4fa068]" />

          <div className="p-6 sm:p-9">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-slate-950 sm:text-[28px]">Welcome back</h1>
                <p className="mt-1 text-sm text-slate-500">
                  {isInvestorMode
                    ? "Sign in to place bids, track your portfolio & alerts."
                    : isConsultancyMode
                      ? "Sign in to manage your consultancy profile & bookings."
                      : isClientMode
                        ? "Sign in to access sessions and expert chat."
                        : "Sign in to add your business and team details."}
                </p>
              </div>
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[#dce4c9] bg-[#e9eee0] text-[#0a2e24]">
                {isInvestorMode ? <CircleDollarSign size={20} /> : isConsultancyMode ? <Sparkles size={20} /> : isClientMode ? <User size={20} /> : <Rocket size={20} />}
              </span>
            </div>

            {/* 4-Way Role Toggle: Business | Investor | Consult | User */}
            <div role="tablist" className="mt-5 grid grid-cols-4 gap-1 rounded-xl border border-slate-200 bg-slate-100 p-1">
              {[
                { id: "business" as LoginMode, label: "Business", icon: Rocket },
                { id: "investor" as LoginMode, label: "Investor", icon: CircleDollarSign },
                { id: "consultant" as LoginMode, label: "Consult", icon: Sparkles },
                { id: "client" as LoginMode, label: "User", icon: User },
              ].map((t) => {
                const Icon = t.icon;
                const active = loginMode === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setLoginMode(t.id)}
                    className={`flex h-9 items-center justify-center gap-1 rounded-lg px-1.5 text-[11px] font-bold transition-all ${
                      active
                        ? t.id === "investor"
                          ? "bg-[#1d5744] text-white shadow-sm"
                          : t.id === "consultant"
                            ? "bg-[#124034] text-white shadow-sm"
                            : t.id === "client"
                              ? "bg-slate-950 text-white shadow-sm"
                              : "bg-white text-slate-950 shadow-sm ring-1 ring-slate-200/80"
                        : "text-slate-600 hover:text-slate-950"
                    }`}
                  >
                    <Icon size={12} />
                    <span>{t.label}</span>
                  </button>
                );
              })}
            </div>

            <FirebaseAuthButton
              label={`Continue with Google (${isInvestorMode ? "Investor" : isConsultancyMode ? "Consult" : isClientMode ? "User" : "Business"})`}
              role={loginMode}
              nextPath={nextPath}
              className="mt-4"
            />

            <div className="my-4 flex items-center gap-3 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              <span className="h-px flex-1 bg-slate-200" />
              <span>Or email / mobile number</span>
              <span className="h-px flex-1 bg-slate-200" />
            </div>

            <form onSubmit={submit} className="space-y-4">
              <div>
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <label htmlFor="login-identifier" className="block text-xs font-semibold text-slate-700">
                    Email or Mobile Number
                  </label>
                  {(isPhoneLike || isEmailLike) && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#e9eee0] px-2 py-0.5 text-[10px] font-semibold text-[#0a2e24]">
                      {isPhoneLike ? <Phone size={10} /> : <Mail size={10} />}
                      {isPhoneLike ? "Mobile" : "Email"}
                    </span>
                  )}
                </div>
                <div className="relative">
                  {isPhoneLike ? (
                    <Phone size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#1d5744]" />
                  ) : (
                    <Mail size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  )}
                  <input id="login-identifier" required type="text" value={identifier} onChange={(e) => setIdentifier(e.target.value)} placeholder="Email or mobile number" className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-10 pr-4 text-sm text-slate-900 outline-none focus:border-[#1d5744] focus:bg-white" />
                </div>
              </div>

              <div>
                <label htmlFor="login-password" className="mb-1.5 block text-xs font-semibold text-slate-700">Password</label>
                <div className="relative">
                  <Lock size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input id="login-password" required type={showPassword ? "text" : "password"} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Enter your password" className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-10 pr-11 text-sm text-slate-900 outline-none focus:border-[#1d5744] focus:bg-white" />
                  <button type="button" onClick={() => setShowPassword((p) => !p)} className="absolute right-2.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-200/60 hover:text-slate-700">
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              <button type="submit" disabled={loading} className="vuronix-gradient-btn group flex h-12 w-full items-center justify-center gap-2 rounded-xl text-sm font-semibold text-white transition hover:-translate-y-0.5 disabled:opacity-65">
                <span>
                  {loading
                    ? "Signing in..."
                    : isInvestorMode
                      ? "Sign In to Investor Panel"
                      : isClientMode
                        ? "Sign In to User Panel"
                        : isConsultancyMode
                          ? "Sign In to Consultants Dashboard"
                          : "Sign In as Business"}
                </span>
                <ArrowRight size={16} className="transition-transform group-hover:translate-x-0.5" />
              </button>
            </form>

            <div className="mt-5 border-t border-slate-100 pt-4">
              <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Demo Accounts (Password: Demo@2026!)
              </p>
              <div className="flex flex-wrap gap-1.5">
                {demoAccounts.map((acc) => (
                  <button key={acc.email} type="button" onClick={() => { setLoginMode(acc.mode); setIdentifier(acc.email); setPassword("Demo@2026!"); }} className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-[#0a2e24] hover:border-[#1d5744]">
                    {acc.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-6 border-t border-slate-100 pt-5 text-center">
              <p className="text-sm text-slate-500">
                New {isInvestorMode ? "investor" : isConsultancyMode ? "consultant" : isClientMode ? "user" : "business"}?{" "}
                <Link href={`/register?mode=${loginMode}${nextPath ? `&next=${encodeURIComponent(nextPath)}` : ""}`} className="font-semibold text-[#124034] hover:underline">
                  Create {isInvestorMode ? "investor" : isConsultancyMode ? "consultancy" : isClientMode ? "user" : "business"} account
                </Link>
              </p>
            </div>
          </div>
        </div>

        <p className="mt-5 flex items-center justify-center gap-1.5 text-center text-[11px] text-slate-500">
          <ShieldCheck size={13} className="text-[#1d5744]" />
          Protected with encrypted sessions &amp; strict role isolation
        </p>
      </div>
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<BrandLoader />}>
      <LoginInner />
    </Suspense>
  );
}
