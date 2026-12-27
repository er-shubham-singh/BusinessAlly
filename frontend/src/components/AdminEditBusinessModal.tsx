"use client";

import React, { useEffect, useState } from "react";
import { Plus, Save, Trash2, X } from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";
import { useUI } from "@/lib/ui-context";
import { BusinessThumbnailField } from "@/components/BusinessThumbnailField";
import { TeamAndTagsFields, type TeamMemberInput } from "@/components/TeamAndTagsFields";

export interface ProductInput {
  name: string;
  priceInr: number;
  description: string;
}

export interface ServiceInput {
  name: string;
  description: string;
}

export interface EditableBusiness {
  _id: string;
  name: string;
  slug?: string;
  tagline?: string;
  shortDescription?: string;
  description?: string;
  industry: string;
  offeringType?: "Products" | "Services" | "Products & Services" | string;
  products?: ProductInput[];
  services?: ServiceInput[];
  problemStatement?: string;
  proposedSolution?: string;
  uniqueValueProposition?: string;
  businessModel?: string;
  targetMarket?: string;
  competitors?: string;
  lifecycleStage: string;
  cohort?: string;
  city?: string;
  country?: string;
  foundedYear?: number;
  teamSize?: string;
  workEmail?: string;
  website?: string;
  pitchDeckUrl?: string;
  videoUrl?: string;
  coverImage?: string;
  logoUrl?: string;
  gallery?: string[];
  founderName?: string;
  founderTitle?: string;
  founderLinkedin?: string;
  founderBio?: string;
  team?: { name?: string; role?: string; email?: string; linkedin?: string; bio?: string }[];
  tags?: string[];
  revenueInr?: number;
  valuationInr?: number;
  traction?: {
    monthlyRevenue?: string;
    activeUsers?: string;
    growthRateMoM?: string;
    payingCustomers?: string;
    keyMilestone?: string;
  };
  tractionHighlights?: string[];
  status: "draft" | "pending" | "approved" | "rejected" | string;
  isFeatured?: boolean;
  adminComment?: string;
  ownerId?: { _id?: string; name?: string; email?: string };
}

const INDUSTRIES = [
  "SaaS & Enterprise", "FinTech", "HealthTech", "EdTech", "E-Commerce & D2C",
  "AI & Machine Learning", "CleanTech & Climate", "AgriTech", "Logistics & Supply Chain",
  "PropTech & Real Estate", "DeepTech & Robotics", "Media & Creator Economy",
  "Food & Beverage", "Manufacturing & Industrial", "Cybersecurity", "Web3 & Blockchain",
  "Mobility & EV", "HRTech", "LegalTech", "Travel & Hospitality",
];

const LIFECYCLE_STAGES = [
  "Idea", "MVP", "Pre-Revenue", "Early Revenue", "Growth", "Profitable", "Scale-Up", "Mature",
];

const OFFERING_TYPES = ["Products", "Services", "Products & Services"];

const STATUS_OPTIONS = [
  { value: "approved", label: "Approved (Live)" },
  { value: "pending", label: "Pending Review" },
  { value: "draft", label: "Draft" },
  { value: "rejected", label: "Rejected" },
];

type TabKey = "basics" | "story" | "offerings" | "team" | "controls";

