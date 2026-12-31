"use client";

import React, { useEffect, useState } from "react";
import { CheckCircle2, Save } from "lucide-react";
import { PanelAccessGate, PanelShell } from "@/components/PanelShell";
import { PARTNER_NAV } from "@/lib/panel-nav";
import { apiFetch, ApiError } from "@/lib/api";
import { INDUSTRIES } from "@/lib/constants";
import { useAuth, type AuthUser } from "@/lib/auth-context";
import { useUI } from "@/lib/ui-context";
import { BrandLoader, WhatsAppIcon } from "@/components/SharedBits";
import { DeleteAccountCard } from "@/components/DeleteAccountCard";

function Inner() {
  const { refreshUser } = useAuth();
  const { toast } = useUI();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [name, setName] = useState("");
  const [headline, setHeadline] = useState("");
  const [partnerType, setPartnerType] = useState<"idea_and_capital" | "operator_to_join" | "both">("both");
  const [whatsappNumber, setWhatsappNumber] = useState("");
  const [city, setCity] = useState("");
  const [availability, setAvailability] = useState("Part-Time");
  const [investmentBudgetInr, setInvestmentBudgetInr] = useState("0");
  const [experienceYears, setExperienceYears] = useState("0");
  const [equityPreference, setEquityPreference] = useState("");
  const [industries, setIndustries] = useState<string[]>([]);
  const [skillsText, setSkillsText] = useState("");
  const [ideaSummary, setIdeaSummary] = useState("");
  const [bio, setBio] = useState("");
  const [linkedinUrl, setLinkedinUrl] = useState("");
  const [status, setStatus] = useState("active");

  useEffect(() => {
    apiFetch<{
      profile: {
        name?: string;
        headline?: string;
        partnerType?: "idea_and_capital" | "operator_to_join" | "both";
        whatsappNumber?: string;
        city?: string;
        availability?: string;
        investmentBudgetInr?: number;
        experienceYears?: number;
        equityPreference?: string;
        industries?: string[];
        skills?: string[];
        ideaSummary?: string;
        bio?: string;
        linkedinUrl?: string;
        status?: string;
      };
    }>("/partners/me")
      .then((d) => {
        const p = d.profile;
        setName(p.name || "");
        setHeadline(p.headline || "");
        setPartnerType(p.partnerType || "both");
        setWhatsappNumber(p.whatsappNumber || "");
        setCity(p.city || "");
        setAvailability(p.availability || "Part-Time");
        setInvestmentBudgetInr(String(p.investmentBudgetInr || 0));
        setExperienceYears(String(p.experienceYears || 0));
        setEquityPreference(p.equityPreference || "");
        setIndustries(p.industries || []);
        setSkillsText((p.skills || []).join(", "));
        setIdeaSummary(p.ideaSummary || "");
        setBio(p.bio || "");
        setLinkedinUrl(p.linkedinUrl || "");
        setStatus(p.status || "active");
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const toggleIndustry = (ind: string) => {
    setIndustries((prev) => (prev.includes(ind) ? prev.filter((x) => x !== ind) : [...prev, ind]));
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiFetch<{ user: AuthUser; message: string }>("/partners/me", {
        method: "PUT",
        body: JSON.stringify({
          name,
          headline,
          partnerType,
          whatsappNumber,
          city,
          availability,
          investmentBudgetInr: Number(investmentBudgetInr) || 0,
          experienceYears: Number(experienceYears) || 0,
          equityPreference,
          industries,
          skills: skillsText
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
          ideaSummary,
          bio,
          linkedinUrl,
          status,
        }),
      });
      await refreshUser();
      toast("Your business partner profile is updated and live!", "success");
    } catch (err) {
      toast((err as ApiError).message || "Unable to save profile.", "error");
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <BrandLoader />;

  return (
    <form onSubmit={save} className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#0a2e24] dark:text-slate-50">My Business Partner Profile</h1>
          <p className="text-xs text-slate-500">
            Visible in the Business Partners directory. Private email &amp; WhatsApp remain locked until a user unlocks with credits.
          </p>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="ba-btn-primary inline-flex items-center gap-1.5 rounded-lg px-5 py-2.5 text-xs font-semibold disabled:opacity-60"
        >
          <Save className="h-4 w-4" /> {saving ? "Saving..." : "Save Profile"}
        </button>
      </div>

      <div className="ba-card grid gap-4 p-5 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">Full Name</label>
          <input value={name} onChange={(e) => setName(e.target.value)} required className="h-10 w-full rounded-lg border border-slate-200 px-3 text-xs dark:border-slate-700 dark:bg-slate-900" />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">Headline</label>
          <input value={headline} onChange={(e) => setHeadline(e.target.value)} placeholder="e.g. Silent Investor with FinTech Idea" className="h-10 w-full rounded-lg border border-slate-200 px-3 text-xs dark:border-slate-700 dark:bg-slate-900" />
        </div>

        <div className="sm:col-span-2">
          <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">How do you want to partner?</label>
          <div className="grid gap-2 sm:grid-cols-3">
            {[
              { id: "idea_and_capital", title: "Idea & Capital", desc: "Have idea + money, looking for someone to run it" },
              { id: "operator_to_join", title: "Join & Operate", desc: "Want to work with & grow another business" },
              { id: "both", title: "Both / Flexible", desc: "Open to silent investing or active collaboration" },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setPartnerType(opt.id as typeof partnerType)}
                className={`rounded-xl border p-3 text-left text-xs transition ${
                  partnerType === opt.id
                    ? "border-2 border-[#0a2e24] bg-[#eef3e8] dark:border-emerald-500 dark:bg-emerald-950/40"
                    : "border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900"
                }`}
              >
                <p className="flex items-center justify-between font-bold text-[#0a2e24] dark:text-white">
                  {opt.title}
                  {partnerType === opt.id && <CheckCircle2 className="h-4 w-4 text-[#1d5744]" />}
                </p>
                <p className="mt-0.5 text-[11px] text-slate-500">{opt.desc}</p>
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
            <WhatsAppIcon className="h-3.5 w-3.5 text-[#25D366]" /> WhatsApp Number
          </label>
          <input value={whatsappNumber} onChange={(e) => setWhatsappNumber(e.target.value)} placeholder="+91 98765 43210" className="h-10 w-full rounded-lg border border-slate-200 px-3 text-xs dark:border-slate-700 dark:bg-slate-900" />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">City</label>
          <input value={city} onChange={(e) => setCity(e.target.value)} placeholder="Bengaluru / Mumbai" className="h-10 w-full rounded-lg border border-slate-200 px-3 text-xs dark:border-slate-700 dark:bg-slate-900" />
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">Investment Budget (₹ INR)</label>
          <input type="number" min={0} value={investmentBudgetInr} onChange={(e) => setInvestmentBudgetInr(e.target.value)} className="h-10 w-full rounded-lg border border-slate-200 px-3 text-xs dark:border-slate-700 dark:bg-slate-900" />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">Availability</label>
          <select value={availability} onChange={(e) => setAvailability(e.target.value)} className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-900">
            <option>Silent Partner</option>
            <option>Part-Time</option>
            <option>Full-Time</option>
            <option>Advisory</option>
          </select>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">Years of Experience</label>
          <input type="number" min={0} value={experienceYears} onChange={(e) => setExperienceYears(e.target.value)} className="h-10 w-full rounded-lg border border-slate-200 px-3 text-xs dark:border-slate-700 dark:bg-slate-900" />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">Equity / Profit Share Expectation</label>
          <input value={equityPreference} onChange={(e) => setEquityPreference(e.target.value)} placeholder="e.g. 20%–40% equity or profit share" className="h-10 w-full rounded-lg border border-slate-200 px-3 text-xs dark:border-slate-700 dark:bg-slate-900" />
        </div>

        <div className="sm:col-span-2">
          <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">Skills / Strengths (comma-separated)</label>
          <input value={skillsText} onChange={(e) => setSkillsText(e.target.value)} placeholder="Sales, Operations, Distribution, Fundraising, Tech" className="h-10 w-full rounded-lg border border-slate-200 px-3 text-xs dark:border-slate-700 dark:bg-slate-900" />
        </div>

        <div className="sm:col-span-2">
          <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">Idea / Collaboration Summary</label>
          <textarea rows={3} value={ideaSummary} onChange={(e) => setIdeaSummary(e.target.value)} placeholder="Briefly describe your business idea, what capital you bring, or what kind of business you want to join." className="w-full rounded-lg border border-slate-200 p-3 text-xs dark:border-slate-700 dark:bg-slate-900" />
        </div>

        <div className="sm:col-span-2">
          <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">Bio / Background</label>
          <textarea rows={3} value={bio} onChange={(e) => setBio(e.target.value)} className="w-full rounded-lg border border-slate-200 p-3 text-xs dark:border-slate-700 dark:bg-slate-900" />
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">LinkedIn URL</label>
          <input value={linkedinUrl} onChange={(e) => setLinkedinUrl(e.target.value)} placeholder="https://linkedin.com/in/..." className="h-10 w-full rounded-lg border border-slate-200 px-3 text-xs dark:border-slate-700 dark:bg-slate-900" />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">Directory Visibility</label>
          <select value={status} onChange={(e) => setStatus(e.target.value)} className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-900">
            <option value="active">Active (Visible in Directory)</option>
            <option value="inactive">Hidden / Paused</option>
          </select>
        </div>

        <div className="sm:col-span-2">
          <label className="mb-2 block text-xs font-semibold text-slate-700 dark:text-slate-300">Preferred Industries</label>
          <div className="flex flex-wrap gap-1.5">
            {INDUSTRIES.map((ind) => {
              const active = industries.includes(ind);
              return (
                <button
                  key={ind}
                  type="button"
                  onClick={() => toggleIndustry(ind)}
                  className={`rounded-full px-3 py-1 text-[11px] font-semibold transition ${
                    active
                      ? "bg-[#0a2e24] text-[#dce4c9]"
                      : "border border-slate-200 bg-white text-slate-600 hover:border-[#1d5744] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                  }`}
                >
                  {ind}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </form>
  );
}

export default function PartnerProfilePage() {
  return (
    <PanelAccessGate allowedRoles={["partner", "admin"]} panelTitle="Business Partner Panel">
      <PanelShell title="Partner Panel" subtitle="My Partner Profile" links={PARTNER_NAV}>
        <div className="space-y-6">
          <Inner />
          <DeleteAccountCard sourcePanel="partner-panel" />
        </div>
      </PanelShell>
    </PanelAccessGate>
  );
}
