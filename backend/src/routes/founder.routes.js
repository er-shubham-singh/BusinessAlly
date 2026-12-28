import express from "express";
import { Founder } from "../models/Founder.js";
import { User } from "../models/User.js";
import { asyncHandler } from "../middleware/errorHandler.js";
import { getCreditCostForTarget } from "../utils/helpers.js";

const router = express.Router();

// 5 Tabs: all (default), yc, innovation, wtfund, other
router.get(
  "/",
  asyncHandler(async (req, res) => {
    const {
      tab = "all",
      q = "",
      industry = "",
      role = "",
      outreach = "",
      page = 1,
      limit = 24,
    } = req.query;

    const baseFilter = { status: "active" };

    // Live counts for all 5 tabs
    const [allCount, ycCount, innovationCount, wtfundCount, otherCount] = await Promise.all([
      Founder.countDocuments(baseFilter),
      Founder.countDocuments({ ...baseFilter, $or: [{ cohort: "YC Alumni" }, { badge: "YC Alumni" }] }),
      Founder.countDocuments({ ...baseFilter, $or: [{ cohort: "PairWork Innovation Alumni" }, { originType: "internal" }] }),
      Founder.countDocuments({ ...baseFilter, cohort: "WTFund" }),
      Founder.countDocuments({ ...baseFilter, cohort: "Other" }),
    ]);

    const filter = { ...baseFilter };
    if (tab === "yc") filter.$or = [{ cohort: "YC Alumni" }, { badge: "YC Alumni" }];
    if (tab === "innovation") filter.$or = [{ cohort: "PairWork Innovation Alumni" }, { originType: "internal" }];
    if (tab === "wtfund") filter.cohort = "WTFund";
    if (tab === "other") filter.cohort = "Other";

    if (industry) filter.industry = industry;
    if (role) filter.roleTitle = new RegExp(String(role).trim(), "i");
    if (q) {
      const regex = new RegExp(String(q).trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
      filter.$and = (filter.$and || []).concat([
        { $or: [{ name: regex }, { company: regex }, { industry: regex }, { roleTitle: regex }, { city: regex }] },
      ]);
    }

    const rawItems = await Founder.find(filter).sort({ isFeatured: -1, createdAt: -1 }).lean();
    const userIds = [...new Set(rawItems.map((f) => f.userId).filter(Boolean).map(String))];
    const users = userIds.length
      ? await User.find({ _id: { $in: userIds } }).select("_id isEmailVerified whatsappNumber phone").lean()
      : [];
    const userMap = new Map(users.map((u) => [String(u._id), u]));

    let enriched = rawItems.map((f) => {
      const u = f.userId ? userMap.get(String(f.userId)) : null;
      const hasEmail = Boolean(f.email && f.email.trim());
      const hasWhatsapp = Boolean(u?.whatsappNumber || u?.phone);
      const canChat = Boolean(u?.isEmailVerified);
      const { credits, tier } = getCreditCostForTarget("founder", f);
      return {
        ...f,
        hasEmail,
        hasWhatsapp,
        canChat,
        chatUserId: canChat ? String(f.userId) : null,
        creditCost: credits,
        creditTier: tier,
      };
    });

    if (outreach === "mail") enriched = enriched.filter((f) => f.hasEmail);
    if (outreach === "chat") enriched = enriched.filter((f) => f.canChat);
    if (outreach === "both") enriched = enriched.filter((f) => f.hasEmail && f.canChat);

    const p = Math.max(1, Number(page) || 1);
    const lim = Math.min(48, Math.max(1, Number(limit) || 24));
    const total = enriched.length;
    const items = enriched.slice((p - 1) * lim, p * lim);

    res.json({
      success: true,
      tabCounts: {
        all: allCount,
        yc: ycCount,
        innovation: innovationCount,
        wtfund: wtfundCount,
        other: otherCount,
      },
      items,
      pagination: { page: p, limit: lim, total, totalPages: Math.max(1, Math.ceil(total / lim)) },
    });
  })
);

export default router;
