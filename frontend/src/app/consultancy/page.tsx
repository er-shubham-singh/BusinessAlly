"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Search, Star, Clock, CalendarCheck2, Lock } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { CONSULTANT_EXPERTISE_FIELDS } from "@/lib/constants";
import { formatINR, getInitials } from "@/lib/format";
import { ActiveFilterChips, FilterDrawer, FilterTriggerButton } from "@/components/FilterDrawer";
import { BrandLoader, OutreachButtons, Pagination } from "@/components/SharedBits";

interface ConsultantItem {
  _id: string;
  name: string;
  slug: string;
  headline: string;
  expertiseField: string;
  skills: string[];
  experienceYears: number;
  hourlyFeeInr: number;
  availability: string;
  responseTime: string;
  rating: number;
  reviewsCount: number;
  hasOpenSlots: boolean;
  openSlotsCount: number;
  hasEmail?: boolean;
  canChat?: boolean;
  chatUserId?: string | null;
  creditCost?: number;
  creditTier?: string;
}

function ConsultancyContent() {
  const sp = useSearchParams();
  const [q, setQ] = useState(sp.get("q") || "");
  const [expertise, setExpertise] = useState("");
  const [availability, setAvailability] = useState("");
  const [maxFee, setMaxFee] = useState("");
  const [minExp, setMinExp] = useState("");
  const [sort, setSort] = useState("featured");
  const [page, setPage] = useState(1);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [draft, setDraft] = useState({ expertise: "", availability: "", maxFee: "", minExp: "", sort: "featured" });

  const [items, setItems] = useState<ConsultantItem[]>([]);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const p = new URLSearchParams({ page: String(page), limit: "12", sort });
      if (q) p.set("q", q);
      if (expertise) p.set("expertise", expertise);
      if (availability) p.set("availability", availability);
      if (maxFee) p.set("maxFee", maxFee);
      if (minExp) p.set("minExp", minExp);
      const data = await apiFetch<{ items: ConsultantItem[]; pagination: { totalPages: number } }>(
        `/consultants?${p.toString()}`
      );
      setItems(data.items || []);
      setTotalPages(data.pagination?.totalPages || 1);
    } finally {
      setLoading(false);
    }
  }, [q, expertise, availability, maxFee, minExp, sort, page]);

  useEffect(() => {
    load();
  }, [load]);

  const chips = [
    expertise ? { label: expertise, onRemove: () => setExpertise("") } : null,
    availability ? { label: availability, onRemove: () => setAvailability("") } : null,
    maxFee ? { label: `Max ₹${maxFee}/hr`, onRemove: () => setMaxFee("") } : null,
    minExp ? { label: `${minExp}+ yrs`, onRemove: () => setMinExp("") } : null,
  ].filter(Boolean) as { label: string; onRemove: () => void }[];

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#0a2e24] dark:text-slate-50">
          Explore Consultants &amp; Advisors
        </h1>
        <p className="text-xs text-slate-600 dark:text-slate-400">
          Book 1:1 sessions with vetted CFOs, lawyers, GTM leaders &amp; fundraising experts. Direct contact stays privacy-protected until payment.
        </p>
      </div>

      <div className="mt-5 flex items-center gap-2.5">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            value={q}
            onChange={(e) => { setQ(e.target.value); setPage(1); }}
            placeholder="Search advisor name, expertise, skill, or city..."
            className="h-10 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-4 text-xs focus:border-[#1d5744] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          />
        </div>
        <FilterTriggerButton
          activeCount={chips.length}
          onClick={() => {
            setDraft({ expertise, availability, maxFee, minExp, sort });
            setDrawerOpen(true);
          }}
        />
      </div>

      <ActiveFilterChips chips={chips} onClearAll={() => { setExpertise(""); setAvailability(""); setMaxFee(""); setMinExp(""); }} />

      {loading ? (
        <BrandLoader />
      ) : (
        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((c) => (
            <Link
              key={c._id}
              href={`/consultancy/${c.slug}`}
              className="ba-card flex flex-col p-5 transition hover:border-[#1d5744]/60"
            >
              <div className="flex items-start gap-3">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-[#0a2e24] text-sm font-bold text-[#dce4c9]">
                  {getInitials(c.name)}
                </div>
                <div className="min-w-0 flex-1">
                  <h2 className="truncate text-sm font-bold text-[#0a2e24] dark:text-slate-50">{c.name}</h2>
                  <p className="line-clamp-1 text-xs text-slate-600 dark:text-slate-400">{c.headline}</p>
                  <div className="mt-1 flex items-center gap-2 text-[11px]">
                    <span className="inline-flex items-center gap-1 font-semibold text-amber-600">
                      <Star className="h-3 w-3 fill-amber-500 text-amber-500" /> {c.rating} ({c.reviewsCount})
                    </span>
                    <span className="text-slate-500">· {c.experienceYears} yrs</span>
                  </div>
                </div>
              </div>

              <div className="mt-3 flex flex-wrap gap-1.5 text-[10px] font-semibold">
                <span className="rounded bg-[#eef3e8] px-2 py-0.5 text-[#0a2e24] dark:bg-emerald-950/60 dark:text-emerald-300">
                  {c.expertiseField}
                </span>
                <span className="inline-flex items-center gap-1 rounded border border-slate-200 px-2 py-0.5 text-slate-600 dark:border-slate-700 dark:text-slate-300">
                  <Lock className="h-2.5 w-2.5" /> Contacts Masked
                </span>
              </div>

              <div className="mt-3 flex flex-wrap gap-1">
                {c.skills?.slice(0, 3).map((s) => (
                  <span key={s} className="rounded bg-[#faf8f4] px-2 py-0.5 text-[10px] text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                    {s}
                  </span>
                ))}
              </div>

              <div className="mt-auto pt-4">
                <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                  <div>
                    <span className="text-base font-bold text-[#0a2e24] dark:text-slate-50">
                      {formatINR(c.hourlyFeeInr)}
                    </span>
                    <span className="text-[11px] text-slate-500"> / hr</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <OutreachButtons
                      targetType="consultant"
                      targetId={c._id}
                      name={c.name}
                      hasEmail={c.hasEmail}
                      canChat={c.canChat}
                      chatUserId={c.chatUserId}
                      creditCost={c.creditCost || 5}
                      creditTier={c.creditTier || "Mid Tier"}
                      compact
                    />
                    {c.hasOpenSlots ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#eef3e8] px-2.5 py-1 text-[10px] font-semibold text-[#0a2e24] dark:bg-emerald-950 dark:text-emerald-300">
                        <CalendarCheck2 className="h-3 w-3" /> {c.openSlotsCount} Slots
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-[10px] font-semibold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                        <Clock className="h-3 w-3" /> Unscheduled
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}

      <Pagination page={page} totalPages={totalPages} onChange={setPage} />

      <FilterDrawer
        open={drawerOpen}
        title="Filter Consultants"
        onClose={() => setDrawerOpen(false)}
        onReset={() => {
          setDraft({ expertise: "", availability: "", maxFee: "", minExp: "", sort: "featured" });
          setExpertise(""); setAvailability(""); setMaxFee(""); setMinExp(""); setSort("featured"); setDrawerOpen(false);
        }}
        onApply={() => {
          setExpertise(draft.expertise); setAvailability(draft.availability); setMaxFee(draft.maxFee);
          setMinExp(draft.minExp); setSort(draft.sort); setPage(1); setDrawerOpen(false);
        }}
      >
        <div>
          <label className="mb-1.5 block text-xs font-semibold">Expertise Field</label>
          <select value={draft.expertise} onChange={(e) => setDraft({ ...draft, expertise: e.target.value })} className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-900">
            <option value="">All Fields</option>
            {CONSULTANT_EXPERTISE_FIELDS.map((f) => <option key={f} value={f}>{f}</option>)}
          </select>
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-semibold">Availability</label>
          <select value={draft.availability} onChange={(e) => setDraft({ ...draft, availability: e.target.value })} className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-900">
            <option value="">Any</option>
            <option value="Available">Available</option>
            <option value="Limited">Limited</option>
          </select>
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-semibold">Max Hourly Fee (₹ INR)</label>
          <input type="number" value={draft.maxFee} onChange={(e) => setDraft({ ...draft, maxFee: e.target.value })} placeholder="e.g. 5000" className="h-10 w-full rounded-lg border border-slate-200 px-3 text-xs dark:border-slate-700 dark:bg-slate-900" />
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-semibold">Min Experience (Years)</label>
          <input type="number" value={draft.minExp} onChange={(e) => setDraft({ ...draft, minExp: e.target.value })} placeholder="e.g. 5" className="h-10 w-full rounded-lg border border-slate-200 px-3 text-xs dark:border-slate-700 dark:bg-slate-900" />
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-semibold">Sort By</label>
          <select value={draft.sort} onChange={(e) => setDraft({ ...draft, sort: e.target.value })} className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-900">
            <option value="featured">Top Recommended</option>
            <option value="fee_asc">Fee: Low to High</option>
            <option value="fee_desc">Fee: High to Low</option>
            <option value="exp_desc">Most Experienced</option>
            <option value="rating">Highest Rated</option>
          </select>
        </div>
      </FilterDrawer>
    </div>
  );
}

export default function ConsultancyPage() {
  return (
    <Suspense fallback={<BrandLoader />}>
      <ConsultancyContent />
    </Suspense>
  );
}
