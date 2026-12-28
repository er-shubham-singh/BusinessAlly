"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, BadgeCheck, Briefcase, Clock, Lock, MapPin, Search, Unlock, Wallet, X } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { formatCompactINR, getInitials } from "@/lib/format";
import { useUI } from "@/lib/ui-context";
import { OutreachButtons } from "@/components/SharedBits";
import { CardSkeletonGrid } from "@/components/ui/Loader";
import { TiltCard3D } from "@/components/TiltCard3D";
import { useInfiniteScroll } from "@/hooks/useInfiniteScroll";

interface PartnerItem {
  _id: string;
  name: string;
  headline: string;
  partnerType: "idea_and_capital" | "operator_to_join" | "both";
  industries: string[];
  skills: string[];
  investmentBudgetInr: number;
  equityPreference: string;
  availability: string;
  experienceYears: number;
  city: string;
  bio: string;
  ideaSummary: string;
  isVerified: boolean;
  isUnlocked?: boolean;
  hasEmail?: boolean;
  hasWhatsapp?: boolean;
  canChat?: boolean;
  chatUserId?: string | null;
  creditCost: number;
  creditTier: string;
}

const TYPE_META: Record<string, { label: string; badge: string }> = {
  idea_and_capital: {
    label: "Idea & Capital",
    badge: "border-[#0a2e24]/25 bg-[#0a2e24] text-[#dce4c9]",
  },
  operator_to_join: {
    label: "Join & Operate",
    badge: "border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-800 dark:bg-sky-950/60 dark:text-sky-300",
  },
  both: {
    label: "Invest & Collaborate",
    badge: "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300",
  },
};

