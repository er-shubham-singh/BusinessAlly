"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import { BadgeCheck, Clock, ExternalLink, Globe, MapPin, Search } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { INDUSTRIES, INVESTOR_TYPE_GROUPS, LIFECYCLE_STAGES } from "@/lib/constants";
import { formatCompactINR } from "@/lib/format";
import { ActiveFilterChips, FilterDrawer, FilterTriggerButton } from "@/components/FilterDrawer";
import { BrandLoader, OutreachButtons, Pagination } from "@/components/SharedBits";
import { InvestorOnboardModal } from "@/components/InvestorOnboardModal";
import { TiltCard3D } from "@/components/TiltCard3D";

interface InvestorItem {
  _id: string;
  name: string;
  type: string;
  thesis?: string;
  bio?: string;
  location?: string;
  industries?: string[];
  stages?: string[];
  focusLifecycleStages?: string[];
  ticketSize?: { min?: number; max?: number };
  portfolio?: string[];
  dealsCompleted?: number;
  website?: string;
  linkedin?: string;
  isVerified?: boolean;
  hasEmail?: boolean;
  canChat?: boolean;
  chatUserId?: string | null;
  creditCost?: number;
  creditTier?: string;
}

function InvestorsContent() {
  const [search, setSearch] = useState("");
  const [type, setType] = useState("");
  const [industry, setIndustry] = useState("");
  const [lifecycleStage, setLifecycleStage] = useState("");
  const [contact, setContact] = useState("");
  const [page, setPage] = useState(1);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [draft, setDraft] = useState({ type: "", industry: "", lifecycleStage: "", contact: "" });

  const [items, setItems] = useState<InvestorItem[]>([]);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page), limit: "18" });
      if (search.trim()) params.set("search", search.trim());
      if (type) params.set("type", type);
      if (industry) params.set("industry", industry);
      if (lifecycleStage) params.set("lifecycleStage", lifecycleStage);
      if (contact) params.set("contact", contact);
      const data = await apiFetch<{
        items?: InvestorItem[];
        investors?: InvestorItem[];
        pagination?: { totalPages: number; total: number };
      }>(`/investors?${params.toString()}`);
      setItems(data.items || data.investors || []);
      setTotalPages(data.pagination?.totalPages || 1);
      setTotal(data.pagination?.total || 0);
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [search, type, industry, lifecycleStage, contact, page]);

  useEffect(() => {
    const t = setTimeout(load, 180);
    return () => clearTimeout(t);
  }, [load]);

  const contactLabelMap: Record<string, string> = {
    email: "Mail Available",
    chat: "Chat Available",
    both: "Mail & Chat",
  };

  const activeChips = [
    type ? { label: type, onRemove: () => { setType(""); setPage(1); } } : null,
    industry ? { label: industry, onRemove: () => { setIndustry(""); setPage(1); } } : null,
    lifecycleStage ? { label: lifecycleStage, onRemove: () => { setLifecycleStage(""); setPage(1); } } : null,
    contact ? { label: contactLabelMap[contact] || contact, onRemove: () => { setContact(""); setPage(1); } } : null,
  ].filter(Boolean) as { label: string; onRemove: () => void }[];

  return (
    <main>
      <section className="section-indigo border-b border-slate-200">
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-5 px-5 py-10 md:flex-row md:items-end md:px-8">
          <div>
            <p className="inline-flex items-center gap-2 text-xs font-semibold text-[#1d5744]">
              <Clock size={14} /> Investors Network
            </p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950 md:text-4xl">
              Capital backing every type of business
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-slate-600">
              Angels, VC firms, family offices, RBF lenders, banks/NBFCs, corporate investors, and syndicates actively backing registered businesses across India &amp; globally.
            </p>
          </div>
          <InvestorOnboardModal onSaved={load} />
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-5 py-8 md:px-8">
        <div className="flex items-center gap-2.5">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              placeholder="Search investors, theses, industries, or cities..."
              className="h-10 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-4 text-xs focus:border-[#1d5744] focus:outline-none"
            />
          </div>
          <FilterTriggerButton
            activeCount={activeChips.length}
            onClick={() => {
              setDraft({ type, industry, lifecycleStage, contact });
              setDrawerOpen(true);
            }}
          />
        </div>

        <ActiveFilterChips
          chips={activeChips}
          onClearAll={() => {
            setType(""); setIndustry(""); setLifecycleStage(""); setContact(""); setPage(1);
          }}
        />

        {total > 0 && (
          <p className="mt-5 text-xs text-slate-600">
            Showing <strong className="text-slate-950">{items.length}</strong> of{" "}
            <strong className="text-slate-950">{total.toLocaleString("en-IN")}</strong> investors
          </p>
        )}

        {loading ? (
          <BrandLoader label="Loading investors..." />
        ) : items.length ? (
          <>
            <div className="mt-5 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {items.map((investor) => (
                <TiltCard3D key={investor._id} className="h-full">
                  <article className="card-3d-shell flex h-full flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 shadow-sm hover:border-[#1d5744] hover:shadow-xl">
                    <div>
                      <div className="flex items-center gap-4">
                        <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#0a2e24] text-lg font-bold text-[#dce4c9]">
                          {investor.name?.charAt(0)}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <p className="truncate font-semibold text-slate-950">{investor.name}</p>
                            {investor.isVerified && <BadgeCheck size={16} className="shrink-0 text-[#1d5744]" />}
                          </div>
                          <p className="text-xs font-medium text-slate-500">{investor.type}</p>
                        </div>
                      </div>

                      {investor.thesis && (
                        <p className="mt-4 line-clamp-3 text-sm leading-6 text-slate-600">{investor.thesis}</p>
                      )}

                      {investor.focusLifecycleStages && investor.focusLifecycleStages.length > 0 && (
                        <div className="mt-4 flex flex-wrap gap-1.5">
                          {investor.focusLifecycleStages.slice(0, 4).map((st) => (
                            <span key={st} className="rounded-full bg-[#eef1e8] px-2.5 py-0.5 text-[11px] font-semibold text-[#0a2e24]">
                              {st}
                            </span>
                          ))}
                          {(investor.dealsCompleted || 0) > 0 && (
                            <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                              {investor.dealsCompleted} deals
                            </span>
                          )}
                        </div>
                      )}

                      <div className="mt-4 rounded-2xl bg-[#faf8f4] p-3 text-xs">
                        <div className="flex justify-between text-slate-600">
                          <span>Ticket Range</span>
                          <strong className="text-slate-950">
                            {investor.ticketSize?.min || investor.ticketSize?.max
                              ? `${formatCompactINR(investor.ticketSize.min || 0)} – ${formatCompactINR(investor.ticketSize.max || 0)}`
                              : "Flexible"}
                          </strong>
                        </div>
                        {investor.industries && investor.industries.length > 0 && (
                          <p className="mt-1.5 line-clamp-2 text-slate-500">
                            Sectors: <span className="text-slate-800">{investor.industries.slice(0, 4).join(" · ")}</span>
                          </p>
                        )}
                        {investor.portfolio && investor.portfolio.length > 0 && (
                          <p className="mt-1 line-clamp-1 text-slate-500">
                            Portfolio: <span className="text-slate-800">{investor.portfolio.slice(0, 3).join(", ")}</span>
                            {investor.portfolio.length > 3 && ` +${investor.portfolio.length - 3}`}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="mt-5 flex items-center justify-between gap-2 border-t border-slate-100 pt-4 text-xs text-slate-500">
                      <span className="inline-flex min-w-0 items-center gap-1 truncate">
                        <MapPin size={13} className="shrink-0" />
                        <span className="truncate">{investor.location || "India / Global"}</span>
                      </span>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <OutreachButtons
                          targetType="investor"
                          targetId={investor._id}
                          name={investor.name}
                          hasEmail={investor.hasEmail}
                          canChat={investor.canChat}
                          chatUserId={investor.chatUserId}
                          creditCost={investor.creditCost || 5}
                          creditTier={investor.creditTier || "Mid Tier"}
                          compact
                        />
                        {investor.website && (
                          <a
                            href={investor.website}
                            target="_blank"
                            rel="noreferrer"
                            title="Visit website"
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:border-[#1d5744] hover:text-[#0a2e24]"
                          >
                            <Globe size={13} />
                          </a>
                        )}
                        {investor.linkedin && (
                          <a
                            href={investor.linkedin}
                            target="_blank"
                            rel="noreferrer"
                            title="Open LinkedIn"
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:border-[#1d5744] hover:text-[#0a2e24]"
                          >
                            <ExternalLink size={12} />
                          </a>
                        )}
                      </div>
                    </div>
                  </article>
                </TiltCard3D>
              ))}
            </div>
            <Pagination page={page} totalPages={totalPages} onChange={setPage} />
          </>
        ) : (
          <div className="mt-9 rounded-3xl border border-dashed border-slate-300 py-16 text-center">
            <p className="font-semibold text-slate-900">No matching investors yet</p>
            <p className="mt-2 text-sm text-slate-500">
              Try another filter or register your investor thesis to appear in the directory.
            </p>
          </div>
        )}
      </section>

      <FilterDrawer
        open={drawerOpen}
        title="Filter Investors"
        onClose={() => setDrawerOpen(false)}
        onReset={() => {
          setDraft({ type: "", industry: "", lifecycleStage: "", contact: "" });
          setType(""); setIndustry(""); setLifecycleStage(""); setContact(""); setPage(1); setDrawerOpen(false);
        }}
        onApply={() => {
          setType(draft.type); setIndustry(draft.industry); setLifecycleStage(draft.lifecycleStage); setContact(draft.contact);
          setPage(1); setDrawerOpen(false);
        }}
      >
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-[#0a2e24]">Contact / Outreach Availability</label>
          <select
            value={draft.contact}
            onChange={(e) => setDraft({ ...draft, contact: e.target.value })}
            className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs"
          >
            <option value="">All Contacts</option>
            <option value="email">Mail Available</option>
            <option value="chat">Chat Available</option>
            <option value="both">Both Mail &amp; Chat</option>
          </select>
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-[#0a2e24]">Investor Type (All Categories)</label>
          <select
            value={draft.type}
            onChange={(e) => setDraft({ ...draft, type: e.target.value })}
            className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs"
          >
            <option value="">All Investor Types</option>
            {INVESTOR_TYPE_GROUPS.map((grp) => (
              <optgroup key={grp.group} label={grp.group}>
                {grp.types.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </optgroup>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-[#0a2e24]">Target Business Stage</label>
          <select
            value={draft.lifecycleStage}
            onChange={(e) => setDraft({ ...draft, lifecycleStage: e.target.value })}
            className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs"
          >
            <option value="">All Stages</option>
            {LIFECYCLE_STAGES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-[#0a2e24]">Industry Focus</label>
          <select
            value={draft.industry}
            onChange={(e) => setDraft({ ...draft, industry: e.target.value })}
            className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs"
          >
            <option value="">All Industries</option>
            {INDUSTRIES.map((ind) => <option key={ind} value={ind}>{ind}</option>)}
          </select>
        </div>
      </FilterDrawer>
    </main>
  );
}

export default function InvestorsPage() {
  return (
    <Suspense fallback={<BrandLoader />}>
      <InvestorsContent />
    </Suspense>
  );
}
