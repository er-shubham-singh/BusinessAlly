"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Search, Star, Clock, Download, Award, ArrowUpRight } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { COURSE_CATEGORIES } from "@/lib/constants";
import { formatINR } from "@/lib/format";
import { ActiveFilterChips, FilterDrawer, FilterTriggerButton } from "@/components/FilterDrawer";
import { CardSkeletonGrid } from "@/components/ui/Loader";
import { useInfiniteScroll } from "@/hooks/useInfiniteScroll";

interface CourseItem {
  _id: string;
  title: string;
  slug: string;
  subtitle: string;
  category: string;
  level: string;
  instructorName: string;
  priceInr: number;
  originalPriceInr: number;
  thumbnailUrl: string;
  rating: number;
  totalDurationHours: number;
  enrolledCount: number;
}

function CoursesContent() {
  const sp = useSearchParams();
  const [q, setQ] = useState(sp.get("q") || "");
  const [category, setCategory] = useState("");
  const [level, setLevel] = useState("");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [draft, setDraft] = useState({ category: "", level: "" });

  const [items, setItems] = useState<CourseItem[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);

  const load = useCallback(async () => {
    if (page === 1) setLoading(true);
    else setLoadingMore(true);
    try {
      const p = new URLSearchParams({ page: String(page), limit: "15" });
      if (q) p.set("q", q);
      if (category) p.set("category", category);
      if (level) p.set("level", level);
      const data = await apiFetch<{ items: CourseItem[]; pagination?: { totalPages: number } }>(`/courses?${p.toString()}`);
      const next = data.items || [];
      setItems((prev) => {
        if (page === 1) return next;
        const seen = new Set(prev.map((x) => x._id));
        return [...prev, ...next.filter((x) => !seen.has(x._id))];
      });
      setTotalPages(data.pagination?.totalPages || 1);
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, [q, category, level, page]);

  useEffect(() => {
    load();
  }, [load]);

  const sentinelRef = useInfiniteScroll({
    hasMore: page < totalPages,
    loading: loading || loadingMore,
    onLoadMore: useCallback(() => setPage((p) => p + 1), []),
  });

  const chips = [
    category ? { label: category, onRemove: () => setCategory("") } : null,
    level ? { label: `Level: ${level}`, onRemove: () => setLevel("") } : null,
  ].filter(Boolean) as { label: string; onRemove: () => void }[];

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8">
      <h1 className="text-2xl font-bold tracking-tight text-[#0a2e24] dark:text-slate-50">
        Executive Courses
      </h1>
      <p className="text-xs text-slate-600 dark:text-slate-400">
        Download the free PDF syllabus before enrolling in HD video masterclasses.
      </p>

      <div className="mt-5 flex items-center gap-2.5">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search courses, instructors, topics..."
            className="h-10 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-4 text-xs focus:border-[#1d5744] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          />
        </div>
        <FilterTriggerButton activeCount={chips.length} onClick={() => { setDraft({ category, level }); setDrawerOpen(true); }} />
      </div>

      <ActiveFilterChips chips={chips} onClearAll={() => { setCategory(""); setLevel(""); }} />

      {loading ? (
        <div className="mt-6"><CardSkeletonGrid count={6} /></div>
      ) : (
        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((c) => {
            const disc = c.originalPriceInr > c.priceInr ? Math.round(((c.originalPriceInr - c.priceInr) / c.originalPriceInr) * 100) : 0;
            return (
              <div key={c._id} className="ba-card flex flex-col overflow-hidden transition hover:border-[#1d5744]/60">
                <Link href={`/courses/${c.slug}`} className="relative block aspect-[16/9] w-full overflow-hidden rounded-none bg-slate-100">
                  <img src={c.thumbnailUrl} alt={c.title} className="h-full w-full rounded-none object-cover" />
                  <span className="absolute right-2.5 top-2.5 inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-0.5 text-[10px] font-bold text-[#0a2e24] shadow">
                    <Award className="h-3 w-3 text-[#1d5744]" /> Certificate
                  </span>
                  {disc > 0 && (
                    <span className="absolute left-2.5 top-2.5 rounded-full bg-[#0a2e24] px-2 py-0.5 text-[10px] font-bold text-[#dce4c9]">
                      {disc}% OFF
                    </span>
                  )}
                </Link>
                <div className="flex flex-1 flex-col p-3.5 sm:p-4">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="rounded bg-[#eef3e8] px-2 py-0.5 font-semibold text-[#0a2e24] dark:bg-indigo-950/60 dark:text-indigo-300">
                      {c.category}
                    </span>
                    <span className="inline-flex items-center gap-1 font-semibold text-amber-600">
                      <Star className="h-3 w-3 fill-amber-500 text-amber-500" /> {c.rating}
                    </span>
                  </div>
                  <Link href={`/courses/${c.slug}`} className="group/name mt-2 inline-flex items-start gap-1 rounded-lg bg-[#eef3e8]/60 px-2 py-1 hover:bg-[#dce4c9]">
                    <h2 className="line-clamp-2 flex-1 text-sm font-bold text-[#0a2e24] group-hover/name:underline dark:text-slate-50">{c.title}</h2>
                    <ArrowUpRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#1d5744]" />
                  </Link>
                  <p className="mt-1.5 line-clamp-1 text-xs text-slate-600 sm:line-clamp-2 dark:text-slate-400">{c.subtitle}</p>
                  <p className="mt-2 text-[11px] text-slate-500">{c.instructorName} · {c.level} · <Clock className="inline h-3 w-3" /> {c.totalDurationHours}h</p>
                  <div className="mt-auto flex items-center justify-between border-t border-slate-100 pt-3 mt-3 dark:border-slate-800">
                    <div className="flex items-baseline gap-1.5">
                      <span className="text-base font-bold text-[#0a2e24] dark:text-slate-50">{formatINR(c.priceInr)}</span>
                      {c.originalPriceInr > c.priceInr && (
                        <span className="text-[11px] text-slate-400 line-through">{formatINR(c.originalPriceInr)}</span>
                      )}
                    </div>
                    <a
                      href={`/api/v1/courses/${c.slug}/syllabus.pdf`}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1d5744] hover:underline dark:text-emerald-400"
                    >
                      <Download className="h-3.5 w-3.5" /> Syllabus PDF
                    </a>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
      <div ref={sentinelRef} className="mt-6">{loadingMore && <CardSkeletonGrid count={3} />}</div>

      <FilterDrawer
        open={drawerOpen}
        title="Filter Courses"
        onClose={() => setDrawerOpen(false)}
        onReset={() => { setDraft({ category: "", level: "" }); setCategory(""); setLevel(""); setDrawerOpen(false); }}
        onApply={() => { setCategory(draft.category); setLevel(draft.level); setDrawerOpen(false); }}
      >
        <div>
          <label className="mb-1.5 block text-xs font-semibold">Category</label>
          <select value={draft.category} onChange={(e) => setDraft({ ...draft, category: e.target.value })} className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-900">
            <option value="">All Categories</option>
            {COURSE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-semibold">Skill Level</label>
          <select value={draft.level} onChange={(e) => setDraft({ ...draft, level: e.target.value })} className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-900">
            <option value="">All Levels</option>
            {["Beginner", "Intermediate", "Advanced", "All Levels"].map((l) => <option key={l} value={l}>{l}</option>)}
          </select>
        </div>
      </FilterDrawer>
    </div>
  );
}

export default function CoursesPage() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-[1440px] px-4 py-8"><CardSkeletonGrid count={6} /></div>}>
      <CoursesContent />
    </Suspense>
  );
}
