import express from "express";
import { User } from "../models/User.js";
import { Founder } from "../models/Founder.js";
import { Business } from "../models/Business.js";
import { Consultant } from "../models/Consultant.js";
import { PartnerProfile } from "../models/PartnerProfile.js";
import { EmailPreference } from "../models/System.js";
import { EmailCampaign } from "../models/EmailCampaign.js";
import { EmailDeliveryLog } from "../models/EmailDeliveryLog.js";
import { requireAuth, requireAdmin } from "../middleware/auth.js";
import { asyncHandler, AppError } from "../middleware/errorHandler.js";
import { isZohoEmailConfigured, sendTransactionalEmail } from "../utils/mailer.js";
import { env } from "../config/env.js";

const router = express.Router();
const EMAIL_PRESENT = { email: { $exists: true, $nin: ["", null] } };
const WORK_EMAIL_PRESENT = { workEmail: { $exists: true, $nin: ["", null] } };
const cancelledCampaigns = new Set();

// Single source of truth shared between Welcome Mail Studio and Admin Users Analytics
export const CATEGORY_DEFS = [
  {
    id: "business_users",
    label: "Registered Businesses",
    source: "user",
    emailField: "email",
    filter: { role: "business", isActive: true, ...EMAIL_PRESENT },
    defaultRole: "business",
  },
  {
    id: "consultants",
    label: "Consultants",
    source: "consultant",
    emailField: "email",
    filter: { ...EMAIL_PRESENT },
    defaultRole: "consultant",
  },
  {
    id: "partners",
    label: "Business Partners",
    source: "partner",
    emailField: "email",
    filter: { ...EMAIL_PRESENT },
    defaultRole: "partner",
  },
  {
    id: "clients",
    label: "Users (Clients)",
    source: "user",
    emailField: "email",
    filter: { role: "client", isActive: true, ...EMAIL_PRESENT },
    defaultRole: "client",
  },
  {
    id: "founders",
    label: "Directory Founders",
    source: "founder",
    emailField: "email",
    filter: { status: "active", ...EMAIL_PRESENT },
    defaultRole: "business",
  },
  {
    id: "yc_alumni",
    label: "YC Alumni",
    source: "founder",
    emailField: "email",
    filter: { status: "active", $or: [{ cohort: "YC Alumni" }, { badge: "YC Alumni" }], ...EMAIL_PRESENT },
    defaultRole: "business",
  },
  {
    id: "marketing_agencies",
    label: "Marketing & PR Agencies",
    source: "business",
    emailField: "workEmail",
    filter: {
      status: "approved",
      industry: { $in: ["Marketing & Advertising", "Public Relations & Communications", "Market Research"] },
      ...WORK_EMAIL_PRESENT,
    },
    defaultRole: "business",
  },
  {
    id: "real_estate",
    label: "Real Estate & Realtors",
    source: "business",
    emailField: "workEmail",
    filter: {
      status: "approved",
      industry: {
        $in: [
          "Real Estate Agents & Brokers",
          "Real Estate Loans & Mortgages",
          "Property Management",
          "Real Estate Development",
          "Real Estate Investment & REITs",
          "Construction & Building Materials",
          "PropTech & Real Estate",
        ],
      },
      ...WORK_EMAIL_PRESENT,
    },
    defaultRole: "business",
  },
  {
    id: "it_tech",
    label: "IT & Tech Services",
    source: "business",
    emailField: "workEmail",
    filter: {
      status: "approved",
      industry: {
        $in: ["IT & Tech Services", "SaaS & Enterprise", "Telecommunications", "Computer Hardware", "Gaming & Interactive"],
      },
      ...WORK_EMAIL_PRESENT,
    },
    defaultRole: "business",
  },
  {
    id: "healthcare",
    label: "Healthcare & Telehealth",
    source: "business",
    emailField: "workEmail",
    filter: {
      status: "approved",
      industry: {
        $in: ["Telehealth & Healthcare SaaS", "Mental Health Care", "Wellness & Fitness", "Pharma & Medical Devices", "HealthTech"],
      },
      ...WORK_EMAIL_PRESENT,
    },
    defaultRole: "business",
  },
  {
    id: "accounting",
    label: "Accounting & Financial",
    source: "business",
    emailField: "workEmail",
    filter: {
      status: "approved",
      industry: {
        $in: ["Accounting & CPA", "Tax & Audit Services", "Financial Advisory", "Business Consulting", "Legal & Law Firms"],
      },
      ...WORK_EMAIL_PRESENT,
    },
    defaultRole: "business",
  },
  {
    id: "all_businesses",
    label: "All Directory Businesses",
    source: "business",
    emailField: "workEmail",
    filter: { status: "approved", ...WORK_EMAIL_PRESENT },
    defaultRole: "business",
  },
  {
    id: "all_users",
    label: "All Registered Users",
    source: "user",
    emailField: "email",
    filter: { isActive: true, ...EMAIL_PRESENT },
    defaultRole: "client",
  },
];

