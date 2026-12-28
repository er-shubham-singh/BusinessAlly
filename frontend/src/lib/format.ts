export const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL || "https://www.businessally.in";

export function formatINR(amount: number | string | undefined | null): string {
  const num = Number(amount || 0);
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(num);
}

export function formatCompactINR(amount: number | undefined | null): string {
  const num = Number(amount || 0);
  if (num >= 10000000) {
    return `₹${(num / 10000000).toFixed(num % 10000000 === 0 ? 0 : 1)} Cr`;
  }
  if (num >= 100000) {
    return `₹${(num / 100000).toFixed(num % 100000 === 0 ? 0 : 1)} L`;
  }
  return formatINR(num);
}

export function formatDateIN(iso: string | Date | undefined): string {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function getInitials(name = ""): string {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || "")
    .join("") || "BA";
}

export function getPanelPathForRole(role?: string): string {
  switch (role) {
    case "business":
      return "/business-panel";
    case "investor":
      return "/investor-panel";
    case "consultant":
      return "/consultancy-panel";
    case "partner":
      return "/partner-panel";
    case "admin":
      return "/admin";
    case "client":
    default:
      return "/client-panel";
  }
}

export function getRoleLabel(role?: string): string {
  switch (role) {
    case "business":
      return "Business / Startup";
    case "investor":
      return "Investor";
    case "consultant":
      return "Consultant";
    case "partner":
      return "Business Partner";
    case "admin":
      return "Administrator";
    case "client":
      return "User / Client";
    default:
      return "Guest";
  }
}

export function formatBidderCount(count?: number): string {
  const n = Math.max(0, Number(count || 0));
  if (n === 0) return "No bids yet";
  if (n === 1) return "Bidded by 1 investor";
  return `Bidded by ${n} investors`;
}

export function getBidStatusMeta(bidStatus?: string) {
  if (bidStatus === "closing_soon") {
    return { label: "Closing Soon", badgeClass: "border-amber-200 bg-amber-50 text-amber-800", dotClass: "bg-amber-500" };
  }
  if (bidStatus === "closed") {
    return { label: "Closed", badgeClass: "border-slate-200 bg-slate-100 text-slate-600", dotClass: "bg-slate-400" };
  }
  return { label: "Bidding Open", badgeClass: "border-emerald-200 bg-emerald-50 text-emerald-700", dotClass: "bg-emerald-500" };
}

export function getStageBadgeStyle(stage?: string): string {
  if (stage === "MVP" || stage === "Idea") return "border-sky-200 bg-sky-50 text-sky-700";
  if (stage === "Pre-Revenue" || stage === "Pre-Seed") return "border-violet-200 bg-violet-50 text-violet-700";
  if (stage === "Early Revenue" || stage === "Seed") return "border-emerald-200 bg-emerald-50 text-emerald-700";
  if (stage === "Profitable" || stage === "Mature") return "border-teal-200 bg-teal-50 text-teal-800";
  if (stage === "Scale-Up" || stage === "Series A" || stage === "Series B") return "border-amber-200 bg-amber-50 text-amber-800";
  if (stage === "Growth") return "border-indigo-200 bg-indigo-50 text-indigo-700";
  return "border-slate-200 bg-slate-50 text-slate-700";
}

export function timeAgo(dateValue?: string | Date): string {
  if (!dateValue) return "";
  const diffSec = Math.floor((Date.now() - new Date(dateValue).getTime()) / 1000);
  if (diffSec < 60) return "Just now";
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return `${Math.floor(diffSec / 86400)}d ago`;
}

export function normalizeBidStatus(status?: string): string {
  if (status === "submitted") return "pending";
  if (status === "under_review") return "reviewed";
  if (status === "accepted") return "invested";
  if (status === "withdrawn") return "declined";
  return status || "pending";
}

export function buildFirstMessageTemplate({
  senderRole,
  senderName,
  targetType,
  targetName,
}: {
  senderRole?: string;
  senderName?: string;
  targetType?: string;
  targetName?: string;
}): string {
  const me = senderName || "a PairWork member";
  if (targetType === "investor") {
    return `Hi ${targetName || "there"}, I'm ${me} (${senderRole || "member"}) on PairWork. I reviewed your investment thesis and would love to share our business profile and explore a fit.`;
  }
  if (targetType === "consultant") {
    return `Hi ${targetName || "there"}, I'm ${me}. I came across your advisory profile on PairWork and would like to discuss a focused consultation.`;
  }
  if (targetType === "cofounder") {
    return `Hi ${targetName || "there"}, I'm ${me} connecting through Find My Co-Founder on PairWork. Your leadership background looks like a strong fit for what we're building.`;
  }
  if (targetType === "founder") {
    return `Hi ${targetName || "there"}, I'm ${me} (${senderRole || "member"}) on PairWork. Really admire your journey—would love to connect and exchange notes.`;
  }
  return `Hi ${targetName || "there"}, I'm ${me} connecting via PairWork regarding your listing. Would love to explore a potential collaboration.`;
}
