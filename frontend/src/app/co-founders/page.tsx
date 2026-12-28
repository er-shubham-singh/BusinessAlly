"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { ArrowUpRight, Search, Plus, MapPin, X, BadgeCheck, Lock, Unlock } from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";
import { COFOUNDER_CATEGORIES, COFOUNDER_ROLES, INDUSTRIES } from "@/lib/constants";
import { getInitials } from "@/lib/format";
import { useAuth } from "@/lib/auth-context";
import { useUI } from "@/lib/ui-context";
import { ActiveFilterChips, FilterDrawer, FilterTriggerButton } from "@/components/FilterDrawer";
import { BrandLoader, OutreachButtons, Pagination } from "@/components/SharedBits";

interface CoFounderItem {
  _id: string;
  name: string;
  roleTitle: string;
  category: string;
  availability: string;
  industry: string;
  skills: string[];
  experienceYears: number;
  equityExpectation: string;
  city: string;
  bio: string;
  lookingFor: string;
  isRegisteredProfile: boolean;
  badge: string;
  hasEmail: boolean;
  hasWhatsapp?: boolean;
  canChat: boolean;
  chatUserId?: string | null;
  creditCost: number;
  creditTier: string;
}

function CoFoundersContent() {
  const sp = useSearchParams();
  const router = useRouter();
  const { user } = useAuth();
  const { toast, refreshCounts, isProfileUnlocked, openUnlockModal } = useUI();
  const [viewedCF, setViewedCF] = useState<CoFounderItem | null>(null);

  const [q, setQ] = useState(sp.get("q") || "");
  const [category, setCategory] = useState("");
  const [availability, setAvailability] = useState("");
  const [outreach, setOutreach] = useState("");
  const [role, setRole] = useState("");
  const [industry, setIndustry] = useState("");
  const [page, setPage] = useState(1);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [draft, setDraft] = useState({ category: "", availability: "", outreach: "", role: "", industry: "" });

  const [publishOpen, setPublishOpen] = useState(false);
  const [form, setForm] = useState({
    roleTitle: "CTO / IT Head",
    category: "Tech & Product",
    availability: "Full-Time",
    industry: "SaaS & Enterprise",
    skills: "",
    experienceYears: "6",
    equityExpectation: "10% - 20%",
    city: "Bengaluru",
    bio: "",
    lookingFor: "",
  });

  const [items, setItems] = useState<CoFounderItem[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const p = new URLSearchParams({ page: String(page), limit: "24" });
      if (q) p.set("q", q);
      if (category) p.set("category", category);
      if (availability) p.set("availability", availability);
      if (outreach) p.set("outreach", outreach);
      if (role) p.set("role", role);
      if (industry) p.set("industry", industry);
      const data = await apiFetch<{ items: CoFounderItem[]; pagination: { total: number; totalPages: number } }>(
        `/co-founders?${p.toString()}`
      );
      setItems(data.items || []);
      setTotal(data.pagination?.total || 0);
      setTotalPages(data.pagination?.totalPages || 1);
    } finally {
      setLoading(false);
    }
  }, [q, category, availability, outreach, role, industry, page]);

  useEffect(() => {
    load();
  }, [load]);

  const publishProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      router.push("/auth/login");
      return;
    }
    try {
      await apiFetch("/co-founders", {
        method: "POST",
        body: JSON.stringify({ ...form, experienceYears: Number(form.experienceYears) }),
      });
      toast("Co-Founder profile published and pinned to top!", "success");
      setPublishOpen(false);
      refreshCounts();
      load();
    } catch (err) {
      toast((err as ApiError).message || "Could not publish profile.", "error");
    }
  };

  const chips = [
    category ? { label: category, onRemove: () => setCategory("") } : null,
    availability ? { label: availability, onRemove: () => setAvailability("") } : null,
    outreach ? { label: `Outreach: ${outreach}`, onRemove: () => setOutreach("") } : null,
    role ? { label: `Role: ${role}`, onRemove: () => setRole("") } : null,
    industry ? { label: industry, onRemove: () => setIndustry("") } : null,
  ].filter(Boolean) as { label: string; onRemove: () => void }[];

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0a2e24] dark:text-slate-50">
            Find My Co-Founder
          </h1>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            {total} CTOs, CFOs, CXOs, agency owners &amp; domain leaders. (Founder-titled profiles live in Explore Founders.)
          </p>
        </div>
        <button
          type="button"
          onClick={() => setPublishOpen(true)}
          className="ba-btn-primary inline-flex w-fit items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold"
        >
          <Plus className="h-4 w-4" /> Publish Co-Founder Profile
        </button>
      </div>

      <div className="mt-5 flex items-center gap-2.5">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            value={q}
            onChange={(e) => { setQ(e.target.value); setPage(1); }}
            placeholder="Search CTO, CFO, skills, industry, or city..."
            className="h-10 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-4 text-xs focus:border-[#1d5744] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          />
        </div>
        <FilterTriggerButton
          activeCount={chips.length}
          onClick={() => {
            setDraft({ category, availability, outreach, role, industry });
            setDrawerOpen(true);
          }}
        />
      </div>

      <ActiveFilterChips
        chips={chips}
        onClearAll={() => {
          setCategory(""); setAvailability(""); setOutreach(""); setRole(""); setIndustry(""); setPage(1);
        }}
      />

      {loading ? (
        <BrandLoader />
      ) : (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((cf) => {
            const unlocked = isProfileUnlocked("cofounder", cf._id);
            const cost = cf.creditCost || 2;
            return (
              <div key={cf._id} className={`ba-card flex flex-col p-3 sm:p-4 ${cf.isRegisteredProfile ? "border-[#1d5744]/40 bg-[#fafbf8] dark:bg-slate-900" : ""}`}>
                <div className="flex items-start gap-2.5 sm:gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#0a2e24] text-[11px] font-bold text-[#dce4c9] sm:h-11 sm:w-11 sm:text-xs">
                    {getInitials(cf.name)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <button
                      type="button"
                      onClick={() =>
                        unlocked
                          ? setViewedCF(cf)
                          : openUnlockModal({
                              targetType: "cofounder",
                              targetId: cf._id,
                              name: cf.name,
                              subtitle: `${cf.roleTitle} · ${cf.experienceYears} yrs exp`,
                              creditCost: cost,
                              creditTier: cf.creditTier,
                              onUnlocked: () => setViewedCF(cf),
                            })
                      }
                      className="group/name inline-flex max-w-full items-center gap-1 rounded-md bg-[#eef3e8]/70 px-1.5 py-0.5 text-left hover:bg-[#dce4c9]"
                    >
                      <h2 className="truncate text-xs font-bold text-[#0a2e24] group-hover/name:underline sm:text-sm dark:text-slate-50">{cf.name}</h2>
                      {cf.isRegisteredProfile && <BadgeCheck className="h-3.5 w-3.5 shrink-0 text-[#1d5744] dark:text-emerald-400" />}
                      <ArrowUpRight className="h-3 w-3 shrink-0 text-[#1d5744]" />
                    </button>
                    <p className="mt-0.5 truncate text-[11px] font-medium text-[#1d5744] sm:text-xs dark:text-emerald-400">{cf.roleTitle}</p>
                    <p className="text-[10px] text-slate-500 sm:text-[11px]">{cf.experienceYears} yrs exp · {cf.availability}</p>
                  </div>
                </div>
                <div className="mt-2 flex flex-wrap gap-1 text-[10px] font-semibold sm:mt-3 sm:gap-1.5">
                  <span className="rounded bg-[#eef3e8] px-2 py-0.5 text-[#0a2e24] dark:bg-emerald-950/60 dark:text-emerald-300">
                    {cf.category}
                  </span>
                  <span className="rounded border border-slate-200 px-2 py-0.5 text-slate-600 dark:border-slate-700 dark:text-slate-300">
                    Equity: {cf.equityExpectation}
                  </span>
                </div>
                <p className={`mt-2 line-clamp-1 text-xs text-slate-600 sm:mt-2.5 sm:line-clamp-2 dark:text-slate-400 ${!unlocked ? "select-none blur-[3px]" : ""}`}>
                  {cf.bio}
                </p>
                <div className="mt-2 hidden flex-wrap gap-1 sm:mt-3 sm:flex">
                  {cf.skills?.slice(0, 4).map((s) => (
                    <span key={s} className="rounded bg-[#faf8f4] px-2 py-0.5 text-[10px] text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                      {s}
                    </span>
                  ))}
                </div>
                <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5 sm:mt-4 sm:pt-3 dark:border-slate-800">
                  <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                    <MapPin className="h-3 w-3" /> {cf.city}
                  </span>
                  {unlocked ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setViewedCF(cf)}
                        className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] font-semibold text-[#0a2e24] hover:bg-[#eef1e8]"
                      >
                        <Unlock className="h-3 w-3 text-[#1d5744]" /> View
                      </button>
                      <OutreachButtons
                        targetType="cofounder"
                        targetId={cf._id}
                        name={cf.name}
                        hasEmail={cf.hasEmail}
                        hasWhatsapp={cf.hasWhatsapp}
                        canChat={cf.canChat}
                        chatUserId={cf.chatUserId}
                        creditCost={cost}
                        creditTier={cf.creditTier}
                        compact
                      />
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() =>
                        openUnlockModal({
                          targetType: "cofounder",
                          targetId: cf._id,
                          name: cf.name,
                          subtitle: `${cf.roleTitle} · ${cf.experienceYears} yrs exp`,
                          creditCost: cost,
                          creditTier: cf.creditTier,
                          onUnlocked: () => setViewedCF(cf),
                        })
                      }
                      className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#c8d4b4] bg-[#eef1e8] px-3 text-[11px] font-bold text-[#0a2e24] hover:bg-[#dce4c9]"
                    >
                      <Lock className="h-3 w-3 text-amber-600" /> Unlock ({cost} cr)
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Unlocked Co-Founder Full Details Modal */}
      {viewedCF && (
        <div className="fixed inset-0 z-[125] flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-xs">
          <div className="ba-card w-full max-w-md space-y-4 p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-lg font-bold text-[#0a2e24] dark:text-white">{viewedCF.name}</h3>
                <p className="text-xs font-semibold text-[#1d5744]">{viewedCF.roleTitle} · {viewedCF.experienceYears} yrs exp</p>
              </div>
              <button type="button" onClick={() => setViewedCF(null)} className="rounded p-1 hover:bg-slate-100">
                <X size={16} />
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5 text-[11px] font-semibold">
              <span className="rounded bg-[#eef3e8] px-2.5 py-0.5 text-[#0a2e24]">{viewedCF.category}</span>
              <span className="rounded border border-slate-200 px-2.5 py-0.5">Equity: {viewedCF.equityExpectation}</span>
              <span className="rounded border border-slate-200 px-2.5 py-0.5">{viewedCF.availability}</span>
              <span className="rounded border border-slate-200 px-2.5 py-0.5">{viewedCF.city}</span>
            </div>
            <p className="text-xs leading-6 text-slate-600 dark:text-slate-300">{viewedCF.bio || "Verified talent profile."}</p>
            {viewedCF.lookingFor && (
              <p className="rounded-lg bg-[#faf8f4] p-2.5 text-xs text-slate-700">
                <strong>Looking for:</strong> {viewedCF.lookingFor}
              </p>
            )}
            <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-3">
              <OutreachButtons
                targetType="cofounder"
                targetId={viewedCF._id}
                name={viewedCF.name}
                hasEmail={viewedCF.hasEmail}
                hasWhatsapp={viewedCF.hasWhatsapp}
                canChat={viewedCF.canChat}
                chatUserId={viewedCF.chatUserId}
                creditCost={viewedCF.creditCost}
                creditTier={viewedCF.creditTier}
              />
            </div>
          </div>
        </div>
      )}

      <Pagination page={page} totalPages={totalPages} onChange={setPage} />

      <FilterDrawer
        open={drawerOpen}
        title="Filter Co-Founders & Talent"
        onClose={() => setDrawerOpen(false)}
        onReset={() => {
          setDraft({ category: "", availability: "", outreach: "", role: "", industry: "" });
          setCategory(""); setAvailability(""); setOutreach(""); setRole(""); setIndustry(""); setPage(1); setDrawerOpen(false);
        }}
        onApply={() => {
          setCategory(draft.category); setAvailability(draft.availability); setOutreach(draft.outreach);
          setRole(draft.role); setIndustry(draft.industry); setPage(1); setDrawerOpen(false);
        }}
      >
        <div>
          <label className="mb-1.5 block text-xs font-semibold">Category</label>
          <select value={draft.category} onChange={(e) => setDraft({ ...draft, category: e.target.value })} className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-900">
            <option value="">All Categories</option>
            {COFOUNDER_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-semibold">Availability</label>
          <select value={draft.availability} onChange={(e) => setDraft({ ...draft, availability: e.target.value })} className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-900">
            <option value="">Any Availability</option>
            {["Full-Time", "Part-Time", "Advisory", "Open to Explore"].map((a) => <option key={a} value={a}>{a}</option>)}
          </select>
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-semibold">Role / Title (Non-Founder)</label>
          <select value={draft.role} onChange={(e) => setDraft({ ...draft, role: e.target.value })} className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-900">
            <option value="">All Leadership Roles</option>
            {COFOUNDER_ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
          </select>
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-semibold">Industry</label>
          <select value={draft.industry} onChange={(e) => setDraft({ ...draft, industry: e.target.value })} className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-900">
            <option value="">All Industries</option>
            {INDUSTRIES.map((i) => <option key={i} value={i}>{i}</option>)}
          </select>
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-semibold">Outreach Availability</label>
          <select value={draft.outreach} onChange={(e) => setDraft({ ...draft, outreach: e.target.value })} className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-900">
            <option value="">All Profiles</option>
            <option value="mail">Mail Available</option>
            <option value="chat">Live Chat Verified</option>
            <option value="both">Both</option>
          </select>
        </div>
      </FilterDrawer>

      {/* Publish Co-Founder Profile Modal */}
      {publishOpen && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-[2px]">
          <div className="ba-card w-full max-w-lg overflow-hidden shadow-lg">
            <div className="flex items-center justify-between border-b border-slate-200 bg-[#eef3e8] px-5 py-3.5 dark:border-slate-800 dark:bg-slate-900">
              <h3 className="text-sm font-bold text-[#0a2e24] dark:text-slate-50">Publish Co-Founder Profile</h3>
              <button type="button" onClick={() => setPublishOpen(false)}><X className="h-4 w-4" /></button>
            </div>
            <form onSubmit={publishProfile} className="max-h-[75vh] space-y-3 overflow-y-auto p-5 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-semibold">Role / Title</label>
                  <select value={form.roleTitle} onChange={(e) => setForm({ ...form, roleTitle: e.target.value })} className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 dark:border-slate-700 dark:bg-slate-900">
                    {COFOUNDER_ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-semibold">Category</label>
                  <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 dark:border-slate-700 dark:bg-slate-900">
                    {COFOUNDER_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-semibold">Availability</label>
                  <select value={form.availability} onChange={(e) => setForm({ ...form, availability: e.target.value })} className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 dark:border-slate-700 dark:bg-slate-900">
                    {["Full-Time", "Part-Time", "Advisory", "Open to Explore"].map((a) => <option key={a} value={a}>{a}</option>)}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-semibold">Industry</label>
                  <select value={form.industry} onChange={(e) => setForm({ ...form, industry: e.target.value })} className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 dark:border-slate-700 dark:bg-slate-900">
                    {INDUSTRIES.map((i) => <option key={i} value={i}>{i}</option>)}
                  </select>
                </div>
              </div>
              <div>
                <label className="mb-1 block font-semibold">Skills (comma separated)</label>
                <input value={form.skills} onChange={(e) => setForm({ ...form, skills: e.target.value })} placeholder="Next.js, Node.js, B2B Sales, Fundraising" className="h-9 w-full rounded-lg border border-slate-200 px-3 dark:border-slate-700 dark:bg-slate-900" />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <input type="number" value={form.experienceYears} onChange={(e) => setForm({ ...form, experienceYears: e.target.value })} placeholder="Yrs Exp" className="h-9 rounded-lg border border-slate-200 px-2.5 dark:border-slate-700 dark:bg-slate-900" />
                <input value={form.equityExpectation} onChange={(e) => setForm({ ...form, equityExpectation: e.target.value })} placeholder="Equity %" className="h-9 rounded-lg border border-slate-200 px-2.5 dark:border-slate-700 dark:bg-slate-900" />
                <input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} placeholder="City" className="h-9 rounded-lg border border-slate-200 px-2.5 dark:border-slate-700 dark:bg-slate-900" />
              </div>
              <textarea rows={3} required value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} placeholder="Describe your background and what you bring as a co-founder..." className="w-full rounded-lg border border-slate-200 p-3 dark:border-slate-700 dark:bg-slate-900" />
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setPublishOpen(false)} className="rounded-lg border border-slate-200 px-4 py-2 font-semibold">Cancel</button>
                <button type="submit" className="ba-btn-primary rounded-lg px-4 py-2 font-semibold">Publish Profile</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default function CoFoundersPage() {
  return (
    <Suspense fallback={<BrandLoader />}>
      <CoFoundersContent />
    </Suspense>
  );
}
