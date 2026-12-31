import express from "express";
import mongoose from "mongoose";
import { User } from "../models/User.js";
import { Business } from "../models/Business.js";
import { Bid } from "../models/Bid.js";
import { Investor } from "../models/Investor.js";
import { Consultant } from "../models/Consultant.js";
import { PartnerProfile } from "../models/PartnerProfile.js";
import { Founder } from "../models/Founder.js";
import { Course } from "../models/Course.js";
import { Event } from "../models/Event.js";
import { BlogPost } from "../models/BlogPost.js";
import { Payment, Payout } from "../models/Payment.js";
import { Coupon, Inquiry, Setting } from "../models/System.js";
import { BID_STATUSES, BID_TYPES, INVESTOR_TYPES } from "../config/constants.js";
import { requireAuth, requireAdmin } from "../middleware/auth.js";
import { asyncHandler, AppError } from "../middleware/errorHandler.js";
import { normalizeDomain } from "../utils/validateCompanyEmail.js";
import { sendTransactionalEmail } from "../utils/mailer.js";
import { createNotification, notifyBusinessBiddersOnNewBid } from "../utils/notifications.js";
import { emitToAdmins, emitToUser } from "../socket/index.js";
import { getCachedQuery, invalidateCountsCache, setCachedQuery } from "../utils/countsCache.js";
import { computeBusinessChanges } from "../utils/businessDiff.js";
import { attachLiveBidFallback, buildPortfolioSummary, syncBusinessBidStats } from "../utils/bidStats.js";
import { EmailDeliveryLog } from "../models/EmailDeliveryLog.js";
import { DeletedAccount } from "../models/DeletedAccount.js";
import { CATEGORY_DEFS, getModelBySource } from "./emailCampaign.routes.js";
import { performAccountDeletion } from "../utils/accountDeletion.js";

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const CATEGORY_LABEL_MAP = new Map(CATEGORY_DEFS.map((c) => [c.id, c.label]));

function toIstDateKey(value) {
  if (!value) return "";
  const d = new Date(new Date(value).getTime() + IST_OFFSET_MS);
  if (Number.isNaN(d.getTime())) return "";
  return d.toISOString().slice(0, 10);
}

function formatDayLabel(dateKey) {
  const [y, m, d] = String(dateKey).split("-").map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  return dt.toLocaleDateString("en-IN", { day: "2-digit", month: "short", timeZone: "UTC" });
}

function buildDateKeys(days) {
  const nowIst = new Date(Date.now() + IST_OFFSET_MS);
  const keys = [];
  for (let i = days - 1; i >= 0; i -= 1) {
    const dt = new Date(nowIst);
    dt.setUTCDate(dt.getUTCDate() - i);
    keys.push(dt.toISOString().slice(0, 10));
  }
  return keys;
}

async function buildUserEmailAttributionData() {
  const allUsers = await User.find()
    .select("-passwordHash -verificationToken")
    .sort({ lastLoginAt: -1, createdAt: -1 })
    .lean();

  const userEmails = Array.from(
    new Set(allUsers.map((u) => String(u.email || "").trim().toLowerCase()).filter(Boolean))
  );

  const [sentLogsForUsers, ...sourceCategorySets] = await Promise.all([
    userEmails.length
      ? EmailDeliveryLog.find({ status: "sent", email: { $in: userEmails } })
          .select("email category subject sentAt updatedAt")
          .lean()
      : Promise.resolve([]),
    ...CATEGORY_DEFS.map(async (cat) => {
      if (cat.source === "user") {
        const set = new Set();
        for (const u of allUsers) {
          const email = String(u.email || "").trim().toLowerCase();
          if (!email) continue;
          if (cat.filter?.role && u.role !== cat.filter.role) continue;
          if (cat.filter?.isActive !== undefined && u.isActive !== cat.filter.isActive) continue;
          set.add(email);
        }
        return { id: cat.id, emails: set };
      }
      if (!userEmails.length) return { id: cat.id, emails: new Set() };
      const Model = getModelBySource(cat.source);
      const emailField = cat.emailField || "email";
      const docs = await Model.find({ ...cat.filter, [emailField]: { $in: userEmails } })
        .select(emailField)
        .lean()
        .catch(() => []);
      return {
        id: cat.id,
        emails: new Set(docs.map((d) => String(d[emailField] || "").trim().toLowerCase()).filter(Boolean)),
      };
    }),
  ]);

  const categoryEmailMap = new Map();
  const emailToMailCategories = new Map();
  for (const entry of sourceCategorySets) {
    categoryEmailMap.set(entry.id, entry.emails);
    for (const email of entry.emails) {
      if (!emailToMailCategories.has(email)) emailToMailCategories.set(email, []);
      emailToMailCategories.get(email).push(entry.id);
    }
  }

  const sentByEmail = new Map();
  for (const log of sentLogsForUsers) {
    const email = String(log.email || "").trim().toLowerCase();
    if (!email) continue;
    const sentAt = log.sentAt || log.updatedAt || null;
    if (!sentByEmail.has(email)) {
      sentByEmail.set(email, {
        categories: new Set(),
        logs: [],
        earliestSentAt: sentAt ? new Date(sentAt) : null,
      });
    }
    const bucket = sentByEmail.get(email);
    if (log.category) bucket.categories.add(log.category);
    bucket.logs.push({ category: log.category || "custom", sentAt: sentAt ? new Date(sentAt) : null, subject: log.subject || "" });
    if (sentAt) {
      const dt = new Date(sentAt);
      if (!bucket.earliestSentAt || dt < bucket.earliestSentAt) bucket.earliestSentAt = dt;
    }
  }

  const enrichedUsers = allUsers.map((u) => {
    const email = String(u.email || "").trim().toLowerCase();
    const sentInfo = email ? sentByEmail.get(email) : null;
    const sentMailCategories = sentInfo ? Array.from(sentInfo.categories) : [];
    const earliestSentAt = sentInfo?.earliestSentAt || null;
    return {
      ...u,
      company: u.companyName || "",
      fromSentMail: Boolean(sentInfo),
      registeredAfterEmail: Boolean(earliestSentAt && u.createdAt && new Date(u.createdAt) >= earliestSentAt),
      sentMailCategories,
      sentMailCategoryLabels: sentMailCategories.map((id) => CATEGORY_LABEL_MAP.get(id) || id),
      sentMailAt: earliestSentAt,
      sentMailSubject: sentInfo?.logs?.[0]?.subject || "",
      sentMailLogs: sentInfo ? sentInfo.logs : [],
      mailCategories: email ? emailToMailCategories.get(email) || [] : [],
    };
  });

  return { enrichedUsers, categoryEmailMap };
}

const router = express.Router();

router.use(requireAuth, requireAdmin);

