"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Search, Clock } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { BLOG_CATEGORIES } from "@/lib/constants";
import { formatDateIN } from "@/lib/format";
import { ActiveFilterChips, FilterDrawer, FilterTriggerButton } from "@/components/FilterDrawer";
import { BrandLoader } from "@/components/SharedBits";

interface Post {
  _id: string;
  title: string;
  slug: string;
  excerpt: string;
  category: string;
  coverImage: string;
  authorName: string;
  readTimeMinutes: number;
  publishAt: string;
}

function BlogContent() {
  const sp = useSearchParams();
  const [q, setQ] = useState(sp.get("q") || "");
  const [category, setCategory] = useState("");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [draftCat, setDraftCat] = useState("");
  const [items, setItems] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const p = new URLSearchParams();
      if (q) p.set("q", q);
      if (category) p.set("category", category);
      const data = await apiFetch<{ items: Post[] }>(`/blogs?${p.toString()}`);
      setItems(data.items || []);
    } finally {
      setLoading(false);
    }
  }, [q, category]);

  useEffect(() => {
    load();
  }, [load]);

  const chips = category ? [{ label: category, onRemove: () => setCategory("") }] : [];

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8">
      <h1 className="text-2xl font-bold tracking-tight text-[#0a2e24] dark:text-slate-50">
        Blog &amp; Insights
      </h1>
      <p className="text-xs text-slate-600 dark:text-slate-400">
        Playbooks on fundraising, finance, compliance, and venture scaling in India.
      </p>

      <div className="mt-5 flex items-center gap-2.5">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search articles and topics..."
            className="h-10 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-4 text-xs focus:border-[#1d5744] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          />
        </div>
        <FilterTriggerButton activeCount={chips.length} onClick={() => { setDraftCat(category); setDrawerOpen(true); }} />
      </div>

      <ActiveFilterChips chips={chips} onClearAll={() => setCategory("")} />

      {loading ? (
        <BrandLoader />
      ) : (
        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((post) => (
            <Link key={post._id} href={`/blog/${post.slug}`} className="ba-card flex flex-col overflow-hidden transition hover:border-[#1d5744]/60">
              <div className="aspect-[16/9] w-full overflow-hidden rounded-none bg-slate-100">
                <img src={post.coverImage} alt={post.title} className="h-full w-full rounded-none object-cover" />
              </div>
              <div className="flex flex-1 flex-col p-4">
                <span className="w-fit rounded bg-[#eef3e8] px-2 py-0.5 text-[10px] font-semibold text-[#0a2e24] dark:bg-emerald-950/60 dark:text-emerald-300">
                  {post.category}
                </span>
                <h2 className="mt-2.5 text-base font-bold text-[#0a2e24] dark:text-slate-50">{post.title}</h2>
                <p className="mt-1.5 line-clamp-2 text-xs text-slate-600 dark:text-slate-400">{post.excerpt}</p>
                <div className="mt-auto flex items-center justify-between border-t border-slate-100 pt-3 mt-4 text-[11px] text-slate-500 dark:border-slate-800">
                  <span>{formatDateIN(post.publishAt)}</span>
                  <span className="inline-flex items-center gap-1"><Clock className="h-3 w-3" /> {post.readTimeMinutes} min read</span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}

      <FilterDrawer
        open={drawerOpen}
        title="Filter Insights"
        onClose={() => setDrawerOpen(false)}
        onReset={() => { setDraftCat(""); setCategory(""); setDrawerOpen(false); }}
        onApply={() => { setCategory(draftCat); setDrawerOpen(false); }}
      >
        <div>
          <label className="mb-1.5 block text-xs font-semibold">Topic / Category</label>
          <select value={draftCat} onChange={(e) => setDraftCat(e.target.value)} className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-900">
            <option value="">All Topics</option>
            {BLOG_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
      </FilterDrawer>
    </div>
  );
}

export default function BlogPage() {
  return (
    <Suspense fallback={<BrandLoader />}>
      <BlogContent />
    </Suspense>
  );
}
