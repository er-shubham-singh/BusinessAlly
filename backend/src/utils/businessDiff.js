const TRACKED_SCALAR_FIELDS = [
  ["name", "Business Name"],
  ["tagline", "Tagline"],
  ["shortDescription", "Short Summary"],
  ["description", "Full Description"],
  ["industry", "Industry"],
  ["offeringType", "Offering Type"],
  ["lifecycleStage", "Stage"],
  ["city", "City / Location"],
  ["country", "Country"],
  ["foundedYear", "Founded Year"],
  ["teamSize", "Team Size"],
  ["website", "Website URL"],
  ["workEmail", "Work Email"],
  ["coverImage", "Thumbnail Image"],
  ["logoUrl", "Logo URL"],
  ["pitchDeckUrl", "Brochure / Deck URL"],
  ["videoUrl", "Intro Video URL"],
  ["problemStatement", "Problem Statement"],
  ["proposedSolution", "Proposed Solution"],
  ["uniqueValueProposition", "Value Proposition"],
  ["businessModel", "Business Model"],
  ["targetMarket", "Target Market"],
  ["competitors", "Competitors"],
  ["founderName", "Founder / Lead Name"],
  ["founderTitle", "Founder Title"],
  ["founderLinkedin", "Founder LinkedIn"],
  ["founderBio", "Founder Bio"],
  ["revenueInr", "Annual Revenue (₹)"],
  ["valuationInr", "Valuation (₹)"],
];

function summarizeItems(list = [], type = "product") {
  if (!Array.isArray(list) || list.length === 0) return "(None)";
  return list
    .map((item) => {
      if (type === "product") {
        return `${item.name}${item.priceInr ? ` (₹${Number(item.priceInr).toLocaleString("en-IN")})` : ""}`;
      }
      if (type === "team") {
        return `${item.name}${item.role ? ` (${item.role})` : ""}`;
      }
      return `${item.name}`;
    })
    .join(" · ");
}

export function computeBusinessChanges(existingDoc, nextPayload = {}) {
  const existing = typeof existingDoc?.toObject === "function" ? existingDoc.toObject() : existingDoc || {};
  const changes = [];

  for (const [field, label] of TRACKED_SCALAR_FIELDS) {
    if (!(field in nextPayload)) continue;
    const prev = String(existing[field] ?? "").trim();
    const next = String(nextPayload[field] ?? "").trim();
    if (prev !== next) {
      changes.push({
        field,
        label,
        oldValue: prev === "" ? "(Empty)" : existing[field],
        newValue: next === "" ? "(Empty)" : nextPayload[field],
      });
    }
  }

  if (Array.isArray(nextPayload.products)) {
    const prevSum = summarizeItems(existing.products, "product");
    const nextSum = summarizeItems(nextPayload.products, "product");
    if (prevSum !== nextSum) {
      changes.push({ field: "products", label: "Products Listed", oldValue: prevSum, newValue: nextSum });
    }
  }

  if (Array.isArray(nextPayload.services)) {
    const prevSum = summarizeItems(existing.services, "service");
    const nextSum = summarizeItems(nextPayload.services, "service");
    if (prevSum !== nextSum) {
      changes.push({ field: "services", label: "Services Listed", oldValue: prevSum, newValue: nextSum });
    }
  }

  if (Array.isArray(nextPayload.team)) {
    const prevSum = summarizeItems(existing.team, "team");
    const nextSum = summarizeItems(nextPayload.team, "team");
    if (prevSum !== nextSum) {
      changes.push({ field: "team", label: "Leadership Team", oldValue: prevSum, newValue: nextSum });
    }
  }

  if (Array.isArray(nextPayload.tags)) {
    const prevSum = (existing.tags || []).join(", ") || "(None)";
    const nextSum = nextPayload.tags.join(", ") || "(None)";
    if (prevSum !== nextSum) {
      changes.push({ field: "tags", label: "Discovery Tags", oldValue: prevSum, newValue: nextSum });
    }
  }

  if (nextPayload.traction && typeof nextPayload.traction === "object") {
    const prevTr = existing.traction || {};
    const keys = [
      ["monthlyRevenue", "Monthly Revenue"],
      ["activeUsers", "Active Users"],
      ["growthRateMoM", "Growth Rate (MoM)"],
      ["payingCustomers", "Paying Customers"],
      ["keyMilestone", "Key Milestone"],
    ];
    for (const [k, label] of keys) {
      if (!(k in nextPayload.traction)) continue;
      const p = String(prevTr[k] ?? "").trim();
      const n = String(nextPayload.traction[k] ?? "").trim();
      if (p !== n) {
        changes.push({ field: `traction.${k}`, label, oldValue: p || "(Empty)", newValue: n || "(Empty)" });
      }
    }
  }

  return changes;
}