// Analytics Overview (rich dashboard + sector/acquisition/health payload, 60s cached)
router.get(
  "/analytics",
  asyncHandler(async (req, res) => {
    const force = req.query.refresh === "1";
    const cacheKey = "admin:analytics:v2";
    if (!force) {
      const cached = getCachedQuery(cacheKey);
      if (cached) return res.json(cached);
    }

    const acqKeys = buildDateKeys(14);
    const acqStart = new Date(`${acqKeys[0]}T00:00:00+05:30`);
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

    const [
      usersCount,
      businessesCount,
      totalBusinessesCount,
      pendingApprovals,
      investorsCount,
      activeBidsCount,
      consultantsCount,
      partnersCount,
      coursesCount,
      eventsCount,
      blogsCount,
      payments,
      pendingPayouts,
      newInquiries,
      recentBusinesses,
      recentInquiries,
      recentUsers,
      byRole,
      revenueByPurpose,
      byIndustry,
      byLifecycleStage,
      loginAgg,
    ] = await Promise.all([
      User.countDocuments(),
      Business.countDocuments({ status: "approved" }),
      Business.estimatedDocumentCount(),
      Business.countDocuments({ $or: [{ status: "pending" }, { hasPendingEdit: true }] }),
      Investor.countDocuments(),
      Bid.countDocuments({ status: { $nin: ["declined", "withdrawn"] } }),
      Consultant.countDocuments({ status: "active" }),
      PartnerProfile.countDocuments({ status: "active" }),
      Course.countDocuments(),
      Event.countDocuments(),
      BlogPost.countDocuments(),
      Payment.find({ status: { $in: ["paid", "free_coupon"] } }).sort({ createdAt: -1 }).lean(),
      Payout.countDocuments({ status: { $in: ["pending", "processing"] } }),
      Inquiry.countDocuments({ status: "new" }),
      Business.find()
        .select("name slug industry lifecycleStage status reviewStatus hasPendingEdit changedFields city isFeatured createdAt updatedAt")
        .sort({ updatedAt: -1, createdAt: -1 })
        .limit(12)
        .lean(),
      Inquiry.find()
        .select("name email subject type status createdAt")
        .sort({ createdAt: -1 })
        .limit(8)
        .lean(),
      User.find({ createdAt: { $gte: acqStart } }).select("role createdAt").lean(),
      User.aggregate([{ $group: { _id: "$role", count: { $sum: 1 } } }]),
      Payment.aggregate([
        { $match: { status: "paid" } },
        { $group: { _id: "$purpose", total: { $sum: "$amountInr" }, count: { $sum: 1 } } },
      ]),
      Business.aggregate([
        { $match: { status: "approved" } },
        { $group: { _id: { $ifNull: ["$industry", "Other"] }, count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 10 },
      ]),
      Business.aggregate([
        { $match: { status: "approved" } },
        { $group: { _id: { $ifNull: ["$lifecycleStage", "Unspecified"] }, count: { $sum: 1 } } },
        { $sort: { count: -1 } },
      ]),
      User.aggregate([
        { $group: { _id: "$role", count: { $sum: 1 }, logins: { $sum: { $ifNull: ["$loginCount", 0] } } } },
      ]),
    ]);

    const totalRevenueInr = payments.reduce((sum, p) => sum + (p.amountInr || 0), 0);
    const totalCommissionInr = payments.reduce((sum, p) => sum + (p.commissionInr || 0), 0);

    const roleMap = new Map(byRole.map((r) => [r._id, Number(r.count || 0)]));
    const totalLogins = loginAgg.reduce((sum, r) => sum + Number(r.logins || 0), 0);
    const newUsersLast7d = recentUsers.filter((u) => u.createdAt && new Date(u.createdAt) >= sevenDaysAgo).length;

    const acqMap = new Map(
      acqKeys.map((date) => [
        date,
        { date, label: formatDayLabel(date), businesses: 0, consultants: 0, partners: 0, clients: 0, total: 0 },
      ])
    );
    for (const u of recentUsers) {
      const key = toIstDateKey(u.createdAt);
      const b = acqMap.get(key);
      if (!b) continue;
      b.total += 1;
      if (u.role === "business") b.businesses += 1;
      else if (u.role === "consultant") b.consultants += 1;
      else if (u.role === "partner") b.partners += 1;
      else b.clients += 1;
    }

    const dbReady = mongoose.connection.readyState === 1;
    const payload = {
      success: true,
      kpis: {
        usersCount,
        businessesCount,
        totalBusinessesCount,
        pendingApprovals,
        investorsCount,
        activeBidsCount,
        consultantsCount,
        partnersCount,
        businessUsersCount: roleMap.get("business") || 0,
        consultantUsersCount: roleMap.get("consultant") || 0,
        partnerUsersCount: roleMap.get("partner") || 0,
        clientUsersCount: roleMap.get("client") || 0,
        totalLogins,
        newUsersLast7d,
        coursesCount,
        eventsCount,
        blogsCount,
        totalRevenueInr,
        totalCommissionInr,
        pendingPayouts,
        newInquiries,
      },
      usersByRole: byRole.map((r) => ({ role: r._id, count: r.count })),
      revenueByPurpose: revenueByPurpose.map((r) => ({ purpose: r._id, total: r.total, count: r.count })),
      byIndustry,
      byLifecycleStage,
      dailyAcquisition: acqKeys.map((k) => acqMap.get(k)),
      recentBusinesses,
      recentInquiries,
      recentPayments: payments.slice(0, 6).map((p) => ({
        _id: p._id,
        purpose: p.purpose,
        amountInr: p.amountInr || 0,
        status: p.status,
        createdAt: p.createdAt,
      })),
      systemHealth: {
        status: dbReady ? "healthy" : "degraded",
        uptimeSeconds: Math.floor(process.uptime()),
        dbStatus: dbReady ? "connected" : "disconnected",
        memoryRssMB: +(process.memoryUsage().rss / (1024 * 1024)).toFixed(1),
        nodeVersion: process.version,
      },
      readiness: {
        zohoEmail: Boolean(process.env.ZOHO_EMAIL_API_KEY && process.env.ZOHO_EMAIL_FROM),
        razorpay: Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET),
        cloudinary: Boolean(process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY),
        firebase: Boolean(process.env.FIREBASE_PROJECT_ID),
      },
    };
    setCachedQuery(cacheKey, payload, 60 * 1000);
    res.json(payload);
  })
);

// Users CRUD + Email Conversion Attribution
router.get(
  "/users",
  asyncHandler(async (req, res) => {
    const { role = "", category = "", source = "all", q = "", search = "" } = req.query;
    const cleanCategory = String(category || "").trim();
    const cleanSource = String(source || "all").trim();
    const cleanSearch = String(search || q || "").trim().toLowerCase();

    const [{ enrichedUsers, categoryEmailMap }, sentLogAgg] = await Promise.all([
      buildUserEmailAttributionData(),
      EmailDeliveryLog.aggregate([
        { $match: { status: "sent" } },
        { $group: { _id: "$category", count: { $sum: 1 } } },
      ]).catch(() => []),
    ]);

    const sentCountByCat = new Map(sentLogAgg.map((r) => [r._id, Number(r.count || 0)]));
    const totalEmailsSent = sentLogAgg.reduce((sum, r) => sum + Number(r.count || 0), 0);
    const categoryCounts = {};
    for (const cat of CATEGORY_DEFS) {
      const set = categoryEmailMap.get(cat.id) || new Set();
      categoryCounts[cat.id] = enrichedUsers.reduce(
        (acc, u) => acc + (set.has(String(u.email || "").trim().toLowerCase()) ? 1 : 0),
        0
      );
    }

    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    let totalUsers = 0;
    let activeUsers = 0;
    let businessCount = 0;
    let consultantCount = 0;
    let partnerCount = 0;
    let clientCount = 0;
    let adminCount = 0;
    let totalLogins = 0;
    let businessLogins = 0;
    let consultantLogins = 0;
    let partnerLogins = 0;
    let clientLogins = 0;
    let newLast7Days = 0;
    let loggedInToday = 0;
    let registeredFromEmailCount = 0;
    let registeredAfterEmailCount = 0;

    for (const u of enrichedUsers) {
      totalUsers += 1;
      if (u.isActive !== false) activeUsers += 1;
      const logins = Number(u.loginCount || 0);
      totalLogins += logins;
      if (u.role === "business") {
        businessCount += 1;
        businessLogins += logins;
      } else if (u.role === "consultant") {
        consultantCount += 1;
        consultantLogins += logins;
      } else if (u.role === "partner") {
        partnerCount += 1;
        partnerLogins += logins;
      } else if (u.role === "admin") {
        adminCount += 1;
      } else {
        clientCount += 1;
        clientLogins += logins;
      }
      if (u.createdAt && new Date(u.createdAt) >= sevenDaysAgo) newLast7Days += 1;
      if (u.lastLoginAt && new Date(u.lastLoginAt) >= startOfToday) loggedInToday += 1;
      if (u.fromSentMail) registeredFromEmailCount += 1;
      if (u.registeredAfterEmail) registeredAfterEmailCount += 1;
    }

    const scopedEmailsSent =
      cleanCategory && cleanCategory !== "all"
        ? sentCountByCat.get(cleanCategory) || 0
        : totalEmailsSent;

    let filtered = enrichedUsers;
    if (cleanCategory && cleanCategory !== "all" && categoryEmailMap.has(cleanCategory)) {
      const allowed = categoryEmailMap.get(cleanCategory);
      filtered = filtered.filter((u) => allowed.has(String(u.email || "").trim().toLowerCase()));
    } else if (role && role !== "all") {
      filtered = filtered.filter((u) => u.role === role);
    }
    if (cleanSource === "from_email") {
      filtered = filtered.filter((u) =>
        u.fromSentMail &&
        (!cleanCategory || cleanCategory === "all" || !categoryEmailMap.has(cleanCategory) || u.sentMailCategories.includes(cleanCategory))
      );
    } else if (cleanSource === "organic") {
      filtered = filtered.filter((u) => !u.fromSentMail);
    }
    if (cleanSearch) {
      filtered = filtered.filter((u) =>
        [u.name, u.email, u.phone, u.whatsappNumber, u.companyName, u.role, ...(u.sentMailCategoryLabels || [])]
          .filter(Boolean)
          .join(" ")
          .toLowerCase()
          .includes(cleanSearch)
      );
    }

    res.json({
      success: true,
      items: filtered,
      categoryCounts,
      summary: {
        totalUsers,
        activeUsers,
        businessCount,
        consultantCount,
        partnerCount,
        clientCount,
        adminCount,
        totalLogins,
        businessLogins,
        consultantLogins,
        partnerLogins,
        clientLogins,
        newLast7Days,
        loggedInToday,
        registeredFromEmailCount,
        registeredAfterEmailCount,
        organicCount: Math.max(0, totalUsers - registeredFromEmailCount),
        totalEmailsSent,
        scopedEmailsSent,
        emailConversionRatePct:
          totalEmailsSent > 0 ? Number(((registeredFromEmailCount / totalEmailsSent) * 100).toFixed(2)) : 0,
      },
    });
  })
);