export function AdminEditBusinessModal({
  business,
  onClose,
  onSaved,
}: {
  business: EditableBusiness | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { toast } = useUI();
  const [tab, setTab] = useState<TabKey>("basics");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notifyOwner, setNotifyOwner] = useState(true);

  const [form, setForm] = useState({
    name: "",
    tagline: "",
    shortDescription: "",
    description: "",
    industry: INDUSTRIES[0],
    offeringType: "Products & Services",
    lifecycleStage: "Early Revenue",
    cohort: "BusinessAlly Innovation Alumni",
    city: "",
    country: "India",
    foundedYear: String(new Date().getFullYear()),
    teamSize: "2-10",
    founderName: "",
    founderTitle: "Founder & CEO",
    founderLinkedin: "",
    founderBio: "",
    workEmail: "",
    website: "",
    coverImage: "",
    pitchDeckUrl: "",
    videoUrl: "",
    logoUrl: "",
    galleryText: "",
    problemStatement: "",
    proposedSolution: "",
    uniqueValueProposition: "",
    businessModel: "",
    targetMarket: "",
    competitors: "",
    revenueInr: "0",
    valuationInr: "0",
    monthlyRevenue: "",
    activeUsers: "",
    growthRateMoM: "",
    payingCustomers: "",
    keyMilestone: "",
    status: "pending",
    isFeatured: false,
    adminComment: "",
    tractionText: "",
  });

  const [products, setProducts] = useState<ProductInput[]>([]);
  const [services, setServices] = useState<ServiceInput[]>([]);
  const [team, setTeam] = useState<TeamMemberInput[]>([]);
  const [tags, setTags] = useState<string[]>([]);

  useEffect(() => {
    if (!business?._id) return;
    setTab("basics");
    setNotifyOwner(true);

    const applyDoc = (doc: EditableBusiness) => {
      setForm({
        name: doc.name || "",
        tagline: doc.tagline || "",
        shortDescription: doc.shortDescription || "",
        description: doc.description || "",
        industry: doc.industry || INDUSTRIES[0],
        offeringType: doc.offeringType || "Products & Services",
        lifecycleStage: doc.lifecycleStage || "Early Revenue",
        cohort: doc.cohort || "BusinessAlly Innovation Alumni",
        city: doc.city || "",
        country: doc.country || "India",
        foundedYear: String(doc.foundedYear || new Date().getFullYear()),
        teamSize: doc.teamSize || "2-10",
        founderName: doc.founderName || "",
        founderTitle: doc.founderTitle || "Founder & CEO",
        founderLinkedin: doc.founderLinkedin || "",
        founderBio: doc.founderBio || "",
        workEmail: doc.workEmail || "",
        website: doc.website || "",
        coverImage: doc.coverImage || "",
        pitchDeckUrl: doc.pitchDeckUrl || "",
        videoUrl: doc.videoUrl || "",
        logoUrl: doc.logoUrl || "",
        galleryText: Array.isArray(doc.gallery) ? doc.gallery.join("\n") : "",
        problemStatement: doc.problemStatement || "",
        proposedSolution: doc.proposedSolution || "",
        uniqueValueProposition: doc.uniqueValueProposition || "",
        businessModel: doc.businessModel || "",
        targetMarket: doc.targetMarket || "",
        competitors: doc.competitors || "",
        revenueInr: String(doc.revenueInr ?? 0),
        valuationInr: String(doc.valuationInr ?? 0),
        monthlyRevenue: doc.traction?.monthlyRevenue || "",
        activeUsers: doc.traction?.activeUsers || "",
        growthRateMoM: doc.traction?.growthRateMoM || "",
        payingCustomers: doc.traction?.payingCustomers || "",
        keyMilestone: doc.traction?.keyMilestone || "",
        status: doc.status || "pending",
        isFeatured: Boolean(doc.isFeatured),
        adminComment: doc.adminComment || "",
        tractionText: Array.isArray(doc.tractionHighlights) ? doc.tractionHighlights.join("\n") : "",
      });
      setProducts(
        Array.isArray(doc.products)
          ? doc.products.map((p) => ({ name: p.name || "", priceInr: Number(p.priceInr || 0), description: p.description || "" }))
          : []
      );
      setServices(
        Array.isArray(doc.services)
          ? doc.services.map((s) => ({ name: s.name || "", description: s.description || "" }))
          : []
      );
      setTeam(
        Array.isArray(doc.team)
          ? doc.team.map((m) => ({
              name: m.name || "",
              role: m.role || "",
              email: m.email || "",
              linkedin: m.linkedin || "",
              bio: m.bio || "",
            }))
          : []
      );
      setTags(Array.isArray(doc.tags) ? doc.tags : []);
    };

    applyDoc(business);
    setLoading(true);
    apiFetch<{ business: EditableBusiness }>(`/admin/businesses/${business._id}`)
      .then((d) => {
        if (d?.business) applyDoc(d.business);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [business]);

  useEffect(() => {
    if (!business) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [business, onClose]);

  if (!business) return null;

  const setField = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.industry.trim()) {
      toast("Business name and industry are required.", "error");
      return;
    }
    setSaving(true);
    try {
      await apiFetch(`/admin/businesses/${business._id}`, {
        method: "PUT",
        body: JSON.stringify({
          name: form.name.trim(),
          tagline: form.tagline.trim(),
          shortDescription: form.shortDescription.trim().slice(0, 280),
          description: form.description.trim(),
          industry: form.industry,
          offeringType: form.offeringType,
          lifecycleStage: form.lifecycleStage,
          cohort: form.cohort.trim(),
          city: form.city.trim(),
          country: form.country.trim() || "India",
          foundedYear: Number(form.foundedYear) || new Date().getFullYear(),
          teamSize: form.teamSize.trim(),
          founderName: form.founderName.trim(),
          founderTitle: form.founderTitle.trim(),
          founderLinkedin: form.founderLinkedin.trim(),
          founderBio: form.founderBio.trim(),
          workEmail: form.workEmail.trim(),
          website: form.website.trim(),
          coverImage: form.coverImage.trim(),
          pitchDeckUrl: form.pitchDeckUrl.trim(),
          videoUrl: form.videoUrl.trim(),
          logoUrl: form.logoUrl.trim(),
          gallery: form.galleryText.split("\n").map((g) => g.trim()).filter(Boolean),
          problemStatement: form.problemStatement.trim(),
          proposedSolution: form.proposedSolution.trim(),
          uniqueValueProposition: form.uniqueValueProposition.trim(),
          businessModel: form.businessModel.trim(),
          targetMarket: form.targetMarket.trim(),
          competitors: form.competitors.trim(),
          revenueInr: Math.max(0, Number(form.revenueInr) || 0),
          valuationInr: Math.max(0, Number(form.valuationInr) || 0),
          traction: {
            monthlyRevenue: form.monthlyRevenue.trim(),
            activeUsers: form.activeUsers.trim(),
            growthRateMoM: form.growthRateMoM.trim(),
            payingCustomers: form.payingCustomers.trim(),
            keyMilestone: form.keyMilestone.trim(),
          },
          status: form.status,
          isFeatured: form.isFeatured,
          adminComment: form.adminComment.trim(),
          products: products.filter((p) => p.name.trim()),
          services: services.filter((s) => s.name.trim()),
          team: team.filter((m) => m.name.trim() && m.role.trim()),
          tags,
          tractionHighlights: form.tractionText.split("\n").map((t) => t.trim()).filter(Boolean),
          notifyOwner,
        }),
      });
      toast("Business details updated!", "success");
      onSaved();
      onClose();
    } catch (err) {
      toast((err as ApiError).message || "Failed to update business.", "error");
    } finally {
      setSaving(false);
    }
  };

  const inputCls =
    "h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 outline-none focus:border-[#1d5744] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100";
  const areaCls =
    "w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-[#1d5744] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100";
  const labelCls = "mb-1 block text-[11px] font-semibold text-slate-700 dark:text-slate-300";

  return (
    <div
      className="fixed inset-0 z-[130] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <form
        onSubmit={handleSave}
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[90dvh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-[#0f172a]"
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div className="min-w-0">
            <h2 className="truncate text-base font-bold text-[#0a2e24] dark:text-slate-50">
              Edit Business — {business.name}
            </h2>
            <p className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-slate-400">
              Listed by {business.ownerId?.name || "Owner"}
              {business.ownerId?.email ? ` (${business.ownerId.email})` : ""} · Updates apply immediately
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
          >
            <X size={15} />
          </button>
        </div>

        {/* Section tabs */}
        <div className="flex gap-1 overflow-x-auto border-b border-slate-200 bg-[#faf8f4] px-5 py-2 dark:border-slate-800 dark:bg-slate-900/60">
          {(
            [
              ["basics", "Basic Info"],
              ["story", "Story & Media"],
              ["offerings", `Offerings (${products.length + services.length})`],
              ["team", `Team & Tags (${team.length})`],
              ["controls", "Metrics & Status"],
            ] as [TabKey, string][]
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`shrink-0 rounded-lg px-3 py-1.5 text-[11px] font-semibold transition ${
                tab === key
                  ? "bg-[#0a2e24] text-[#dce4c9]"
                  : "text-slate-600 hover:bg-[#eef1e8] hover:text-[#0a2e24] dark:text-slate-300 dark:hover:bg-slate-800"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
          {loading ? (
            <p className="py-10 text-center text-xs text-slate-500">Loading latest business details...</p>
          ) : tab === "basics" ? (
            <div className="space-y-4">
              <BusinessThumbnailField value={form.coverImage} onChange={(v) => setField("coverImage", v)} />
              <div className="grid gap-3.5 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className={labelCls}>Business Name *</label>
                  <input value={form.name} onChange={(e) => setField("name", e.target.value)} className={inputCls} required />
                </div>
                <div className="sm:col-span-2">
                  <label className={labelCls}>Tagline</label>
                  <input value={form.tagline} onChange={(e) => setField("tagline", e.target.value)} className={inputCls} />
                </div>
                <div className="sm:col-span-2">
                  <label className={labelCls}>Short Summary ({form.shortDescription.length}/280)</label>
                  <textarea value={form.shortDescription} maxLength={280} onChange={(e) => setField("shortDescription", e.target.value)} rows={2} className={areaCls} />
                </div>
                <div>
                  <label className={labelCls}>Industry *</label>
                  <select value={form.industry} onChange={(e) => setField("industry", e.target.value)} className={inputCls}>
                    {INDUSTRIES.map((ind) => <option key={ind} value={ind}>{ind}</option>)}
                    {!INDUSTRIES.includes(form.industry) && <option value={form.industry}>{form.industry}</option>}
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Offering Type</label>
                  <select value={form.offeringType} onChange={(e) => setField("offeringType", e.target.value)} className={inputCls}>
                    {OFFERING_TYPES.map((o) => <option key={o} value={o}>{o}</option>)}
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Lifecycle Stage</label>
                  <select value={form.lifecycleStage} onChange={(e) => setField("lifecycleStage", e.target.value)} className={inputCls}>
                    {LIFECYCLE_STAGES.map((st) => <option key={st} value={st}>{st}</option>)}
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Work Email</label>
                  <input type="email" value={form.workEmail} onChange={(e) => setField("workEmail", e.target.value)} className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>Website URL</label>
                  <input value={form.website} onChange={(e) => setField("website", e.target.value)} className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>Cohort / Network</label>
                  <input value={form.cohort} onChange={(e) => setField("cohort", e.target.value)} className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>City</label>
                  <input value={form.city} onChange={(e) => setField("city", e.target.value)} className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>Country</label>
                  <input value={form.country} onChange={(e) => setField("country", e.target.value)} className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>Founded Year</label>
                  <input type="number" value={form.foundedYear} onChange={(e) => setField("foundedYear", e.target.value)} className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>Team Size</label>
                  <input value={form.teamSize} onChange={(e) => setField("teamSize", e.target.value)} className={inputCls} />
                </div>
              </div>
            </div>
          ) : tab === "story" ? (
            <div className="grid gap-3.5 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className={labelCls}>Full Description</label>
                <textarea value={form.description} onChange={(e) => setField("description", e.target.value)} rows={3} className={areaCls} />
              </div>
              <div>
                <label className={labelCls}>Problem Statement</label>
                <textarea value={form.problemStatement} onChange={(e) => setField("problemStatement", e.target.value)} rows={3} className={areaCls} />
              </div>
              <div>
                <label className={labelCls}>Proposed Solution</label>
                <textarea value={form.proposedSolution} onChange={(e) => setField("proposedSolution", e.target.value)} rows={3} className={areaCls} />
              </div>
              <div>
                <label className={labelCls}>Unique Value Proposition</label>
                <input value={form.uniqueValueProposition} onChange={(e) => setField("uniqueValueProposition", e.target.value)} className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>Business / Revenue Model</label>
                <input value={form.businessModel} onChange={(e) => setField("businessModel", e.target.value)} className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>Target Market</label>
                <input value={form.targetMarket} onChange={(e) => setField("targetMarket", e.target.value)} className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>Competitors</label>
                <input value={form.competitors} onChange={(e) => setField("competitors", e.target.value)} className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>Brochure / Deck URL</label>
                <input value={form.pitchDeckUrl} onChange={(e) => setField("pitchDeckUrl", e.target.value)} className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>Intro / Demo Video URL</label>
                <input value={form.videoUrl} onChange={(e) => setField("videoUrl", e.target.value)} className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>Logo URL</label>
                <input value={form.logoUrl} onChange={(e) => setField("logoUrl", e.target.value)} className={inputCls} />
              </div>
              <div className="sm:col-span-2">
                <label className={labelCls}>Gallery Image URLs (one per line)</label>
                <textarea value={form.galleryText} onChange={(e) => setField("galleryText", e.target.value)} rows={2} className={areaCls} />
              </div>
            </div>
          ) : tab === "offerings" ? (
            <div className="space-y-5">
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <p className="text-xs font-bold text-[#0a2e24] dark:text-slate-100">Products ({products.length})</p>
                  <button
                    type="button"
                    onClick={() => setProducts((p) => [...p, { name: "", priceInr: 0, description: "" }])}
                    className="inline-flex h-7 items-center gap-1 rounded-lg border border-[#1d5744]/30 bg-[#eef1e8] px-2.5 text-[11px] font-semibold text-[#0a2e24]"
                  >
                    <Plus size={12} /> Add Product
                  </button>
                </div>
                {products.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-slate-200 p-3 text-center text-[11px] text-slate-500">No products listed yet.</p>
                ) : (
                  <div className="space-y-2">
                    {products.map((prod, idx) => (
                      <div key={idx} className="rounded-xl border border-slate-200 bg-[#faf8f4] p-3 dark:border-slate-700 dark:bg-slate-900">
                        <div className="grid gap-2 sm:grid-cols-[1fr_120px_auto]">
                          <input value={prod.name} onChange={(e) => setProducts((l) => l.map((it, i) => (i === idx ? { ...it, name: e.target.value } : it)))} placeholder="Product name" className={inputCls} />
                          <input type="number" min={0} value={prod.priceInr} onChange={(e) => setProducts((l) => l.map((it, i) => (i === idx ? { ...it, priceInr: Number(e.target.value || 0) } : it)))} placeholder="Price ₹" className={inputCls} />
                          <button type="button" onClick={() => setProducts((l) => l.filter((_, i) => i !== idx))} className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-rose-200 bg-rose-50 text-rose-600"><Trash2 size={13} /></button>
                        </div>
                        <input value={prod.description} onChange={(e) => setProducts((l) => l.map((it, i) => (i === idx ? { ...it, description: e.target.value } : it)))} placeholder="Brief description" className={`mt-2 ${inputCls}`} />
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <div className="mb-2 flex items-center justify-between">
                  <p className="text-xs font-bold text-[#0a2e24] dark:text-slate-100">Services ({services.length})</p>
                  <button
                    type="button"
                    onClick={() => setServices((s) => [...s, { name: "", description: "" }])}
                    className="inline-flex h-7 items-center gap-1 rounded-lg border border-[#1d5744]/30 bg-[#eef1e8] px-2.5 text-[11px] font-semibold text-[#0a2e24]"
                  >
                    <Plus size={12} /> Add Service
                  </button>
                </div>
                {services.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-slate-200 p-3 text-center text-[11px] text-slate-500">No services listed yet.</p>
                ) : (
                  <div className="space-y-2">
                    {services.map((srv, idx) => (
                      <div key={idx} className="rounded-xl border border-slate-200 bg-[#faf8f4] p-3 dark:border-slate-700 dark:bg-slate-900">
                        <div className="flex gap-2">
                          <input value={srv.name} onChange={(e) => setServices((l) => l.map((it, i) => (i === idx ? { ...it, name: e.target.value } : it)))} placeholder="Service name" className={inputCls} />
                          <button type="button" onClick={() => setServices((l) => l.filter((_, i) => i !== idx))} className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-rose-200 bg-rose-50 text-rose-600"><Trash2 size={13} /></button>
                        </div>
                        <input value={srv.description} onChange={(e) => setServices((l) => l.map((it, i) => (i === idx ? { ...it, description: e.target.value } : it)))} placeholder="Brief description" className={`mt-2 ${inputCls}`} />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : tab === "team" ? (
            <div className="space-y-4">
              <div className="grid gap-3.5 sm:grid-cols-2">
                <div>
                  <label className={labelCls}>Founder / Lead Name</label>
                  <input value={form.founderName} onChange={(e) => setField("founderName", e.target.value)} className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>Founder Title</label>
                  <input value={form.founderTitle} onChange={(e) => setField("founderTitle", e.target.value)} className={inputCls} />
                </div>
                <div className="sm:col-span-2">
                  <label className={labelCls}>Founder LinkedIn URL</label>
                  <input value={form.founderLinkedin} onChange={(e) => setField("founderLinkedin", e.target.value)} className={inputCls} />
                </div>
                <div className="sm:col-span-2">
                  <label className={labelCls}>Founder Bio</label>
                  <textarea value={form.founderBio} onChange={(e) => setField("founderBio", e.target.value)} rows={2} className={areaCls} />
                </div>
              </div>
              <TeamAndTagsFields team={team} onTeamChange={setTeam} tags={tags} onTagsChange={setTags} />
            </div>
          ) : (
            <div className="space-y-4">
              <div className="grid gap-3.5 sm:grid-cols-2">
                <div>
                  <label className={labelCls}>Annual Revenue (₹ INR)</label>
                  <input type="number" min={0} value={form.revenueInr} onChange={(e) => setField("revenueInr", e.target.value)} className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>Estimated Valuation (₹ INR)</label>
                  <input type="number" min={0} value={form.valuationInr} onChange={(e) => setField("valuationInr", e.target.value)} className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>Monthly Revenue</label>
                  <input value={form.monthlyRevenue} onChange={(e) => setField("monthlyRevenue", e.target.value)} className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>Active Users / Reach</label>
                  <input value={form.activeUsers} onChange={(e) => setField("activeUsers", e.target.value)} className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>Paying Customers</label>
                  <input value={form.payingCustomers} onChange={(e) => setField("payingCustomers", e.target.value)} className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>Growth Rate (MoM)</label>
                  <input value={form.growthRateMoM} onChange={(e) => setField("growthRateMoM", e.target.value)} className={inputCls} />
                </div>
                <div className="sm:col-span-2">
                  <label className={labelCls}>Key Milestone</label>
                  <input value={form.keyMilestone} onChange={(e) => setField("keyMilestone", e.target.value)} className={inputCls} />
                </div>
                <div className="sm:col-span-2">
                  <label className={labelCls}>Highlights (one per line)</label>
                  <textarea value={form.tractionText} onChange={(e) => setField("tractionText", e.target.value)} rows={2} className={areaCls} />
                </div>
                <div>
                  <label className={labelCls}>Listing Status</label>
                  <select value={form.status} onChange={(e) => setField("status", e.target.value)} className={inputCls}>
                    {STATUS_OPTIONS.map((opt) => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
                  </select>
                </div>
                <div className="flex items-end pb-1">
                  <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
                    <input type="checkbox" checked={form.isFeatured} onChange={(e) => setField("isFeatured", e.target.checked)} className="h-4 w-4 rounded border-slate-300 text-[#0a2e24]" />
                    Feature on homepage
                  </label>
                </div>
              </div>
              <div>
                <label className={labelCls}>Admin Note / Comment</label>
                <textarea value={form.adminComment} onChange={(e) => setField("adminComment", e.target.value)} rows={2} className={areaCls} />
              </div>
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[#c8d4b4] bg-[#eef1e8]/70 px-3 py-2 text-xs font-medium text-[#0a2e24]">
                <input type="checkbox" checked={notifyOwner} onChange={(e) => setNotifyOwner(e.target.checked)} className="h-4 w-4 rounded border-slate-300 text-[#0a2e24]" />
                Notify business owner by email &amp; in-app alert
              </label>
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-slate-200 bg-[#faf8f4] px-5 py-3 dark:border-slate-800 dark:bg-slate-900/60">
          <button type="button" onClick={onClose} className="h-9 rounded-lg border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
            Cancel
          </button>
          <button type="submit" disabled={saving || loading} className="vuronix-gradient-btn inline-flex h-9 items-center gap-1.5 rounded-lg px-4 text-xs font-semibold text-white disabled:opacity-60">
            <Save size={13} /> {saving ? "Saving..." : "Save Changes"}
          </button>
        </div>
      </form>
    </div>
  );
}
