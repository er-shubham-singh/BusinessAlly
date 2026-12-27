"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Search } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { FUNDING_ROUNDS, INDUSTRIES, LIFECYCLE_STAGES } from "@/lib/constants";
import { ActiveFilterChips, FilterDrawer, FilterTriggerButton } from "@/components/FilterDrawer";
import { BrandLoader, Pagination } from "@/components/SharedBits";
import { ProjectCard, type ProjectCardData } from "@/components/ProjectCard";

interface Biz {
  _id: string;
  name: string;
  slug: string;
  tagline: string;
  industry: string;
  lifecycleStage: string;
  fundingRound: string;
  city: string;
  coverImage: string;
  revenueInr: number;
  valuationInr: number;
  askingAmountInr: number;
  fundingRaisedInr?: number;
  bidCount?: number;
  totalBidAmountInr?: number;
  bidStatus?: string;
  bidType?: string;
  minBidAmountInr?: number;
  viewCount: number;
  hasEmail?: boolean;
  canChat?: boolean;
  chatUserId?: string | null;
  creditCost?: number;
  creditTier?: string;
}

function BusinessesContent() {
  const sp = useSearchParams();
  const [q, setQ] = useState(sp.get("q") || "");
  const [stage, setStage] = useState("");
  const [industry, setIndustry] = useState("");
  const [offeringType, setOfferingType] = useState(sp.get("offeringType") || "");
  const [fundingRound, setFundingRound] = useState("");
  const [sort, setSort] = useState("featured");
  const [page, setPage] = useState(1);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [draft, setDraft] = useState({ stage: "", industry: "", offeringType: "", fundingRound: "", sort: "featured" });

  const [items, setItems] = useState<Biz[]>([]);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page), limit: "12", sort });
      if (q) params.set("q", q);
      if (stage) params.set("stage", stage);
      if (industry) params.set("industry", industry);
      if (offeringType) params.set("offeringType", offeringType);
      if (fundingRound) params.set("fundingRound", fundingRound);
      const data = await apiFetch<{ items: Biz[]; pagination: { totalPages: number; total: number } }>(
        `/businesses?${params.toString()}`
      );
      setItems(data.items || []);
      setTotalPages(data.pagination?.totalPages || 1);
      setTotal(data.pagination?.total || 0);
    } finally {
      setLoading(false);
    }
  }, [q, stage, industry, offeringType, fundingRound, sort, page]);

  useEffect(() => {
    load();
  }, [load]);

  const activeChips = [
    offeringType ? { label: `Offering: ${offeringType}`, onRemove: () => { setOfferingType(""); setPage(1); } } : null,
    stage ? { label: `Stage: ${stage}`, onRemove: () => { setStage(""); setPage(1); } } : null,
    industry ? { label: `Industry: ${industry}`, onRemove: () => { setIndustry(""); setPage(1); } } : null,
    fundingRound ? { label: `Round: ${fundingRound}`, onRemove: () => { setFundingRound(""); setPage(1); } } : null,
    sort !== "featured" ? { label: `Sort: ${sort}`, onRemove: () => setSort("featured") } : null,
  ].filter(Boolean) as { label: string; onRemove: () => void }[];

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0a2e24] dark:text-slate-50">
            Explore Businesses &amp; Startups
          </h1>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            {total} verified ventures · Values in ₹ INR
          </p>
        </div>
        <Link
          href="/business-panel/projects/new"
          className="ba-btn-primary inline-flex w-fit items-center rounded-lg px-4 py-2 text-xs font-semibold"
        >
          + List Your Business
        </Link>
      </div>

      {/* Search + Universal Filter Trigger */}
      <div className="mt-5 flex items-center gap-2.5">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            value={q}
            onChange={(e) => { setQ(e.target.value); setPage(1); }}
            placeholder="Search startup name, sector, founder, or city..."
            className="h-10 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-4 text-xs focus:border-[#1d5744] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          />
        </div>
        <FilterTriggerButton
          activeCount={activeChips.length}
          onClick={() => {
            setDraft({ stage, industry, offeringType, fundingRound, sort });
            setDrawerOpen(true);
          }}
        />
      </div>

      <ActiveFilterChips
        chips={activeChips}
        onClearAll={() => {
          setOfferingType(""); setStage(""); setIndustry(""); setFundingRound(""); setSort("featured"); setPage(1);
        }}
      />

      {loading ? (
        <BrandLoader />
      ) : items.length === 0 ? (
        <div className="ba-card mt-8 p-12 text-center text-sm text-slate-500">
          No businesses matched your filters. Try adjusting your search criteria.
        </div>
      ) : (
        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((biz) => (
            <ProjectCard key={biz._id} project={biz as ProjectCardData} />
          ))}
        </div>
      )}

      <Pagination page={page} totalPages={totalPages} onChange={setPage} />

      <FilterDrawer
        open={drawerOpen}
        title="Filter Businesses"
        onClose={() => setDrawerOpen(false)}
        onReset={() => {
          setDraft({ stage: "", industry: "", offeringType: "", fundingRound: "", sort: "featured" });
          setOfferingType(""); setStage(""); setIndustry(""); setFundingRound(""); setSort("featured"); setPage(1); setDrawerOpen(false);
        }}
        onApply={() => {
          setOfferingType(draft.offeringType); setStage(draft.stage); setIndustry(draft.industry); setFundingRound(draft.fundingRound); setSort(draft.sort);
          setPage(1); setDrawerOpen(false);
        }}
      >
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-[#0a2e24] dark:text-slate-200">Offering Type</label>
          <select
            value={draft.offeringType}
            onChange={(e) => setDraft({ ...draft, offeringType: e.target.value })}
            className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          >
            <option value="">All (Products &amp; Services)</option>
            <option value="Products">Products</option>
            <option value="Services">Services</option>
            <option value="Products & Services">Products &amp; Services</option>
          </select>
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-[#0a2e24] dark:text-slate-200">Lifecycle Stage</label>
          <select
            value={draft.stage}
            onChange={(e) => setDraft({ ...draft, stage: e.target.value })}
            className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          >
            <option value="">All Stages</option>
            {LIFECYCLE_STAGES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-[#0a2e24] dark:text-slate-200">Industry</label>
          <select
            value={draft.industry}
            onChange={(e) => setDraft({ ...draft, industry: e.target.value })}
            className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          >
            <option value="">All Industries</option>
            {INDUSTRIES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-[#0a2e24] dark:text-slate-200">Funding Round</label>
          <select
            value={draft.fundingRound}
            onChange={(e) => setDraft({ ...draft, fundingRound: e.target.value })}
            className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          >
            <option value="">All Rounds</option>
            {FUNDING_ROUNDS.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-[#0a2e24] dark:text-slate-200">Sort By</label>
          <select
            value={draft.sort}
            onChange={(e) => setDraft({ ...draft, sort: e.target.value })}
            className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          >
            <option value="featured">Featured First</option>
            <option value="newest">Newest Listed</option>
            <option value="valuation_desc">Highest Valuation</option>
            <option value="revenue_desc">Highest Revenue</option>
            <option value="views">Most Viewed</option>
          </select>
        </div>
      </FilterDrawer>
    </div>
  );
}

export default function BusinessesPage() {
  return (
    <Suspense fallback={<BrandLoader />}>
      <BusinessesContent />
    </Suspense>
  );
}