router.get(
  "/users/analytics",
  asyncHandler(async (req, res) => {
    const rawDays = Number(req.query.days) || 14;
    const days = [7, 14, 30, 90].includes(rawDays) ? rawDays : 14;
    const category = String(req.query.category || "all").trim();
    const isSpecific = category && category !== "all" && CATEGORY_DEFS.some((c) => c.id === category);
    const dateKeys = buildDateKeys(days);
    const startUtc = new Date(`${dateKeys[0]}T00:00:00+05:30`);

    const [{ enrichedUsers, categoryEmailMap }, deliveryAgg, dailySentAgg, catContacts] = await Promise.all([
      buildUserEmailAttributionData(),
      EmailDeliveryLog.aggregate([{ $group: { _id: { category: "$category", status: "$status" }, count: { $sum: 1 } } }]).catch(() => []),
      EmailDeliveryLog.aggregate([
        {
          $match: {
            status: "sent",
            ...(isSpecific ? { category } : {}),
            $or: [{ sentAt: { $gte: startUtc } }, { sentAt: null, updatedAt: { $gte: startUtc } }],
          },
        },
        { $project: { day: { $dateToString: { format: "%Y-%m-%d", date: { $ifNull: ["$sentAt", "$updatedAt"] }, timezone: "+05:30" } } } },
        { $group: { _id: "$day", count: { $sum: 1 } } },
      ]).catch(() => []),
      Promise.all(
        CATEGORY_DEFS.map(async (cat) => [cat.id, await getModelBySource(cat.source).countDocuments(cat.filter).catch(() => 0)])
      ),
    ]);

    const contactsMap = new Map(catContacts);
    const sentMap = new Map();
    const failedMap = new Map();
    let allSentTotal = 0;
    let allFailedTotal = 0;
    for (const row of deliveryAgg) {
      const id = row._id?.category || "custom";
      const c = Number(row.count || 0);
      if (row._id?.status === "sent") {
        sentMap.set(id, (sentMap.get(id) || 0) + c);
        allSentTotal += c;
      } else if (row._id?.status === "failed") {
        failedMap.set(id, (failedMap.get(id) || 0) + c);
        allFailedTotal += c;
      }
    }

    const scopedUsers = isSpecific
      ? enrichedUsers.filter((u) => categoryEmailMap.get(category)?.has(String(u.email || "").trim().toLowerCase()))
      : enrichedUsers;
    const isFromScope = (u) => u.fromSentMail && (!isSpecific || u.sentMailCategories.includes(category));
    const registeredFromEmail = scopedUsers.filter(isFromScope).length;
    const registeredAfterEmail = scopedUsers.filter((u) => isFromScope(u) && u.registeredAfterEmail).length;
    const totalEmailsSent = isSpecific ? sentMap.get(category) || 0 : allSentTotal;
    const totalEmailsFailed = isSpecific ? failedMap.get(category) || 0 : allFailedTotal;
    const totalRegisteredUsers = scopedUsers.length;

    const dailySentMap = new Map(dailySentAgg.map((r) => [r._id, Number(r.count || 0)]));
    const buckets = new Map(
      dateKeys.map((date) => [date, { date, label: formatDayLabel(date), emailsSent: dailySentMap.get(date) || 0, registeredTotal: 0, registeredFromEmail: 0 }])
    );
    for (const u of scopedUsers) {
      const key = toIstDateKey(u.createdAt);
      if (buckets.has(key)) {
        const b = buckets.get(key);
        b.registeredTotal += 1;
        if (isFromScope(u)) b.registeredFromEmail += 1;
      }
    }

    const dailySeries = dateKeys.map((date) => {
      const b = buckets.get(date);
      const registeredOrganic = Math.max(0, b.registeredTotal - b.registeredFromEmail);
      return {
        ...b,
        registeredOrganic,
        dailyConversionRatePct: b.emailsSent > 0 ? Number(((b.registeredFromEmail / b.emailsSent) * 100).toFixed(2)) : 0,
        dailyEmailSharePct: b.registeredTotal > 0 ? Number(((b.registeredFromEmail / b.registeredTotal) * 100).toFixed(1)) : 0,
      };
    });

    const categories = CATEGORY_DEFS.map((cat) => {
      const emailSet = categoryEmailMap.get(cat.id) || new Set();
      const catUsers = enrichedUsers.filter((u) => emailSet.has(String(u.email || "").trim().toLowerCase()));
      const sent = sentMap.get(cat.id) || 0;
      const failed = failedMap.get(cat.id) || 0;
      const regFromMail = catUsers.filter((u) => u.fromSentMail && u.sentMailCategories.includes(cat.id)).length;
      return {
        id: cat.id,
        label: cat.label,
        source: cat.source,
        defaultRole: cat.defaultRole,
        totalContacts: contactsMap.get(cat.id) || 0,
        emailsSent: sent,
        emailsFailed: failed,
        registeredUsersCount: catUsers.length,
        registeredFromEmail: regFromMail,
        conversionRatePct: sent > 0 ? Number(((regFromMail / sent) * 100).toFixed(2)) : 0,
      };
    });

    const recentConverted = scopedUsers
      .filter(isFromScope)
      .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))
      .slice(0, 12)
      .map((u) => ({
        _id: u._id,
        name: u.name,
        email: u.email,
        role: u.role,
        company: u.companyName || "",
        createdAt: u.createdAt,
        sentMailAt: u.sentMailAt,
        sentMailCategories: u.sentMailCategories,
        sentMailCategoryLabels: u.sentMailCategoryLabels,
        registeredAfterEmail: u.registeredAfterEmail,
        loginCount: u.loginCount || 0,
      }));

    res.json({
      success: true,
      data: {
        days,
        category: isSpecific ? category : "all",
        overview: {
          totalContacts: isSpecific ? contactsMap.get(category) || 0 : totalRegisteredUsers,
          totalEmailsSent,
          totalEmailsFailed,
          totalRegisteredUsers,
          registeredFromEmail,
          registeredAfterEmail,
          organicUsers: Math.max(0, totalRegisteredUsers - registeredFromEmail),
          conversionRatePct: totalEmailsSent > 0 ? Number(((registeredFromEmail / totalEmailsSent) * 100).toFixed(2)) : 0,
          signupShareFromEmailPct: totalRegisteredUsers > 0 ? Number(((registeredFromEmail / totalRegisteredUsers) * 100).toFixed(1)) : 0,
        },
        dailySeries,
        categories,
        recentConverted,
      },
    });
  })
);

