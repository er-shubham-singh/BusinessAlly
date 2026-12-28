import express from "express";
import { PartnerProfile } from "../models/PartnerProfile.js";
import { User } from "../models/User.js";
import { ContactUnlock } from "../models/ContactUnlock.js";
import { requireAuth, optionalAuth, requireRole } from "../middleware/auth.js";
import { asyncHandler, AppError } from "../middleware/errorHandler.js";
import { getCreditCostForTarget } from "../utils/helpers.js";

const router = express.Router();

// Public Business Partners directory (masks private email/whatsapp unless unlocked)
router.get(
  "/",
  optionalAuth,
  asyncHandler(async (req, res) => {
    const {
      q = "",
      partnerType = "",
      industry = "",
      availability = "",
      city = "",
      page = 1,
      limit = 24,
    } = req.query;

    const filter = { status: "active" };
    if (partnerType && ["idea_and_capital", "operator_to_join", "both"].includes(partnerType)) {
      filter.partnerType = partnerType;
    }
    if (industry) filter.industries = industry;
    if (availability) filter.availability = availability;
    if (city) {
      filter.city = new RegExp(String(city).trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    }
    if (q) {
      const rx = new RegExp(String(q).trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
      filter.$or = [
        { name: rx },
        { headline: rx },
        { bio: rx },
        { ideaSummary: rx },
        { industries: rx },
        { skills: rx },
        { city: rx },
      ];
    }

    const p = Math.max(1, Number(page) || 1);
    const lim = Math.min(48, Math.max(1, Number(limit) || 24));

    const [total, rawItems] = await Promise.all([
      PartnerProfile.countDocuments(filter),
      PartnerProfile.find(filter)
        .sort({ isVerified: -1, createdAt: -1 })
        .skip((p - 1) * lim)
        .limit(lim)
        .lean(),
    ]);

    const userIds = [...new Set(rawItems.map((r) => r.userId).filter(Boolean).map(String))];
    const users = userIds.length
      ? await User.find({ _id: { $in: userIds } })
          .select("_id isEmailVerified email whatsappNumber phone")
          .lean()
      : [];
    const userMap = new Map(users.map((u) => [String(u._id), u]));

    let unlockedSet = new Set();
    if (req.user) {
      const unlocks = await ContactUnlock.find({
        userId: req.user._id,
        targetType: "partner",
      })
        .select("targetId")
        .lean();
      unlockedSet = new Set(unlocks.map((u) => String(u.targetId)));
    }

    const items = rawItems.map((item) => {
      const owner = userMap.get(String(item.userId));
      const hasEmail = Boolean(item.email || owner?.email);
      const hasWhatsapp = Boolean(item.whatsappNumber || owner?.whatsappNumber || owner?.phone);
      const canChat = Boolean(owner?.isEmailVerified);
      const { credits, tier } = getCreditCostForTarget("partner", item);
      const isUnlocked =
        Boolean(req.user && (req.user.role === "admin" || String(req.user._id) === String(item.userId))) ||
        unlockedSet.has(String(item._id));

      return {
        ...item,
        email: isUnlocked ? item.email || owner?.email || "" : "",
        whatsappNumber: isUnlocked ? item.whatsappNumber || owner?.whatsappNumber || owner?.phone || "" : "",
        hasEmail,
        hasWhatsapp,
        canChat,
        chatUserId: canChat ? String(owner._id) : null,
        creditCost: credits,
        creditTier: tier,
        isUnlocked,
      };
    });

    res.json({
      success: true,
      items,
      pagination: { page: p, limit: lim, total, totalPages: Math.max(1, Math.ceil(total / lim)) },
    });
  })
);

// Authenticated partner's own profile
router.get(
  "/me",
  requireAuth,
  requireRole("partner", "admin"),
  asyncHandler(async (req, res) => {
    let profile = await PartnerProfile.findOne({ userId: req.user._id }).lean();
    if (!profile) {
      profile = await PartnerProfile.create({
        userId: req.user._id,
        name: req.user.name,
        email: req.user.email,
        whatsappNumber: req.user.whatsappNumber || req.user.phone || "",
        headline: req.user.title || "Business Partner",
        partnerType: "both",
        city: req.user.city || "Bengaluru",
        bio: req.user.bio || "",
        linkedinUrl: req.user.linkedinUrl || "",
        avatarUrl: req.user.avatarUrl || "",
      });
    }
    res.json({ success: true, profile });
  })
);

// Update authenticated partner's own profile
router.put(
  "/me",
  requireAuth,
  requireRole("partner", "admin"),
  asyncHandler(async (req, res) => {
    const body = req.body || {};
    const updates = {};

    const strFields = [
      "name",
      "headline",
      "equityPreference",
      "city",
      "country",
      "bio",
      "ideaSummary",
      "linkedinUrl",
      "avatarUrl",
      "whatsappNumber",
    ];
    for (const k of strFields) {
      if (body[k] !== undefined) updates[k] = String(body[k] || "").trim();
    }
    if (body.partnerType && ["idea_and_capital", "operator_to_join", "both"].includes(body.partnerType)) {
      updates.partnerType = body.partnerType;
    }
    if (body.availability && ["Full-Time", "Part-Time", "Advisory", "Silent Partner"].includes(body.availability)) {
      updates.availability = body.availability;
    }
    if (body.status && ["active", "inactive"].includes(body.status)) {
      updates.status = body.status;
    }
    if (body.investmentBudgetInr !== undefined) {
      const n = Number(body.investmentBudgetInr);
      updates.investmentBudgetInr = Number.isFinite(n) && n >= 0 ? n : 0;
    }
    if (body.experienceYears !== undefined) {
      const n = Number(body.experienceYears);
      updates.experienceYears = Number.isFinite(n) && n >= 0 ? n : 0;
    }
    if (Array.isArray(body.industries)) {
      updates.industries = [...new Set(body.industries.map((s) => String(s).trim()).filter(Boolean))].slice(0, 10);
    }
    if (Array.isArray(body.skills)) {
      updates.skills = [...new Set(body.skills.map((s) => String(s).trim()).filter(Boolean))].slice(0, 15);
    }

    const profile = await PartnerProfile.findOneAndUpdate(
      { userId: req.user._id },
      {
        $set: updates,
        $setOnInsert: {
          userId: req.user._id,
          email: req.user.email,
        },
      },
      { new: true, upsert: true }
    );

    // Keep linked User account in sync
    if (updates.whatsappNumber !== undefined) req.user.whatsappNumber = updates.whatsappNumber;
    if (updates.name) req.user.name = updates.name;
    if (updates.city) req.user.city = updates.city;
    if (updates.bio !== undefined) req.user.bio = updates.bio;
    if (updates.linkedinUrl !== undefined) req.user.linkedinUrl = updates.linkedinUrl;
    req.user.profileCompletion = req.user.computeProfileCompletion();
    await req.user.save();

    res.json({ success: true, profile, user: req.user.toSafeJSON(), message: "Partner profile saved." });
  })
);

// Single partner profile
router.get(
  "/:id",
  optionalAuth,
  asyncHandler(async (req, res) => {
    const item = await PartnerProfile.findById(req.params.id).lean();
    if (!item) throw new AppError(404, "NOT_FOUND", "Partner profile not found.");
    const owner = item.userId
      ? await User.findById(item.userId).select("_id isEmailVerified email whatsappNumber phone").lean()
      : null;
    const isUnlocked =
      Boolean(req.user && (req.user.role === "admin" || String(req.user._id) === String(item.userId))) ||
      Boolean(
        req.user &&
          (await ContactUnlock.exists({
            userId: req.user._id,
            targetType: "partner",
            targetId: String(item._id),
          }))
      );
    const { credits, tier } = getCreditCostForTarget("partner", item);
    res.json({
      success: true,
      partner: {
        ...item,
        email: isUnlocked ? item.email || owner?.email || "" : "",
        whatsappNumber: isUnlocked ? item.whatsappNumber || owner?.whatsappNumber || owner?.phone || "" : "",
        hasEmail: Boolean(item.email || owner?.email),
        hasWhatsapp: Boolean(item.whatsappNumber || owner?.whatsappNumber || owner?.phone),
        canChat: Boolean(owner?.isEmailVerified),
        chatUserId: owner?.isEmailVerified ? String(owner._id) : null,
        creditCost: credits,
        creditTier: tier,
        isUnlocked,
      },
    });
  })
);

export default router;
