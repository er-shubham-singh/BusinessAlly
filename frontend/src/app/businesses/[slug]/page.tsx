"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  Bookmark,
  CheckCircle2,
  ExternalLink,
  FileText,
  Globe,
  MapPin,
  PlayCircle,
  TrendingUp,
  Users,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import { formatCompactINR } from "@/lib/format";
import { useAuth } from "@/lib/auth-context";
import { useUI } from "@/lib/ui-context";
import { BrandLoader, OutreachButtons } from "@/components/SharedBits";
import { PlaceBidModal } from "@/components/PlaceBidModal";
import { formatBidderCount, formatINR, getBidStatusMeta } from "@/lib/format";

interface BizDetail {
  _id: string;
  name: string;
  slug: string;
  tagline: string;
  shortDescription?: string;
  description: string;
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
  lifecycleStage: string;
  city: string;
  country?: string;
  foundedYear: number;
  teamSize: string;
  website: string;
  pitchDeckUrl?: string;
  videoUrl?: string;
  coverImage: string;
  logoUrl?: string;
  gallery?: string[];
  founderName: string;
  founderTitle: string;
  founderBio?: string;
  founderLinkedin?: string;
  team?: { name?: string; role?: string; linkedin?: string; bio?: string }[];
  tags?: string[];
  revenueInr: number;
  valuationInr: number;
  askingAmountInr?: number;
  fundingRaisedInr?: number;
  minBidAmountInr?: number;
  bidStatus?: string;
  bidType?: string;
  bidCount?: number;
  totalBidAmountInr?: number;
  recentBids?: {
    _id: string;
    investorName?: string;
    investorType?: string;
    organization?: string;
    amountInr: number;
    equityPct?: number;
    bidType?: string;
    status: string;
    createdAt?: string;
  }[];
  traction?: {
    monthlyRevenue?: string;
    activeUsers?: string;
    growthRateMoM?: string;
    payingCustomers?: string;
    keyMilestone?: string;
  };
  tractionHighlights: string[];
  hasEmail?: boolean;
  canChat?: boolean;
  chatUserId?: string | null;
  creditCost?: number;
  creditTier?: string;
}

