export function formatINR(amount = 0) {
  const num = Number(amount || 0);
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(num);
}

export function slugify(text = "") {
  return String(text)
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

export function getCreditCostForTarget(targetType, profile = {}) {
  if (targetType === "consultant") {
    const yrs = Number(profile.experienceYears || 0);
    if (yrs >= 10) return { credits: 10, tier: "Top Tier" };
    if (yrs >= 4) return { credits: 5, tier: "Mid Tier" };
    return { credits: 2, tier: "Entry Tier" };
  }

  if (targetType === "founder") {
    if (profile.badge === "YC Alumni" || profile.cohort === "YC Alumni") {
      return { credits: 5, tier: "Mid Tier" };
    }
    return { credits: 2, tier: "Entry Tier" };
  }

  if (targetType === "cofounder") {
    if (profile.availability === "Full-Time" || profile.isRegisteredProfile) {
      return { credits: 5, tier: "Mid Tier" };
    }
    return { credits: 2, tier: "Entry Tier" };
  }

  if (targetType === "investor") {
    if (profile.isVerified || /vc|pe|fund|family office|sovereign/i.test(String(profile.type || ""))) {
      return { credits: 5, tier: "Mid Tier" };
    }
    return { credits: 2, tier: "Entry Tier" };
  }

  if (targetType === "partner") {
    if (profile.partnerType === "idea_and_capital" && Number(profile.investmentBudgetInr || 0) >= 1000000) {
      return { credits: 5, tier: "Mid Tier" };
    }
    return { credits: 2, tier: "Entry Tier" };
  }

  // businesses, clients, users
  return { credits: 2, tier: "Entry Tier" };
}

export function buildWhatsAppUrl(rawNumber = "", message = "") {
  let digits = String(rawNumber || "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.length === 10) digits = `91${digits}`;
  if (digits.length < 10) return "";
  const text = message ? `?text=${encodeURIComponent(message)}` : "";
  return `https://wa.me/${digits}${text}`;
}

export function maskEmail(email = "") {
  if (!email || !email.includes("@")) return "••••••@••••.•••";
  const [name, domain] = email.split("@");
  return `${name.slice(0, 2)}${"•".repeat(Math.max(3, name.length - 2))}@${domain}`;
}

export function maskPhone(phone = "") {
  if (!phone) return "+91 ••••• •••••";
  const digits = String(phone).replace(/\D/g, "");
  return `${digits.slice(0, 2)}••••••${digits.slice(-2)}`;
}
