import { User } from "../models/User.js";
import { Founder } from "../models/Founder.js";
import { Business } from "../models/Business.js";
import { Consultant } from "../models/Consultant.js";
import { PartnerProfile } from "../models/PartnerProfile.js";
import { Notification } from "../models/System.js";
import { EmailDeliveryLog } from "../models/EmailDeliveryLog.js";
import { DeletedAccount } from "../models/DeletedAccount.js";
import { invalidateCountsCache } from "./countsCache.js";

export const ROLE_LABELS = {
  business: "Business",
  consultant: "Consultant",
  partner: "Business Partner",
  client: "User (Client)",
  investor: "Investor",
  admin: "Admin",
};

export function getAccountRoleLabel(role) {
  return ROLE_LABELS[String(role || "client").toLowerCase()] || "User (Client)";
}

export async function resolveAccountCategories(user, categoryDefs = []) {
  const email = String(user?.email || "").trim().toLowerCase();
  const labelMap = new Map(categoryDefs.map((c) => [c.id, c.label]));
  const mailCategories = new Set();

  for (const cat of categoryDefs) {
    if (cat.source !== "user") continue;
    const f = cat.filter || {};
    if (f.role && user.role !== f.role) continue;
    if (f.isActive !== undefined && user.isActive !== f.isActive) continue;
    if (email) mailCategories.add(cat.id);
  }

  let sentLogs = [];
  if (email) {
    const [logs, founderDocs, consultantDocs, partnerDocs, bizDocs] = await Promise.all([
      EmailDeliveryLog.find({ status: "sent", email })
        .select("category sentAt updatedAt")
        .lean()
        .catch(() => []),
      Founder.find({ email, status: "active" }).select("badge cohort").lean().catch(() => []),
      Consultant.find({ email }).select("_id").lean().catch(() => []),
      PartnerProfile.find({ email }).select("_id").lean().catch(() => []),
      Business.find({ workEmail: email, status: "approved" }).select("industry").limit(5).lean().catch(() => []),
    ]);

    sentLogs = logs;

    for (const f of founderDocs) {
      if (f.cohort === "YC Alumni" || f.badge === "YC Alumni") mailCategories.add("yc_alumni");
      mailCategories.add("founders");
    }
    if (consultantDocs.length > 0) mailCategories.add("consultants");
    if (partnerDocs.length > 0) mailCategories.add("partners");
    if (bizDocs.length > 0) {
      mailCategories.add("all_businesses");
      for (const b of bizDocs) {
        if (/marketing|advertising|public relations|market research/i.test(b.industry || "")) {
          mailCategories.add("marketing_agencies");
        } else if (/real estate|realtor|property|construction|mortgage/i.test(b.industry || "")) {
          mailCategories.add("real_estate");
        } else if (/it & tech|telecom|hardware|gaming|saas/i.test(b.industry || "")) {
          mailCategories.add("it_tech");
        } else if (/health|mental|wellness|pharma/i.test(b.industry || "")) {
          mailCategories.add("healthcare");
        } else if (/account|tax|financial/i.test(b.industry || "")) {
          mailCategories.add("accounting");
        }
      }
    }
  }

  const sentMailCategories = Array.from(new Set(sentLogs.map((l) => l.category).filter(Boolean)));
  const sentMailAt = sentLogs.reduce((min, l) => {
    const dt = l.sentAt || l.updatedAt;
    if (!dt) return min;
    const d = new Date(dt);
    return !min || d < min ? d : min;
  }, null);

  const catIds = Array.from(mailCategories);
  return {
    mailCategories: catIds,
    mailCategoryLabels: catIds.map((id) => labelMap.get(id) || id),
    fromSentMail: sentLogs.length > 0,
    sentMailCategories,
    sentMailAt,
  };
}

export async function performAccountDeletion({
  targetUser,
  deletedBy,
  deletedByType = "self",
  sourcePanel = "",
  reason = "",
  categoryDefs = [],
}) {
  const catMeta = await resolveAccountCategories(targetUser, categoryDefs);
  const actor = deletedBy || targetUser;

  const auditDoc = await DeletedAccount.create({
    originalUserId: String(targetUser._id),
    name: String(targetUser.name || "").trim(),
    email: String(targetUser.email || "").trim().toLowerCase(),
    phone: String(targetUser.phone || targetUser.whatsappNumber || "").trim(),
    company: String(targetUser.companyName || "").trim(),
    role: String(targetUser.role || "client").trim(),
    roleLabel: getAccountRoleLabel(targetUser.role),
    mailCategories: catMeta.mailCategories,
    mailCategoryLabels: catMeta.mailCategoryLabels,
    fromSentMail: catMeta.fromSentMail,
    sentMailCategories: catMeta.sentMailCategories,
    sentMailAt: catMeta.sentMailAt,
    deletedByType: deletedByType === "admin" ? "admin" : "self",
    deletedById: actor?._id ? String(actor._id) : "",
    deletedByName: String(actor?.name || actor?.email || "Unknown").trim(),
    deletedByEmail: String(actor?.email || "").trim().toLowerCase(),
    deletedByRole: String(actor?.role || deletedByType).trim(),
    sourcePanel: String(
      sourcePanel || (deletedByType === "admin" ? "admin-panel" : `${targetUser.role || "client"}-panel`)
    ).trim(),
    reason: String(reason || "").trim().slice(0, 500),
    loginCount: Number(targetUser.loginCount || 0),
    accountCreatedAt: targetUser.createdAt || null,
    lastLoginAt: targetUser.lastLoginAt || null,
    deletedAt: new Date(),
  });

  await Promise.all([
    User.findByIdAndDelete(targetUser._id),
    Notification.deleteMany({ userId: targetUser._id }),
    Consultant.deleteMany({ userId: targetUser._id }),
    PartnerProfile.deleteMany({ userId: targetUser._id }),
    // Preserve curated public directories: unlink rather than delete
    Founder.updateMany({ userId: targetUser._id }, { $set: { userId: null } }),
    Business.updateMany({ ownerId: targetUser._id, originType: "external" }, { $set: { ownerId: null } }),
  ]);

  invalidateCountsCache();
  return auditDoc;
}
