import express from "express";
import { CoFounder } from "../models/CoFounder.js";
import { User } from "../models/User.js";
import { COFOUNDER_EXCLUDED_ROLE_REGEX } from "../config/constants.js";
import { requireAuth } from "../middleware/auth.js";
import { asyncHandler, AppError } from "../middleware/errorHandler.js";
import { getCreditCostForTarget } from "../utils/helpers.js";
import { invalidateCountsCache } from "../utils/countsCache.js";

const router = express.Router();

// Excludes YC Alumni and /founder/i roles so founders strictly stay under /founders
router.get(
  "/",
  asyncHandler(async (req, res) => {
    const {
      q = "",
      category = "",
      availability = "",
      outreach = "",
      role = "",
      industry = "",
      page = 1,
      limit = 24,
    } = req.query;

    const filter = {
      status: "active",
      badge: { $ne: "YC Alumni" },
      roleTitle: { $not: COFOUNDER_EXCLUDED_ROLE_REGEX },
    };

    if (category) filter.category = category;
    if (availability) filter.availability = availability;
    if (industry) filter.industry = industry;
    if (role && !COFOUNDER_EXCLUDED_ROLE_REGEX.test(role)) {
      filter.roleTitle = new RegExp(String(role).trim(), "i");
    }
    if (q) {
      const regex = new RegExp(String(q).trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
      filter.$and = [{ $or: [{ name: regex }, { roleTitle: regex }, { bio: regex }, { skills: regex }, { city: regex }] }];
    }

    // Registered co-founder profiles pinned at the top, followed by leadership & talent network
    const rawItems = await CoFounder.find(filter)
      .sort({ isRegisteredProfile: -1, createdAt: -1 })
      .lean();

    const userIds = [...new Set(rawItems.map((c) => c.userId).filter(Boolean).map(String))];
    const users = userIds.length
      ? await User.find({ _id: { $in: userIds } }).select("_id isEmailVerified whatsappNumber phone").lean()
      : [];
    const userMap = new Map(users.map((u) => [String(u._id), u]));

    let enriched = rawItems.map((c) => {
      const u = c.userId ? userMap.get(String(c.userId)) : null;
      const hasEmail = Boolean(c.email && c.email.trim());
      const hasWhatsapp = Boolean(u?.whatsappNumber || u?.phone);
      const canChat = Boolean(u?.isEmailVerified);
      const { credits, tier } = getCreditCostForTarget("cofounder", c);
      return {
        ...c,
        hasEmail,
        hasWhatsapp,
        canChat,
        chatUserId: canChat ? String(c.userId) : null,
        creditCost: credits,
        creditTier: tier,
      };
    });

    if (outreach === "mail") enriched = enriched.filter((c) => c.hasEmail);
    if (outreach === "chat") enriched = enriched.filter((c) => c.canChat);
    if (outreach === "both") enriched = enriched.filter((c) => c.hasEmail && c.canChat);

    const p = Math.max(1, Number(page) || 1);
    const lim = Math.min(48, Math.max(1, Number(limit) || 24));
    const total = enriched.length;
    const items = enriched.slice((p - 1) * lim, p * lim);

    res.json({
      success: true,
      items,
      pagination: { page: p, limit: lim, total, totalPages: Math.max(1, Math.ceil(total / lim)) },
    });
  })
);

// Publish Co-Founder Profile modal endpoint
router.post(
  "/",
  requireAuth,
  asyncHandler(async (req, res) => {
    const {
      name,
      roleTitle,
      category,
      availability,
      industry,
      skills,
      experienceYears,
      equityExpectation,
      city,
      linkedinUrl,
      bio,
      lookingFor,
    } = req.body || {};

    if (!roleTitle) {
      throw new AppError(400, "MISSING_FIELDS", "Role title is required (e.g., CTO / IT Head, CFO, CXO Executive).");
    }
    if (COFOUNDER_EXCLUDED_ROLE_REGEX.test(roleTitle)) {
      throw new AppError(
        400,
        "FOUNDER_ROLE_EXCLUDED",
        "Founder-titled profiles belong in Explore Founders. Please pick an executive/leadership role like CTO, CFO, CPO, Head of Growth, or Agency Owner."
      );
    }

    const doc = await CoFounder.create({
      userId: req.user._id,
      name: name || req.user.name,
      roleTitle: String(roleTitle).trim(),
      category: category || "Tech & Product",
      availability: availability || "Full-Time",
      industry: industry || "SaaS & Enterprise",
      skills: Array.isArray(skills)
        ? skills
        : String(skills || "")
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
      experienceYears: Number(experienceYears) || 4,
      equityExpectation: equityExpectation || "10% - 20%",
      city: city || req.user.city || "Bengaluru",
      email: req.user.email,
      linkedinUrl: linkedinUrl || req.user.linkedinUrl || "",
      bio: bio || "",
      lookingFor: lookingFor || "",
      isRegisteredProfile: true,
      badge: "Verified Member",
    });

    invalidateCountsCache();
    res.status(201).json({ success: true, profile: doc });
  })
);

export default router;