export default function BusinessDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const { user } = useAuth();
  const { toast } = useUI();
  const [biz, setBiz] = useState<BizDetail | null>(null);
  const [loading, setLoading] = useState(true);

  const loadBiz = () => {
    apiFetch<{ business: BizDetail }>(`/businesses/${slug}`)
      .then((d) => setBiz(d.business))
      .catch(() => setBiz(null))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadBiz();
  }, [slug]);

  if (loading) return <BrandLoader />;
  if (!biz) return <div className="mx-auto max-w-2xl px-4 py-20 text-center text-sm">Business not found.</div>;

  const tractionTiles = [
    { label: "Annual Revenue", value: biz.revenueInr ? formatCompactINR(biz.revenueInr) : "" },
    { label: "Monthly Revenue", value: biz.traction?.monthlyRevenue || "" },
    { label: "Active Users", value: biz.traction?.activeUsers || "" },
    { label: "Paying Customers", value: biz.traction?.payingCustomers || "" },
    { label: "Growth Rate", value: biz.traction?.growthRateMoM || "" },
    { label: "Est. Valuation", value: biz.valuationInr ? formatCompactINR(biz.valuationInr) : "" },
  ].filter((t) => t.value);

  const storyBlocks = [
    { title: "Problem We Solve", text: biz.problemStatement },
    { title: "Our Solution", text: biz.proposedSolution },
    { title: "Unique Value Proposition", text: biz.uniqueValueProposition },
    { title: "Business Model", text: biz.businessModel },
    { title: "Target Market", text: biz.targetMarket },
    { title: "Competitive Landscape", text: biz.competitors },
  ].filter((s) => s.text);

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6">
      <Link href="/businesses" className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1d5744] hover:underline dark:text-emerald-400">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to Businesses
      </Link>

      <div className="ba-card mt-4 overflow-hidden">
        <div className="aspect-[21/9] w-full overflow-hidden rounded-none bg-slate-100">
          <img
            src={biz.coverImage || "https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=1200&q=80"}
            alt={biz.name}
            className="h-full w-full rounded-none object-cover"
          />
        </div>

        <div className="p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              {biz.logoUrl && (
                <img src={biz.logoUrl} alt={`${biz.name} logo`} className="h-12 w-12 shrink-0 rounded-lg border border-slate-200 object-cover" />
              )}
              <div>
                <div className="flex flex-wrap gap-2 text-[11px] font-semibold">
                  <span className="rounded bg-[#eef3e8] px-2.5 py-0.5 text-[#0a2e24] dark:bg-emerald-950 dark:text-emerald-300">{biz.industry}</span>
                  <span className="rounded border border-slate-200 px-2.5 py-0.5 dark:border-slate-700">{biz.lifecycleStage}</span>
                  {biz.offeringType && (
                    <span className="rounded border border-[#c8d4b4] bg-[#faf8f4] px-2.5 py-0.5 text-[#0a2e24]">{biz.offeringType}</span>
                  )}
                </div>
                <h1 className="mt-2.5 text-2xl font-bold text-[#0a2e24] dark:text-slate-50">{biz.name}</h1>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{biz.tagline || biz.shortDescription}</p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {user && (
                <button
                  type="button"
                  onClick={async () => {
                    const res = await apiFetch<{ saved: boolean }>(`/businesses/${biz._id}/toggle-save`, { method: "POST" });
                    toast(res.saved ? "Saved to your list." : "Removed from saved.", "info");
                  }}
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 px-3 text-xs font-semibold hover:bg-[#eef3e8] dark:border-slate-700"
                >
                  <Bookmark className="h-3.5 w-3.5" /> Save
                </button>
              )}
              <OutreachButtons
                targetType="business"
                targetId={biz._id}
                name={biz.name}
                hasEmail={biz.hasEmail}
                canChat={biz.canChat}
                chatUserId={biz.chatUserId}
                creditCost={biz.creditCost}
                creditTier={biz.creditTier}
              />
            </div>
          </div>

          {tractionTiles.length > 0 && (
            <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {tractionTiles.map((m) => (
                <div key={m.label} className="rounded-xl border border-slate-200 bg-[#faf8f4] p-3.5 dark:border-slate-800 dark:bg-slate-900">
                  <p className="text-[11px] text-slate-500">{m.label}</p>
                  <p className="mt-1 text-base font-bold text-[#0a2e24] dark:text-slate-50">{m.value}</p>
                </div>
              ))}
            </div>
          )}

          <div className="mt-6 grid gap-6 lg:grid-cols-3">
            <div className="space-y-6 lg:col-span-2">
              {(biz.description || biz.shortDescription) && (
                <div>
                  <h2 className="text-sm font-bold text-[#0a2e24] dark:text-slate-50">About the Business</h2>
                  <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                    {biz.description || biz.shortDescription}
                  </p>
                </div>
              )}

              {biz.products && biz.products.length > 0 && (
                <div>
                  <h2 className="text-sm font-bold text-[#0a2e24] dark:text-slate-50">Products Listed</h2>
                  <div className="mt-2.5 grid gap-3 sm:grid-cols-2">
                    {biz.products.map((prod, idx) => (
                      <div key={idx} className="rounded-xl border border-slate-200 bg-[#faf8f4] p-4 dark:border-slate-800 dark:bg-slate-900">
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-sm font-bold text-[#0a2e24] dark:text-slate-100">{prod.name}</p>
                          {prod.priceInr ? (
                            <span className="shrink-0 rounded bg-[#e9eee0] px-2 py-0.5 text-[11px] font-bold text-[#0a2e24]">
                              {formatCompactINR(prod.priceInr)}
                            </span>
                          ) : null}
                        </div>
                        {prod.description && <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400">{prod.description}</p>}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {biz.services && biz.services.length > 0 && (
                <div>
                  <h2 className="text-sm font-bold text-[#0a2e24] dark:text-slate-50">Services Offered</h2>
                  <div className="mt-2.5 grid gap-3 sm:grid-cols-2">
                    {biz.services.map((svc, idx) => (
                      <div key={idx} className="rounded-xl border border-slate-200 bg-[#f0f3ee] p-4 dark:border-slate-800 dark:bg-slate-900">
                        <p className="text-sm font-bold text-[#0a2e24] dark:text-slate-100">{svc.name}</p>
                        {svc.description && <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400">{svc.description}</p>}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {storyBlocks.length > 0 && (
                <div className="grid gap-3 sm:grid-cols-2">
                  {storyBlocks.map((block) => (
                    <div key={block.title} className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-[#1d5744] dark:text-emerald-400">{block.title}</h3>
                      <p className="mt-1.5 whitespace-pre-line text-xs leading-relaxed text-slate-700 dark:text-slate-300">{block.text}</p>
                    </div>
                  ))}
                </div>
              )}

              {(biz.traction?.keyMilestone || biz.tractionHighlights?.length > 0) && (
                <div>
                  <h2 className="text-sm font-bold text-[#0a2e24] dark:text-slate-50">Key Highlights &amp; Milestones</h2>
                  <ul className="mt-2 space-y-2">
                    {biz.traction?.keyMilestone && (
                      <li className="flex items-start gap-2 text-xs font-semibold text-slate-800 dark:text-slate-200">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#1d5744] dark:text-emerald-400" />
                        {biz.traction.keyMilestone}
                      </li>
                    )}
                    {biz.tractionHighlights.map((t) => (
                      <li key={t} className="flex items-start gap-2 text-xs text-slate-700 dark:text-slate-300">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#1d5744] dark:text-emerald-400" />
                        {t}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {biz.team && biz.team.length > 0 && (
                <div>
                  <h2 className="text-sm font-bold text-[#0a2e24] dark:text-slate-50">Leadership Team</h2>
                  <div className="mt-2.5 grid gap-3 sm:grid-cols-2">
                    {biz.team.map((m, i) => (
                      <div key={i} className="rounded-xl border border-slate-200 bg-[#faf8f4] p-3.5 dark:border-slate-800 dark:bg-slate-900">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-xs font-bold text-[#0a2e24] dark:text-slate-100">{m.name}</p>
                            <p className="text-[11px] font-medium text-[#1d5744] dark:text-emerald-400">{m.role}</p>
                          </div>
                          {m.linkedin && (
                            <a href={m.linkedin} target="_blank" rel="noreferrer" className="text-[10px] font-semibold text-slate-500 hover:text-[#0a2e24] hover:underline">
                              LinkedIn ↗
                            </a>
                          )}
                        </div>
                        {m.bio && <p className="mt-1.5 text-[11px] text-slate-600 dark:text-slate-400">{m.bio}</p>}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {biz.gallery && biz.gallery.length > 0 && (
                <div>
                  <h2 className="text-sm font-bold text-[#0a2e24] dark:text-slate-50">Gallery</h2>
                  <div className="mt-2.5 grid grid-cols-2 gap-3 sm:grid-cols-3">
                    {biz.gallery.map((imgUrl, i) => (
                      <div key={i} className="aspect-video overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
                        <img src={imgUrl} alt={`${biz.name} gallery ${i + 1}`} className="h-full w-full object-cover" />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Live Investor Bidding Orderbook (matches investorBuddy) */}
              <div id="bidding" className="scroll-mt-24 overflow-hidden rounded-2xl border border-[#c8d4b4] bg-white dark:border-slate-800 dark:bg-slate-900">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#d7dec9] bg-[#eef1e8]/60 px-5 py-4 dark:border-slate-800 dark:bg-slate-950/60">
                  <div>
                    <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#1d5744]">
                      <Users size={13} /> Live Investor Interest
                    </p>
                    <h2 className="mt-0.5 text-base font-bold text-[#0a2e24] dark:text-slate-50">
                      {formatBidderCount(biz.bidCount || 0)}
                    </h2>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full border border-[#c8d4b4] bg-white px-2.5 py-0.5 text-[11px] font-semibold text-[#0a2e24]">
                      {biz.bidType || "Equity"} Round
                    </span>
                    <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-[#124034] tabular-nums">
                      {formatINR(biz.totalBidAmountInr || 0)} Total Bids
                    </span>
                  </div>
                </div>
                <div className="p-5">
                  {biz.recentBids && biz.recentBids.length > 0 ? (
                    <div className="divide-y divide-slate-100 dark:divide-slate-800">
                      {biz.recentBids.map((bid) => (
                        <div key={bid._id} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                          <div className="flex min-w-0 items-center gap-3">
                            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#0a2e24] text-xs font-bold text-[#dce4c9]">
                              {bid.investorName?.charAt(0)?.toUpperCase() || "I"}
                            </span>
                            <div className="min-w-0">
                              <p className="truncate text-xs font-semibold text-slate-950 dark:text-slate-100">
                                {bid.investorName || "Investor"}
                                {bid.organization ? (
                                  <span className="ml-1.5 font-normal text-slate-500">({bid.organization})</span>
                                ) : null}
                              </p>
                              <p className="text-[11px] text-slate-500">
                                {bid.investorType || "Investor"} · {bid.bidType || biz.bidType || "Equity"}
                                {bid.equityPct && bid.equityPct > 0 ? ` · ${bid.equityPct}% equity` : ""}
                                {bid.createdAt ? ` · ${new Date(bid.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}` : ""}
                              </p>
                            </div>
                          </div>
                          <div className="text-right">
                            <p className="text-xs font-bold text-[#1d5744] tabular-nums">{formatINR(bid.amountInr)}</p>
                            <span className={`mt-0.5 inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold ${bid.status === "invested" || bid.status === "accepted" ? "bg-emerald-100 text-[#124034]" : "bg-[#eef1e8] text-[#0a2e24]"}`}>
                              {bid.status === "invested" || bid.status === "accepted" ? "Committed" : "Active Bid"}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="rounded-xl border border-dashed border-slate-200 bg-[#faf8f4] px-5 py-6 text-center dark:border-slate-800 dark:bg-slate-950/40">
                      <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                        {(biz.bidCount || 0) > 0 ? `${formatBidderCount(biz.bidCount)} (${formatINR(biz.totalBidAmountInr || 0)})` : "No public bids yet"}
                      </p>
                      <p className="mt-1 text-[11px] text-slate-500">
                        Be the first investor to place a {biz.bidType || "Equity"} bid on {biz.name}. Previous bidders &amp; the business owner automatically get email &amp; panel alerts on every new bid.
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="space-y-4">
              <div className="rounded-xl border border-slate-200 p-4 text-xs dark:border-slate-800">
                <h3 className="font-bold text-[#0a2e24] dark:text-slate-50">Business Snapshot</h3>
                <div className="mt-3 space-y-2 text-slate-600 dark:text-slate-300">
                  <p className="flex items-center gap-2">
                    <Users className="h-3.5 w-3.5 text-[#1d5744]" />
                    <span>{biz.founderName} ({biz.founderTitle || "Lead"})</span>
                  </p>
                  {biz.founderBio && <p className="text-[11px] leading-relaxed text-slate-500">{biz.founderBio}</p>}
                  {biz.founderLinkedin && (
                    <a href={biz.founderLinkedin} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1d5744] hover:underline">
                      Founder LinkedIn <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                  <p className="flex items-center gap-2"><MapPin className="h-3.5 w-3.5 text-[#1d5744]" /> {biz.city}{biz.country ? `, ${biz.country}` : ""} · Est. {biz.foundedYear}</p>
                  <p className="flex items-center gap-2"><TrendingUp className="h-3.5 w-3.5 text-[#1d5744]" /> Team size: {biz.teamSize}</p>
                  {biz.website && (
                    <a href={biz.website} target="_blank" rel="noreferrer" className="flex items-center gap-2 text-[#1d5744] hover:underline dark:text-emerald-400">
                      <Globe className="h-3.5 w-3.5" /> {biz.website}
                    </a>
                  )}
                </div>

                {(biz.pitchDeckUrl || biz.videoUrl) && (
                  <div className="mt-4 space-y-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                    {biz.pitchDeckUrl && (
                      <a href={biz.pitchDeckUrl} target="_blank" rel="noreferrer" className="inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-lg border border-[#c8d4b4] bg-[#eef1e8] text-[11px] font-semibold text-[#0a2e24] hover:bg-[#dce4c9]">
                        <FileText size={13} /> View Brochure / Deck
                      </a>
                    )}
                    {biz.videoUrl && (
                      <a href={biz.videoUrl} target="_blank" rel="noreferrer" className="inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white text-[11px] font-semibold text-slate-700 hover:bg-slate-50">
                        <PlayCircle size={13} /> Watch Intro Video
                      </a>
                    )}
                  </div>
                )}
              </div>

              {biz.tags && biz.tags.length > 0 && (
                <div className="rounded-xl border border-slate-200 p-4 text-xs dark:border-slate-800">
                  <h3 className="font-bold text-[#0a2e24] dark:text-slate-50">Tags</h3>
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {biz.tags.map((t) => (
                      <span key={t} className="rounded-full border border-[#c8d4b4] bg-[#eef1e8] px-2.5 py-0.5 text-[11px] font-semibold text-[#0a2e24]">
                        #{t}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Investor Bidding Card */}
              <div className="rounded-xl border border-[#c8d4b4] bg-[#faf8f4] p-4 text-xs dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-bold text-[#0a2e24] dark:text-slate-50">Investor Bidding</h3>
                  <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${getBidStatusMeta(biz.bidStatus).badgeClass}`}>
                    <span className={`h-1.5 w-1.5 rounded-full ${getBidStatusMeta(biz.bidStatus).dotClass}`} />
                    {getBidStatusMeta(biz.bidStatus).label}
                  </span>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2 rounded-lg border border-slate-200 bg-white p-2.5 dark:border-slate-800 dark:bg-slate-950">
                  <div>
                    <p className="text-[10px] text-slate-500">Total Bid Volume</p>
                    <p className="text-sm font-bold text-[#0a2e24] dark:text-emerald-400">
                      {formatCompactINR(biz.totalBidAmountInr || 0)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] text-slate-500">Participating</p>
                    <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      {biz.bidCount || 0} {biz.bidCount === 1 ? "bid" : "bids"}
                    </p>
                  </div>
                </div>
                {(biz.askingAmountInr || 0) > 0 && (
                  <div className="mt-2.5">
                    <div className="flex justify-between text-[11px] text-slate-600">
                      <span>Raised: <strong>{formatCompactINR(biz.fundingRaisedInr || 0)}</strong></span>
                      <span>Ask: <strong>{formatCompactINR(biz.askingAmountInr)}</strong></span>
                    </div>
                    <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-200">
                      <div
                        className="h-full rounded-full bg-[#1d5744]"
                        style={{
                          width: `${Math.min(100, Math.round(((biz.fundingRaisedInr || 0) / (biz.askingAmountInr || 1)) * 100))}%`,
                        }}
                      />
                    </div>
                  </div>
                )}
                <p className="mt-2 text-[10px] text-slate-500">
                  {formatBidderCount(biz.bidCount || 0)} · Instrument: <strong>{biz.bidType || "Equity"}</strong>
                </p>
                <div className="mt-3">
                  <PlaceBidModal
                    businessId={biz._id}
                    businessName={biz.name}
                    businessSlug={biz.slug}
                    stage={biz.lifecycleStage}
                    bidType={biz.bidType || "Equity"}
                    bidStatus={biz.bidStatus || "open"}
                    bidCount={biz.bidCount || 0}
                    totalBidAmountInr={biz.totalBidAmountInr || 0}
                    minBidAmountInr={biz.minBidAmountInr || 10000}
                    onBidSuccess={(stats) => {
                      setBiz((prev) =>
                        prev
                          ? { ...prev, bidCount: stats.bidCount, totalBidAmountInr: stats.totalBidAmountInr }
                          : prev
                      );
                      loadBiz();
                    }}
                  />
                </div>
                {biz.recentBids && biz.recentBids.length > 0 && (
                  <div className="mt-3 border-t border-slate-200/80 pt-3">
                    <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">Recent Bids</p>
                    <div className="space-y-1.5">
                      {biz.recentBids.slice(0, 4).map((rb) => (
                        <div key={rb._id} className="flex items-center justify-between rounded-lg bg-white px-2.5 py-1.5 text-[11px] ring-1 ring-slate-100">
                          <span className="truncate font-medium text-slate-800">
                            {rb.investorName || "Investor"}
                            <span className="ml-1 text-[10px] text-slate-400">({rb.bidType || "Equity"})</span>
                          </span>
                          <strong className="shrink-0 text-[#1d5744] tabular-nums">{formatCompactINR(rb.amountInr)}</strong>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
