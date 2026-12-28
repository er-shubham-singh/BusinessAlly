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
  Rocket,
  ShieldCheck,
  Sparkles,
  User,
} from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";
import { useAuth, type AuthUser } from "@/lib/auth-context";
import { useUI } from "@/lib/ui-context";
import { validateCompanyEmail } from "@/lib/validateCompanyEmail";
import { getPanelPathForRole } from "@/lib/format";
import { BrandLoader, WhatsAppIcon } from "@/components/SharedBits";
import { FirebaseAuthButton } from "@/components/FirebaseAuthButton";

type RoleMode = "business" | "consultant" | "partner" | "client";

function RegisterInner() {
  const sp = useSearchParams();
  const router = useRouter();
  const { setSession } = useAuth();
  const { toast } = useUI();

  const modeParam = sp.get("mode");
  const nextPath = sp.get("next") || "";
  const initialMode: RoleMode =
    modeParam === "client"
      ? "client"
      : modeParam === "consultant"
        ? "consultant"
        : modeParam === "partner"
          ? "partner"
          : "business";

  const [accountType, setAccountType] = useState<RoleMode>(initialMode);
  const [name, setName] = useState("");
  const [identifier, setIdentifier] = useState("");
  const [whatsappNumber, setWhatsappNumber] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const isConsultancyMode = accountType === "consultant";
  const isPartnerMode = accountType === "partner";
  const isClientMode = accountType === "client";
  const trimmed = identifier.trim();
  const isEmailLike = trimmed.includes("@");

  const workCheck =
    accountType === "business" && isEmailLike ? validateCompanyEmail(trimmed) : { valid: true };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast("Please enter your full name.", "error", { title: "Missing name" });
      return;
    }
    if (accountType === "business") {
      const check = validateCompanyEmail(trimmed);
      if (!check.valid) {
        toast(check.reason || "Official company email is required.", "error", { title: "Company email required" });
        return;
      }
    }
    if (password.length < 8) {
      toast("Password must be at least 8 characters long.", "error", { title: "Password too short" });
      return;
    }
    setLoading(true);
    try {
      const res = await apiFetch<{ token: string; user: AuthUser }>("/auth/register", {
        method: "POST",
        body: JSON.stringify({
          name: name.trim(),
          email: trimmed,
          phone: whatsappNumber.trim(),
          whatsappNumber: whatsappNumber.trim(),
          password,
          role: accountType,
        }),
      });
      setSession(res.token, res.user);
      const bonus = accountType === "consultant" ? 100 : 50;
      toast(`Your account is ready! (+${bonus} Free Credits)`, "success", { title: "Account created" });
      router.push(nextPath || getPanelPathForRole(res.user.role));
    } catch (err) {
      toast((err as ApiError).message || "Unable to create account", "error", { title: "Registration failed" });
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-[#faf8f4] px-4 py-8">
      <div aria-hidden="true" className="pointer-events-none absolute -top-32 left-1/2 h-[420px] w-[720px] -translate-x-1/2 rounded-full bg-[#dce4c9]/55 blur-3xl" />
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 opacity-[0.35]" style={{ backgroundImage: "radial-gradient(rgba(10,46,36,0.22) 1px, transparent 1px)", backgroundSize: "24px 24px" }} />

      <div className="relative z-10 w-full max-w-[460px]">
        <div className="mb-5 flex items-center justify-between px-1">
          <Link href="/" className="text-lg font-semibold tracking-tight text-slate-900">PairWork</Link>
          <Link href="/" className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white/90 px-3 py-1.5 text-xs font-medium text-slate-600 shadow-sm hover:border-[#1d5744] hover:text-[#0a2e24]">
            <ArrowLeft size={12} /> Home
          </Link>
        </div>

        <div className="overflow-hidden rounded-[28px] border border-slate-200/90 bg-white/95 shadow-[0_24px_60px_-20px_rgba(10,46,36,0.16)] backdrop-blur-xl">
          <div className="h-1.5 w-full bg-gradient-to-r from-[#0a2e24] via-[#1d5744] to-[#4fa068]" />
          <div className="p-6 sm:p-9">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-slate-950 sm:text-[28px]">Create account</h1>
                <p className="mt-1 text-sm text-slate-500">
                  {isConsultancyMode
                    ? "Sign up to list your expertise & hourly fee."
                    : isPartnerMode
                      ? "Sign up to invest ideas & capital or join a growing business."
                      : isClientMode
                        ? "Sign up to book consultations & courses."
                        : "Sign up to add your business and team details."}
                </p>
              </div>
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[#dce4c9] bg-[#e9eee0] text-[#0a2e24]">
                {isConsultancyMode ? <Sparkles size={20} /> : isPartnerMode ? <ShieldCheck size={20} /> : isClientMode ? <User size={20} /> : <Rocket size={20} />}
              </span>
            </div>

            {/* 4-Way Account Selector: Business | Consult | Partner | User */}
            <div role="tablist" className="mt-5 grid grid-cols-4 gap-1 rounded-xl border border-slate-200 bg-slate-100 p-1">
              {[
                { id: "business" as RoleMode, label: "Business", icon: Rocket },
                { id: "consultant" as RoleMode, label: "Consult", icon: Sparkles },
                { id: "partner" as RoleMode, label: "Partner", icon: ShieldCheck },
                { id: "client" as RoleMode, label: "User", icon: User },
              ].map((t) => {
                const Icon = t.icon;
                const active = accountType === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setAccountType(t.id)}
                    className={`flex h-9 items-center justify-center gap-1 rounded-lg px-1.5 text-[11px] font-bold transition-all ${
                      active
                        ? t.id === "consultant"
                          ? "bg-[#124034] text-white shadow-sm"
                          : t.id === "partner"
                            ? "bg-[#0a2e24] text-[#dce4c9] shadow-sm"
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
              label={`Sign up with Google (${isConsultancyMode ? "Consult" : isPartnerMode ? "Partner" : isClientMode ? "User" : "Business"})`}
              role={accountType}
              nextPath={nextPath}
              className="mt-4"
            />

            <div className="my-4 flex items-center gap-3 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              <span className="h-px flex-1 bg-slate-200" />
              <span>Or sign up with email</span>
              <span className="h-px flex-1 bg-slate-200" />
            </div>

            <form onSubmit={submit} noValidate className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">Full Name</label>
                <div className="relative">
                  <User size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Your full name" className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-10 pr-4 text-sm outline-none focus:border-[#1d5744] focus:bg-white" />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  {accountType === "business" ? "Company Email (Work Domain)" : "Email Address"}
                </label>
                <div className="relative">
                  <Mail size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input required type="email" value={identifier} onChange={(e) => setIdentifier(e.target.value)} placeholder={accountType === "business" ? "founder@yourcompany.com" : "you@example.com"} className={`h-12 w-full rounded-xl border bg-slate-50/70 pl-10 pr-4 text-sm outline-none focus:bg-white ${!workCheck.valid ? "border-red-400" : "border-slate-200 focus:border-[#1d5744]"}`} />
                </div>
                <p className={`mt-1 text-[11px] ${!workCheck.valid ? "text-red-600" : "text-slate-400"}`}>
                  {accountType === "business"
                    ? !workCheck.valid
                      ? workCheck.reason
                      : "Startup accounts require a company/work domain email (personal emails like gmail.com or yahoo.com are not allowed)."
                    : "Used for login, alerts & verification."}
                </p>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">WhatsApp Number <span className="text-red-500">*</span></label>
                <div className="relative">
                  <WhatsAppIcon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#25D366]" />
                  <input required type="tel" value={whatsappNumber} onChange={(e) => setWhatsappNumber(e.target.value)} placeholder="+91 98765 43210" className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-10 pr-4 text-sm outline-none focus:border-[#1d5744] focus:bg-white" />
                </div>
                <p className="mt-1 text-[11px] text-slate-400">Used when verified connections unlock direct WhatsApp chat with you.</p>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">Password</label>
                <div className="relative">
                  <Lock size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input required type={showPassword ? "text" : "password"} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Minimum 8 characters" className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-10 pr-11 text-sm outline-none focus:border-[#1d5744] focus:bg-white" />
                  <button type="button" onClick={() => setShowPassword((p) => !p)} className="absolute right-2.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-200/60">
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              <button type="submit" disabled={loading || !workCheck.valid} className="vuronix-gradient-btn group flex h-12 w-full items-center justify-center gap-2 rounded-xl text-sm font-semibold text-white transition hover:-translate-y-0.5 disabled:opacity-60">
                <span>
                  {loading
                    ? "Creating account..."
                    : `Create ${isClientMode ? "User" : isConsultancyMode ? "Consultancy" : isPartnerMode ? "Business Partner" : "Business"} Account`}
                </span>
                <ArrowRight size={16} className="transition-transform group-hover:translate-x-0.5" />
              </button>
            </form>

            <div className="mt-6 border-t border-slate-100 pt-5 text-center">
              <p className="text-sm text-slate-500">
                Already registered?{" "}
                <Link href={`/login?mode=${accountType}`} className="font-semibold text-[#124034] hover:underline">
                  Log in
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

export default function RegisterPage() {
  return (
    <Suspense fallback={<BrandLoader />}>
      <RegisterInner />
    </Suspense>
  );
}
