"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, BadgeCheck, ExternalLink, Package, Users, Wrench } from "lucide-react";
import { TiltCard3D } from "./TiltCard3D";
import { OutreachButtons } from "./SharedBits";
import { PlaceBidModal } from "./PlaceBidModal";
import { formatBidderCount, formatCompactINR, getBidStatusMeta } from "@/lib/format";

export interface ProjectCardData {
  _id: string;
  name: string;
  slug: string;
  tagline?: string;
  industry?: string;
  offeringType?: "Products" | "Services" | "Products & Services";
  products?: { name: string; priceInr?: number; description?: string }[];
  services?: { name: string; description?: string }[];
  lifecycleStage?: string;
  website?: string;
  coverImage?: string;
  city?: string;
  bidCount?: number;
  totalBidAmountInr?: number;
  bidStatus?: string;
  bidType?: string;
  minBidAmountInr?: number;
  askingAmountInr?: number;
  fundingRaisedInr?: number;
  hasEmail?: boolean;
  canChat?: boolean;
  chatUserId?: string | null;
  creditCost?: number;
  creditTier?: string;
}

export function ProjectCard({ project }: { project: ProjectCardData }) {
  const [bidCount, setBidCount] = useState(Number(project.bidCount || 0));
  const [totalBidAmount, setTotalBidAmount] = useState(Number(project.totalBidAmountInr || 0));
  const bidStatus = project.bidStatus || "open";
  const bidType = project.bidType || "Equity";
  const statusMeta = getBidStatusMeta(bidStatus);
  const prodCount = project.products?.length || 0;
  const svcCount = project.services?.length || 0;
  const offeringLabel = project.offeringType || "Products & Services";
  const highlights = [
    ...(project.products || []).slice(0, 2).map((p) => p.name),
    ...(project.services || []).slice(0, 2).map((s) => s.name),
  ].slice(0, 3);

  return (
    <TiltCard3D className="h-full">
      <article className="card-3d-shell group flex h-full flex-col justify-between overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm hover:border-[#1d5744] hover:shadow-xl">
        <div>
          <div className="relative flex h-48 w-full items-center justify-center overflow-hidden rounded-none bg-[#eef1e8]">
            {project.coverImage ? (
              <img
                src={project.coverImage}
                alt={project.name}
                className="h-full w-full rounded-none object-cover transition duration-700 group-hover:scale-105"
              />
            ) : (
              <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#0a2e24] text-lg font-bold text-[#dce4c9]">
                {project.name?.charAt(0)}
              </span>
            )}

            <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-semibold text-[#1d5744] shadow">
              <BadgeCheck size={13} /> Verified
            </span>

            <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1 rounded-full border border-white/60 bg-white/95 px-2.5 py-0.5 text-[11px] font-semibold text-[#0a2e24] shadow-sm">
                {offeringLabel === "Services" ? <Wrench size={11} /> : <Package size={11} />}
                {offeringLabel}
              </span>
              {project.city && (
                <span className="rounded-full border border-emerald-200 bg-emerald-50/95 px-2.5 py-0.5 text-[11px] font-semibold text-[#1d5744] shadow-sm">
                  {project.city}
                </span>
              )}
            </div>
          </div>

          <div className="px-5 pt-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <Link href={`/businesses/${project.slug}`}>
                  <h3 className="truncate text-lg font-semibold text-slate-950 transition group-hover:text-[#0a2e24]">
                    {project.name}
                  </h3>
                </Link>
                <p className="text-xs font-medium text-slate-500">
                  {project.industry || "Business"}
                </p>
              </div>
              {project.lifecycleStage && (
                <span className="shrink-0 rounded-xl bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-[#1d5744]">
                  {project.lifecycleStage}
                </span>
              )}
            </div>

            {project.tagline && (
              <p className="mt-2.5 line-clamp-2 min-h-10 text-sm leading-5 text-slate-600">
                {project.tagline}
              </p>
            )}

            {/* Products / Services highlights */}
            {highlights.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {highlights.map((h) => (
                  <span key={h} className="rounded-full border border-slate-200 bg-[#faf8f4] px-2.5 py-0.5 text-[10px] font-semibold text-[#0a2e24]">
                    {h}
                  </span>
                ))}
              </div>
            )}

              <div className="mt-4 grid grid-cols-2 gap-2 rounded-2xl border border-slate-100 bg-slate-50/80 p-3 text-xs">
              <div>
                <span className="block text-[10px] font-medium text-slate-500">Products Listed</span>
                <span className="font-bold text-slate-900">{prodCount}</span>
              </div>
              <div>
                <span className="block text-[10px] font-medium text-slate-500">Services Listed</span>
                <span className="font-bold text-[#1d5744]">{svcCount}</span>
              </div>
            </div>

            {/* Live Bid Activity Summary Box (matches investorBuddy) */}
            <div className="mt-2.5 flex items-center justify-between rounded-2xl border border-[#c8d4b4]/80 bg-[#eef1e8]/60 px-3 py-2 text-xs">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#0a2e24]">
                <Users size={13} className="text-[#1d5744]" />
                {formatBidderCount(bidCount)}
              </span>
              <span className="inline-flex items-center gap-1.5 font-bold text-[#1d5744] tabular-nums">
                {totalBidAmount > 0
                  ? `${formatCompactINR(totalBidAmount)} bid`
                  : `Min ${formatCompactINR(project.minBidAmountInr || 10000)}`}
                <span className={`h-1.5 w-1.5 rounded-full ${statusMeta.dotClass}`} title={statusMeta.label} />
              </span>
            </div>
          </div>
        </div>

        <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 px-5 pb-4 pt-3.5">
          <div className="flex items-center gap-1.5">
            <OutreachButtons
              targetType="business"
              targetId={project._id}
              name={project.name}
              hasEmail={project.hasEmail}
              canChat={project.canChat}
              chatUserId={project.chatUserId}
              creditCost={project.creditCost || 2}
              creditTier={project.creditTier || "Entry Tier"}
              compact
            />
            {project.website && (
              <a
                href={/^https?:\/\//i.test(project.website) ? project.website : `https://${project.website}`}
                target="_blank"
                rel="noreferrer"
                title={`Visit ${project.name} website`}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-[#124034] transition hover:border-[#1d5744]"
              >
                <ExternalLink size={12} />
              </a>
            )}
            <Link
              href={`/businesses/${project.slug}`}
              className="inline-flex h-8 items-center gap-0.5 rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] font-semibold text-slate-700 hover:border-[#1d5744] hover:text-[#0a2e24]"
            >
              View <ArrowUpRight size={12} />
            </Link>
          </div>

          <PlaceBidModal
            businessId={project._id}
            businessName={project.name}
            businessSlug={project.slug}
            stage={project.lifecycleStage || "Early Revenue"}
            bidType={bidType}
            bidStatus={bidStatus}
            bidCount={bidCount}
            totalBidAmountInr={totalBidAmount}
            minBidAmountInr={project.minBidAmountInr || 10000}
            triggerLabel="Place Bid"
            triggerVariant="card"
            onBidSuccess={(stats) => {
              setBidCount(stats.bidCount);
              setTotalBidAmount(stats.totalBidAmountInr);
            }}
          />
        </div>
      </article>
    </TiltCard3D>
  );
}