export default function BusinessPartnersPage() {
  const { isProfileUnlocked, openUnlockModal } = useUI();

  const [items, setItems] = useState<PartnerItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [q, setQ] = useState("");
  const [partnerType, setPartnerType] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [viewed, setViewed] = useState<PartnerItem | null>(null);

  const load = useCallback(async () => {
    if (page === 1) setLoading(true);
    else setLoadingMore(true);
    try {
      const qs = new URLSearchParams();
      if (q.trim()) qs.set("q", q.trim());
      if (partnerType) qs.set("partnerType", partnerType);
      qs.set("page", String(page));
      qs.set("limit", "15");
      const data = await apiFetch<{ items: PartnerItem[]; pagination: { totalPages: number } }>(
        `/partners?${qs.toString()}`
      );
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
  }, [q, partnerType, page]);

  useEffect(() => {
    load();
  }, [load]);

  const sentinelRef = useInfiniteScroll({
    hasMore: page < totalPages,
    loading: loading || loadingMore,
    onLoadMore: useCallback(() => setPage((p) => p + 1), []),
  });

  const handleOpen = (item: PartnerItem) => {
    const unlocked = Boolean(item.isUnlocked || isProfileUnlocked("partner", item._id));
    if (unlocked) {
      setViewed(item);
      return;
    }
    openUnlockModal({
      targetType: "partner",
      targetId: item._id,
      name: item.name,
      subtitle: `${TYPE_META[item.partnerType]?.label || "Business Partner"} · ${item.city}`,
      creditCost: item.creditCost || 2,
      creditTier: item.creditTier || "Entry Tier",
      onUnlocked: () => {
        setViewed({ ...item, isUnlocked: true });
        load();
      },
    });
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-6 dark:border-slate-800">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#eef3e8] px-3 py-1 text-[11px] font-bold text-[#0a2e24]">
            <Briefcase className="h-3.5 w-3.5" /> Business Partners Network
          </span>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#0a2e24] dark:text-white sm:text-3xl">
            Partner With Capital, Ideas &amp; Operators
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-500">
            Find silent partners with ideas &amp; capital who need someone to execute, or skilled operators looking to join and build a business with you.
          </p>
        </div>
        <Link href="/register?mode=partner" className="ba-btn-primary rounded-lg px-4 py-2.5 text-xs font-semibold">
          Join as Business Partner →
        </Link>
      </div>

      {/* Filters */}
      <div className="mt-6 flex flex-wrap items-center gap-3">
        <div className="relative min-w-[240px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            value={q}
            onChange={(e) => {
              setPage(1);
              setQ(e.target.value);
            }}
            placeholder="Search partners by name, skill, industry, city..."
            className="h-10 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-xs outline-none focus:border-[#1d5744] dark:border-slate-700 dark:bg-slate-900"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: "", label: "All Partners" },
            { id: "idea_and_capital", label: "Idea & Capital" },
            { id: "operator_to_join", label: "Join & Operate" },
            { id: "both", label: "Invest & Collaborate" },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setPage(1);
                setPartnerType(t.id);
              }}
              className={`rounded-full px-3.5 py-2 text-xs font-semibold transition ${
                partnerType === t.id
                  ? "bg-[#0a2e24] text-[#dce4c9]"
                  : "border border-slate-200 bg-white text-slate-600 hover:border-[#1d5744] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="mt-6">
          <CardSkeletonGrid count={6} />
        </div>
      ) : items.length === 0 ? (
        <div className="ba-card mt-8 p-12 text-center text-sm text-slate-500">
          No business partners match your filter yet.
        </div>
      ) : (
        <>
          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((item) => {
              const meta = TYPE_META[item.partnerType] || TYPE_META.both;
              const unlocked = Boolean(item.isUnlocked || isProfileUnlocked("partner", item._id));
              const cost = item.creditCost || 2;
              const tags = [...(item.industries || []).slice(0, 2), ...(item.skills || []).slice(0, 2)].slice(0, 3);
              return (
                <TiltCard3D key={item._id} className="h-full">
                  <article className="card-3d-shell group flex h-full flex-col justify-between overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:border-[#1d5744] hover:shadow-xl dark:border-slate-800 dark:bg-slate-950">
                    <div>
                      {/* Pine Editorial Card Header */}
                      <div className="relative bg-gradient-to-br from-[#061f18] via-[#0a2e24] to-[#124034] px-4 pb-3 pt-3.5 text-white sm:px-5 sm:pb-4 sm:pt-5">
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-0 opacity-15"
                          style={{
                            backgroundImage: "radial-gradient(#dce4c9 1px, transparent 1px)",
                            backgroundSize: "16px 16px",
                          }}
                        />
                        <div className="relative flex items-start justify-between gap-2">
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/20 bg-[#dce4c9] text-xs font-extrabold text-[#0a2e24] shadow-md sm:h-12 sm:w-12 sm:text-sm">
                            {getInitials(item.name)}
                          </span>
                          <span className="inline-flex items-center gap-1 rounded-full bg-white/95 px-2 py-0.5 text-[10px] font-bold text-[#0a2e24] shadow sm:px-2.5 sm:py-1">
                            {unlocked ? (
                              <>
                                <BadgeCheck className="h-3 w-3 text-[#1d5744]" /> Unlocked
                              </>
                            ) : (
                              <>
                                <Lock className="h-3 w-3 text-amber-600" /> {cost} cr to Unlock
                              </>
                            )}
                          </span>
                        </div>

                        <div className="relative mt-2.5 sm:mt-3.5">
                          <button
                            type="button"
                            onClick={() => handleOpen(item)}
                            className="group/name inline-flex max-w-full items-center gap-1 rounded-lg bg-white/10 px-2 py-0.5 text-left transition hover:bg-white/20"
                          >
                            <h2 className="flex items-center gap-1 truncate text-sm font-bold text-white group-hover/name:underline sm:text-base">
                              <span className="truncate">{item.name}</span>
                              {item.isVerified && (
                                <BadgeCheck className="h-3.5 w-3.5 shrink-0 text-[#9ee0b5] sm:h-4 sm:w-4" />
                              )}
                            </h2>
                            <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-[#9ee0b5]" />
                          </button>
                          <p className="mt-0.5 line-clamp-1 text-[11px] text-[#dce4c9]/90 sm:text-xs">
                            {item.headline}
                          </p>
                        </div>

                        <div className="relative mt-2 flex flex-wrap items-center gap-2 text-[10px] font-medium text-[#dce4c9]/85 sm:mt-3">
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="h-3 w-3 text-[#9ee0b5]" /> {item.city}
                          </span>
                          <span className="opacity-40">•</span>
                          <span className="inline-flex items-center gap-1">
                            <Clock className="h-3 w-3 text-[#9ee0b5]" /> {item.availability}
                          </span>
                        </div>
                      </div>

                      {/* Card Body */}
                      <div className="px-4 pt-3 sm:px-5 sm:pt-4">
                        <p className="line-clamp-1 text-xs leading-relaxed text-slate-600 sm:line-clamp-2 sm:min-h-[34px] dark:text-slate-300">
                          {item.ideaSummary || item.bio || "Open to discussing partnerships and business collaborations."}
                        </p>

                        {/* Clean 2-Column Highlight Metrics */}
                        <div className="mt-2.5 grid grid-cols-2 gap-2 rounded-xl border border-[#e3e8d9] bg-[#faf8f4] p-2 text-[11px] sm:mt-3.5 sm:p-3 sm:text-xs dark:border-slate-800 dark:bg-slate-900">
                          <div>
                            <span className="flex items-center gap-1 text-[9px] font-medium text-slate-500 sm:text-[10px]">
                              <Wallet className="h-3 w-3 text-[#1d5744]" /> Budget
                            </span>
                            <p className="mt-0.5 font-bold text-[#0a2e24] dark:text-white">
                              {item.investmentBudgetInr > 0
                                ? formatCompactINR(item.investmentBudgetInr)
                                : "Flexible"}
                            </p>
                          </div>
                          <div className="border-l border-slate-200/80 pl-3 dark:border-slate-700">
                            <span className="block text-[9px] font-medium text-slate-500 sm:text-[10px]">Experience</span>
                            <p className="mt-0.5 font-bold text-[#1d5744] dark:text-[#9ee0b5]">
                              {item.experienceYears > 0 ? `${item.experienceYears}+ Years` : "Active"}
                            </p>
                          </div>
                        </div>

                        {/* Chips: Partner Type + Industries / Skills */}
                        <div className="mt-2.5 flex flex-wrap gap-1 sm:mt-3 sm:gap-1.5">
                          <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold sm:px-2.5 ${meta.badge}`}>
                            {meta.label}
                          </span>
                          {tags.slice(0, 2).map((tag) => (
                            <span
                              key={tag}
                              className="rounded-full border border-[#d7dec9] bg-[#eef3e8] px-2 py-0.5 text-[10px] font-semibold text-[#0a2e24] sm:px-2.5 dark:border-slate-700 dark:bg-slate-900 dark:text-emerald-300"
                            >
                              {tag}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* Footer Action Bar */}
                    <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 px-4 pb-3 pt-2.5 sm:mt-4 sm:px-5 sm:pb-4 sm:pt-3.5 dark:border-slate-800">
                      <OutreachButtons
                        targetType="partner"
                        targetId={item._id}
                        name={item.name}
                        hasEmail={item.hasEmail}
                        hasWhatsapp={item.hasWhatsapp}
                        canChat={item.canChat}
                        chatUserId={item.chatUserId}
                        creditCost={cost}
                        creditTier={item.creditTier || "Entry Tier"}
                        compact
                      />
                      <button
                        type="button"
                        onClick={() => handleOpen(item)}
                        className="ba-btn-primary inline-flex h-8 shrink-0 items-center gap-1 rounded-full px-3.5 text-[11px] font-semibold"
                      >
                        {unlocked ? (
                          <>
                            <Unlock className="h-3 w-3" /> Open Details
                          </>
                        ) : (
                          <>
                            <Lock className="h-3 w-3" /> Unlock ({cost} cr)
                          </>
                        )}
                      </button>
                    </div>
                  </article>
                </TiltCard3D>
              );
            })}
          </div>
          <div ref={sentinelRef} className="mt-6">
            {loadingMore && <CardSkeletonGrid count={3} />}
          </div>
        </>
      )}

      {/* Unlocked Partner Detail Modal */}
      {viewed && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-950">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-bold text-[#0a2e24] dark:text-white">{viewed.name}</h3>
                <p className="text-xs text-slate-500">{viewed.headline} · {viewed.city}</p>
              </div>
              <button
                type="button"
                onClick={() => setViewed(null)}
                aria-label="Close details"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-100 dark:border-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 space-y-3 text-xs text-slate-700 dark:text-slate-300">
              {viewed.ideaSummary && (
                <div>
                  <p className="font-bold text-[#0a2e24] dark:text-white">Idea / Partnership Goal</p>
                  <p className="mt-0.5 leading-relaxed">{viewed.ideaSummary}</p>
                </div>
              )}
              {viewed.bio && (
                <div>
                  <p className="font-bold text-[#0a2e24] dark:text-white">Background</p>
                  <p className="mt-0.5 leading-relaxed">{viewed.bio}</p>
                </div>
              )}
              <div className="grid grid-cols-2 gap-2 rounded-xl bg-[#faf8f4] p-3 dark:bg-slate-900">
                <div>
                  <span className="text-[10px] text-slate-400">Budget</span>
                  <p className="font-bold">{viewed.investmentBudgetInr > 0 ? formatCompactINR(viewed.investmentBudgetInr) : "Flexible"}</p>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400">Availability</span>
                  <p className="font-bold">{viewed.availability}</p>
                </div>
              </div>
            </div>
            <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
              <OutreachButtons
                targetType="partner"
                targetId={viewed._id}
                name={viewed.name}
                hasEmail={viewed.hasEmail}
                hasWhatsapp={viewed.hasWhatsapp}
                canChat={viewed.canChat}
                chatUserId={viewed.chatUserId}
                creditCost={viewed.creditCost}
                creditTier={viewed.creditTier}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