export function getModelBySource(source) {
  if (source === "founder") return Founder;
  if (source === "business") return Business;
  if (source === "consultant") return Consultant;
  if (source === "partner") return PartnerProfile;
  return User;
}

function getCategoryDef(id) {
  return CATEGORY_DEFS.find((c) => c.id === String(id || "").trim()) || CATEGORY_DEFS[0];
}

function applyPlaceholders(template, { name = "", email = "" } = {}) {
  const safeName = String(name || "").trim() || "there";
  return String(template || "")
    .replace(/\{\{\s*name\s*\}\}/gi, safeName)
    .replace(/\{\{\s*email\s*\}\}/gi, String(email || "").trim().toLowerCase());
}

function buildClaimUrl({ role = "business", email = "", existingRole = "" }) {
  const base = String(env.publicSiteUrl || "https://www.pairwork.cv").replace(/\/+$/, "");
  if (existingRole) {
    const safeExisting = ["business", "consultant", "partner", "client", "admin"].includes(existingRole) ? existingRole : "business";
    return `${base}/login?mode=${encodeURIComponent(safeExisting)}&email=${encodeURIComponent(email)}`;
  }
  const safeRole = ["business", "consultant", "partner", "client"].includes(role) ? role : "business";
  return `${base}/register?mode=${encodeURIComponent(safeRole)}&role=${encodeURIComponent(safeRole)}&email=${encodeURIComponent(email)}`;
}

function isFatalQuotaOrBlockError(reason = "") {
  const txt = String(reason || "").toLowerCase();
  return (
    txt.includes("account blocked") ||
    txt.includes("account suspended") ||
    txt.includes("trial mail sending limit") ||
    txt.includes("daily limit") ||
    txt.includes("sending limit exceeded") ||
    (txt.includes("credit") && (txt.includes("insufficient") || txt.includes("exhausted") || txt.includes("low"))) ||
    txt.includes("invalid api") ||
    txt.includes("unauthorized")
  );
}