router.get(
  "/users/deleted",
  asyncHandler(async (req, res) => {
    const cleanCategory = String(req.query.category || "all").trim();
    const cleanDeletedBy = String(req.query.deletedBy || "all").trim();
    const cleanSearch = String(req.query.search || "").trim().toLowerCase();

    const allDeleted = await DeletedAccount.find().sort({ deletedAt: -1, createdAt: -1 }).limit(1000).lean();
    let selfDeleted = 0;
    let adminDeleted = 0;
    let fromSentMailCount = 0;
    const byRole = {};
    const byMailCategory = {};
    for (const d of allDeleted) {
      if (d.deletedByType === "self") selfDeleted += 1;
      else adminDeleted += 1;
      if (d.fromSentMail) fromSentMailCount += 1;
      byRole[d.role || "client"] = (byRole[d.role || "client"] || 0) + 1;
      for (const c of d.mailCategories || []) byMailCategory[c] = (byMailCategory[c] || 0) + 1;
    }

    let filtered = allDeleted;
    if (cleanDeletedBy === "self" || cleanDeletedBy === "admin") {
      filtered = filtered.filter((d) => d.deletedByType === cleanDeletedBy);
    }
    if (cleanCategory && cleanCategory !== "all") {
      filtered = filtered.filter(
        (d) =>
          d.role === cleanCategory ||
          d.mailCategories?.includes(cleanCategory) ||
          d.sentMailCategories?.includes(cleanCategory)
      );
    }
    if (cleanSearch) {
      filtered = filtered.filter((d) =>
        [d.name, d.email, d.phone, d.company, d.roleLabel, d.deletedByName, d.deletedByEmail, d.sourcePanel, d.reason, ...(d.mailCategoryLabels || [])]
          .filter(Boolean)
          .join(" ")
          .toLowerCase()
          .includes(cleanSearch)
      );
    }

    res.json({
      success: true,
      data: {
        deletedAccounts: filtered,
        summary: { total: allDeleted.length, selfDeleted, adminDeleted, fromSentMailCount, byRole, byMailCategory },
      },
    });
  })
);

router.delete(
  "/users/:id",
  asyncHandler(async (req, res) => {
    const user = await User.findById(req.params.id).select("-passwordHash -verificationToken");
    if (!user) throw new AppError(404, "NOT_FOUND", "User not found.");
    if (String(user._id) === String(req.user._id)) {
      throw new AppError(400, "CANNOT_DELETE_SELF", "You cannot delete your own admin account.");
    }
    if (user.role === "admin") {
      throw new AppError(403, "ADMIN_PROTECTED", "Admin accounts cannot be deleted.");
    }
    const reason = String(req.body?.reason || req.query?.reason || "").trim();
    const audit = await performAccountDeletion({
      targetUser: user,
      deletedBy: req.user,
      deletedByType: "admin",
      sourcePanel: "admin-panel",
      reason,
      categoryDefs: CATEGORY_DEFS,
    });
    res.json({
      success: true,
      message: `User "${user.name || user.email}" removed and logged.`,
      data: { deletedAccount: audit },
    });
  })
);

router.patch(
  "/users/:id/status",
  asyncHandler(async (req, res) => {
    const allowed = ["active", "suspended"];
    const nextStatus = String(req.body?.status || "").toLowerCase();
    if (!allowed.includes(nextStatus)) {
      throw new AppError(400, "INVALID_STATUS", "Status must be active or suspended.");
    }
    const user = await User.findById(req.params.id);
    if (!user) throw new AppError(404, "NOT_FOUND", "User not found.");
    if (user.role === "admin") {
      throw new AppError(403, "ADMIN_PROTECTED", "Admin accounts cannot be suspended.");
    }
    user.isActive = nextStatus === "active";
    await user.save();
    res.json({
      success: true,
      message: `Account ${user.isActive ? "activated" : "suspended"}.`,
      user: { ...user.toSafeJSON(), status: user.isActive ? "active" : "suspended" },
    });
  })
);

router.put(
  "/users/:id",
  asyncHandler(async (req, res) => {
    const user = await User.findById(req.params.id);
    if (!user) throw new AppError(404, "NOT_FOUND", "User not found.");
    const { isActive, credits, projectSlots, isEmailVerified } = req.body || {};
    if (typeof isActive === "boolean") user.isActive = isActive;
    if (typeof isEmailVerified === "boolean") user.isEmailVerified = isEmailVerified;
    if (credits !== undefined) user.credits = Math.max(0, Number(credits));
    if (projectSlots !== undefined) user.projectSlots = Math.max(0, Number(projectSlots));
    await user.save();
    res.json({ success: true, user: user.toSafeJSON() });
  })
);

// Approvals queue (new businesses + approved businesses with pending field-level diffs)
router.get(
  "/approvals",
  asyncHandler(async (req, res) => {
    const items = await Business.find({ $or: [{ status: "pending" }, { hasPendingEdit: true }] })
      .populate("ownerId", "name email companyName isEmailVerified")
      .sort({ updatedAt: -1 })
      .lean();
    res.json({ success: true, items });
  })
);

router.post(
  "/approvals/:id/decision",
  asyncHandler(async (req, res) => {
    const { decision, comment = "" } = req.body || {}; // approve | reject | request_changes | comment
    const biz = await Business.findById(req.params.id).populate("ownerId", "name email");
    if (!biz) throw new AppError(404, "NOT_FOUND", "Business not found.");

    let notifTitle = `Update on ${biz.name}`;
    let emailBadge = "Editorial Review";
    let emailSubject = `[UPDATE] ${biz.name} — PairWork Review`;

    if (decision === "approve") {
      if (biz.hasPendingEdit && biz.pendingChanges) {
        Object.assign(biz, biz.pendingChanges);
        biz.pendingChanges = null;
        biz.hasPendingEdit = false;
      }
      biz.status = "approved";
      biz.reviewStatus = "approved";
      biz.approvedAt = biz.approvedAt || new Date();
      biz.changedFields = [];
      biz.flaggedFields = [];
      biz.adminComment = comment || "Approved and published.";
      notifTitle = `Approved & Live: ${biz.name}`;
      emailBadge = "Listing Approved";
      emailSubject = `[APPROVED] ${biz.name} is now live on PairWork`;
    } else if (decision === "reject") {
      if (biz.hasPendingEdit) {
        biz.pendingChanges = null;
        biz.changedFields = [];
        biz.hasPendingEdit = false;
        biz.reviewStatus = "needs_changes";
      } else {
        biz.status = "rejected";
        biz.reviewStatus = "rejected";
      }
      biz.adminComment = comment || "Please update the requested details and resubmit.";
      notifTitle = `Rejected: ${biz.name}`;
      emailBadge = "Listing Rejected";
      emailSubject = `[ACTION REQUIRED] ${biz.name} was rejected — PairWork`;
    } else if (decision === "request_changes" || decision === "needs_changes") {
      biz.reviewStatus = "needs_changes";
      if (biz.status === "pending") biz.status = "rejected";
      biz.adminComment = comment || "Admin requested updates before publishing.";
      notifTitle = `Changes Requested: ${biz.name}`;
      emailBadge = "Changes Requested";
      emailSubject = `[CHANGES REQUESTED] Update needed for ${biz.name}`;
    } else {
      biz.adminComment = comment;
      notifTitle = `Admin Note on ${biz.name}`;
      emailSubject = `[NOTE] Admin comment on ${biz.name} — PairWork`;
    }
    await biz.save();

    let emailResult = { sent: false, reason: "no_owner" };
    if (biz.ownerId) {
      // 1. In-App Panel Notification + 2. Firebase Mobile/Web Push Notification
      await createNotification({
        userId: biz.ownerId._id,
        title: notifTitle,
        body: biz.adminComment,
        type: "approval",
        linkUrl: "/business-panel",
        meta: { decision, businessId: String(biz._id), tag: `biz-review-${biz._id}` },
      }).catch(() => {});

      // 3. Email Notification (always delivered even if marketing unsubscribed)
      emailResult = await sendTransactionalEmail({
        to: biz.ownerId.email,
        subject: emailSubject,
        badge: emailBadge,
        heading: notifTitle,
        intro: biz.adminComment,
        details: [
          { label: "Listing", value: biz.name },
          { label: "Status", value: biz.status.toUpperCase() },
          { label: "Review State", value: biz.reviewStatus.toUpperCase() },
        ],
        ctaText: "Open Business Panel",
        ctaUrl: "/business-panel",
        category: "approval",
        respectUnsubscribe: false,
      }).catch((err) => ({ sent: false, reason: err.message }));
    }

    invalidateCountsCache();
    res.json({
      success: true,
      business: biz,
      notifiedChannels: { panel: Boolean(biz.ownerId), push: Boolean(biz.ownerId), email: Boolean(emailResult?.sent) },
    });
  })
);

