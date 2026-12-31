"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  ExternalLink,
  Plus,
  Send,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { PanelAccessGate, PanelShell } from "@/components/PanelShell";
import { DeleteAccountCard } from "@/components/DeleteAccountCard";
import { CONSULTANT_NAV } from "@/lib/panel-nav";
import { CONSULTANT_EXPERTISE_FIELDS, INDUSTRIES } from "@/lib/constants";
import { apiFetch, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { useUI } from "@/lib/ui-context";

const CONSULTATION_MODES = ["Google Meet", "Zoom", "Phone Call", "WhatsApp"];
const RESPONSE_TIMES = ["Within 1 hr", "Within 2 hrs", "Within 6 hrs", "Within 24 hrs", "Within 2 days"];

function ProfileInner() {
  const { user } = useAuth();
  const { toast } = useUI();

  const [status, setStatus] = useState<string>("draft");
  const [slug, setSlug] = useState<string>("");
  const [rejectionReason, setRejectionReason] = useState<string>("");
  const [saving, setSaving] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    name: user?.name || "",
    headline: "",
    expertiseField: CONSULTANT_EXPERTISE_FIELDS[0],
    currentRole: "",
    company: "",
    hourlyFeeInr: 1500,
    minHours: 1,
    experienceYears: 3,
    responseTime: "Within 24 hrs",
    city: "",
    languages: "English, Hindi",
    avatarUrl: "",
    websiteUrl: "",
    portfolioUrl: "",
    skills: "",
    consultationModes: ["Google Meet", "Zoom"],
    industriesServed: [] as string[],
    bio: "",
    highlights: "",
    education: "",
    workExperience: [] as { title: string; company: string; startYear: string; endYear: string; description: string }[],
    educationHistory: [] as { degree: string; institution: string; fieldOfStudy: string; graduationYear: string }[],
    certifications: [] as { title: string; issuer: string; year: string; credentialUrl: string }[],
    email: user?.email || "",
    phone: "",
    whatsapp: "",
    linkedinUrl: "",
    meetingBaseUrl: "",
  });

  const load = useCallback(() => {
    apiFetch<{ profile: Record<string, unknown> | null }>("/consultants/me/dashboard")
      .then((d) => {
        const p = d.profile;
        if (!p) {
          setStatus("draft");
          return;
        }
        setStatus(String(p.status || "draft"));
        setSlug(String(p.slug || ""));
        setRejectionReason(String(p.rejectionReason || ""));
        setForm({
          name: String(p.name || user?.name || ""),
          headline: String(p.headline || ""),
          expertiseField: String(p.expertiseField || CONSULTANT_EXPERTISE_FIELDS[0]),
          currentRole: String(p.currentRole || ""),
          company: String(p.company || ""),
          hourlyFeeInr: Number(p.hourlyFeeInr || 1500),
          minHours: Number(p.minHours || 1),
          experienceYears: Number(p.experienceYears || 3),
          responseTime: String(p.responseTime || "Within 24 hrs"),
          city: String(p.city || ""),
          languages: Array.isArray(p.languages) ? p.languages.join(", ") : "English, Hindi",
          avatarUrl: String(p.avatarUrl || ""),
          websiteUrl: String(p.websiteUrl || ""),
          portfolioUrl: String(p.portfolioUrl || ""),
          skills: Array.isArray(p.skills) ? p.skills.join(", ") : "",
          consultationModes:
            Array.isArray(p.consultationModes) && p.consultationModes.length
              ? (p.consultationModes as string[])
              : ["Google Meet", "Zoom"],
          industriesServed: Array.isArray(p.industriesServed) ? (p.industriesServed as string[]) : [],
          bio: String(p.bio || ""),
          highlights: String(p.highlights || ""),
          education: String(p.education || ""),
          workExperience: Array.isArray(p.workExperience) ? (p.workExperience as typeof form.workExperience) : [],
          educationHistory: Array.isArray(p.educationHistory) ? (p.educationHistory as typeof form.educationHistory) : [],
          certifications: Array.isArray(p.certifications) ? (p.certifications as typeof form.certifications) : [],
          email: String(p.email || user?.email || ""),
          phone: String(p.phone || ""),
          whatsapp: String(p.whatsapp || ""),
          linkedinUrl: String(p.linkedinUrl || ""),
          meetingBaseUrl: String(p.meetingBaseUrl || ""),
        });
      })
      .catch(() => {});
  }, [user]);

  useEffect(() => {
    load();
  }, [load]);

  const toggleArr = (field: "consultationModes" | "industriesServed", val: string) => {
    setForm((f) => ({
      ...f,
      [field]: f[field].includes(val) ? f[field].filter((x) => x !== val) : [...f[field], val],
    }));
  };

  const save = async (submitForApproval: boolean) => {
    if (submitForApproval) setSubmitting(true);
    else setSaving(true);
    try {
      const res = await apiFetch<{ message: string; profile: { status: string; slug: string } }>("/consultants/me/profile", {
        method: "PUT",
        body: JSON.stringify({
          ...form,
          hourlyFeeInr: Number(form.hourlyFeeInr || 1000),
          minHours: Number(form.minHours || 1),
          experienceYears: Number(form.experienceYears || 0),
          skills: form.skills.split(",").map((s) => s.trim()).filter(Boolean),
          languages: form.languages.split(",").map((s) => s.trim()).filter(Boolean),
          submitForApproval,
        }),
      });
      setStatus(res.profile.status);
      setSlug(res.profile.slug);
      toast(res.message || (submitForApproval ? "Submitted for approval!" : "Draft saved!"), "success");
      load();
    } catch (err) {
      toast((err as ApiError).message || "Unable to save profile.", "error");
    } finally {
      setSaving(false);
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-4xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#0a2e24] dark:text-slate-50">
            My Consultant Profile &amp; Approval
          </h1>
          <p className="text-xs text-slate-500">
            Complete your details and submit for Admin review. Once approved, your listing goes live on the main Consultants panel.
          </p>
        </div>
        {status === "active" && slug && (
          <Link
            href={`/consultancy/${slug}`}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#c8d4b4] bg-[#eef1e8] px-3.5 text-xs font-semibold text-[#0a2e24] hover:bg-[#dce4c9]"
          >
            View Live Listing <ExternalLink size={13} />
          </Link>
        )}
      </div>

      {/* Live Approval Status Banner */}
      {status === "active" ? (
        <div className="flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-950 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
          <div>
            <p className="font-bold">Approved &amp; Live on the Main Consultants Panel</p>
            <p className="mt-0.5 opacity-90">
              Clients can discover your profile, book your published time slots, and pay securely.
            </p>
          </div>
        </div>
      ) : status === "pending" ? (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
          <Clock className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
          <div>
            <p className="font-bold">Pending Admin Approval — Under Review</p>
            <p className="mt-0.5 opacity-90">
              Your profile is hidden from the main directory until Admin reviews and approves all your details. You&apos;ll get an email &amp; notification as soon as it&apos;s approved.
            </p>
          </div>
        </div>
      ) : status === "rejected" ? (
        <div className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-xs text-red-950 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
          <div>
            <p className="font-bold">Changes Requested by Admin</p>
            <p className="mt-0.5">
              {rejectionReason || "Please review your details below, make the requested updates, and resubmit for approval."}
            </p>
          </div>
        </div>
      ) : (
        <div className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-white p-4 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#1d5744]" />
          <div>
            <p className="font-bold text-[#0a2e24] dark:text-white">Draft Profile — Not Yet Visible Publicly</p>
            <p className="mt-0.5">
              Fill out all 5 sections below and click <strong>Submit for Admin Approval</strong> when ready.
            </p>
          </div>
        </div>
      )}

      {/* Consultant Growth Plans Card */}
      <div className="ba-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-[#0a2e24] dark:text-white">
              Consultant Credit &amp; Growth Plans
            </h2>
            <p className="text-[11px] text-slate-500">
              Start free with 100 credits on signup. Upgrade anytime for more unlocks &amp; one-time chat outreach.
            </p>
          </div>
          <Link
            href="/consultancy-panel/credits"
            className="ba-btn-primary inline-flex h-8 items-center rounded-lg px-3.5 text-[11px] font-semibold"
          >
            View Plans &amp; Credits →
          </Link>
        </div>
        <div className="mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { name: "Free Join", price: "₹0", cr: "100 Credits", badge: "Free", note: "Included automatically on signup." },
            { name: "Practice Starter", price: "₹3,000", cr: "500 Credits", badge: "Starter", note: "One-time chat & contact unlocks." },
            { name: "Advisory Growth", price: "₹7,000", cr: "1,500 Credits", badge: "Popular", note: "High-value outreach credit pack.", featured: true },
            { name: "Partner Studio", price: "₹10,000", cr: "3,000 Credits", badge: "Best Value", note: "Maximum reach & advisor profit." },
          ].map((pl) => (
            <Link
              key={pl.name}
              href="/consultancy-panel/credits"
              className={`group relative flex h-full w-full min-w-0 flex-col justify-between overflow-hidden rounded-2xl border bg-white p-4 shadow-[0_2px_10px_-4px_rgba(10,46,36,0.08)] transition duration-200 hover:-translate-y-0.5 hover:border-[#1d5744]/50 hover:shadow-[0_12px_28px_-12px_rgba(10,46,36,0.18)] dark:bg-[#0e1f19] ${
                pl.featured ? "border-[#0a2e24]/60 ring-1 ring-[#0a2e24]/15 dark:border-emerald-500" : "border-slate-200/90 dark:border-slate-800"
              }`}
            >
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -right-12 -top-12 h-28 w-28 rounded-full bg-gradient-to-br from-[#f0f3ee] via-[#f5f7f3]/70 to-transparent dark:from-emerald-900/20 dark:via-transparent"
              />
              <div className="relative">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold tracking-tight text-[#0a2e24] dark:text-[#dce4c9]">PairWork</span>
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                      pl.featured
                        ? "border-amber-200 bg-amber-50 text-amber-800"
                        : pl.badge === "Best Value"
                          ? "border-[#cdebe5] bg-[#eaf8f5] text-[#0e6b5e]"
                          : "border-[#d6e8d2] bg-[#edf6ea] text-[#155a36]"
                    }`}
                  >
                    {pl.badge}
                  </span>
                </div>
                <p className="mt-2.5 text-sm font-bold text-slate-950 dark:text-white">{pl.name}</p>
                <p className="mt-0.5 text-xl font-extrabold text-[#0a2e24] tabular-nums dark:text-emerald-300">{pl.price}</p>
                <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-slate-500">{pl.note}</p>
                <div className="mt-2.5 flex flex-nowrap items-center gap-1.5 overflow-hidden">
                  <span className="shrink-0 rounded-full border border-[#cdebe5] bg-[#eaf8f5] px-2 py-0.5 text-[10px] font-semibold text-[#0e6b5e]">
                    {pl.cr}
                  </span>
                </div>
              </div>
              <div className="relative mt-3.5 border-t border-slate-100 pt-2.5 dark:border-slate-800">
                <span className="inline-flex h-8 w-full items-center justify-center rounded-xl bg-[#0a2e24] text-[11px] font-semibold text-white transition group-hover:bg-[#124536]">
                  View Plan →
                </span>
              </div>
            </Link>
          ))}
        </div>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          save(false);
        }}
        className="space-y-6"
      >
        {/* 1. Identity & Fee */}
        <div className="ba-card space-y-4 p-6">
          <h2 className="text-base font-bold text-[#0a2e24] dark:text-white">1. Identity, Expertise &amp; Hourly Fee</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="text-xs font-semibold">Full Name *<input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs dark:border-slate-700 dark:bg-slate-900" /></label>
            <label className="text-xs font-semibold">Primary Expertise Field *<select value={form.expertiseField} onChange={(e) => setForm({ ...form, expertiseField: e.target.value })} className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-900">{CONSULTANT_EXPERTISE_FIELDS.map((f) => <option key={f}>{f}</option>)}</select></label>
            <label className="text-xs font-semibold sm:col-span-2">Headline *<input required value={form.headline} onChange={(e) => setForm({ ...form, headline: e.target.value })} placeholder="e.g., Startup CA specializing in GST, Fundraising & CFO Advisory" className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs dark:border-slate-700 dark:bg-slate-900" /></label>
            <label className="text-xs font-semibold">Current Role<input value={form.currentRole} onChange={(e) => setForm({ ...form, currentRole: e.target.value })} className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs dark:border-slate-700 dark:bg-slate-900" /></label>
            <label className="text-xs font-semibold">Company / Firm<input value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs dark:border-slate-700 dark:bg-slate-900" /></label>
            <label className="text-xs font-semibold">Hourly Fee (₹ INR) *<input required type="number" min={100} value={form.hourlyFeeInr} onChange={(e) => setForm({ ...form, hourlyFeeInr: Number(e.target.value) })} className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs font-bold dark:border-slate-700 dark:bg-slate-900" /></label>
            <label className="text-xs font-semibold">Years of Experience<input type="number" min={0} max={60} value={form.experienceYears} onChange={(e) => setForm({ ...form, experienceYears: Number(e.target.value) })} className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs dark:border-slate-700 dark:bg-slate-900" /></label>
            <label className="text-xs font-semibold">Min Booking Hours<input type="number" min={1} max={10} value={form.minHours} onChange={(e) => setForm({ ...form, minHours: Number(e.target.value) })} className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs dark:border-slate-700 dark:bg-slate-900" /></label>
            <label className="text-xs font-semibold">Response Time<select value={form.responseTime} onChange={(e) => setForm({ ...form, responseTime: e.target.value })} className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-900">{RESPONSE_TIMES.map((r) => <option key={r}>{r}</option>)}</select></label>
            <label className="text-xs font-semibold">City / Location<input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs dark:border-slate-700 dark:bg-slate-900" /></label>
            <label className="text-xs font-semibold">Languages<input value={form.languages} onChange={(e) => setForm({ ...form, languages: e.target.value })} className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs dark:border-slate-700 dark:bg-slate-900" /></label>
            <label className="text-xs font-semibold">Photo URL<input value={form.avatarUrl} onChange={(e) => setForm({ ...form, avatarUrl: e.target.value })} placeholder="https://..." className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs dark:border-slate-700 dark:bg-slate-900" /></label>
            <label className="text-xs font-semibold">Website URL<input type="url" value={form.websiteUrl} onChange={(e) => setForm({ ...form, websiteUrl: e.target.value })} placeholder="https://yourwebsite.com" className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs dark:border-slate-700 dark:bg-slate-900" /></label>
            <label className="text-xs font-semibold">Portfolio URL<input type="url" value={form.portfolioUrl} onChange={(e) => setForm({ ...form, portfolioUrl: e.target.value })} placeholder="https://portfolio-or-deck-link..." className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs dark:border-slate-700 dark:bg-slate-900" /></label>
            <label className="text-xs font-semibold sm:col-span-2">Skills (comma separated)<input value={form.skills} onChange={(e) => setForm({ ...form, skills: e.target.value })} placeholder="Pitch Decks, Financial Modeling, GTM, Tax" className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs dark:border-slate-700 dark:bg-slate-900" /></label>
            <div className="sm:col-span-2">
              <p className="mb-1.5 text-xs font-semibold">Consultation Modes</p>
              <div className="flex flex-wrap gap-2">
                {CONSULTATION_MODES.map((m) => (
                  <button key={m} type="button" onClick={() => toggleArr("consultationModes", m)} className={`rounded-full border px-3 py-1 text-xs font-semibold ${form.consultationModes.includes(m) ? "border-[#0a2e24] bg-[#eef1e8] text-[#0a2e24]" : "border-slate-200 text-slate-600"}`}>
                    {form.consultationModes.includes(m) ? "✓ " : ""}{m}
                  </button>
                ))}
              </div>
            </div>
            <div className="sm:col-span-2">
              <p className="mb-1.5 text-xs font-semibold">Industries Served</p>
              <div className="flex flex-wrap gap-1.5">
                {INDUSTRIES.slice(0, 14).map((ind) => (
                  <button key={ind} type="button" onClick={() => toggleArr("industriesServed", ind)} className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold ${form.industriesServed.includes(ind) ? "border-[#1d5744] bg-[#eef1e8] text-[#0a2e24]" : "border-slate-200 text-slate-600"}`}>
                    {form.industriesServed.includes(ind) ? "✓ " : ""}{ind}
                  </button>
                ))}
              </div>
            </div>
            <label className="text-xs font-semibold sm:col-span-2">About / Bio<textarea rows={3} value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 p-3 text-xs dark:border-slate-700 dark:bg-slate-900" /></label>
            <label className="text-xs font-semibold sm:col-span-2">Key Achievements &amp; Highlights<textarea rows={2} value={form.highlights} onChange={(e) => setForm({ ...form, highlights: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 p-3 text-xs dark:border-slate-700 dark:bg-slate-900" /></label>
          </div>
        </div>

        {/* 2. Work Experience */}
        <div className="ba-card space-y-3 p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[#0a2e24] dark:text-white">2. Work Experience</h2>
            <button type="button" onClick={() => setForm((f) => ({ ...f, workExperience: [...f.workExperience, { title: "", company: "", startYear: "", endYear: "Present", description: "" }] }))} className="inline-flex items-center gap-1 rounded-lg border border-[#c8d4b4] bg-[#eef1e8] px-3 py-1.5 text-xs font-semibold text-[#0a2e24]">
              <Plus size={13} /> Add Role
            </button>
          </div>
          {form.workExperience.map((exp, idx) => (
            <div key={idx} className="relative grid gap-2 rounded-xl border border-slate-200 bg-[#faf8f4] p-3 sm:grid-cols-2 dark:border-slate-700 dark:bg-slate-900">
              <button type="button" onClick={() => setForm((f) => ({ ...f, workExperience: f.workExperience.filter((_, i) => i !== idx) }))} className="absolute right-2 top-2 text-red-500"><Trash2 size={13} /></button>
              <input value={exp.title} onChange={(e) => setForm((f) => ({ ...f, workExperience: f.workExperience.map((r, i) => (i === idx ? { ...r, title: e.target.value } : r)) }))} placeholder="Title / Role" className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs dark:bg-slate-950" />
              <input value={exp.company} onChange={(e) => setForm((f) => ({ ...f, workExperience: f.workExperience.map((r, i) => (i === idx ? { ...r, company: e.target.value } : r)) }))} placeholder="Company" className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs dark:bg-slate-950" />
              <input value={exp.startYear} onChange={(e) => setForm((f) => ({ ...f, workExperience: f.workExperience.map((r, i) => (i === idx ? { ...r, startYear: e.target.value } : r)) }))} placeholder="Start Year" className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs dark:bg-slate-950" />
              <input value={exp.endYear} onChange={(e) => setForm((f) => ({ ...f, workExperience: f.workExperience.map((r, i) => (i === idx ? { ...r, endYear: e.target.value } : r)) }))} placeholder="End Year / Present" className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs dark:bg-slate-950" />
            </div>
          ))}
        </div>

        {/* 3. Education */}
        <div className="ba-card space-y-3 p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[#0a2e24] dark:text-white">3. Education &amp; Qualifications</h2>
            <button type="button" onClick={() => setForm((f) => ({ ...f, educationHistory: [...f.educationHistory, { degree: "", institution: "", fieldOfStudy: "", graduationYear: "" }] }))} className="inline-flex items-center gap-1 rounded-lg border border-[#c8d4b4] bg-[#eef1e8] px-3 py-1.5 text-xs font-semibold text-[#0a2e24]">
              <Plus size={13} /> Add Degree
            </button>
          </div>
          <input value={form.education} onChange={(e) => setForm({ ...form, education: e.target.value })} placeholder="Summary (e.g., MBA, IIM Bangalore · CA)" className="h-9 w-full rounded-lg border border-slate-200 px-3 text-xs dark:bg-slate-900" />
          {form.educationHistory.map((ed, idx) => (
            <div key={idx} className="relative grid gap-2 rounded-xl border border-slate-200 bg-[#faf8f4] p-3 sm:grid-cols-2 dark:border-slate-700 dark:bg-slate-900">
              <button type="button" onClick={() => setForm((f) => ({ ...f, educationHistory: f.educationHistory.filter((_, i) => i !== idx) }))} className="absolute right-2 top-2 text-red-500"><Trash2 size={13} /></button>
              <input value={ed.degree} onChange={(e) => setForm((f) => ({ ...f, educationHistory: f.educationHistory.map((r, i) => (i === idx ? { ...r, degree: e.target.value } : r)) }))} placeholder="Degree" className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs dark:bg-slate-950" />
              <input value={ed.institution} onChange={(e) => setForm((f) => ({ ...f, educationHistory: f.educationHistory.map((r, i) => (i === idx ? { ...r, institution: e.target.value } : r)) }))} placeholder="University / Institute" className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs dark:bg-slate-950" />
              <input value={ed.fieldOfStudy} onChange={(e) => setForm((f) => ({ ...f, educationHistory: f.educationHistory.map((r, i) => (i === idx ? { ...r, fieldOfStudy: e.target.value } : r)) }))} placeholder="Field of Study" className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs dark:bg-slate-950" />
              <input value={ed.graduationYear} onChange={(e) => setForm((f) => ({ ...f, educationHistory: f.educationHistory.map((r, i) => (i === idx ? { ...r, graduationYear: e.target.value } : r)) }))} placeholder="Year" className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs dark:bg-slate-950" />
            </div>
          ))}
        </div>

        {/* 4. Certifications & Licenses */}
        <div className="ba-card space-y-3 p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[#0a2e24] dark:text-white">4. Certifications &amp; Licenses</h2>
            <button type="button" onClick={() => setForm((f) => ({ ...f, certifications: [...f.certifications, { title: "", issuer: "", year: "", credentialUrl: "" }] }))} className="inline-flex items-center gap-1 rounded-lg border border-[#c8d4b4] bg-[#eef1e8] px-3 py-1.5 text-xs font-semibold text-[#0a2e24]">
              <Plus size={13} /> Add Certificate
            </button>
          </div>
          {form.certifications.map((cert, idx) => (
            <div key={idx} className="relative grid gap-2 rounded-xl border border-slate-200 bg-[#faf8f4] p-3 sm:grid-cols-2 dark:border-slate-700 dark:bg-slate-900">
              <button type="button" onClick={() => setForm((f) => ({ ...f, certifications: f.certifications.filter((_, i) => i !== idx) }))} className="absolute right-2 top-2 text-red-500"><Trash2 size={13} /></button>
              <input value={cert.title} onChange={(e) => setForm((f) => ({ ...f, certifications: f.certifications.map((r, i) => (i === idx ? { ...r, title: e.target.value } : r)) }))} placeholder="Certificate / License Name" className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs dark:bg-slate-950" />
              <input value={cert.issuer} onChange={(e) => setForm((f) => ({ ...f, certifications: f.certifications.map((r, i) => (i === idx ? { ...r, issuer: e.target.value } : r)) }))} placeholder="Issuing Body (ICAI, Bar, AWS)" className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs dark:bg-slate-950" />
              <input value={cert.year} onChange={(e) => setForm((f) => ({ ...f, certifications: f.certifications.map((r, i) => (i === idx ? { ...r, year: e.target.value } : r)) }))} placeholder="Year" className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs dark:bg-slate-950" />
              <input value={cert.credentialUrl} onChange={(e) => setForm((f) => ({ ...f, certifications: f.certifications.map((r, i) => (i === idx ? { ...r, credentialUrl: e.target.value } : r)) }))} placeholder="Verification URL" className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs dark:bg-slate-950" />
            </div>
          ))}
        </div>

        {/* 5. Private Contact Details */}
        <div className="ba-card space-y-4 p-6">
          <div>
            <h2 className="text-base font-bold text-[#0a2e24] dark:text-white">5. Private Contact Details</h2>
            <p className="text-xs text-slate-500">Strictly masked server-side until a client pays to book a slot.</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="text-xs font-semibold">Email *<input type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs dark:bg-slate-900" /></label>
            <label className="text-xs font-semibold">Phone<input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs dark:bg-slate-900" /></label>
            <label className="text-xs font-semibold">WhatsApp<input value={form.whatsapp} onChange={(e) => setForm({ ...form, whatsapp: e.target.value })} className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs dark:bg-slate-900" /></label>
            <label className="text-xs font-semibold">LinkedIn URL<input value={form.linkedinUrl} onChange={(e) => setForm({ ...form, linkedinUrl: e.target.value })} className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs dark:bg-slate-900" /></label>
            <label className="text-xs font-semibold sm:col-span-2">Default Meeting URL (optional)<input value={form.meetingBaseUrl} onChange={(e) => setForm({ ...form, meetingBaseUrl: e.target.value })} className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs dark:bg-slate-900" /></label>
          </div>
        </div>

        {/* Save Draft + Submit for Approval */}
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={saving || submitting}
            className="h-11 rounded-xl border border-[#0a2e24] bg-white px-6 text-xs font-bold text-[#0a2e24] hover:bg-[#eef1e8] disabled:opacity-50 dark:border-emerald-500 dark:bg-transparent dark:text-emerald-300"
          >
            {saving ? "Saving..." : "Save Draft"}
          </button>
          <button
            type="button"
            disabled={saving || submitting}
            onClick={() => save(true)}
            className="ba-btn-primary inline-flex h-11 items-center gap-2 rounded-xl px-7 text-xs font-bold disabled:opacity-50"
          >
            <Send size={14} />
            {submitting
              ? "Submitting..."
              : status === "active"
                ? "Save & Keep Live"
                : status === "rejected"
                  ? "Resubmit for Admin Approval"
                  : "Submit for Admin Approval"}
          </button>
        </div>
      </form>
    </div>
  );
}

export default function ConsultantProfilePage() {
  return (
    <PanelAccessGate allowedRoles={["consultant", "admin"]} panelTitle="Consultant Profile">
      <PanelShell title="Consultant Panel" subtitle="Manage profile & approval" links={CONSULTANT_NAV}>
        <div className="space-y-6">
          <ProfileInner />
          <DeleteAccountCard sourcePanel="consultancy-panel" />
        </div>
      </PanelShell>
    </PanelAccessGate>
  );
}
