"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  Lock,
  Plus,
  Rocket,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";
import { INDUSTRIES, LIFECYCLE_STAGES } from "@/lib/constants";
import { validateCompanyEmail } from "@/lib/validateCompanyEmail";
import { apiFetch, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { useUI } from "@/lib/ui-context";
import { BrandLoader } from "@/components/SharedBits";
import { BusinessThumbnailField } from "@/components/BusinessThumbnailField";
import { TeamAndTagsFields, type TeamMemberInput } from "@/components/TeamAndTagsFields";
import { BusinessListingPaymentModal } from "@/components/BusinessListingPaymentModal";
import { AdminReviewCommentBox } from "@/components/AdminReviewCommentBox";
import { BusinessChangesDiff, type FieldChange } from "@/components/BusinessChangesDiff";
import { FirebaseAuthButton } from "@/components/FirebaseAuthButton";

interface ProductRow {
  name: string;
  priceInr: string;
  description: string;
}

interface ServiceRow {
  name: string;
  description: string;
}

interface LoadedBusiness {
  _id: string;
  name: string;
  slug: string;
  tagline?: string;
  shortDescription?: string;
  description?: string;
  industry: string;
  offeringType?: string;
  products?: { name: string; priceInr?: number; description?: string }[];
  services?: { name: string; description?: string }[];
  problemStatement?: string;
  proposedSolution?: string;
  uniqueValueProposition?: string;
  businessModel?: string;
  targetMarket?: string;
  competitors?: string;
  lifecycleStage?: string;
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
  founderBio?: string;
  founderLinkedin?: string;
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
  status?: string;
  reviewStatus?: string;
  hasPendingEdit?: boolean;
  changedFields?: FieldChange[];
  pendingChanges?: Record<string, unknown> | null;
  submittedForReviewAt?: string;
  adminComment?: string;
  flaggedFields?: string[];
}

const STAGE_DESCRIPTIONS: Record<string, string> = {
  Idea: "Concept & validation",
  MVP: "Prototype built",
  "Pre-Revenue": "Early pilots running",
  "Early Revenue": "First paying clients",
  Growth: "Scaling acquisition",
  Profitable: "Unit-economics positive",
  "Scale-Up": "Multi-city / regional",
  Mature: "Established market leader",
};

function SubmitStartupInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const editId = searchParams.get("edit") || "";
  const { user, loading, refreshUser } = useAuth();
  const { toast, refreshCounts } = useUI();

  const [loadingBiz, setLoadingBiz] = useState(false);
  const [editingBiz, setEditingBiz] = useState<LoadedBusiness | null>(null);

  const [form, setForm] = useState({
    name: "",
    tagline: "",
    shortDescription: "",
    description: "",
    industry: INDUSTRIES[0],
    offeringType: "Products & Services",
    lifecycleStage: "Early Revenue",
    city: "Bengaluru",
    country: "India",
    foundedYear: String(new Date().getFullYear()),
    teamSize: "2-10",
    workEmail: "",
    website: "",
    logoUrl: "",
    pitchDeckUrl: "",
    videoUrl: "",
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
    highlightsText: "",
    founderName: "",
    founderTitle: "Founder & CEO",
    founderLinkedin: "",
    founderBio: "",
  });

  const [coverImage, setCoverImage] = useState("");
  const [products, setProducts] = useState<ProductRow[]>([{ name: "", priceInr: "", description: "" }]);
  const [services, setServices] = useState<ServiceRow[]>([{ name: "", description: "" }]);
  const [team, setTeam] = useState<TeamMemberInput[]>([]);
  const [tags, setTags] = useState<string[]>([]);
  const [submitMode, setSubmitMode] = useState<"pending" | "draft" | "approved">("pending");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [couponCode, setCouponCode] = useState("");
  const [payBusiness, setPayBusiness] = useState<{ _id: string; name: string } | null>(null);
  const [listingFeeInr, setListingFeeInr] = useState(3000);
  const [deciding, setDeciding] = useState(false);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState("");

  useEffect(() => {
    if (!user) return;
    if (!editId) {
      setForm((prev) => ({
        ...prev,
        workEmail: prev.workEmail || user.email || "",
        founderName: prev.founderName || user.name || "",
      }));
      if (user.role === "admin") setSubmitMode("approved");
      return;
    }

    setLoadingBiz(true);
    apiFetch<{ business: LoadedBusiness }>(`/businesses/mine/${editId}`)
      .then((d) => {
        const b = d.business;
        setEditingBiz(b);
        setCoverImage(b.coverImage || "");
        setForm({
          name: b.name || "",
          tagline: b.tagline || "",
          shortDescription: b.shortDescription || "",
          description: b.description || "",
          industry: b.industry || INDUSTRIES[0],
          offeringType: b.offeringType || "Products & Services",
          lifecycleStage: b.lifecycleStage || "Early Revenue",
          city: b.city || "Bengaluru",
          country: b.country || "India",
          foundedYear: String(b.foundedYear || new Date().getFullYear()),
          teamSize: b.teamSize || "2-10",
          workEmail: b.workEmail || "",
          website: b.website || "",
          logoUrl: b.logoUrl || "",
          pitchDeckUrl: b.pitchDeckUrl || "",
          videoUrl: b.videoUrl || "",
          galleryText: Array.isArray(b.gallery) ? b.gallery.join("\n") : "",
          problemStatement: b.problemStatement || "",
          proposedSolution: b.proposedSolution || "",
          uniqueValueProposition: b.uniqueValueProposition || "",
          businessModel: b.businessModel || "",
          targetMarket: b.targetMarket || "",
          competitors: b.competitors || "",
          revenueInr: String(b.revenueInr ?? 0),
          valuationInr: String(b.valuationInr ?? 0),
          monthlyRevenue: b.traction?.monthlyRevenue || "",
          activeUsers: b.traction?.activeUsers || "",
          growthRateMoM: b.traction?.growthRateMoM || "",
          payingCustomers: b.traction?.payingCustomers || "",
          keyMilestone: b.traction?.keyMilestone || "",
          highlightsText: Array.isArray(b.tractionHighlights) ? b.tractionHighlights.join("\n") : "",
          founderName: b.founderName || user.name || "",
          founderTitle: b.founderTitle || "Founder & CEO",
          founderLinkedin: b.founderLinkedin || "",
          founderBio: b.founderBio || "",
        });
        setProducts(
          Array.isArray(b.products) && b.products.length > 0
            ? b.products.map((p) => ({
                name: p.name || "",
                priceInr: String(p.priceInr || ""),
                description: p.description || "",
              }))
            : [{ name: "", priceInr: "", description: "" }]
        );
        setServices(
          Array.isArray(b.services) && b.services.length > 0
            ? b.services.map((s) => ({ name: s.name || "", description: s.description || "" }))
            : [{ name: "", description: "" }]
        );
        setTeam(
          Array.isArray(b.team)
            ? b.team.map((m) => ({
                name: m.name || "",
                role: m.role || "",
                email: m.email || "",
                linkedin: m.linkedin || "",
                bio: m.bio || "",
              }))
            : []
        );
        setTags(Array.isArray(b.tags) ? b.tags : []);
        setSubmitMode(
          user.role === "admin"
            ? (b.status as "approved" | "pending" | "draft") || "approved"
            : b.status === "draft"
              ? "draft"
              : "pending"
        );
      })
      .catch((err) => setError((err as ApiError).message || "Unable to load business listing."))
      .finally(() => setLoadingBiz(false));
  }, [user, editId]);

  const setField = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setFieldErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  if (loading || loadingBiz) {
    return <BrandLoader label={loadingBiz ? "Loading business details..." : "Checking your account..."} />;
  }

  if (!user) {
    const nextUrl = editId ? `/submit-startup?edit=${encodeURIComponent(editId)}` : "/submit-startup";
    return (
      <main className="mx-auto max-w-lg px-4 py-16">
        <div className="rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-lg">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-[#dce4c9] bg-[#e9eee0] text-[#0a2e24]">
            <Lock size={24} />
          </span>
          <h1 className="mt-5 text-2xl font-semibold text-slate-950">Sign in to List Your Business</h1>
          <p className="mt-2 text-sm leading-6 text-slate-600">
            Log in with Google (Firebase) or your Business account to publish your company profile, products &amp; services catalog, leadership team, and media.
          </p>
          <FirebaseAuthButton
            label="Continue with Google"
            role="business"
            nextPath={nextUrl}
            className="mt-5 text-left"
          />
          <div className="my-4 flex items-center gap-3 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            <span className="h-px flex-1 bg-slate-200" />
            <span>Or email</span>
            <span className="h-px flex-1 bg-slate-200" />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Link
              href={`/login?mode=business&next=${encodeURIComponent(nextUrl)}`}
              className="vuronix-gradient-btn inline-flex h-11 items-center justify-center rounded-xl px-5 text-sm font-semibold text-white"
            >
              Log in with Email →
            </Link>
            <Link
              href={`/register?mode=business&next=${encodeURIComponent(nextUrl)}`}
              className="inline-flex h-11 items-center justify-center rounded-xl border border-slate-300 bg-white px-5 text-sm font-semibold text-slate-800 hover:bg-slate-50"
            >
              Create Account
            </Link>
          </div>
        </div>
      </main>
    );
  }

  const emailCheck =
    form.workEmail.includes("@") && user.role !== "admin" && submitMode !== "draft"
      ? validateCompanyEmail(form.workEmail)
      : { valid: true };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    const nextErrs: Record<string, string> = {};

    if (!form.name.trim()) nextErrs.name = "Please enter your Business Name.";
    if (!form.city.trim()) nextErrs.city = "Please enter your City / Location.";
    if (!form.founderName.trim()) nextErrs.founderName = "Please enter the Founder / Lead Name.";

    if (user.role !== "admin" && submitMode !== "draft") {
      const check = validateCompanyEmail(form.workEmail);
      if (!check.valid) nextErrs.workEmail = check.reason || "Official company domain email is required.";
    }

    if (form.website.trim()) {
      const normalized = /^https?:\/\//i.test(form.website.trim()) ? form.website.trim() : `https://${form.website.trim()}`;
      try {
        new URL(normalized);
      } catch {
        nextErrs.website = "Enter a valid URL (e.g., https://yourbusiness.com).";
      }
    }

    const badTeamIdx = team.findIndex((m) => (m.name.trim() && !m.role.trim()) || (!m.name.trim() && m.role.trim()));
    if (badTeamIdx !== -1) {
      nextErrs.team = `Team member #${badTeamIdx + 1} needs both a role and full name (or remove that row).`;
    }

    if (Object.keys(nextErrs).length > 0) {
      setFieldErrors(nextErrs);
      const firstKey = Object.keys(nextErrs)[0];
      const el = document.querySelector(`[data-field="${firstKey}"]`);
      if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }

    setFieldErrors({});
    setSubmitting(true);

    const payload = {
      name: form.name.trim(),
      tagline: form.tagline.trim(),
      shortDescription: form.shortDescription.trim().slice(0, 280),
      description: form.description.trim(),
      industry: form.industry,
      offeringType: form.offeringType,
      lifecycleStage: form.lifecycleStage,
      city: form.city.trim(),
      country: form.country.trim() || "India",
      foundedYear: Number(form.foundedYear) || new Date().getFullYear(),
      teamSize: form.teamSize.trim(),
      workEmail: form.workEmail.trim().toLowerCase(),
      website: form.website.trim(),
      coverImage: coverImage.trim(),
      logoUrl: form.logoUrl.trim(),
      pitchDeckUrl: form.pitchDeckUrl.trim(),
      videoUrl: form.videoUrl.trim(),
      gallery: form.galleryText
        .split("\n")
        .map((g) => g.trim())
        .filter(Boolean),
      problemStatement: form.problemStatement.trim(),
      proposedSolution: form.proposedSolution.trim(),
      uniqueValueProposition: form.uniqueValueProposition.trim(),
      businessModel: form.businessModel.trim(),
      targetMarket: form.targetMarket.trim(),
      competitors: form.competitors.trim(),
      products: products
        .filter((p) => p.name.trim())
        .map((p) => ({ name: p.name.trim(), priceInr: Math.max(0, Number(p.priceInr) || 0), description: p.description.trim() })),
      services: services
        .filter((s) => s.name.trim())
        .map((s) => ({ name: s.name.trim(), description: s.description.trim() })),
      revenueInr: Math.max(0, Number(form.revenueInr) || 0),
      valuationInr: Math.max(0, Number(form.valuationInr) || 0),
      traction: {
        monthlyRevenue: form.monthlyRevenue.trim(),
        activeUsers: form.activeUsers.trim(),
        growthRateMoM: form.growthRateMoM.trim(),
        payingCustomers: form.payingCustomers.trim(),
        keyMilestone: form.keyMilestone.trim(),
      },
      tractionHighlights: form.highlightsText
        .split("\n")
        .map((h) => h.trim())
        .filter(Boolean),
      founderName: form.founderName.trim(),
      founderTitle: form.founderTitle.trim() || "Founder & CEO",
      founderLinkedin: form.founderLinkedin.trim(),
      founderBio: form.founderBio.trim(),
      team: team.filter((m) => m.name.trim() && m.role.trim()),
      tags,
      status: submitMode,
      couponCode: couponCode.trim().toUpperCase(),
    };

    try {
      const url = editingBiz ? `/businesses/${editingBiz._id}` : "/businesses";
      const method = editingBiz ? "PUT" : "POST";
      const res = await apiFetch<{
        message?: string;
        requiresPayment?: boolean;
        listingFeeInr?: number;
        business?: { _id: string; name: string };
      }>(url, {
        method,
        body: JSON.stringify(payload),
      });
      await refreshUser();
      refreshCounts();

      if (res?.requiresPayment && res?.business) {
        setListingFeeInr(res.listingFeeInr || 3000);
        setPayBusiness({ _id: res.business._id, name: res.business.name });
        toast("Listing saved! Apply FREE100 or pay via Razorpay to send for Admin Approval.", "info");
        return;
      }

      toast(
        res?.message ||
          (editingBiz
            ? user.role === "admin"
              ? "Business listing updated live!"
              : "Updates submitted for admin approval!"
            : submitMode === "draft"
              ? "Saved as private draft!"
              : "Business submitted for admin verification!"),
        "success"
      );
      router.push(user.role === "admin" ? "/admin/businesses" : "/business-panel");
    } catch (err) {
      setError((err as ApiError).message || "Unable to save business listing.");
    } finally {
      setSubmitting(false);
    }
  };

  const inputCls =
    "mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-normal outline-none focus:border-[#1d5744] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100";
  const areaCls =
    "mt-1.5 w-full rounded-xl border border-slate-200 bg-white p-3 text-sm font-normal outline-none focus:border-[#1d5744] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100";
  const labelCls = "block text-sm font-medium text-slate-800 dark:text-slate-200";

  return (
    <main className="min-h-screen bg-[#faf8f4] dark:bg-[#020617]">
      <section className="border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-[#0f172a]">
        <div className="mx-auto max-w-4xl px-5 py-10 md:px-8">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#e9eee0] px-3 py-1 text-xs font-semibold text-[#0a2e24]">
            <Rocket size={13} /> {editingBiz ? "Edit Business Listing" : "Business Listing Studio"}
          </span>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight text-slate-950 md:text-4xl dark:text-slate-50">
            {editingBiz ? `Update ${editingBiz.name}` : "List your business on BusinessAlly"}
          </h1>
          <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-400">
            Add your complete company profile, thumbnail, products &amp; services catalog, value proposition, traction metrics, leadership team, and discovery tags.{" "}
            <strong className="text-slate-900 dark:text-slate-200">
              {user.role === "admin"
                ? "As Admin, your changes go live immediately."
                : "New listings and edits to approved listings are verified by Admin first."}
            </strong>
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-4xl space-y-6 px-5 py-10 md:px-8">
        {/* Admin Review Controls + Diff + Feedback Box (matches investorBuddy full-page edit approval studio) */}
        {editingBiz && user.role === "admin" && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
              <div className="flex flex-wrap items-center gap-2.5">
                <Link
                  href="/admin/approvals"
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                >
                  <ArrowLeft size={13} /> Back to Approvals
                </Link>
                <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-800 uppercase">
                  {editingBiz.hasPendingEdit ? "Edited · Needs Re-Approval" : editingBiz.status || "pending"}
                </span>
                <span className="text-[11px] text-slate-500">
                  Actions notify owner on Panel · Mobile Push · Email
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={deciding}
                  onClick={async () => {
                    setDeciding(true);
                    try {
                      await apiFetch(`/admin/approvals/${editingBiz._id}/decision`, {
                        method: "POST",
                        body: JSON.stringify({ decision: "approve" }),
                      });
                      toast("Approved & published! Owner notified on Panel, Mobile Push & Email.", "success");
                      refreshCounts();
                      router.push("/admin/approvals");
                    } catch (err) {
                      toast((err as ApiError).message || "Unable to approve.", "error");
                    } finally {
                      setDeciding(false);
                    }
                  }}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-emerald-600 px-4 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                >
                  <CheckCircle2 size={14} /> {deciding ? "Approving..." : "Approve & Publish"}
                </button>
                <button
                  type="button"
                  disabled={deciding}
                  onClick={() => {
                    setRejectReason("");
                    setRejectOpen(true);
                  }}
                  className="h-9 rounded-xl border border-red-200 bg-white px-4 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-60"
                >
                  Reject
                </button>
              </div>
            </div>

            {(editingBiz.hasPendingEdit || (editingBiz.changedFields && editingBiz.changedFields.length > 0)) && (
              <BusinessChangesDiff
                changes={
                  editingBiz.changedFields && editingBiz.changedFields.length > 0
                    ? editingBiz.changedFields
                    : Object.entries(editingBiz.pendingChanges || {}).map(([field, newValue]) => ({
                        field,
                        label: field,
                        oldValue: "(Previous)",
                        newValue,
                      }))
                }
                submittedAt={editingBiz.submittedForReviewAt}
              />
            )}

            <AdminReviewCommentBox
              business={editingBiz}
              onSent={() => {
                router.push("/admin/approvals");
              }}
            />
          </div>
        )}

        {/* Admin Feedback Banner when editing */}
        {editingBiz && editingBiz.adminComment && user.role !== "admin" && (
          <div className="rounded-2xl border border-rose-200 bg-rose-50/80 p-5 text-sm text-rose-900">
            <p className="font-bold">Admin Feedback — Action Needed</p>
            <p className="mt-1 text-xs leading-relaxed">{editingBiz.adminComment}</p>
            {Array.isArray(editingBiz.flaggedFields) && editingBiz.flaggedFields.length > 0 && (
              <div className="mt-3 flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-bold uppercase tracking-wider text-rose-700">Check field(s):</span>
                {editingBiz.flaggedFields.map((f) => (
                  <span key={f} className="rounded-full border border-rose-300 bg-white px-2.5 py-0.5 text-[11px] font-semibold text-rose-700">
                    {f}
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

        {editingBiz && editingBiz.status === "approved" && user.role !== "admin" && (
          <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 text-xs text-amber-900">
            <ShieldCheck size={18} className="mt-0.5 shrink-0 text-amber-700" />
            <div>
              <p className="font-semibold">Admin Re-Approval Required on Edits</p>
              <p className="mt-0.5 text-amber-800">
                Your live listing stays visible while Admin reviews your Before → After changes inside the Approval Queue.
              </p>
            </div>
          </div>
        )}

        {Object.keys(fieldErrors).length > 0 && (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 px-5 py-4 text-xs text-rose-800">
            <p className="font-semibold">Please check the highlighted field(s):</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {Object.entries(fieldErrors).map(([k, msg]) => (
                <span key={k} className="rounded-full border border-rose-300 bg-white px-2.5 py-0.5 font-semibold text-rose-700">
                  {msg}
                </span>
              ))}
            </div>
          </div>
        )}

        {error && (
          <div className="flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800">
            <AlertCircle size={16} className="mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={submit} noValidate className="space-y-6">
          {/* 1. Identity, Thumbnail, Contact */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs md:p-8 dark:border-slate-800 dark:bg-[#0f172a]">
            <h2 className="text-lg font-semibold text-slate-950 dark:text-slate-50">1. Business Identity, Thumbnail &amp; Contact</h2>
            <p className="mt-1 text-xs text-slate-500">Upload a crisp 16:9 thumbnail and add verified contact details.</p>

            <div className="mt-5">
              <BusinessThumbnailField value={coverImage} onChange={setCoverImage} />
            </div>

            <div className="mt-5 grid gap-4 md:grid-cols-2">
              <label className={labelCls} data-field="name">
                Business / Company Name <span className="text-red-500">*</span>
                <input
                  value={form.name}
                  onChange={(e) => setField("name", e.target.value)}
                  placeholder="e.g., NovaScale Solutions"
                  className={`${inputCls} ${fieldErrors.name ? "border-red-400 bg-red-50/40" : ""}`}
                />
                {fieldErrors.name && <span className="mt-1 block text-xs text-red-600">{fieldErrors.name}</span>}
              </label>
              <label className={labelCls}>
                One-Line Tagline
                <input
                  value={form.tagline}
                  onChange={(e) => setField("tagline", e.target.value)}
                  placeholder="Enterprise automation built for Indian SMEs"
                  className={inputCls}
                />
              </label>
              <label className={labelCls}>
                Industry <span className="text-red-500">*</span>
                <select value={form.industry} onChange={(e) => setField("industry", e.target.value)} className={inputCls}>
                  {INDUSTRIES.map((i) => <option key={i} value={i}>{i}</option>)}
                </select>
              </label>
              <label className={labelCls}>
                What Do You Offer?
                <select value={form.offeringType} onChange={(e) => setField("offeringType", e.target.value)} className={inputCls}>
                  <option value="Products & Services">Products &amp; Services</option>
                  <option value="Products">Products Only</option>
                  <option value="Services">Services Only</option>
                </select>
              </label>
              <label className={labelCls} data-field="website">
                Website URL
                <div className="mt-1.5 flex items-center gap-2">
                  <input
                    value={form.website}
                    onChange={(e) => setField("website", e.target.value)}
                    placeholder="https://yourbusiness.com"
                    className={`h-11 flex-1 rounded-xl border bg-white px-3.5 text-sm font-normal outline-none focus:border-[#1d5744] dark:border-slate-700 dark:bg-slate-900 ${fieldErrors.website ? "border-red-400" : "border-slate-200"}`}
                  />
                  {form.website.trim() && (
                    <a
                      href={/^https?:\/\//i.test(form.website.trim()) ? form.website.trim() : `https://${form.website.trim()}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex h-11 shrink-0 items-center gap-1 rounded-xl border border-[#c8d4b4] bg-[#eef1e8] px-3 text-xs font-semibold text-[#0a2e24]"
                    >
                      Test <ExternalLink size={12} />
                    </a>
                  )}
                </div>
                {fieldErrors.website && <span className="mt-1 block text-xs text-red-600">{fieldErrors.website}</span>}
              </label>
              <label className={labelCls} data-field="workEmail">
                Official Company Email {user.role !== "admin" && submitMode !== "draft" && <span className="text-red-500">*</span>}
                <input
                  type="email"
                  value={form.workEmail}
                  onChange={(e) => setField("workEmail", e.target.value)}
                  placeholder="hello@yourcompany.com"
                  className={`${inputCls} ${!emailCheck.valid || fieldErrors.workEmail ? "border-red-400 bg-red-50/40" : ""}`}
                />
                {!emailCheck.valid || fieldErrors.workEmail ? (
                  <span className="mt-1 block text-xs text-red-600">{fieldErrors.workEmail || emailCheck.reason}</span>
                ) : (
                  <span className="mt-1 block text-[11px] font-normal text-slate-500">
                    Work domain email required for live submissions (gmail/yahoo blocked).
                  </span>
                )}
              </label>
              <label className={labelCls} data-field="city">
                City / Location <span className="text-red-500">*</span>
                <input
                  value={form.city}
                  onChange={(e) => setField("city", e.target.value)}
                  placeholder="Bengaluru"
                  className={`${inputCls} ${fieldErrors.city ? "border-red-400" : ""}`}
                />
              </label>
              <label className={labelCls}>
                Country
                <input value={form.country} onChange={(e) => setField("country", e.target.value)} className={inputCls} />
              </label>
              <label className={labelCls}>
                Founded Year
                <input type="number" value={form.foundedYear} onChange={(e) => setField("foundedYear", e.target.value)} className={inputCls} />
              </label>
              <label className={labelCls}>
                Team Size
                <input value={form.teamSize} onChange={(e) => setField("teamSize", e.target.value)} placeholder="e.g., 10-50" className={inputCls} />
              </label>
              <label className={`${labelCls} md:col-span-2`}>
                Company Logo URL (optional)
                <input value={form.logoUrl} onChange={(e) => setField("logoUrl", e.target.value)} placeholder="https://..." className={inputCls} />
              </label>
            </div>

            <label className={`${labelCls} mt-4`}>
              Short Card Summary <span className="text-xs font-normal text-slate-400">({form.shortDescription.length}/280 chars)</span>
              <textarea
                rows={2}
                maxLength={280}
                value={form.shortDescription}
                onChange={(e) => setField("shortDescription", e.target.value)}
                placeholder="Concise summary displayed on directory cards..."
                className={areaCls}
              />
            </label>
          </div>

          {/* 2. Products & Services Catalog */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs md:p-8 dark:border-slate-800 dark:bg-[#0f172a]">
            <h2 className="text-lg font-semibold text-slate-950 dark:text-slate-50">2. Products &amp; Services Catalog</h2>
            <p className="mt-1 text-xs text-slate-500">List what customers can buy or engage your company for (prices in ₹ INR).</p>

            {form.offeringType !== "Services" && (
              <div className="mt-5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Products ({products.length})</p>
                  <button
                    type="button"
                    onClick={() => setProducts((p) => [...p, { name: "", priceInr: "", description: "" }])}
                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#c8d4b4] bg-[#eef1e8] px-3 text-xs font-semibold text-[#0a2e24]"
                  >
                    <Plus size={12} /> Add Product
                  </button>
                </div>
                {products.map((prod, idx) => (
                  <div key={idx} className="grid gap-2 rounded-xl border border-slate-200 bg-[#faf8f4] p-3 sm:grid-cols-[1fr_130px_1.3fr_auto] dark:border-slate-700 dark:bg-slate-900">
                    <input value={prod.name} onChange={(e) => setProducts((list) => list.map((p, i) => (i === idx ? { ...p, name: e.target.value } : p)))} placeholder="Product name" className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs" />
                    <input type="number" min={0} value={prod.priceInr} onChange={(e) => setProducts((list) => list.map((p, i) => (i === idx ? { ...p, priceInr: e.target.value } : p)))} placeholder="Price ₹" className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs" />
                    <input value={prod.description} onChange={(e) => setProducts((list) => list.map((p, i) => (i === idx ? { ...p, description: e.target.value } : p)))} placeholder="Short product description" className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs" />
                    <button
                      type="button"
                      onClick={() => setProducts((list) => list.filter((_, i) => i !== idx))}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-rose-200 bg-white text-rose-600 hover:bg-rose-50"
                      aria-label="Remove product"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {form.offeringType !== "Products" && (
              <div className="mt-5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Services ({services.length})</p>
                  <button
                    type="button"
                    onClick={() => setServices((s) => [...s, { name: "", description: "" }])}
                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#c8d4b4] bg-[#eef1e8] px-3 text-xs font-semibold text-[#0a2e24]"
                  >
                    <Plus size={12} /> Add Service
                  </button>
                </div>
                {services.map((svc, idx) => (
                  <div key={idx} className="grid gap-2 rounded-xl border border-slate-200 bg-[#f0f3ee] p-3 sm:grid-cols-[1fr_1.5fr_auto] dark:border-slate-700 dark:bg-slate-900">
                    <input value={svc.name} onChange={(e) => setServices((list) => list.map((s, i) => (i === idx ? { ...s, name: e.target.value } : s)))} placeholder="Service name" className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs" />
                    <input value={svc.description} onChange={(e) => setServices((list) => list.map((s, i) => (i === idx ? { ...s, description: e.target.value } : s)))} placeholder="Short service description" className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs" />
                    <button
                      type="button"
                      onClick={() => setServices((list) => list.filter((_, i) => i !== idx))}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-rose-200 bg-white text-rose-600 hover:bg-rose-50"
                      aria-label="Remove service"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 3. Business Story, Market & Media */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs md:p-8 dark:border-slate-800 dark:bg-[#0f172a]">
            <h2 className="text-lg font-semibold text-slate-950 dark:text-slate-50">3. Business Story, Market &amp; Media</h2>
            <p className="mt-1 text-xs text-slate-500">Give partners, clients, and consultants the full picture of your business.</p>

            <div className="mt-5 grid gap-4 md:grid-cols-2">
              <label className={`${labelCls} md:col-span-2`}>
                Full Executive Overview
                <textarea rows={3} value={form.description} onChange={(e) => setField("description", e.target.value)} placeholder="Detailed overview of your company, offerings, customers, and vision..." className={areaCls} />
              </label>
              <label className={labelCls}>
                Problem Statement
                <textarea rows={3} value={form.problemStatement} onChange={(e) => setField("problemStatement", e.target.value)} placeholder="What customer pain point do you solve?" className={areaCls} />
              </label>
              <label className={labelCls}>
                Proposed Solution
                <textarea rows={3} value={form.proposedSolution} onChange={(e) => setField("proposedSolution", e.target.value)} placeholder="How do your products or services solve it?" className={areaCls} />
              </label>
              <label className={labelCls}>
                Unique Value Proposition
                <input value={form.uniqueValueProposition} onChange={(e) => setField("uniqueValueProposition", e.target.value)} placeholder="What makes you better than alternatives?" className={inputCls} />
              </label>
              <label className={labelCls}>
                Business / Revenue Model
                <input value={form.businessModel} onChange={(e) => setField("businessModel", e.target.value)} placeholder="e.g., B2B SaaS, Retainer, Marketplace fee" className={inputCls} />
              </label>
              <label className={labelCls}>
                Target Market / Ideal Customer
                <input value={form.targetMarket} onChange={(e) => setField("targetMarket", e.target.value)} placeholder="e.g., Mid-market manufacturers across India" className={inputCls} />
              </label>
              <label className={labelCls}>
                Key Competitors / Alternatives
                <input value={form.competitors} onChange={(e) => setField("competitors", e.target.value)} placeholder="Optional competitive landscape" className={inputCls} />
              </label>
              <label className={labelCls}>
                Company Brochure / Deck URL
                <input value={form.pitchDeckUrl} onChange={(e) => setField("pitchDeckUrl", e.target.value)} placeholder="https://drive.google.com/..." className={inputCls} />
              </label>
              <label className={labelCls}>
                Intro / Demo Video URL
                <input value={form.videoUrl} onChange={(e) => setField("videoUrl", e.target.value)} placeholder="https://youtube.com/... or Loom link" className={inputCls} />
              </label>
              <label className={`${labelCls} md:col-span-2`}>
                Additional Gallery Image URLs <span className="text-xs font-normal text-slate-400">(one per line, optional)</span>
                <textarea rows={2} value={form.galleryText} onChange={(e) => setField("galleryText", e.target.value)} placeholder={"https://.../product-photo-1.jpg\nhttps://.../office-photo.jpg"} className={areaCls} />
              </label>
            </div>
          </div>

          {/* 4. Stage, Scale & Traction */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs md:p-8 dark:border-slate-800 dark:bg-[#0f172a]">
            <h2 className="text-lg font-semibold text-slate-950 dark:text-slate-50">4. Business Stage &amp; Traction Metrics</h2>
            <p className="mt-1 text-xs text-slate-500">Select your current stage and share key growth numbers (all currency in ₹ INR).</p>

            <div className="mt-4 grid gap-2.5 sm:grid-cols-4">
              {LIFECYCLE_STAGES.map((st) => (
                <button
                  type="button"
                  key={st}
                  onClick={() => setField("lifecycleStage", st)}
                  className={`rounded-xl border p-3 text-left transition ${
                    form.lifecycleStage === st
                      ? "border-[#0a2e24] bg-[#eef1e8] ring-1 ring-[#0a2e24]"
                      : "border-slate-200 hover:border-slate-300 dark:border-slate-700"
                  }`}
                >
                  <p className="text-xs font-bold text-[#0a2e24] dark:text-slate-100">{st}</p>
                  <p className="mt-0.5 text-[10px] text-slate-500">{STAGE_DESCRIPTIONS[st] || ""}</p>
                </button>
              ))}
            </div>

            <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <label className={labelCls}>
                Annual Revenue (₹ INR)
                <input type="number" min={0} value={form.revenueInr} onChange={(e) => setField("revenueInr", e.target.value)} className={inputCls} />
              </label>
              <label className={labelCls}>
                Estimated Valuation (₹ INR)
                <input type="number" min={0} value={form.valuationInr} onChange={(e) => setField("valuationInr", e.target.value)} className={inputCls} />
              </label>
              <label className={labelCls}>
                Monthly Revenue (MRR / Sales)
                <input value={form.monthlyRevenue} onChange={(e) => setField("monthlyRevenue", e.target.value)} placeholder="e.g., ₹2.5 L / month" className={inputCls} />
              </label>
              <label className={labelCls}>
                Active Users / Reach
                <input value={form.activeUsers} onChange={(e) => setField("activeUsers", e.target.value)} placeholder="e.g., 1,200 teams" className={inputCls} />
              </label>
              <label className={labelCls}>
                Paying Customers
                <input value={form.payingCustomers} onChange={(e) => setField("payingCustomers", e.target.value)} placeholder="e.g., 340 clients" className={inputCls} />
              </label>
              <label className={labelCls}>
                Growth Rate (MoM / YoY)
                <input value={form.growthRateMoM} onChange={(e) => setField("growthRateMoM", e.target.value)} placeholder="e.g., 22% MoM" className={inputCls} />
              </label>
            </div>

            <div className="mt-4 grid gap-4 md:grid-cols-2">
              <label className={labelCls}>
                Key Milestone Achieved
                <input value={form.keyMilestone} onChange={(e) => setField("keyMilestone", e.target.value)} placeholder="e.g., Expanded across 6 Indian cities" className={inputCls} />
              </label>
              <label className={labelCls}>
                Highlights Bullets <span className="text-xs font-normal text-slate-400">(one per line)</span>
                <textarea rows={2} value={form.highlightsText} onChange={(e) => setField("highlightsText", e.target.value)} placeholder={"ISO 27001 certified\n98% annual client retention"} className={areaCls} />
              </label>
            </div>
          </div>

          {/* 5. Founder Lead, Leadership Team & Discovery Tags */}
          <div className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs md:p-8 dark:border-slate-800 dark:bg-[#0f172a]">
            <div>
              <h2 className="text-lg font-semibold text-slate-950 dark:text-slate-50">5. Founder Lead, Leadership Team &amp; Tags</h2>
              <p className="mt-1 text-xs text-slate-500">Introduce the people leading the business and add searchable keywords.</p>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <label className={labelCls} data-field="founderName">
                Founder / Lead Name <span className="text-red-500">*</span>
                <input
                  value={form.founderName}
                  onChange={(e) => setField("founderName", e.target.value)}
                  className={`${inputCls} ${fieldErrors.founderName ? "border-red-400" : ""}`}
                />
              </label>
              <label className={labelCls}>
                Designation
                <input value={form.founderTitle} onChange={(e) => setField("founderTitle", e.target.value)} placeholder="Founder & CEO" className={inputCls} />
              </label>
              <label className={`${labelCls} md:col-span-2`}>
                Founder LinkedIn URL
                <input value={form.founderLinkedin} onChange={(e) => setField("founderLinkedin", e.target.value)} placeholder="https://linkedin.com/in/..." className={inputCls} />
              </label>
              <label className={`${labelCls} md:col-span-2`}>
                Founder Background / Bio
                <textarea rows={2} value={form.founderBio} onChange={(e) => setField("founderBio", e.target.value)} placeholder="Domain experience, previous ventures, or leadership background..." className={areaCls} />
              </label>
            </div>

            <div data-field="team">
              <TeamAndTagsFields
                team={team}
                onTeamChange={(next) => {
                  setTeam(next);
                  setFieldErrors((prev) => {
                    if (!prev.team) return prev;
                    const copy = { ...prev };
                    delete copy.team;
                    return copy;
                  });
                }}
                tags={tags}
                onTagsChange={setTags}
              />
            </div>
          </div>

          {/* Sticky Footer Submit Bar with Paid Listing Fee & FREE100 Coupon */}
          <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-[#0f172a]">
            {!editingBiz && user.role !== "admin" && submitMode !== "draft" && (
              <div className="flex flex-col gap-3 rounded-xl border border-[#c8d4b4] bg-[#eef1e8]/60 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-xs font-bold text-[#0a2e24]">
                    Business Listing Fee: {couponCode.trim().toUpperCase() === "FREE100" ? <><span className="line-through opacity-55">₹3,000</span> <span className="text-[#1d5744]">₹0 (FREE100)</span></> : "₹3,000"}
                  </p>
                  <p className="text-[11px] text-[#445c52]">
                    Pay with Razorpay after saving, or enter coupon <strong>FREE100</strong> for ₹0 cost (goes straight to Admin Approval).
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    value={couponCode}
                    onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                    placeholder="Coupon (e.g. FREE100)"
                    className="h-9 w-40 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold uppercase outline-none focus:border-[#1d5744]"
                  />
                  <button
                    type="button"
                    onClick={() => setCouponCode("FREE100")}
                    className="h-9 shrink-0 rounded-lg bg-[#0a2e24] px-3 text-[11px] font-semibold text-[#dce4c9] hover:bg-[#124034]"
                  >
                    Use FREE100
                  </button>
                </div>
              </div>
            )}

            <div className="flex flex-col items-stretch justify-between gap-3 sm:flex-row sm:items-center">
              <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 dark:text-slate-300">
                <label className="flex items-center gap-2 font-semibold">
                  Save as:
                  <select
                    value={submitMode}
                    onChange={(e) => setSubmitMode(e.target.value as typeof submitMode)}
                    className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-[#0a2e24] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  >
                    {user.role === "admin" ? (
                      <>
                        <option value="approved">Published (Live Now)</option>
                        <option value="pending">Pending Approval</option>
                        <option value="draft">Draft</option>
                      </>
                    ) : (
                      <>
                        <option value="pending">Submit for Admin Approval</option>
                        <option value="draft">Save as Private Draft</option>
                      </>
                    )}
                  </select>
                </label>
                {user.role !== "admin" && !editingBiz && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#eef1e8] px-2.5 py-1 font-semibold text-[#0a2e24]">
                    <ShieldCheck size={13} /> Slots: {user.projectSlots}
                  </span>
                )}
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="vuronix-gradient-btn inline-flex h-11 items-center justify-center gap-2 rounded-full px-8 text-sm font-semibold text-white disabled:opacity-60"
              >
                <Rocket size={15} />
                {submitting
                  ? "Saving..."
                  : editingBiz
                    ? user.role === "admin"
                      ? "Save Business Changes"
                      : "Submit Update for Approval"
                    : submitMode === "draft"
                      ? "Save Private Draft"
                      : couponCode.trim().toUpperCase() === "FREE100"
                        ? "Unlock Free (₹0) & Submit"
                        : "Proceed to Checkout / Submit"}
              </button>
            </div>
          </div>
        </form>
      </section>

      <BusinessListingPaymentModal
        open={Boolean(payBusiness)}
        business={payBusiness}
        baseFeeInr={listingFeeInr}
        onClose={() => setPayBusiness(null)}
        onSuccess={() => {
          refreshCounts();
          router.push("/business-panel");
        }}
      />

      {rejectOpen && editingBiz && (
        <div className="fixed inset-0 z-[130] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-950">Reject Listing: {editingBiz.name}</h3>
                <p className="mt-0.5 text-xs text-slate-500">Owner will be notified on Panel, Mobile Push &amp; Email.</p>
              </div>
              <button type="button" onClick={() => setRejectOpen(false)} className="rounded-full border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-100">
                <X size={15} />
              </button>
            </div>
            <textarea
              rows={3}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Reason for rejection (optional)..."
              className="mt-4 w-full rounded-xl border border-slate-200 p-3 text-xs outline-none focus:border-red-400"
            />
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" onClick={() => setRejectOpen(false)} className="h-9 rounded-lg border border-slate-300 px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50">
                Cancel
              </button>
              <button
                type="button"
                disabled={deciding}
                onClick={async () => {
                  setDeciding(true);
                  try {
                    await apiFetch(`/admin/approvals/${editingBiz._id}/decision`, {
                      method: "POST",
                      body: JSON.stringify({ decision: "reject", comment: rejectReason.trim() }),
                    });
                    toast("Rejected! Owner notified on Panel, Mobile Push & Email.", "success");
                    setRejectOpen(false);
                    refreshCounts();
                    router.push("/admin/approvals");
                  } catch (err) {
                    toast((err as ApiError).message || "Unable to reject.", "error");
                  } finally {
                    setDeciding(false);
                  }
                }}
                className="h-9 rounded-lg bg-red-600 px-4 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-60"
              >
                {deciding ? "Rejecting..." : "Reject & Notify Owner"}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

export default function SubmitStartupPage() {
  return (
    <Suspense fallback={<BrandLoader label="Loading Business Listing Studio..." />}>
      <SubmitStartupInner />
    </Suspense>
  );
}
