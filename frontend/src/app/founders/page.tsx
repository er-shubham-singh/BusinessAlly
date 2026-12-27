"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Search, MapPin, Building2 } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { INDUSTRIES } from "@/lib/constants";
import { getInitials } from "@/lib/format";
import { ActiveFilterChips, FilterDrawer, FilterTriggerButton } from "@/components/FilterDrawer";
import { BrandLoader, OutreachButtons, Pagination } from "@/components/SharedBits";

interface FounderItem {
  _id: string;
  name: string;
  roleTitle: string;
  company: string;
  industry: string;
  cohort: string;
  badge: string;
  city: string;
  bio: string;
  stage: string;
  hasEmail: boolean;
  canChat: boolean;
  chatUserId?: string | null;
  creditCost: number;
  creditTier: string;
}

interface TabCounts {
  all: number;
  yc: number;
  innovation: number;
  wtfund: number;
  other: number;
}

function FoundersContent() {
  const sp = useSearchParams();
  const [tab, setTab] = useState("all"); // All default selected
  const [q, setQ] = useState(sp.get("q") || "");
  const [industry, setIndustry] = useState("");
  const [role, setRole] = useState("");
  const [outreach, setOutreach] = useState("");
  const [page, setPage] = useState(1);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [draft, setDraft] = useState({ industry: "", role: "", outreach: "" });

  const [items, setItems] = useState<FounderItem[]>([]);
  const [tabCounts, setTabCounts] = useState<TabCounts>({ all: 0, yc: 0, innovation: 0, wtfund: 0, other: 0 });
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const p = new URLSearchParams({ tab, page: String(page), limit: "24" });
      if (q) p.set("q", q);
      if (industry) p.set("industry", industry);
      if (role) p.set("role", role);
      if (outreach) p.set("outreach", outreach);
      const data = await apiFetch<{ items: FounderItem[]; tabCounts: TabCounts; pagination: { totalPages: number } }>(
        `/founders?${p.toString()}`
      );
      setItems(data.items || []);
      if (data.tabCounts) setTabCounts(data.tabCounts);
      setTotalPages(data.pagination?.totalPages || 1);
    } finally {
      setLoading(false);
    }
  }, [tab, q, industry, role, outreach, page]);

  useEffect(() => {
    load();
  }, [load]);

  const tabs = [
    { id: "all", label: "All", count: tabCounts.all },
    { id: "yc", label: "YC Alumni", count: tabCounts.yc },
    { id: "innovation", label: "BusinessAlly Innovation Alumni", count: tabCounts.innovation },
    { id: "wtfund", label: "WTFund", count: tabCounts.wtfund },
    { id: "other", label: "Other", count: tabCounts.other },
  ];

  const chips = [
    industry ? { label: `Industry: ${industry}`, onRemove: () => { setIndustry(""); setPage(1); } } : null,
    role ? { label: `Role: ${role}`, onRemove: () => { setRole(""); setPage(1); } } : null,
    outreach ? { label: `Outreach: ${outreach}`, onRemove: () => { setOutreach(""); setPage(1); } } : null,
  ].filter(Boolean) as { label: string; onRemove: () => void }[];

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8">
      <h1 className="text-2xl font-bold tracking-tight text-[#0a2e24] dark:text-slate-50">
        Explore Founders
      </h1>
      <p className="text-xs text-slate-600 dark:text-slate-400">
        Strictly curated founder network organized across 5 mutually exclusive cohort tabs.
      </p>

      {/* 5 Tabs with live counts */}
      <div className="mt-5 flex flex-wrap gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
        {tabs.map((t) => {
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => { setTab(t.id); setPage(1); }}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                active
                  ? "bg-[#0a2e24] text-[#dce4c9] dark:bg-emerald-600 dark:text-white"
                  : "border border-slate-200 bg-white text-slate-700 hover:bg-[#eef3e8] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
              }`}
            >
              <span>{t.label}</span>
              <span className={`rounded-full px-1.5 py-0.5 text-[10px] ${active ? "bg-white/15 text-[#dce4c9]" : "bg-[#f1f3f0] text-slate-600 dark:bg-slate-800 dark:text-slate-400"}`}>
                {t.count}
              </span>
            </button>
          );
        })}
      </div>

      <div className="mt-4 flex items-center gap-2.5">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            value={q}
            onChange={(e) => { setQ(e.target.value); setPage(1); }}
            placeholder="Search founder name, startup, or city..."
            className="h-10 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-4 text-xs focus:border-[#1d5744] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          />
        </div>
        <FilterTriggerButton
          activeCount={chips.length}
          onClick={() => {
            setDraft({ industry, role, outreach });
            setDrawerOpen(true);
          }}
        />
      </div>

      <ActiveFilterChips chips={chips} onClearAll={() => { setIndustry(""); setRole(""); setOutreach(""); setPage(1); }} />

      {loading ? (
        <BrandLoader />
      ) : (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((f) => (
            <div key={f._id} className="ba-card flex flex-col p-4">
              <div className="flex items-start gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-[#0a2e24] text-xs font-bold text-[#dce4c9]">
                  {getInitials(f.name)}
                </div>
                <div className="min-w-0 flex-1">
                  <h2 className="truncate text-sm font-bold text-[#0a2e24] dark:text-slate-50">{f.name}</h2>
                  <p className="truncate text-xs text-slate-600 dark:text-slate-400">{f.roleTitle}</p>
                  <p className="mt-0.5 flex items-center gap-1 truncate text-xs font-medium text-[#1d5744] dark:text-emerald-400">
                    <Building2 className="h-3 w-3 shrink-0" /> {f.company}
                  </p>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5 text-[10px] font-semibold">
                <span className="rounded bg-[#eef3e8] px-2 py-0.5 text-[#0a2e24] dark:bg-amber-950/60 dark:text-amber-300">
                  {f.badge || f.cohort}
                </span>
                <span className="rounded border border-slate-200 px-2 py-0.5 text-slate-600 dark:border-slate-700 dark:text-slate-300">
                  {f.industry}
                </span>
              </div>
              <p className="mt-2.5 line-clamp-2 text-xs text-slate-600 dark:text-slate-400">{f.bio}</p>
              <div className="mt-auto flex items-center justify-between border-t border-slate-100 pt-3 mt-4 dark:border-slate-800">
                <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                  <MapPin className="h-3 w-3" /> {f.city}
                </span>
                <OutreachButtons
                  targetType="founder"
                  targetId={f._id}
                  name={f.name}
                  hasEmail={f.hasEmail}
                  canChat={f.canChat}
                  chatUserId={f.chatUserId}
                  creditCost={f.creditCost}
                  creditTier={f.creditTier}
                  compact
                />
              </div>
            </div>
          ))}
        </div>
      )}

      <Pagination page={page} totalPages={totalPages} onChange={setPage} />

      <FilterDrawer
        open={drawerOpen}
        title="Filter Founders"
        onClose={() => setDrawerOpen(false)}
        onReset={() => {
          setDraft({ industry: "", role: "", outreach: "" });
          setIndustry(""); setRole(""); setOutreach(""); setPage(1); setDrawerOpen(false);
        }}
        onApply={() => {
          setIndustry(draft.industry); setRole(draft.role); setOutreach(draft.outreach); setPage(1); setDrawerOpen(false);
        }}
      >
        <div>
          <label className="mb-1.5 block text-xs font-semibold">Industry</label>
          <select value={draft.industry} onChange={(e) => setDraft({ ...draft, industry: e.target.value })} className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-900">
            <option value="">All Industries</option>
            {INDUSTRIES.map((i) => <option key={i} value={i}>{i}</option>)}
          </select>
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-semibold">Role / Title</label>
          <input value={draft.role} onChange={(e) => setDraft({ ...draft, role: e.target.value })} placeholder="e.g., Founder & CEO" className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-900" />
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-semibold">Outreach Availability</label>
          <select value={draft.outreach} onChange={(e) => setDraft({ ...draft, outreach: e.target.value })} className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-900">
            <option value="">All Founders</option>
            <option value="mail">Mail Available</option>
            <option value="chat">Live Chat Verified</option>
            <option value="both">Both</option>
          </select>
        </div>
      </FilterDrawer>
    </div>
  );
}

export default function FoundersPage() {
  return (
    <Suspense fallback={<BrandLoader />}>
      <FoundersContent />
    </Suspense>
  );
}