// Admin Review Feedback / Flag Problem Fields (matching investorBuddy AdminReviewCommentBox)
router.post(
  "/approvals/:id/review-comment",
  asyncHandler(async (req, res) => {
    const { comment = "", flaggedFields = [], markNeedsChanges = true } = req.body || {};
    const cleanComment = String(comment).trim();
    if (!cleanComment) {
      throw new AppError(400, "EMPTY_COMMENT", "Please write a comment explaining what needs to be fixed.");
    }
    const biz = await Business.findById(req.params.id).populate("ownerId", "name email");
    if (!biz) throw new AppError(404, "NOT_FOUND", "Business not found.");

    biz.adminComment = cleanComment;
    biz.flaggedFields = Array.isArray(flaggedFields) ? flaggedFields : [];
    if (markNeedsChanges) {
      biz.reviewStatus = "needs_changes";
      if (biz.status === "pending") biz.status = "rejected";
    }
    await biz.save();

    let emailResult = { sent: false };
    if (biz.ownerId) {
      const flaggedLabel = biz.flaggedFields.length ? ` Fields: ${biz.flaggedFields.join(", ")}.` : "";
      // 1. Panel Notification + 2. Firebase Mobile/Web Push Notification
      await createNotification({
        userId: biz.ownerId._id,
        title: `Action needed: ${biz.name}`,
        body: `${cleanComment}${flaggedLabel}`,
        type: "approval",
        linkUrl: "/business-panel",
        meta: { flaggedFields: biz.flaggedFields, businessId: String(biz._id), tag: `biz-feedback-${biz._id}` },
      }).catch(() => {});

      // 3. Email Notification
      emailResult = await sendTransactionalEmail({
        to: biz.ownerId.email,
        subject: `Action needed on ${biz.name} — PairWork Review`,
        badge: "Action Needed",
        heading: `Please review feedback on ${biz.name}`,
        intro: cleanComment,
        details: [
          { label: "Business", value: biz.name },
          ...(biz.flaggedFields.length ? [{ label: "Flagged Fields", value: biz.flaggedFields.join(", ") }] : []),
          { label: "Review Status", value: markNeedsChanges ? "Needs Changes" : "Feedback Sent" },
        ],
        ctaText: "Update Business Listing",
        ctaUrl: "/business-panel",
        category: "approval",
        respectUnsubscribe: false,
      }).catch(() => ({ sent: false }));
    }

    invalidateCountsCache();
    res.json({
      success: true,
      business: biz,
      notifiedChannels: { panel: Boolean(biz.ownerId), push: Boolean(biz.ownerId), email: Boolean(emailResult?.sent) },
      message: "Feedback sent — owner notified on Panel, Mobile Push & Email!",
    });
  })
);

