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
    case "consultant":
      return "/consultancy-panel";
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
    case "consultant":
      return "Consultant";
    case "admin":
      return "Administrator";
    case "client":
      return "User / Client";
    default:
      return "Guest";
  }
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
  const me = senderName || "a BusinessAlly member";
  if (targetType === "consultant") {
    return `Hi ${targetName || "there"}, I'm ${me}. I came across your advisory profile on BusinessAlly and would like to discuss a focused consultation.`;
  }
  if (targetType === "cofounder") {
    return `Hi ${targetName || "there"}, I'm ${me} connecting through Find My Co-Founder on BusinessAlly. Your leadership background looks like a strong fit for what we're building.`;
  }
  if (targetType === "founder") {
    return `Hi ${targetName || "there"}, I'm ${me} (${senderRole || "member"}) on BusinessAlly. Really admire your journey—would love to connect and exchange notes.`;
  }
  return `Hi ${targetName || "there"}, I'm ${me} connecting via BusinessAlly regarding your listing. Would love to explore a potential collaboration.`;
}
