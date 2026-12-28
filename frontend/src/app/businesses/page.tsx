"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Check, Search } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { FUNDING_ROUNDS, INDUSTRIES, LIFECYCLE_STAGES } from "@/lib/constants";
import { ActiveFilterChips, FilterDrawer, FilterTriggerButton } from "@/components/FilterDrawer";
import { CardSkeletonGrid } from "@/components/ui/Loader";
import { ProjectCard, type ProjectCardData } from "@/components/ProjectCard";
import { useInfiniteScroll } from "@/hooks/useInfiniteScroll";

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

function parseListParam(val: string | null): string[] {
  if (!val) return [];
  return [...new Set(val.split(",").map((s) => s.trim()).filter(Boolean))];
}

function BusinessesContent() {
  const sp = useSearchParams();
  const initialCategories = [
    ...new Set([
      ...parseListParam(sp.get("industry")),
      ...parseListParam(sp.get("industries")),
      ...parseListParam(sp.get("category")),
      ...parseListParam(sp.get("categories")),
    ]),
  ];

  const [q, setQ] = useState(sp.get("q") || "");
  const [stage, setStage] = useState("");
  const [selectedIndustries, setSelectedIndustries] = useState<string[]>(initialCategories);
  const [offeringType, setOfferingType] = useState(sp.get("offeringType") || "");
  const [fundingRound, setFundingRound] = useState("");
  const [sort, setSort] = useState("featured");
  const [page, setPage] = useState(1);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [categorySearch, setCategorySearch] = useState("");
  const [draft, setDraft] = useState<{
    stage: string;
    industries: string[];
    offeringType: string;
    fundingRound: string;
    sort: string;
  }>({
    stage: "",
    industries: [],
    offeringType: "",
    fundingRound: "",
    sort: "featured",
  });

  const [items, setItems] = useState<Biz[]>([]);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);

  const load = useCallback(async () => {
    if (page === 1) setLoading(true);
    else setLoadingMore(true);
    try {
      const params = new URLSearchParams({ page: String(page), limit: "15", sort });
      if (q) params.set("q", q);
      if (stage) params.set("stage", stage);
      if (selectedIndustries.length > 0) params.set("industry", selectedIndustries.join(","));
      if (offeringType) params.set("offeringType", offeringType);
      if (fundingRound) params.set("fundingRound", fundingRound);
      const data = await apiFetch<{ items: Biz[]; pagination: { totalPages: number; total: number } }>(
        `/businesses?${params.toString()}`
      );
      const next = data.items || [];
      setItems((prev) => {
        if (page === 1) return next;
        const seen = new Set(prev.map((x) => x._id));
        return [...prev, ...next.filter((x) => !seen.has(x._id))];
      });
      setTotalPages(data.pagination?.totalPages || 1);
      setTotal(data.pagination?.total || 0);
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, [q, stage, selectedIndustries, offeringType, fundingRound, sort, page]);

  useEffect(() => {
    load();
  }, [load]);

  const sentinelRef = useInfiniteScroll({
    hasMore: page < totalPages,
    loading: loading || loadingMore,
    onLoadMore: useCallback(() => setPage((p) => p + 1), []),
  });

  const filteredCategories = useMemo(() => {
    const term = categorySearch.trim().toLowerCase();
    if (!term) return INDUSTRIES;
    return INDUSTRIES.filter((ind) => ind.toLowerCase().includes(term));
  }, [categorySearch]);

  const toggleDraftIndustry = (name: string) => {
    setDraft((prev) => ({
      ...prev,
      industries: prev.industries.includes(name)
        ? prev.industries.filter((i) => i !== name)
        : [...prev.industries, name],
    }));
  };

  const activeChips = [
    offeringType
      ? {
          label: `Offering: ${offeringType}`,
          onRemove: () => {
            setOfferingType("");
            setPage(1);
          },
        }
      : null,
    stage
      ? {
          label: `Stage: ${stage}`,
          onRemove: () => {
            setStage("");
            setPage(1);
          },
        }
      : null,
    ...selectedIndustries.map((ind) => ({
      label: `Category: ${ind}`,
      onRemove: () => {
        setSelectedIndustries((prev) => prev.filter((i) => i !== ind));
        setPage(1);
      },
    })),
    fundingRound
      ? {
          label: `Round: ${fundingRound}`,
          onRemove: () => {
            setFundingRound("");
            setPage(1);
          },
        }
      : null,
    sort !== "featured"
      ? {
          label: `Sort: ${sort}`,
          onRemove: () => setSort("featured"),
        }
      : null,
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
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
            placeholder="Search business name, category, founder, or city..."
            className="h-10 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-4 text-xs focus:border-[#1d5744] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          />
        </div>
        <FilterTriggerButton
          activeCount={activeChips.length}
          onClick={() => {
            setCategorySearch("");
            setDraft({
              stage,
              industries: selectedIndustries,
              offeringType,
              fundingRound,
              sort,
            });
            setDrawerOpen(true);
          }}
        />
      </div>

      <ActiveFilterChips
        chips={activeChips}
        onClearAll={() => {
          setOfferingType("");
          setStage("");
          setSelectedIndustries([]);
          setFundingRound("");
          setSort("featured");
          setPage(1);
        }}
      />

      {loading ? (
        <CardSkeletonGrid count={6} />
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

      <div ref={sentinelRef} className="mt-6">
        {loadingMore && <CardSkeletonGrid count={3} />}
      </div>

      <FilterDrawer
        open={drawerOpen}
        title="Filter Businesses"
        onClose={() => setDrawerOpen(false)}
        onReset={() => {
          setCategorySearch("");
          setDraft({
            stage: "",
            industries: [],
            offeringType: "",
            fundingRound: "",
            sort: "featured",
          });
          setOfferingType("");
          setStage("");
          setSelectedIndustries([]);
          setFundingRound("");
          setSort("featured");
          setPage(1);
          setDrawerOpen(false);
        }}
        onApply={() => {
          setOfferingType(draft.offeringType);
          setStage(draft.stage);
          setSelectedIndustries(draft.industries);
          setFundingRound(draft.fundingRound);
          setSort(draft.sort);
          setPage(1);
          setDrawerOpen(false);
        }}
      >
        {/* Multi-Select Categories / Industries */}
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label className="text-xs font-semibold text-[#0a2e24] dark:text-slate-200">
              Categories / Industries{" "}
              {draft.industries.length > 0 && (
                <span className="ml-1 rounded-full bg-[#0a2e24] px-1.5 py-0.5 text-[10px] font-bold text-[#dce4c9] dark:bg-emerald-500 dark:text-slate-950">
                  {draft.industries.length}
                </span>
              )}
            </label>
            <div className="flex items-center gap-2 text-[11px] font-medium">
              <button
                type="button"
                onClick={() => setDraft((prev) => ({ ...prev, industries: [...INDUSTRIES] }))}
                className="text-[#1d5744] hover:underline dark:text-emerald-400"
              >
                All
              </button>
              {draft.industries.length > 0 && (
                <button
                  type="button"
                  onClick={() => setDraft((prev) => ({ ...prev, industries: [] }))}
                  className="text-slate-500 hover:text-slate-800 hover:underline dark:text-slate-400"
                >
                  Clear
                </button>
              )}
            </div>
          </div>

          <input
            value={categorySearch}
            onChange={(e) => setCategorySearch(e.target.value)}
            placeholder="Filter categories..."
            className="mb-2 h-8 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs focus:border-[#1d5744] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          />

          <div className="max-h-56 space-y-1 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50/50 p-2 dark:border-slate-800 dark:bg-slate-900/50">
            {filteredCategories.length === 0 ? (
              <p className="py-3 text-center text-[11px] text-slate-500">No matching categories</p>
            ) : (
              filteredCategories.map((cat) => {
                const checked = draft.industries.includes(cat);
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => toggleDraftIndustry(cat)}
                    className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition ${
                      checked
                        ? "bg-[#0a2e24] font-semibold text-white dark:bg-[#1d5744]"
                        : "text-slate-700 hover:bg-[#eef1e8] dark:text-slate-300 dark:hover:bg-white/10"
                    }`}
                  >
                    <span className="truncate">{cat}</span>
                    <span
                      className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                        checked
                          ? "border-[#dce4c9] bg-[#dce4c9] text-[#0a2e24]"
                          : "border-slate-300 bg-white dark:border-slate-600 dark:bg-slate-800"
                      }`}
                    >
                      {checked && <Check size={11} strokeWidth={3} />}
                    </span>
                  </button>
                );
              })
            )}
          </div>
          <p className="mt-1 text-[10px] text-slate-500">
            Select one or more categories to match businesses in any of them.
          </p>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-[#0a2e24] dark:text-slate-200">
            Offering Type
          </label>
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
          <label className="mb-1.5 block text-xs font-semibold text-[#0a2e24] dark:text-slate-200">
            Lifecycle Stage
          </label>
          <select
            value={draft.stage}
            onChange={(e) => setDraft({ ...draft, stage: e.target.value })}
            className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          >
            <option value="">All Stages</option>
            {LIFECYCLE_STAGES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-[#0a2e24] dark:text-slate-200">
            Funding Round
          </label>
          <select
            value={draft.fundingRound}
            onChange={(e) => setDraft({ ...draft, fundingRound: e.target.value })}
            className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          >
            <option value="">All Rounds</option>
            {FUNDING_ROUNDS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-[#0a2e24] dark:text-slate-200">
            Sort By
          </label>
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
    <Suspense
      fallback={
        <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8">
          <CardSkeletonGrid count={6} />
        </div>
      }
    >
      <BusinessesContent />
    </Suspense>
  );
}
