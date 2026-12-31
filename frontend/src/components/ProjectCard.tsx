"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowUpRight, BadgeCheck, ExternalLink, Lock, Package, Wrench } from "lucide-react";
import { TiltCard3D } from "./TiltCard3D";
import { OutreachButtons } from "./SharedBits";
import { useUI } from "@/lib/ui-context";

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
  hasWhatsapp?: boolean;
  canChat?: boolean;
  chatUserId?: string | null;
  creditCost?: number;
  creditTier?: string;
}

export function ProjectCard({ project }: { project: ProjectCardData }) {
  const router = useRouter();
  const { isProfileUnlocked, openUnlockModal } = useUI();
  const unlocked = isProfileUnlocked("business", project._id);
  const cost = project.creditCost || 2;
  const tier = project.creditTier || "Entry Tier";

  const openDetails = (e: React.MouseEvent) => {
    if (unlocked) return;
    e.preventDefault();
    openUnlockModal({
      targetType: "business",
      targetId: project._id,
      name: project.name,
      subtitle: `${project.industry || "Business"}${project.city ? ` · ${project.city}` : ""}`,
      creditCost: cost,
      creditTier: tier,
      onUnlocked: () => router.push(`/businesses/${project.slug}`),
    });
  };
  const prodCount = project.products?.length || 0;
  const svcCount = project.services?.length || 0;
  const offeringLabel = project.offeringType || "Products & Services";
  const highlights = [
    ...(project.products || []).slice(0, 2).map((p) => p.name),
    ...(project.services || []).slice(0, 2).map((s) => s.name),
  ].slice(0, 3);

  return (
    <TiltCard3D className="h-full">
      <article className="pw-corner-wash card-3d-shell group flex h-full w-full min-w-0 max-w-full flex-col justify-between overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm hover:border-[#1d5744] hover:shadow-xl">
        <div>
          <div className="relative flex h-32 w-full items-center justify-center overflow-hidden rounded-none bg-[#f0f3ee] sm:h-48">
            {project.coverImage ? (
              <img
                src={project.coverImage}
                alt={project.name}
                className="h-full w-full rounded-none object-cover transition duration-700 group-hover:scale-105"
              />
            ) : (
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#0a2e24] text-base font-bold text-[#dce4c9] sm:h-14 sm:w-14 sm:text-lg">
                {project.name?.charAt(0)}
              </span>
            )}

            <span className="absolute right-2.5 top-2.5 inline-flex items-center gap-1 rounded-full bg-white/95 px-2 py-0.5 text-[10px] font-semibold text-[#1d5744] shadow sm:right-3 sm:top-3 sm:px-2.5 sm:py-1 sm:text-[11px]">
              {unlocked ? (
                <>
                  <BadgeCheck size={12} /> Unlocked
                </>
              ) : (
                <>
                  <Lock size={10} className="text-amber-600" /> {cost} cr to Unlock
                </>
              )}
            </span>

            <div className="absolute bottom-2 left-2.5 right-2.5 flex items-center justify-between gap-2 sm:bottom-3 sm:left-3 sm:right-3">
              <span className="inline-flex items-center gap-1 rounded-full border border-white/60 bg-white/95 px-2 py-0.5 text-[10px] font-semibold text-[#0a2e24] shadow-sm sm:px-2.5 sm:text-[11px]">
                {offeringLabel === "Services" ? <Wrench size={10} /> : <Package size={10} />}
                {offeringLabel}
              </span>
              {project.city && (
                <span className="rounded-full border border-emerald-200 bg-emerald-50/95 px-2 py-0.5 text-[10px] font-semibold text-[#1d5744] shadow-sm sm:px-2.5 sm:text-[11px]">
                  {project.city}
                </span>
              )}
            </div>
          </div>

          <div className="px-3.5 pt-2.5 sm:px-5 sm:pt-4">
            <div className="flex items-start justify-between gap-2 sm:gap-3">
              <div className="min-w-0 flex-1">
                <Link
                  href={`/businesses/${project.slug}`}
                  onClick={openDetails}
                  className="group/name inline-flex max-w-full items-center gap-1 rounded-lg bg-[#eef3e8]/70 px-2 py-1 text-left transition hover:bg-[#dce4c9] dark:bg-white/10 dark:hover:bg-white/20"
                >
                  <h3 className="truncate text-sm font-bold text-[#0a2e24] group-hover/name:underline sm:text-base dark:text-white">
                    {project.name}
                  </h3>
                  <ArrowUpRight size={13} className="shrink-0 text-[#1d5744] dark:text-[#9ee0b5]" />
                </Link>
                <p className="mt-0.5 text-[11px] font-medium text-slate-500 sm:text-xs">
                  {project.industry || "Business"}
                </p>
              </div>
              {project.lifecycleStage && (
                <span className="shrink-0 rounded-xl bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-[#1d5744] sm:px-2.5 sm:py-1 sm:text-[11px]">
                  {project.lifecycleStage}
                </span>
              )}
            </div>

            {project.tagline && (
              <p className="mt-1.5 line-clamp-1 text-xs leading-4 text-slate-600 sm:mt-2.5 sm:line-clamp-2 sm:min-h-10 sm:text-sm sm:leading-5">
                {project.tagline}
              </p>
            )}

            {/* Products / Services highlights */}
            {highlights.length > 0 && (
              <div className="mt-2 hidden flex-wrap gap-1.5 sm:mt-3 sm:flex">
                {highlights.map((h) => (
                  <span key={h} className="rounded-full border border-slate-200 bg-[#faf8f4] px-2.5 py-0.5 text-[10px] font-semibold text-[#0a2e24]">
                    {h}
                  </span>
                ))}
              </div>
            )}

            <div className="mt-2.5 grid grid-cols-2 gap-2 rounded-xl border border-slate-100 bg-slate-50/80 p-2 text-[11px] sm:mt-4 sm:rounded-2xl sm:p-3 sm:text-xs">
              <div>
                <span className="block text-[9px] font-medium text-slate-500 sm:text-[10px]">Products Listed</span>
                <span className="font-bold text-slate-900">{prodCount}</span>
              </div>
              <div>
                <span className="block text-[9px] font-medium text-slate-500 sm:text-[10px]">Services Listed</span>
                <span className="font-bold text-[#1d5744]">{svcCount}</span>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-slate-100 px-3.5 pb-3 pt-2.5 sm:mt-4 sm:px-5 sm:pb-4 sm:pt-3.5">
          <div className="flex items-center gap-1.5">
            <OutreachButtons
              targetType="business"
              targetId={project._id}
              name={project.name}
              hasEmail={project.hasEmail}
              hasWhatsapp={project.hasWhatsapp}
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
          </div>

          <Link
            href={`/businesses/${project.slug}`}
            onClick={openDetails}
            className="ba-btn-primary inline-flex h-8 shrink-0 items-center gap-1 rounded-full px-3.5 text-[11px] font-semibold"
          >
            {unlocked ? (
              <>
                Open Details <ArrowUpRight size={12} />
              </>
            ) : (
              <>
                <Lock size={11} /> Unlock ({cost} cr)
              </>
            )}
          </Link>
        </div>
      </article>
    </TiltCard3D>
  );
}