async function processCampaignChunks({
  campaignId,
  categoryId = "custom",
  toSend,
  cleanSubject,
  cleanBody,
  cleanBtnLabel,
  cleanBtnUrl,
  useAutoClaimLink,
  defaultRole,
  existingRoleMap,
  chunkSize = 8,
  delayMs = 120,
}) {
  let sentCount = 0;
  let failedCount = 0;
  let processedCount = 0;
  const failedDetails = [];
  let cancelled = false;
  let stopReason = "";
  let consecutiveFatalErrors = 0;

  for (let i = 0; i < toSend.length; i += chunkSize) {
    if (cancelledCampaigns.has(String(campaignId))) {
      cancelled = true;
      stopReason = "Manually stopped by admin.";
      cancelledCampaigns.delete(String(campaignId));
      break;
    }

    const chunk = toSend.slice(i, i + chunkSize);
    const results = await Promise.all(
      chunk.map(async (recipient) => {
        const personalizedSubject = applyPlaceholders(cleanSubject, recipient);
        const personalizedBody = applyPlaceholders(cleanBody, recipient);
        const existingRole = existingRoleMap.get(recipient.email) || "";
        const ctaUrl = useAutoClaimLink
          ? buildClaimUrl({ role: recipient.role || defaultRole, email: recipient.email, existingRole })
          : cleanBtnUrl || "";

        try {
          const result = await sendTransactionalEmail({
            to: recipient.email,
            subject: personalizedSubject,
            badge: "PairWork Invitation",
            heading: personalizedSubject,
            intro: personalizedBody,
            ctaText: cleanBtnLabel,
            ctaUrl,
            category: categoryId,
            respectUnsubscribe: true,
          });
          if (result?.sent) return { ok: true, recipient };
          return {
            ok: false,
            recipient,
            reason: result?.error || result?.reason || "Rejected by email server",
          };
        } catch (err) {
          return { ok: false, recipient, reason: err?.message || "Unexpected send error" };
        }
      })
    );

    const newFails = [];
    const logOps = [];
    const now = new Date();
    for (const r of results) {
      processedCount += 1;
      if (r.ok) {
        sentCount += 1;
        consecutiveFatalErrors = 0;
        logOps.push({
          updateOne: {
            filter: { email: r.recipient.email, category: categoryId },
            update: {
              $set: {
                name: r.recipient.name,
                status: "sent",
                reason: "",
                campaignId,
                subject: cleanSubject,
                sentAt: now,
              },
            },
            upsert: true,
          },
        });
      } else {
        failedCount += 1;
        if (isFatalQuotaOrBlockError(r.reason)) {
          consecutiveFatalErrors += 1;
          stopReason = `Auto-stopped due to Zoho error: ${r.reason}`;
        }
        logOps.push({
          updateOne: {
            filter: { email: r.recipient.email, category: categoryId },
            update: {
              $set: {
                name: r.recipient.name,
                status: "failed",
                reason: String(r.reason || "").slice(0, 300),
                campaignId,
                subject: cleanSubject,
              },
            },
            upsert: true,
          },
        });
        if (failedDetails.length < 500) {
          const entry = { email: r.recipient.email, name: r.recipient.name, reason: r.reason };
          failedDetails.push(entry);
          newFails.push(entry);
        }
      }
    }

    if (logOps.length > 0) {
      await EmailDeliveryLog.bulkWrite(logOps, { ordered: false }).catch(() => {});
    }

    await EmailCampaign.findByIdAndUpdate(campaignId, {
      $set: { sentCount, failedCount, processedCount, ...(stopReason ? { stopReason } : {}) },
      ...(newFails.length > 0 ? { $push: { failedDetails: { $each: newFails, $slice: 500 } } } : {}),
    }).catch(() => {});

    if (consecutiveFatalErrors >= 2 || (chunk.length === 1 && consecutiveFatalErrors >= 1)) {
      cancelled = true;
      break;
    }

    if (delayMs > 0 && i + chunkSize < toSend.length) {
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }

  await EmailCampaign.findByIdAndUpdate(campaignId, {
    $set: {
      sentCount,
      failedCount,
      processedCount,
      stopReason,
      status: cancelled ? "cancelled" : "completed",
      completedAt: new Date(),
    },
  }).catch(() => {});
}

router.use(requireAuth, requireAdmin);

router.get(
  "/categories",
  asyncHandler(async (_req, res) => {
    const counts = await Promise.all(
      CATEGORY_DEFS.map(async (cat) => {
        const Model = getModelBySource(cat.source);
        const [count, alreadySentCount] = await Promise.all([
          Model.countDocuments(cat.filter).catch(() => 0),
          EmailDeliveryLog.countDocuments({ category: cat.id, status: "sent" }).catch(() => 0),
        ]);
        return {
          id: cat.id,
          label: cat.label,
          source: cat.source,
          defaultRole: cat.defaultRole,
          count,
          alreadySentCount,
        };
      })
    );

    const [unsubscribedCount, totalSentLoggedCount, campaignsAgg] = await Promise.all([
      EmailPreference.countDocuments({ $or: [{ unsubscribed: true }, { unsubscribedAll: true }] }).catch(() => 0),
      EmailDeliveryLog.countDocuments({ status: "sent" }).catch(() => 0),
      EmailCampaign.aggregate([
        {
          $group: {
            _id: null,
            totalCampaigns: { $sum: 1 },
            totalSent: { $sum: "$sentCount" },
            totalFailed: { $sum: "$failedCount" },
            totalSkipped: { $sum: "$skippedUnsubscribedCount" },
          },
        },
      ]).catch(() => []),
    ]);

    res.json({
      success: true,
      data: {
        zohoConfigured: isZohoEmailConfigured(),
        categories: counts,
        unsubscribedCount,
        totalSentLoggedCount,
        summary: campaignsAgg[0] || { totalCampaigns: 0, totalSent: 0, totalFailed: 0, totalSkipped: 0 },
      },
    });
  })
);

router.get(
  "/recipients",
  asyncHandler(async (req, res) => {
    const cat = getCategoryDef(req.query.category);
    const page = Math.max(Number(req.query.page) || 1, 1);
    const limit = Math.min(Math.max(Number(req.query.limit) || 50, 10), 100);
    const search = String(req.query.search || "").trim();
    const hideUnsubscribed = String(req.query.hideUnsubscribed || "") === "1";
    const hideAlreadySent = String(req.query.hideAlreadySent || "") === "1";
    const emailField = cat.emailField || "email";

    const filter = { ...cat.filter };
    if (search) {
      const safe = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const rx = new RegExp(safe, "i");
      filter.$or = [
        { name: rx },
        { [emailField]: rx },
        ...(cat.source === "business" ? [{ industry: rx }, { city: rx }, { founderName: rx }] : []),
        ...(cat.source === "founder" ? [{ company: rx }, { roleTitle: rx }] : []),
        ...(cat.source === "consultant" ? [{ company: rx }, { expertiseField: rx }] : []),
        ...(cat.source === "partner" ? [{ city: rx }, { headline: rx }] : []),
        ...(cat.source === "user" ? [{ companyName: rx }, { role: rx }] : []),
      ];
    }

    const excludedEmails = new Set();
    if (hideUnsubscribed) {
      const prefs = await EmailPreference.find({ $or: [{ unsubscribed: true }, { unsubscribedAll: true }] })
        .select("email")
        .lean();
      prefs.forEach((p) => excludedEmails.add(String(p.email).toLowerCase()));
    }
    if (hideAlreadySent) {
      const sentLogs = await EmailDeliveryLog.find({ category: cat.id, status: "sent" }).select("email").lean();
      sentLogs.forEach((s) => excludedEmails.add(String(s.email).toLowerCase()));
    }
    if (excludedEmails.size > 0) {
      filter[emailField] = { $exists: true, $nin: ["", null, ...Array.from(excludedEmails)] };
    }

    const Model = getModelBySource(cat.source);
    const projection =
      cat.source === "business"
        ? "name workEmail founderName industry city ownerId"
        : cat.source === "founder"
          ? "name email company roleTitle badge cohort industry userId"
          : cat.source === "consultant"
            ? "name email company expertiseField userId"
            : cat.source === "partner"
              ? "name email headline city userId"
              : "name email companyName role isEmailVerified";

    const [docs, total, categorySentCount, categoryTotal] = await Promise.all([
      Model.find(filter)
        .select(projection)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean()
        .maxTimeMS(6000),
      Model.countDocuments(filter).maxTimeMS(6000),
      EmailDeliveryLog.countDocuments({ category: cat.id, status: "sent" }).catch(() => 0),
      Model.countDocuments(cat.filter).catch(() => 0),
    ]);

    const emails = docs
      .map((d) => String(d[emailField] || "").trim().toLowerCase())
      .filter((e) => e.includes("@"));

    const [matchedUsers, matchedUnsubs, matchedLogs] = await Promise.all([
      emails.length ? User.find({ email: { $in: emails } }).select("email role isEmailVerified").lean() : [],
      emails.length
        ? EmailPreference.find({ email: { $in: emails }, $or: [{ unsubscribed: true }, { unsubscribedAll: true }] })
            .select("email")
            .lean()
        : [],
      emails.length
        ? EmailDeliveryLog.find({ email: { $in: emails }, category: cat.id })
            .select("email status reason sentAt")
            .lean()
        : [],
    ]);

    const userMap = new Map(matchedUsers.map((u) => [String(u.email).toLowerCase(), u]));
    const unsubSet = new Set(matchedUnsubs.map((p) => String(p.email).toLowerCase()));
    const logMap = new Map(matchedLogs.map((l) => [String(l.email).toLowerCase(), l]));

    const recipients = docs.map((d) => {
      const cleanEmail = String(d[emailField] || "").trim().toLowerCase();
      const matchedUser = userMap.get(cleanEmail) || null;
      const log = logMap.get(cleanEmail) || null;
      return {
        _id: String(d._id),
        source: cat.source,
        name: String(d.founderName || d.name || cleanEmail.split("@")[0] || "Member").trim(),
        email: cleanEmail,
        role: matchedUser?.role || d.role || cat.defaultRole,
        subtitle:
          cat.source === "business"
            ? [d.name, d.industry, d.city].filter(Boolean).join(" · ")
            : cat.source === "founder"
              ? [d.roleTitle, d.company, d.cohort].filter(Boolean).join(" · ")
              : cat.source === "consultant"
                ? [d.expertiseField, d.company].filter(Boolean).join(" · ")
                : cat.source === "partner"
                  ? [d.headline, d.city].filter(Boolean).join(" · ")
                  : [d.role, d.companyName].filter(Boolean).join(" · "),
        isRegistered: Boolean(matchedUser),
        isEmailVerified: Boolean(matchedUser?.isEmailVerified),
        unsubscribed: unsubSet.has(cleanEmail),
        alreadySent: log?.status === "sent",
        lastSendStatus: log?.status || "",
        lastSendReason: log?.reason || "",
        lastSentAt: log?.sentAt || null,
      };
    });

    res.json({
      success: true,
      data: {
        category: cat.id,
        categoryLabel: cat.label,
        categorySentCount,
        categoryRemainingCount: Math.max(0, categoryTotal - categorySentCount),
        recipients,
        pagination: {
          page,
          limit,
          total,
          pages: Math.max(1, Math.ceil(total / limit)),
        },
      },
    });
  })
);

router.post(
  "/send",
  asyncHandler(async (req, res) => {
    const {
      subject,
      body,
      buttonLabel = "Claim Your Free Account",
      buttonUrl = "",
      useAutoClaimLink = true,
      category = "custom",
      selectedRecipients = [],
      sendToCategory = false,
      sendAllInCategory = false,
      skipAlreadySent = true,
      maxBatch = 0,
      search = "",
    } = req.body || {};

    const cleanSubject = String(subject || "").trim().slice(0, 200);
    const cleanBody = String(body || "").trim().slice(0, 8000);
    const cleanBtnLabel = String(buttonLabel || "Open Dashboard").trim().slice(0, 80);
    const cleanBtnUrl = String(buttonUrl || "").trim().slice(0, 500);

    if (!cleanSubject || !cleanBody) {
      throw new AppError(400, "MISSING_FIELDS", "Email subject and message content are required.");
    }
    if (!isZohoEmailConfigured()) {
      throw new AppError(503, "ZOHO_NOT_CONFIGURED", "Zoho email credentials are not configured in backend/.env.");
    }

    const cat = getCategoryDef(category);
    const emailField = cat.emailField || "email";
    let candidateList = [];

    if (Array.isArray(selectedRecipients) && selectedRecipients.length > 0) {
      candidateList = selectedRecipients
        .map((r) => ({
          email: String(r?.email || "").trim().toLowerCase(),
          name: String(r?.name || "").trim(),
          role: String(r?.role || cat.defaultRole).trim().toLowerCase(),
        }))
        .filter((r) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(r.email));
    } else if (sendToCategory || sendAllInCategory) {
      const Model = getModelBySource(cat.source);
      const unsubPrefs = await EmailPreference.find({ $or: [{ unsubscribed: true }, { unsubscribedAll: true }] })
        .select("email")
        .lean();
      const unsubList = unsubPrefs.map((p) => String(p.email).toLowerCase());
      const filter = { ...cat.filter };
      if (unsubList.length > 0) {
        filter[emailField] = { $exists: true, $nin: ["", null, ...unsubList] };
      }
      if (search && String(search).trim()) {
        const safe = String(search).trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const rx = new RegExp(safe, "i");
        filter.$or = [
          { name: rx },
          { [emailField]: rx },
          ...(cat.source === "business" ? [{ industry: rx }, { city: rx }, { founderName: rx }] : []),
          ...(cat.source === "founder" ? [{ company: rx }, { roleTitle: rx }] : []),
          ...(cat.source === "consultant" ? [{ company: rx }, { expertiseField: rx }] : []),
          ...(cat.source === "partner" ? [{ city: rx }, { headline: rx }] : []),
          ...(cat.source === "user" ? [{ companyName: rx }, { role: rx }] : []),
        ];
      }

      const cap = sendAllInCategory ? 0 : Math.max(Number(maxBatch) || 0, 0);
      let q = Model.find(filter).select(`name founderName ${emailField} role`).sort({ _id: 1 });
      if (cap > 0) q = q.limit(cap);
      const docs = await q.lean();
      candidateList = docs
        .map((d) => ({
          email: String(d[emailField] || "").trim().toLowerCase(),
          name: String(d.founderName || d.name || "").trim(),
          role: String(d.role || cat.defaultRole).trim().toLowerCase(),
        }))
        .filter((r) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(r.email));
    } else {
      throw new AppError(400, "NO_RECIPIENTS", "Select at least one recipient or use Select All.");
    }

    const seen = new Set();
    const deduped = [];
    for (const item of candidateList) {
      if (seen.has(item.email)) continue;
      seen.add(item.email);
      deduped.push(item);
    }

    if (deduped.length === 0) {
      throw new AppError(400, "NO_VALID_EMAILS", "No valid email recipients found.");
    }

    const allEmails = deduped.map((r) => r.email);
    const [unsubDocs, alreadySentDocs, existingUsers] = await Promise.all([
      EmailPreference.find({ email: { $in: allEmails }, $or: [{ unsubscribed: true }, { unsubscribedAll: true }] })
        .select("email")
        .lean(),
      skipAlreadySent
        ? EmailDeliveryLog.find({ email: { $in: allEmails }, category: cat.id, status: "sent" }).select("email").lean()
        : [],
      User.find({ email: { $in: allEmails } }).select("email role").lean(),
    ]);

    const unsubSet = new Set(unsubDocs.map((p) => String(p.email).toLowerCase()));
    const alreadySentSet = new Set(alreadySentDocs.map((s) => String(s.email).toLowerCase()));
    const existingRoleMap = new Map(existingUsers.map((u) => [String(u.email).toLowerCase(), u.role]));

    const toSend = [];
    const skippedDetails = [];
    let skippedUnsubscribedCount = 0;
    let skippedAlreadySentCount = 0;

    for (const r of deduped) {
      if (unsubSet.has(r.email)) {
        skippedUnsubscribedCount += 1;
        skippedDetails.push({ email: r.email, name: r.name, reason: "Unsubscribed" });
      } else if (skipAlreadySent && alreadySentSet.has(r.email)) {
        skippedAlreadySentCount += 1;
        skippedDetails.push({ email: r.email, name: r.name, reason: "Already sent" });
      } else {
        toSend.push(r);
      }
    }

    if (toSend.length === 0) {
      throw new AppError(
        400,
        "ALL_SKIPPED",
        `All ${deduped.length} selected recipient(s) were skipped (${skippedAlreadySentCount} already sent, ${skippedUnsubscribedCount} unsubscribed).`
      );
    }

    const campaign = await EmailCampaign.create({
      subject: cleanSubject,
      body: cleanBody,
      buttonLabel: cleanBtnLabel,
      buttonUrl: useAutoClaimLink ? "" : cleanBtnUrl,
      useAutoClaimLink: Boolean(useAutoClaimLink),
      category: cat.id,
      totalTargeted: deduped.length,
      processedCount: 0,
      sentCount: 0,
      failedCount: 0,
      skippedUnsubscribedCount,
      skippedAlreadySentCount,
      stopReason: "",
      status: "running",
      failedDetails: [],
      skippedDetails: skippedDetails.slice(0, 200),
      sentBy: req.user._id,
      sentByName: req.user.name || req.user.email || "Admin",
    });

    if (toSend.length <= 25) {
      await processCampaignChunks({
        campaignId: campaign._id,
        categoryId: cat.id,
        toSend,
        cleanSubject,
        cleanBody,
        cleanBtnLabel,
        cleanBtnUrl,
        useAutoClaimLink,
        defaultRole: cat.defaultRole,
        existingRoleMap,
        chunkSize: 5,
        delayMs: 0,
      });
      const finalDoc = await EmailCampaign.findById(campaign._id).lean();
      return res.json({
        success: true,
        message: `Sent ${finalDoc.sentCount} of ${toSend.length} email(s).${finalDoc.failedCount ? ` ${finalDoc.failedCount} failed.` : ""}${finalDoc.stopReason ? ` ${finalDoc.stopReason}` : ""}`,
        data: { campaign: finalDoc, runningInBackground: false },
      });
    }

    setImmediate(() => {
      processCampaignChunks({
        campaignId: campaign._id,
        categoryId: cat.id,
        toSend,
        cleanSubject,
        cleanBody,
        cleanBtnLabel,
        cleanBtnUrl,
        useAutoClaimLink,
        defaultRole: cat.defaultRole,
        existingRoleMap,
        chunkSize: 8,
        delayMs: 120,
      }).catch(async (err) => {
        await EmailCampaign.findByIdAndUpdate(campaign._id, {
          $set: { status: "failed", stopReason: err?.message || "Unexpected error", completedAt: new Date() },
        }).catch(() => {});
      });
    });

    res.status(202).json({
      success: true,
      message: `Started sending ${toSend.length.toLocaleString("en-IN")} email(s) in the background.`,
      data: { campaign, runningInBackground: true },
    });
  })
);

router.get(
  "/campaigns",
  asyncHandler(async (_req, res) => {
    const campaigns = await EmailCampaign.find().sort({ createdAt: -1 }).limit(30).lean();
    res.json({ success: true, data: { campaigns } });
  })
);

router.get(
  "/campaigns/:id",
  asyncHandler(async (req, res) => {
    const campaign = await EmailCampaign.findById(req.params.id).lean();
    if (!campaign) throw new AppError(404, "NOT_FOUND", "Campaign not found.");
    res.json({ success: true, data: { campaign } });
  })
);

router.post(
  "/campaigns/:id/cancel",
  asyncHandler(async (req, res) => {
    const campaign = await EmailCampaign.findById(req.params.id);
    if (!campaign) throw new AppError(404, "NOT_FOUND", "Campaign not found.");
    cancelledCampaigns.add(String(campaign._id));
    res.json({ success: true, message: "Stopping campaign after the current batch...", data: { campaign } });
  })
);

router.get(
  "/sent-logs",
  asyncHandler(async (req, res) => {
    const category = String(req.query.category || "all").trim();
    const status = String(req.query.status || "sent").trim();
    const search = String(req.query.search || "").trim();
    const page = Math.max(Number(req.query.page) || 1, 1);
    const limit = Math.min(Math.max(Number(req.query.limit) || 50, 10), 100);

    const filter = {};
    if (category && category !== "all") filter.category = category;
    if (status && ["sent", "failed"].includes(status)) filter.status = status;
    if (search) {
      const safe = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const rx = new RegExp(safe, "i");
      filter.$or = [{ email: rx }, { name: rx }, { reason: rx }, { subject: rx }];
    }

    const baseCatFilter = category && category !== "all" ? { category } : {};
    const [logs, total, sentCount, failedCount] = await Promise.all([
      EmailDeliveryLog.find(filter)
        .sort({ sentAt: -1, updatedAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      EmailDeliveryLog.countDocuments(filter),
      EmailDeliveryLog.countDocuments({ ...baseCatFilter, status: "sent" }),
      EmailDeliveryLog.countDocuments({ ...baseCatFilter, status: "failed" }),
    ]);

    res.json({
      success: true,
      data: {
        logs,
        counts: { sent: sentCount, failed: failedCount },
        pagination: {
          page,
          limit,
          total,
          pages: Math.max(1, Math.ceil(total / limit)),
        },
      },
    });
  })
);

router.get(
  "/unsubscribed",
  asyncHandler(async (_req, res) => {
    const prefs = await EmailPreference.find({ $or: [{ unsubscribed: true }, { unsubscribedAll: true }] })
      .sort({ unsubscribedAt: -1, updatedAt: -1 })
      .limit(200)
      .lean();
    const emails = prefs.map((p) => String(p.email || "").toLowerCase()).filter(Boolean);
    if (emails.length === 0) return res.json({ success: true, data: { unsubscribed: [] } });

    const [users, founders, consultants, partners, businesses] = await Promise.all([
      User.find({ email: { $in: emails } }).select("name email role companyName").lean(),
      Founder.find({ email: { $in: emails } }).select("name email company").lean(),
      Consultant.find({ email: { $in: emails } }).select("name email company expertiseField").lean(),
      PartnerProfile.find({ email: { $in: emails } }).select("name email headline").lean(),
      Business.find({ workEmail: { $in: emails } }).select("name workEmail industry").limit(100).lean(),
    ]);

    const byEmail = new Map();
    const pushMatch = (email, entry) => {
      const k = String(email || "").toLowerCase();
      if (!byEmail.has(k)) byEmail.set(k, []);
      byEmail.get(k).push(entry);
    };
    users.forEach((u) =>
      pushMatch(u.email, {
        collection: "users",
        id: String(u._id),
        name: u.name,
        meta: u.role === "admin" ? "admin (protected)" : `${u.role}${u.companyName ? ` · ${u.companyName}` : ""}`,
        protected: u.role === "admin",
      })
    );
    founders.forEach((f) => pushMatch(f.email, { collection: "founders", id: String(f._id), name: f.name, meta: f.company || "Founder" }));
    consultants.forEach((c) => pushMatch(c.email, { collection: "consultants", id: String(c._id), name: c.name, meta: c.expertiseField || "Consultant" }));
    partners.forEach((p) => pushMatch(p.email, { collection: "partners", id: String(p._id), name: p.name, meta: p.headline || "Partner" }));
    businesses.forEach((b) => pushMatch(b.workEmail, { collection: "businesses", id: String(b._id), name: b.name, meta: b.industry || "Business" }));

    const unsubscribed = prefs.map((p) => {
      const email = String(p.email || "").toLowerCase();
      const matches = byEmail.get(email) || [];
      return {
        _id: String(p._id),
        email,
        name: matches[0]?.name || email.split("@")[0],
        unsubscribedAt: p.unsubscribedAt || p.updatedAt,
        reason: p.reason || "",
        matches,
        canRemoveCount: matches.filter((m) => !m.protected).length,
      };
    });

    res.json({ success: true, data: { unsubscribed } });
  })
);

router.post(
  "/unsubscribed/remove",
  asyncHandler(async (req, res) => {
    const email = String(req.body?.email || "").trim().toLowerCase();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new AppError(400, "INVALID_EMAIL", "Valid email address is required.");
    }

    await EmailPreference.findOneAndUpdate(
      { email },
      { $set: { unsubscribed: true, unsubscribedAll: true, unsubscribedAt: new Date() } },
      { upsert: true }
    );

    const [fRes, cRes, pRes, bRes, uRes] = await Promise.all([
      Founder.deleteMany({ email }),
      Consultant.deleteMany({ email }),
      PartnerProfile.deleteMany({ email }),
      Business.updateMany({ workEmail: email, originType: "external" }, { $set: { workEmail: "" } }),
      User.deleteMany({ email, role: { $ne: "admin" } }),
    ]);

    res.json({
      success: true,
      message: `Removed ${email} from directory databases and suppressed future emails.`,
      deleted: {
        founders: fRes.deletedCount || 0,
        consultants: cRes.deletedCount || 0,
        partners: pRes.deletedCount || 0,
        businessesEmailCleared: bRes.modifiedCount || 0,
        users: uRes.deletedCount || 0,
      },
    });
  })
);

export default router;