// Businesses list for admin (supports ?q= and ?status= filtering)
router.get(
  "/businesses",
  asyncHandler(async (req, res) => {
    const { q = "", status = "" } = req.query;
    const filter = {};
    if (status && ["draft", "pending", "approved", "rejected"].includes(String(status))) {
      filter.status = String(status);
    }
    if (q && String(q).trim()) {
      const regex = new RegExp(String(q).trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
      filter.$or = [{ name: regex }, { industry: regex }, { city: regex }, { founderName: regex }, { workEmail: regex }];
    }
    const items = await Business.find(filter)
      .select("ownerId name slug industry city country lifecycleStage fundingRound status reviewStatus isFeatured hasPendingEdit workEmail whatsappNumber founderName revenueInr valuationInr viewCount originType cohort createdAt updatedAt")
      .populate("ownerId", "name email companyName")
      .sort({ updatedAt: -1, createdAt: -1 })
      .limit(200)
      .lean()
      .maxTimeMS(5000);
    res.json({ success: true, items });
  })
);

router.get(
  "/businesses/:id",
  asyncHandler(async (req, res) => {
    const business = await Business.findById(req.params.id)
      .populate("ownerId", "name email companyName")
      .lean();
    if (!business) throw new AppError(404, "NOT_FOUND", "Business not found.");
    res.json({ success: true, business });
  })
);

// Admin direct update for any business listing owned by a business user
router.put(
  "/businesses/:id",
  asyncHandler(async (req, res) => {
    const business = await Business.findById(req.params.id).populate("ownerId", "name email");
    if (!business) throw new AppError(404, "NOT_FOUND", "Business not found.");

    const payload = req.body || {};
    const stringFields = [
      "name",
      "tagline",
      "shortDescription",
      "description",
      "industry",
      "offeringType",
      "lifecycleStage",
      "fundingRound",
      "cohort",
      "city",
      "country",
      "teamSize",
      "workEmail",
      "website",
      "pitchDeckUrl",
      "videoUrl",
      "coverImage",
      "logoUrl",
      "problemStatement",
      "proposedSolution",
      "uniqueValueProposition",
      "businessModel",
      "targetMarket",
      "competitors",
      "founderName",
      "founderTitle",
      "founderBio",
      "founderLinkedin",
      "adminComment",
    ];
    const numberFields = ["foundedYear", "revenueInr", "valuationInr", "askingAmountInr", "equityOfferedPct"];

    const sanitizedPayload = {};
    for (const k of stringFields) {
      if (payload[k] !== undefined) sanitizedPayload[k] = String(payload[k]).trim();
    }
    if (sanitizedPayload.workEmail !== undefined) {
      sanitizedPayload.workEmail = sanitizedPayload.workEmail.toLowerCase();
    }
    for (const k of numberFields) {
      if (payload[k] !== undefined) {
        const n = Number(payload[k]);
        sanitizedPayload[k] = Number.isFinite(n) && n >= 0 ? n : 0;
      }
    }
    if (Array.isArray(payload.products)) {
      sanitizedPayload.products = payload.products
        .filter((p) => p && String(p.name || "").trim())
        .map((p) => ({
          name: String(p.name).trim(),
          priceInr: Math.max(0, Number(p.priceInr) || 0),
          description: String(p.description || "").trim(),
        }));
    }
    if (Array.isArray(payload.services)) {
      sanitizedPayload.services = payload.services
        .filter((s) => s && String(s.name || "").trim())
        .map((s) => ({
          name: String(s.name).trim(),
          description: String(s.description || "").trim(),
        }));
    }
    if (Array.isArray(payload.tractionHighlights)) {
      sanitizedPayload.tractionHighlights = payload.tractionHighlights
        .map((t) => String(t || "").trim())
        .filter(Boolean);
    }
    if (Array.isArray(payload.team)) {
      sanitizedPayload.team = payload.team
        .filter((m) => m && String(m.name || "").trim() && String(m.role || "").trim())
        .map((m) => ({
          name: String(m.name).trim(),
          role: String(m.role).trim(),
          email: String(m.email || "").trim().toLowerCase(),
          linkedin: String(m.linkedin || "").trim(),
          bio: String(m.bio || "").trim(),
        }));
    }
    if (Array.isArray(payload.tags)) {
      sanitizedPayload.tags = [
        ...new Set(payload.tags.map((t) => String(t || "").trim().replace(/^#+/, "")).filter(Boolean)),
      ].slice(0, 15);
    }
    if (Array.isArray(payload.gallery)) {
      sanitizedPayload.gallery = payload.gallery.map((g) => String(g || "").trim()).filter(Boolean).slice(0, 12);
    }
    if (payload.traction && typeof payload.traction === "object") {
      sanitizedPayload.traction = {
        monthlyRevenue: String(payload.traction.monthlyRevenue || "").trim(),
        activeUsers: String(payload.traction.activeUsers || "").trim(),
        growthRateMoM: String(payload.traction.growthRateMoM || "").trim(),
        payingCustomers: String(payload.traction.payingCustomers || "").trim(),
        keyMilestone: String(payload.traction.keyMilestone || "").trim(),
      };
    }

    if (sanitizedPayload.name !== undefined && !sanitizedPayload.name) {
      throw new AppError(400, "MISSING_NAME", "Business name cannot be empty.");
    }
    if (sanitizedPayload.industry !== undefined && !sanitizedPayload.industry) {
      throw new AppError(400, "MISSING_INDUSTRY", "Industry cannot be empty.");
    }

    const changes = computeBusinessChanges(business, sanitizedPayload);

    Object.assign(business, sanitizedPayload);

    if (payload.isFeatured !== undefined) {
      business.isFeatured = Boolean(payload.isFeatured);
    }

    if (payload.status && ["draft", "pending", "approved", "rejected"].includes(payload.status)) {
      business.status = payload.status;
      if (payload.status === "approved") {
        business.approvedAt = business.approvedAt || new Date();
        business.reviewStatus = "approved";
        business.hasPendingEdit = false;
        business.pendingChanges = null;
        business.changedFields = [];
        business.flaggedFields = [];
      } else if (payload.status === "rejected") {
        business.reviewStatus = "rejected";
      } else if (payload.status === "pending") {
        business.reviewStatus = "new_pending";
      }
    }

    await business.save();
    invalidateCountsCache();

    const shouldNotify = payload.notifyOwner !== false;
    const hasMetaChange =
      payload.status !== undefined ||
      payload.isFeatured !== undefined ||
      Boolean(sanitizedPayload.adminComment);
    if (shouldNotify && business.ownerId && (changes.length > 0 || hasMetaChange)) {
      const changedLabels = changes.map((c) => c.label).join(", ");
      const noteText =
        sanitizedPayload.adminComment ||
        (changedLabels
          ? `An administrator updated the following details: ${changedLabels}.`
          : `An administrator updated your business listing status to ${business.status.toUpperCase()}.`);

      // 1. Panel Notification + 2. Firebase Mobile/Web Push Notification
      await createNotification({
        userId: business.ownerId._id,
        title: `Listing updated by Admin: ${business.name}`,
        body: noteText,
        type: "approval",
        linkUrl: "/business-panel",
        meta: { businessId: String(business._id), changedCount: changes.length, tag: `biz-edit-${business._id}` },
      }).catch(() => {});

      // 3. Email Notification
      sendTransactionalEmail({
        to: business.ownerId.email,
        subject: `Your listing "${business.name}" was updated — PairWork`,
        badge: "Listing Updated",
        heading: `Admin updated ${business.name}`,
        intro: noteText,
        details: [
          { label: "Business", value: business.name },
          { label: "Status", value: business.status.toUpperCase() },
          ...(changedLabels ? [{ label: "Updated Fields", value: changedLabels }] : []),
        ],
        ctaText: "View in Business Panel",
        ctaUrl: "/business-panel",
        category: "approval",
        respectUnsubscribe: false,
      }).catch(() => {});
    }

    res.json({
      success: true,
      business,
      changedCount: changes.length,
      message: "Business details updated successfully.",
    });
  })
);

// Revenue & Weekly Payouts Escrow Ledger
router.get(
  "/payouts",
  asyncHandler(async (req, res) => {
    const [payments, payouts] = await Promise.all([
      Payment.find().populate("userId", "name email role").populate("payeeUserId", "name email role").sort({ createdAt: -1 }).limit(100).lean(),
      Payout.find().populate("recipientUserId", "name email role payoutDetails").sort({ createdAt: -1 }).lean(),
    ]);
    const grossInr = payments.filter((p) => p.status === "paid").reduce((s, p) => s + p.amountInr, 0);
    const commissionInr = payments.filter((p) => p.status === "paid").reduce((s, p) => s + p.commissionInr, 0);
    const payableInr = payments.filter((p) => p.status === "paid" && p.netPayableInr > 0).reduce((s, p) => s + p.netPayableInr, 0);
    res.json({ success: true, summary: { grossInr, commissionInr, payableInr }, payments, payouts });
  })
);

router.post(
  "/payouts/generate",
  asyncHandler(async (req, res) => {
    const { recipientUserId, grossAmountInr, commissionInr, weekLabel, referenceNote = "" } = req.body || {};
    const netAmountInr = Math.max(0, Number(grossAmountInr) - Number(commissionInr));
    const payout = await Payout.create({
      recipientUserId,
      grossAmountInr: Number(grossAmountInr),
      commissionInr: Number(commissionInr),
      netAmountInr,
      weekLabel: weekLabel || `${new Date().getFullYear()}-W${Math.ceil(new Date().getDate() / 7)}`,
      referenceNote,
      status: "pending",
    });
    res.status(201).json({ success: true, payout });
  })
);

router.put(
  "/payouts/:id",
  asyncHandler(async (req, res) => {
    const payout = await Payout.findById(req.params.id);
    if (!payout) throw new AppError(404, "NOT_FOUND", "Payout not found.");
    if (req.body.status) payout.status = req.body.status;
    if (req.body.referenceNote !== undefined) payout.referenceNote = req.body.referenceNote;
    if (payout.status === "paid") payout.paidAt = new Date();
    await payout.save();
    const recipient = await User.findById(payout.recipientUserId).select("name email").lean();
    if (recipient) {
      createNotification({
        userId: recipient._id,
        title: `Payout ${payout.status}: ₹${Number(payout.netAmountInr || 0).toLocaleString("en-IN")}`,
        body: payout.referenceNote
          ? `Status updated to ${payout.status.toUpperCase()} (${payout.referenceNote}).`
          : `Your payout for ${payout.weekLabel} is now ${payout.status.toUpperCase()}.`,
        type: "payment",
        linkUrl: "/consultancy-panel",
      }).catch(() => {});
      if (recipient.email && payout.status === "paid") {
        sendTransactionalEmail({
          to: recipient.email,
          subject: `Payout Settled: ₹${Number(payout.netAmountInr || 0).toLocaleString("en-IN")} (${payout.weekLabel})`,
          badge: "Payout Paid",
          heading: "Your Weekly Payout Has Been Transferred",
          intro: `Admin marked your payout for ${payout.weekLabel} as PAID.`,
          details: [
            { label: "Amount Paid", value: `₹${Number(payout.netAmountInr || 0).toLocaleString("en-IN")}` },
            { label: "UTR / Reference", value: payout.referenceNote || "Processed" },
          ],
          ctaText: "View Payout History",
          ctaUrl: "/consultancy-panel",
          category: "payment",
        }).catch(() => {});
      }
    }
    res.json({ success: true, payout });
  })
);

// Coupons CRUD
router.get(
  "/coupons",
  asyncHandler(async (req, res) => {
    const items = await Coupon.find().sort({ createdAt: -1 }).lean();
    res.json({ success: true, items });
  })
);

router.post(
  "/coupons",
  asyncHandler(async (req, res) => {
    const code = String(req.body?.code || "").toUpperCase().trim();
    if (!code) throw new AppError(400, "MISSING_CODE", "Coupon code is required.");
    const exists = await Coupon.findOne({ code }).lean();
    if (exists) throw new AppError(409, "DUPLICATE_COUPON", `Coupon "${code}" already exists.`);
    const coupon = await Coupon.create({
      code,
      discountType: req.body?.discountType === "flat" ? "flat" : "percent",
      value: Math.max(0, Number(req.body?.value) || 0),
      appliesTo: req.body?.appliesTo || "all",
      maxUses: Math.max(1, Number(req.body?.maxUses) || 100),
      minAmountInr: Math.max(0, Number(req.body?.minAmountInr) || 0),
      expiresAt: req.body?.expiresAt ? new Date(req.body.expiresAt) : null,
      isActive: req.body?.isActive !== false,
      description: String(req.body?.description || "").trim(),
    });
    res.status(201).json({ success: true, coupon });
  })
);

router.patch(
  "/coupons/:id",
  asyncHandler(async (req, res) => {
    const coupon = await Coupon.findById(req.params.id);
    if (!coupon) throw new AppError(404, "NOT_FOUND", "Coupon not found.");
    if (typeof req.body?.isActive === "boolean") coupon.isActive = req.body.isActive;
    if (req.body?.value !== undefined) coupon.value = Math.max(0, Number(req.body.value));
    if (req.body?.maxUses !== undefined) coupon.maxUses = Math.max(1, Number(req.body.maxUses));
    if (req.body?.appliesTo !== undefined) coupon.appliesTo = req.body.appliesTo;
    if (req.body?.description !== undefined) coupon.description = String(req.body.description).trim();
    if (req.body?.expiresAt !== undefined) coupon.expiresAt = req.body.expiresAt ? new Date(req.body.expiresAt) : null;
    await coupon.save();
    res.json({ success: true, coupon });
  })
);

router.delete(
  "/coupons/:id",
  asyncHandler(async (req, res) => {
    await Coupon.findByIdAndDelete(req.params.id);
    res.json({ success: true });
  })
);

// Inquiries (real-time count + threaded replies)
router.get(
  "/inquiries/count",
  asyncHandler(async (req, res) => {
    const count = await Inquiry.countDocuments({ status: "new" });
    res.json({ success: true, count });
  })
);

router.get(
  "/inquiries",
  asyncHandler(async (req, res) => {
    const items = await Inquiry.find().sort({ updatedAt: -1, createdAt: -1 }).lean();
    const newCount = items.filter((i) => i.status === "new").length;
    res.json({ success: true, items, newCount });
  })
);

router.post(
  "/inquiries/:id/reply",
  asyncHandler(async (req, res) => {
    const body = String(req.body?.message || "").trim();
    const status = ["in_progress", "resolved"].includes(req.body?.status) ? req.body.status : "in_progress";
    if (!body) throw new AppError(400, "EMPTY_REPLY", "Reply message cannot be empty.");

    const inq = await Inquiry.findById(req.params.id);
    if (!inq) throw new AppError(404, "NOT_FOUND", "Enquiry not found.");

    const reply = { senderRole: "admin", senderName: req.user.name || "PairWork Admin", body, createdAt: new Date() };
    inq.replies.push(reply);
    inq.status = status;
    inq.lastReplyAt = new Date();
    await inq.save();

    const newCount = await Inquiry.countDocuments({ status: "new" });
    emitToAdmins("inquiry:count", { count: newCount });
    emitToAdmins("inquiry:updated", { inquiry: inq, newCount });

    const targetUser = inq.userId
      ? await User.findById(inq.userId).select("_id email name").lean()
      : await User.findOne({ email: String(inq.email).toLowerCase() }).select("_id email name").lean();

    if (targetUser) {
      emitToUser(targetUser._id, "inquiry:reply", { inquiry: inq, reply });
      createNotification({
        userId: targetUser._id,
        title: `Reply to your enquiry: ${inq.subject || "Support"}`,
        body: body.slice(0, 140),
        type: "inquiry",
        linkUrl: "/contact",
        meta: { inquiryId: String(inq._id), tag: `inq-${inq._id}` },
      }).catch(() => {});
    }

    sendTransactionalEmail({
      to: inq.email,
      subject: `PairWork Reply: ${inq.subject || "Your Enquiry"}`,
      badge: "Admin Reply",
      heading: "We've replied to your enquiry",
      intro: body,
      details: [
        { label: "Enquiry Subject", value: inq.subject || "General Enquiry" },
        { label: "Status", value: status === "resolved" ? "RESOLVED" : "REPLIED" },
      ],
      ctaText: "View Enquiry Thread",
      ctaUrl: "/contact",
      category: "system",
      respectUnsubscribe: false,
    }).catch(() => {});

    res.json({ success: true, inquiry: inq, reply, newCount });
  })
);

router.put(
  "/inquiries/:id",
  asyncHandler(async (req, res) => {
    const inq = await Inquiry.findByIdAndUpdate(
      req.params.id,
      { status: req.body.status, adminNote: req.body.adminNote },
      { new: true }
    );
    const newCount = await Inquiry.countDocuments({ status: "new" });
    emitToAdmins("inquiry:count", { count: newCount });
    emitToAdmins("inquiry:updated", { inquiry: inq, newCount });
    res.json({ success: true, inquiry: inq, newCount });
  })
);

// Settings
router.get(
  "/settings",
  asyncHandler(async (req, res) => {
    const items = await Setting.find().lean();
    const map = {};
    items.forEach((s) => { map[s.key] = s.value; });
    res.json({ success: true, settings: map, items });
  })
);

router.put(
  "/settings",
  asyncHandler(async (req, res) => {
    const updates = req.body || {};
    for (const [key, value] of Object.entries(updates)) {
      await Setting.findOneAndUpdate({ key }, { value }, { upsert: true, new: true });
    }
    res.json({ success: true, message: "Settings saved." });
  })
);

router.get(
  "/consultants",
  asyncHandler(async (req, res) => {
    const items = await Consultant.find().sort({ createdAt: -1 }).limit(200).lean();
    const order = { pending: 0, draft: 1, rejected: 2, active: 3, inactive: 4 };
    items.sort((a, b) => (order[a.status] ?? 5) - (order[b.status] ?? 5));
    const counts = {
      total: items.length,
      pending: items.filter((c) => c.status === "pending").length,
      active: items.filter((c) => c.status === "active").length,
      rejected: items.filter((c) => c.status === "rejected").length,
      draft: items.filter((c) => c.status === "draft").length,
    };
    res.json({ success: true, items, counts });
  })
);

const handleConsultantStatusUpdate = asyncHandler(async (req, res) => {
  const { status, rejectionReason = "" } = req.body || {};
  if (!["active", "rejected", "inactive", "pending"].includes(status)) {
    throw new AppError(400, "INVALID_STATUS", "Invalid consultant status.");
  }
  const consultant = await Consultant.findById(req.params.id);
  if (!consultant) throw new AppError(404, "NOT_FOUND", "Consultant not found.");

  consultant.status = status;
  if (status === "active") {
    consultant.isVerified = true;
    consultant.approvedAt = new Date();
    consultant.rejectionReason = "";
  } else if (status === "rejected") {
    consultant.isVerified = false;
    consultant.rejectionReason = String(rejectionReason || "").trim();
  } else if (status === "inactive") {
    consultant.isVerified = false;
  }
  await consultant.save();
  invalidateCountsCache();

  // Notify & email consultant on every admin approval decision
  const targetUser = consultant.userId
    ? await User.findById(consultant.userId).select("_id name email").lean()
    : null;
  const recipientEmail = targetUser?.email || consultant.email || "";

  if (targetUser) {
    const title =
      status === "active"
        ? "Your Consultant Profile Is Approved & Live!"
        : status === "rejected"
          ? "Changes Requested on Your Consultant Profile"
          : `Consultant profile status updated: ${status}`;
    const body =
      status === "active"
        ? "Admin approved your profile. You are now visible on the Consultants directory and can accept bookings."
        : status === "rejected"
          ? consultant.rejectionReason || "Please review and update your profile details, then resubmit for approval."
          : `Your profile status is now ${status}.`;
    createNotification({
      userId: targetUser._id,
      title,
      body,
      type: "approval",
      linkUrl: status === "active" ? `/consultancy/${consultant.slug}` : "/consultancy-panel/profile",
    }).catch(() => {});
  }

  if (recipientEmail) {
    sendTransactionalEmail({
      to: recipientEmail,
      subject:
        status === "active"
          ? `[APPROVED] ${consultant.name} is now live on PairWork Consultants`
          : status === "rejected"
            ? `[ACTION REQUIRED] Consultant Profile Review — ${consultant.name}`
            : `Consultant Profile Status Updated — ${consultant.name}`,
      badge: status === "active" ? "Approved & Live" : status === "rejected" ? "Changes Needed" : "Status Update",
      heading:
        status === "active"
          ? "Congratulations! Your Profile Is Live"
          : status === "rejected"
            ? "Admin Requested Updates on Your Profile"
            : `Profile Status: ${status.toUpperCase()}`,
      intro:
        status === "active"
          ? "Our admin team verified your credentials and approved your consultant listing. Users can now discover you and book paid sessions."
          : status === "rejected"
            ? `Reason: ${consultant.rejectionReason || "Please update your profile details and resubmit for approval."}`
            : `Your consultant profile status was changed to ${status}.`,
      ctaText: status === "active" ? "View Live Listing" : "Edit & Resubmit Profile",
      ctaUrl: status === "active" ? `/consultancy/${consultant.slug}` : "/consultancy-panel/profile",
      category: "approval",
      respectUnsubscribe: false,
    }).catch(() => {});
  }

  res.json({ success: true, consultant, message: `Consultant marked as ${status}.` });
});

router.put("/consultants/:id/status", handleConsultantStatusUpdate);
router.patch("/consultants/:id/status", handleConsultantStatusUpdate);

// Investors Network (Admin)
router.get(
  "/investors",
  asyncHandler(async (req, res) => {
    const { type = "", q = "" } = req.query;
    const filter = {};
    if (type) filter.type = String(type).trim();
    if (q && String(q).trim()) {
      const regex = new RegExp(String(q).trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
      filter.$or = [{ name: regex }, { type: regex }, { location: regex }, { email: regex }, { thesis: regex }];
    }
    const items = await Investor.find(filter).sort({ createdAt: -1 }).limit(200).lean();
    res.json({ success: true, items, investors: items });
  })
);

router.patch(
  "/investors/:id/verified",
  asyncHandler(async (req, res) => {
    const investor = await Investor.findByIdAndUpdate(
      req.params.id,
      { isVerified: Boolean(req.body?.isVerified) },
      { new: true }
    );
    if (!investor) throw new AppError(404, "NOT_FOUND", "Investor not found.");
    res.json({ success: true, investor });
  })
);

// Admin Bid Settings & Bid Management per Business
router.patch(
  "/businesses/:id/bid-settings",
  asyncHandler(async (req, res) => {
    const business = await Business.findById(req.params.id);
    if (!business) throw new AppError(404, "NOT_FOUND", "Business not found.");
    const updates = {};
    if (req.body?.bidStatus && BID_STATUSES.includes(req.body.bidStatus)) updates.bidStatus = req.body.bidStatus;
    if (req.body?.bidType && BID_TYPES.includes(req.body.bidType)) updates.bidType = req.body.bidType;
    if (req.body?.minBidAmountInr !== undefined) updates.minBidAmountInr = Math.max(0, Number(req.body.minBidAmountInr) || 0);
    if (req.body?.askingAmountInr !== undefined) updates.askingAmountInr = Math.max(0, Number(req.body.askingAmountInr) || 0);
    if (req.body?.fundingRaisedInr !== undefined) updates.fundingRaisedInr = Math.max(0, Number(req.body.fundingRaisedInr) || 0);
    if (req.body?.adminBidAdjustCount !== undefined) updates.adminBidAdjustCount = Math.max(0, Number(req.body.adminBidAdjustCount) || 0);
    if (req.body?.adminBidAdjustAmountInr !== undefined) updates.adminBidAdjustAmountInr = Math.max(0, Number(req.body.adminBidAdjustAmountInr) || 0);

    await Business.findByIdAndUpdate(business._id, { $set: updates }, { runValidators: true });
    const bidStats = await syncBusinessBidStats(business._id);
    const refreshed = await Business.findById(business._id).populate("ownerId", "name email").lean();
    const [decorated] = await attachLiveBidFallback([refreshed]);

    if (req.body?.notifyOwner !== false && refreshed?.ownerId && Object.keys(updates).length > 0) {
      const summaryText = `Admin updated bidding settings (${Object.keys(updates).join(", ")}) for ${refreshed.name}.`;
      createNotification({
        userId: refreshed.ownerId._id,
        title: `Bid settings updated: ${refreshed.name}`,
        body: summaryText,
        type: "approval",
        linkUrl: "/business-panel/bids",
        meta: { businessId: String(refreshed._id), tag: `biz-bidset-${refreshed._id}` },
      }).catch(() => {});
      sendTransactionalEmail({
        to: refreshed.ownerId.email,
        subject: `Bid settings updated for ${refreshed.name} — PairWork`,
        badge: "Admin Update",
        heading: `Bid Settings Updated: ${refreshed.name}`,
        intro: summaryText,
        details: [
          { label: "Bid Status", value: String(refreshed.bidStatus || "open").toUpperCase() },
          { label: "Instrument", value: String(refreshed.bidType || "Equity") },
        ],
        ctaText: "View Incoming Bids",
        ctaUrl: "/business-panel/bids",
        category: "approval",
        respectUnsubscribe: false,
      }).catch(() => {});
    }

    res.json({ success: true, business: decorated, bidStats, message: "Bid settings updated & owner notified." });
  })
);

router.get(
  "/businesses/:id/bids",
  asyncHandler(async (req, res) => {
    const business = await Business.findById(req.params.id).lean();
    if (!business) throw new AppError(404, "NOT_FOUND", "Business not found.");
    const bids = await Bid.find({ businessId: business._id }).sort({ createdAt: -1 }).limit(150).lean();
    const activeBids = bids.filter((b) => !["declined", "withdrawn"].includes(b.status));
    const liveBidCount = activeBids.length;
    const liveBidAmountInr = activeBids.reduce((s, b) => s + Number(b.amountInr || 0), 0);
    const adminBidAdjustCount = Math.max(0, Number(business.adminBidAdjustCount || 0));
    const adminBidAdjustAmountInr = Math.max(0, Number(business.adminBidAdjustAmountInr || 0));
    res.json({
      success: true,
      bids,
      summary: {
        bidCount: adminBidAdjustCount + liveBidCount,
        totalBidAmountInr: adminBidAdjustAmountInr + liveBidAmountInr,
        liveBidCount,
        liveBidAmountInr,
        adminBidAdjustCount,
        adminBidAdjustAmountInr,
        bidStatus: business.bidStatus || "open",
        bidType: business.bidType || "Equity",
        minBidAmountInr: business.minBidAmountInr || 10000,
      },
    });
  })
);

router.post(
  "/businesses/:id/bids",
  asyncHandler(async (req, res) => {
    const business = await Business.findById(req.params.id);
    if (!business) throw new AppError(404, "NOT_FOUND", "Business not found.");
    const investorName = String(req.body?.investorName || "").trim();
    const amountInr = Number(req.body?.amountInr ?? req.body?.ticketAmount ?? 0);
    if (!investorName) throw new AppError(400, "MISSING_NAME", "Bidder / Investor name is required.");
    if (!Number.isFinite(amountInr) || amountInr <= 0) throw new AppError(400, "INVALID_AMOUNT", "Valid bid amount is required.");

    const investorEmail = String(req.body?.investorEmail || `${investorName.toLowerCase().replace(/[^a-z0-9]+/g, ".")}@bidder.local`).trim().toLowerCase();
    const bidType = BID_TYPES.includes(req.body?.bidType) ? req.body.bidType : business.bidType || "Equity";
    const investorType = INVESTOR_TYPES.includes(req.body?.investorType) ? req.body.investorType : "Angel Investor";
    const allowedStatuses = ["pending", "reviewed", "connected", "invested", "declined"];
    const status = allowedStatuses.includes(req.body?.status) ? req.body.status : "pending";

    const bid = await Bid.create({
      businessId: business._id,
      investorName,
      investorEmail,
      investorType,
      organization: String(req.body?.organization || "").trim(),
      location: String(req.body?.location || "").trim(),
      amountInr,
      equityPct: Math.max(0, Number(req.body?.equityPct ?? req.body?.equityPercent ?? 0)),
      bidType,
      stageInterest: String(req.body?.stageInterest || business.lifecycleStage || "").trim(),
      message: String(req.body?.message || "Added by Admin").trim(),
      source: "admin",
      status,
      investedAt: status === "invested" ? new Date() : null,
    });

    if (status === "invested" && amountInr > 0) {
      await Business.updateOne({ _id: business._id }, { $inc: { fundingRaisedInr: amountInr } });
    }
    const bidStats = await syncBusinessBidStats(business._id);
    notifyBusinessBiddersOnNewBid({ business, newBid: bid, actorUserId: req.user._id }).catch(() => {});

    res.status(201).json({ success: true, message: "Bid record added.", bid, bidStats });
  })
);

router.get(
  "/bids",
  asyncHandler(async (req, res) => {
    const bids = await Bid.find()
      .populate("businessId", "name slug industry lifecycleStage fundingRound askingAmountInr fundingRaisedInr")
      .sort({ createdAt: -1 })
      .limit(200)
      .lean();
    res.json({ success: true, items: bids, summary: buildPortfolioSummary(bids) });
  })
);

router.delete(
  "/bids/:id",
  asyncHandler(async (req, res) => {
    const bid = await Bid.findByIdAndDelete(req.params.id);
    if (!bid) throw new AppError(404, "NOT_FOUND", "Bid record not found.");
    if (bid.status === "invested" && bid.amountInr > 0) {
      const business = await Business.findById(bid.businessId).select("fundingRaisedInr");
      if (business) {
        await Business.updateOne(
          { _id: bid.businessId },
          { $set: { fundingRaisedInr: Math.max(0, Number(business.fundingRaisedInr || 0) - bid.amountInr) } }
        );
      }
    }
    const bidStats = await syncBusinessBidStats(bid.businessId);
    res.json({ success: true, message: "Bid record deleted.", bidStats });
  })
);

export default router;
