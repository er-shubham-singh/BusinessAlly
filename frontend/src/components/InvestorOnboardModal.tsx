"use client";

import React, { useState } from "react";
import { CheckCircle2, Globe2, X } from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";
import { useAuth, type AuthUser } from "@/lib/auth-context";
import { useUI } from "@/lib/ui-context";
import { FUNDING_ROUNDS, INDUSTRIES, INVESTOR_TYPE_GROUPS, LIFECYCLE_STAGES } from "@/lib/constants";

export function InvestorOnboardModal({ onSaved }: { onSaved?: () => void }) {
  const { user, setSession } = useAuth();
  const { refreshCounts } = useUI();
  const [open, setOpen] = useState(false);
  const [authMode, setAuthMode] = useState<"register" | "login">("register");
  const [selectedLifecycle, setSelectedLifecycle] = useState<string[]>(["Early Revenue", "Growth", "Profitable"]);
  const [selectedIndustries, setSelectedIndustries] = useState<string[]>(["FinTech", "SaaS & Enterprise"]);
  const [selectedStages, setSelectedStages] = useState<string[]>(["Pre-Seed", "Seed", "Series A"]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  const toggleItem = (list: string[], setList: (v: string[]) => void, value: string) => {
    setList(list.includes(value) ? list.filter((i) => i !== value) : [...list, value]);
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    const form = new FormData(e.currentTarget);

    try {
      if (!user) {
        const email = String(form.get("email") || "").trim();
        const password = String(form.get("password") || "");
        const endpoint = authMode === "register" ? "/auth/register" : "/auth/login";
        const body =
          authMode === "register"
            ? { name: String(form.get("name") || "").trim(), email, password, role: "investor" }
            : { email, password };
        const authRes = await apiFetch<{ token: string; user: AuthUser }>(endpoint, {
          method: "POST",
          body: JSON.stringify(body),
        });
        setSession(authRes.token, authRes.user);
      }

      await apiFetch("/investors/profile", {
        method: "PUT",
        body: JSON.stringify({
          name: String(form.get("name") || "").trim(),
          type: String(form.get("type") || "Angel Investor"),
          location: String(form.get("location") || "").trim(),
          thesis: String(form.get("thesis") || "").trim(),
          industries: selectedIndustries,
          stages: selectedStages,
          focusLifecycleStages: selectedLifecycle,
          geographicPreferences: String(form.get("regions") || "India")
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
          ticketSize: {
            min: Number(form.get("minTicket") || 100000),
            max: Number(form.get("maxTicket") || 5000000),
          },
        }),
      });
      await refreshCounts();
      setDone(true);
      onSaved?.();
    } catch (err) {
      setError((err as ApiError).message || "Unable to save investor profile.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setDone(false);
          setError("");
          setOpen(true);
        }}
        className="vuronix-gradient-btn inline-flex h-10 items-center gap-2 rounded-full px-5 text-xs font-semibold text-white transition hover:-translate-y-0.5"
      >
        <Globe2 size={15} /> Join as Investor
      </button>

      {open && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
          <div className="relative max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl md:p-8 dark:border-slate-800 dark:bg-[#0e1f19]">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="absolute right-5 top-5 rounded-full border border-slate-200 p-2 text-slate-500 hover:bg-slate-100"
            >
              <X size={16} />
            </button>

            {done ? (
              <div className="py-8 text-center">
                <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-[#1d5744]">
                  <CheckCircle2 size={28} />
                </span>
                <h3 className="mt-4 text-2xl font-semibold text-slate-950">Investor Profile Active</h3>
                <p className="mt-2 text-sm text-slate-600">
                  Your investment thesis is now live on BusinessAlly. Explore verified businesses and place bids anytime.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    window.location.reload();
                  }}
                  className="vuronix-gradient-btn mt-6 rounded-full px-6 py-2.5 text-sm font-semibold text-white"
                >
                  Refresh Directory
                </button>
              </div>
            ) : (
              <>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#eef1e8] px-3 py-1 text-xs font-semibold text-[#0a2e24]">
                  <Globe2 size={12} /> Investors Network
                </span>
                <h3 className="mt-3 text-2xl font-semibold text-slate-950">Register Your Investor Thesis</h3>
                <p className="mt-1 text-sm text-slate-500">
                  Connect with verified businesses across D2C, Manufacturing, SaaS, FinTech, HealthTech, and services.
                </p>

                <form onSubmit={handleSubmit} className="mt-5 space-y-4">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <input name="name" required defaultValue={user?.name || ""} placeholder="Investor / Firm Name *" className="h-11 rounded-xl border border-slate-200 px-3 text-sm" />
                    <select name="type" className="h-11 rounded-xl border border-slate-200 px-3 text-sm">
                      {INVESTOR_TYPE_GROUPS.map((grp) => (
                        <optgroup key={grp.group} label={grp.group}>
                          {grp.types.map((t) => (
                            <option key={t} value={t}>{t}</option>
                          ))}
                        </optgroup>
                      ))}
                    </select>
                    <input name="location" required defaultValue={user?.city || ""} placeholder="Primary City & Country *" className="h-11 rounded-xl border border-slate-200 px-3 text-sm" />
                    <input name="regions" defaultValue="India, Global" placeholder="Target Regions (comma separated)" className="h-11 rounded-xl border border-slate-200 px-3 text-sm" />
                    <input name="minTicket" type="number" defaultValue={500000} placeholder="Min Ticket (₹ INR)" className="h-11 rounded-xl border border-slate-200 px-3 text-sm" />
                    <input name="maxTicket" type="number" defaultValue={10000000} placeholder="Max Ticket (₹ INR)" className="h-11 rounded-xl border border-slate-200 px-3 text-sm" />
                  </div>

                  <div>
                    <p className="text-xs font-semibold text-slate-700">Target Business Lifecycle Stages</p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {LIFECYCLE_STAGES.map((l) => (
                        <button
                          type="button"
                          key={l}
                          onClick={() => toggleItem(selectedLifecycle, setSelectedLifecycle, l)}
                          className={`rounded-full border px-3 py-1 text-xs font-semibold ${
                            selectedLifecycle.includes(l) ? "border-[#0a2e24] bg-[#eef1e8] text-[#0a2e24]" : "border-slate-200 text-slate-600"
                          }`}
                        >
                          {l}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <p className="text-xs font-semibold text-slate-700">Industries of Interest</p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {INDUSTRIES.map((ind) => (
                        <button
                          type="button"
                          key={ind}
                          onClick={() => toggleItem(selectedIndustries, setSelectedIndustries, ind)}
                          className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
                            selectedIndustries.includes(ind) ? "border-[#0a2e24] bg-[#0a2e24] text-white" : "border-slate-200 text-slate-600"
                          }`}
                        >
                          {ind}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <p className="text-xs font-semibold text-slate-700">Preferred Funding Instruments / Rounds</p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {FUNDING_ROUNDS.map((st) => (
                        <button
                          type="button"
                          key={st}
                          onClick={() => toggleItem(selectedStages, setSelectedStages, st)}
                          className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
                            selectedStages.includes(st) ? "border-[#1d5744] bg-emerald-50 text-[#124034]" : "border-slate-200 text-slate-600"
                          }`}
                        >
                          {st}
                        </button>
                      ))}
                    </div>
                  </div>

                  <textarea name="thesis" rows={2} placeholder="Investment thesis (e.g., Backing profitable SMEs, D2C brands & SaaS leaders)..." className="w-full rounded-xl border border-slate-200 p-3 text-sm" />

                  {!user && (
                    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                      <div className="mb-3 flex items-center justify-between">
                        <p className="text-xs font-semibold text-slate-700">Account Credentials</p>
                        <div className="flex gap-2 text-xs font-semibold">
                          <button type="button" onClick={() => setAuthMode("register")} className={authMode === "register" ? "text-[#1d5744] underline" : "text-slate-500"}>New Investor</button>
                          <button type="button" onClick={() => setAuthMode("login")} className={authMode === "login" ? "text-[#1d5744] underline" : "text-slate-500"}>Existing Account</button>
                        </div>
                      </div>
                      <div className="grid gap-3 sm:grid-cols-2">
                        <input name="email" type="email" required placeholder="Email Address *" className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm" />
                        <input name="password" type="password" required minLength={8} placeholder="Password (8+ chars) *" className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm" />
                      </div>
                    </div>
                  )}

                  {error && <p className="text-sm font-medium text-red-600">{error}</p>}

                  <button
                    disabled={submitting}
                    className="vuronix-gradient-btn h-12 w-full rounded-xl text-sm font-semibold text-white disabled:opacity-60"
                  >
                    {submitting ? "Saving Profile..." : "Publish Investor Profile"}
                  </button>
                </form>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}
