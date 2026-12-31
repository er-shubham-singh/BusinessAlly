"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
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
import { PageLoader } from "@/components/ui/Loader";
import { FirebaseAuthButton } from "@/components/FirebaseAuthButton";

type RoleMode = "business" | "consultant" | "partner" | "client";

function getRoleLabel(role: string) {
  if (role === "consultant") return "Consultancy";
  if (role === "partner") return "Business Partner";
  if (role === "client") return "User (Client)";
  if (role === "admin") return "Admin";
  return "Business";
}

function RegisterInner() {
  const sp = useSearchParams();
  const router = useRouter();
  const { setSession } = useAuth();
  const { toast } = useUI();

  const modeParam = sp.get("mode") || sp.get("role");
  const emailParam = String(sp.get("email") || "").trim().toLowerCase();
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
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [email, setEmail] = useState(emailParam);
  const [otp, setOtp] = useState("");
  const [verificationToken, setVerificationToken] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [existingNotice, setExistingNotice] = useState<{
    message: string;
    href: string;
    ctaLabel: string;
  } | null>(null);

  useEffect(() => {
    if (emailParam && step === 1) {
      setEmail(emailParam);
    }
  }, [emailParam, step]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const trimmedEmail = email.trim().toLowerCase();
  const isFromWelcomeMail = Boolean(emailParam && trimmedEmail === emailParam);
  const isConsultancyMode = accountType === "consultant";
  const isPartnerMode = accountType === "partner";
  const isClientMode = accountType === "client";
  const workCheck =
    accountType === "business" && !isFromWelcomeMail && trimmedEmail.includes("@")
      ? validateCompanyEmail(trimmedEmail)
      : { valid: true };

  function handleExistingEmail(err: ApiError) {
    const existingRole = String(err.data?.existingRole || "").trim();
    const roleLabel = existingRole ? getRoleLabel(existingRole) : "";
    const params = new URLSearchParams();
    if (existingRole) params.set("mode", existingRole);
    if (trimmedEmail) params.set("email", trimmedEmail);
    if (nextPath) params.set("next", nextPath);
    const href = `/login${params.toString() ? `?${params}` : ""}`;
    const ctaLabel = roleLabel ? `Log in as ${roleLabel} →` : "Go to Log in →";
    const msg = err.message || "This email is already registered. Please sign in.";
    setExistingNotice({ message: msg, href, ctaLabel });
    toast(msg, "warning", {
      title: "Account already exists",
      duration: 7000,
      action: { label: ctaLabel, onClick: () => router.push(href) },
    });
  }

  const handleSendOtp = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setExistingNotice(null);
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      toast("Please enter a valid email address.", "error", { title: "Invalid email" });
      return;
    }
    if (accountType === "business" && !isFromWelcomeMail) {
      const check = validateCompanyEmail(trimmedEmail);
      if (!check.valid) {
        toast(check.reason || "Official company email is required.", "error", { title: "Company email required" });
        return;
      }
    }
    setLoading(true);
    try {
      const res = await apiFetch<{ message: string }>("/auth/send-register-otp", {
        method: "POST",
        body: JSON.stringify({ email: trimmedEmail, role: accountType }),
      });
      setOtp("");
      setStep(2);
      setCooldown(45);
      toast(res.message || `6-digit OTP sent to ${trimmedEmail}`, "success", { title: "OTP Sent" });
    } catch (err) {
      const apiErr = err as ApiError;
      if (apiErr.code === "EMAIL_EXISTS") {
        handleExistingEmail(apiErr);
        return;
      }
      toast(apiErr.message || "Unable to send OTP", "error", { title: "OTP Failed" });
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanOtp = otp.replace(/\D/g, "").trim();
    if (cleanOtp.length !== 6) {
      toast("Please enter the 6-digit OTP from your email.", "warning", { title: "Invalid OTP" });
      return;
    }
    setLoading(true);
    try {
      const res = await apiFetch<{ data: { verificationToken: string }; message: string }>("/auth/verify-register-otp", {
        method: "POST",
        body: JSON.stringify({ email: trimmedEmail, code: cleanOtp }),
      });
      setVerificationToken(res.data.verificationToken);
      setStep(3);
      toast("Email verified! Set your password to complete signup.", "success", { title: "Verified ✓" });
    } catch (err) {
      toast((err as ApiError).message || "Incorrect or expired OTP", "error", { title: "Verification Failed" });
    } finally {
      setLoading(false);
    }
  };

  const handleCreateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 8) {
      toast("Password must be at least 8 characters long.", "error", { title: "Password too short" });
      return;
    }
    if (confirmPassword && password !== confirmPassword) {
      toast("Passwords do not match.", "error", { title: "Check password" });
      return;
    }
    setLoading(true);
    try {
      const res = await apiFetch<{ token: string; user: AuthUser }>("/auth/register", {
        method: "POST",
        body: JSON.stringify({
          email: trimmedEmail,
          password,
          role: accountType,
          verificationToken,
        }),
      });
      setSession(res.token, res.user);
      toast("Account ready! Seeded profile linked & +60 Free Welcome Credits added.", "success", {
        title: "Welcome to PairWork",
      });
      router.push(nextPath || getPanelPathForRole(res.user.role));
    } catch (err) {
      const apiErr = err as ApiError;
      if (apiErr.code === "EMAIL_EXISTS") {
        handleExistingEmail(apiErr);
        return;
      }
      toast(apiErr.message || "Unable to create account", "error", { title: "Registration failed" });
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="relative flex min-h-screen flex-col items-center justify-center overflow-x-clip bg-[#faf8f4] px-4 py-8">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-32 left-1/2 h-[420px] w-[720px] -translate-x-1/2 rounded-full bg-[#dce4c9]/45 blur-3xl"
      />

      <div className="relative z-10 w-full max-w-[440px]">
        <div className="mb-5 flex items-center justify-between px-1">
          <Link href="/" className="text-lg font-semibold tracking-tight text-slate-900">
            PairWork
          </Link>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white/90 px-3 py-1.5 text-xs font-medium text-slate-600 shadow-sm hover:border-[#1d5744] hover:text-[#0a2e24]"
          >
            <ArrowLeft size={12} /> Home
          </Link>
        </div>

        <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white/95 shadow-xl backdrop-blur-xl">
          <div className="h-1.5 w-full bg-gradient-to-r from-[#0a2e24] via-[#1d5744] to-[#4fa068]" />
          <div className="p-6 sm:p-8">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-slate-950">Create account</h1>
                <p className="mt-1 text-xs text-slate-500">
                  Step {step} of 3 · Verify email first &amp; get <strong>60 free welcome credits</strong>.
                </p>
              </div>
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#dce4c9] bg-[#f0f3ee] text-[#0a2e24]">
                {isConsultancyMode ? (
                  <Sparkles size={18} />
                ) : isPartnerMode ? (
                  <ShieldCheck size={18} />
                ) : isClientMode ? (
                  <User size={18} />
                ) : (
                  <Rocket size={18} />
                )}
              </span>
            </div>

            {isFromWelcomeMail && step === 1 && (
              <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-[11px] font-medium text-emerald-900">
                Email auto-filled from your welcome link — verify via OTP to automatically claim and link your profile.
              </div>
            )}

            {existingNotice && (
              <div className="mt-4 space-y-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-xs text-amber-950">
                <p className="font-semibold">{existingNotice.message}</p>
                <Link
                  href={existingNotice.href}
                  className="inline-flex h-8 items-center rounded-lg bg-[#0a2e24] px-3 text-[11px] font-semibold text-white hover:opacity-90"
                >
                  {existingNotice.ctaLabel}
                </Link>
              </div>
            )}

            <div className="mt-4 grid grid-cols-3 gap-1.5">
              {[1, 2, 3].map((n) => (
                <div key={n} className={`h-1.5 rounded-full transition ${step >= n ? "bg-[#0a2e24]" : "bg-slate-200"}`} />
              ))}
            </div>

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
                    disabled={step > 1}
                    aria-selected={active}
                    onClick={() => setAccountType(t.id)}
                    className={`flex h-9 items-center justify-center gap-1 rounded-lg px-1.5 text-[11px] font-bold transition disabled:opacity-60 ${
                      active ? "bg-[#0a2e24] text-[#dce4c9] shadow-sm" : "text-slate-600 hover:text-slate-950"
                    }`}
                  >
                    <Icon size={12} />
                    <span>{t.label}</span>
                  </button>
                );
              })}
            </div>

            {step === 1 && (
              <>
                <FirebaseAuthButton
                  label={`Sign up with Google (${isConsultancyMode ? "Consult" : isPartnerMode ? "Partner" : isClientMode ? "User" : "Business"})`}
                  role={accountType}
                  nextPath={nextPath}
                  className="mt-4"
                />
                <div className="my-4 flex items-center gap-3 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  <span className="h-px flex-1 bg-slate-200" />
                  <span>Or verify email with OTP</span>
                  <span className="h-px flex-1 bg-slate-200" />
                </div>

                <form onSubmit={handleSendOtp} className="space-y-4">
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                      {accountType === "business" && !isFromWelcomeMail ? "Company Email (Work Domain)" : "Email Address"}
                    </label>
                    <div className="relative">
                      <Mail size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input
                        required
                        type="email"
                        value={email}
                        onChange={(e) => {
                          setEmail(e.target.value);
                          setExistingNotice(null);
                        }}
                        placeholder={accountType === "business" ? "founder@yourcompany.com" : "you@example.com"}
                        className={`h-11 w-full rounded-xl border bg-slate-50/70 pl-10 pr-4 text-sm outline-none focus:bg-white ${
                          !workCheck.valid ? "border-red-400" : "border-slate-200 focus:border-[#1d5744]"
                        }`}
                      />
                    </div>
                    {accountType === "business" && !isFromWelcomeMail && !workCheck.valid && (
                      <p className="mt-1 text-[11px] text-red-600">{workCheck.reason}</p>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={loading || !workCheck.valid}
                    className="vuronix-gradient-btn flex h-11 w-full items-center justify-center gap-2 rounded-xl text-sm font-semibold text-white disabled:opacity-60"
                  >
                    <span>{loading ? "Sending OTP..." : "Send 6-Digit OTP"}</span>
                    <ArrowRight size={15} />
                  </button>
                </form>
              </>
            )}

            {step === 2 && (
              <form onSubmit={handleVerifyOtp} className="mt-5 space-y-4">
                <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-900">
                  <Mail size={14} className="shrink-0" />
                  <span className="truncate">
                    Code sent to <strong>{trimmedEmail}</strong>
                  </span>
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">Enter 6-Digit OTP</label>
                  <div className="relative">
                    <KeyRound size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      required
                      maxLength={6}
                      inputMode="numeric"
                      value={otp}
                      onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                      placeholder="123456"
                      className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-10 pr-4 text-center font-mono text-lg tracking-[0.4em] outline-none focus:border-[#1d5744] focus:bg-white"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={loading || otp.length !== 6}
                  className="vuronix-gradient-btn flex h-11 w-full items-center justify-center gap-2 rounded-xl text-sm font-semibold text-white disabled:opacity-60"
                >
                  <span>{loading ? "Verifying..." : "Verify OTP & Continue"}</span>
                  <ArrowRight size={15} />
                </button>
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <button type="button" onClick={() => setStep(1)} className="font-semibold hover:text-slate-900">
                    Change email
                  </button>
                  <button
                    type="button"
                    disabled={cooldown > 0 || loading}
                    onClick={() => handleSendOtp()}
                    className="font-semibold text-[#1d5744] disabled:opacity-45"
                  >
                    {cooldown > 0 ? `Resend in ${cooldown}s` : "Resend OTP"}
                  </button>
                </div>
              </form>
            )}

            {step === 3 && (
              <form onSubmit={handleCreateAccount} className="mt-5 space-y-4">
                <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800">
                  <CheckCircle2 size={14} className="shrink-0" />
                  <span className="truncate">{trimmedEmail} verified!</span>
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">Set Password</label>
                  <div className="relative">
                    <Lock size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      required
                      type={showPassword ? "text" : "password"}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Minimum 8 characters"
                      className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-10 pr-11 text-sm outline-none focus:border-[#1d5744] focus:bg-white"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((p) => !p)}
                      className="absolute right-2.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-200/60"
                    >
                      {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">Confirm Password</label>
                  <div className="relative">
                    <Lock size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      required
                      type={showPassword ? "text" : "password"}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter password"
                      className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-10 pr-4 text-sm outline-none focus:border-[#1d5744] focus:bg-white"
                    />
                  </div>
                  <p className="mt-1 text-[11px] text-slate-400">
                    Any existing seeded profile matching your email links automatically. Complete your full name, phone, bio &amp; links in your Profile tab right after login.
                  </p>
                </div>
                <button
                  type="submit"
                  disabled={loading || password.length < 8}
                  className="vuronix-gradient-btn flex h-11 w-full items-center justify-center gap-2 rounded-xl text-sm font-semibold text-white disabled:opacity-60"
                >
                  <span>{loading ? "Creating account..." : "Create Account & Claim 60 Credits"}</span>
                  <ArrowRight size={15} />
                </button>
              </form>
            )}

            <div className="mt-6 border-t border-slate-100 pt-5 text-center">
              <p className="text-xs text-slate-500">
                Already registered?{" "}
                <Link
                  href={`/login?mode=${accountType}${trimmedEmail ? `&email=${encodeURIComponent(trimmedEmail)}` : ""}`}
                  className="font-semibold text-[#124034] hover:underline"
                >
                  Log in
                </Link>
              </p>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}

export default function RegisterPage() {
  return (
    <Suspense fallback={<PageLoader title="Loading registration" />}>
      <RegisterInner />
    </Suspense>
  );
}
