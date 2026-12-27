import express from "express";
import { Investor } from "../models/Investor.js";
import { User } from "../models/User.js";
import { INVESTOR_TYPES, LIFECYCLE_STAGES } from "../config/constants.js";
import { requireAuth, requireAdmin } from "../middleware/auth.js";
import { asyncHandler, AppError } from "../middleware/errorHandler.js";
import { getCreditCostForTarget } from "../utils/helpers.js";
import { invalidateCountsCache } from "../utils/countsCache.js";

const router = express.Router();

function decorateInvestor(doc) {
  const linked = doc.userId && typeof doc.userId === "object" ? doc.userId : null;
  const canChat = Boolean(linked && linked.isEmailVerified);
  const hasEmail = Boolean(doc.email || (linked && linked.email));
  const pricing = getCreditCostForTarget("investor", doc);
  return {
    ...doc,
    userId: linked ? linked._id : doc.userId || null,
    canChat,
    hasEmail,
    chatUserId: canChat ? String(linked._id) : null,
    creditCost: pricing.credits,
    creditTier: pricing.tier,
  };
}

// Public directory listing
router.get(
  "/",
  asyncHandler(async (req, res) => {
    const page = Math.max(Number(req.query.page) || 1, 1);
    const limit = Math.min(Math.max(Number(req.query.limit) || 18, 1), 50);
    const filter = {};

    if (req.query.industry) filter.industries = String(req.query.industry).trim();
    if (req.query.type) {
      const types = String(req.query.type)
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean);
      if (types.length === 1) filter.type = types[0];
      else if (types.length > 1) filter.type = { $in: types };
    }
    if (req.query.stage) filter.stages = String(req.query.stage).trim();
    if (req.query.lifecycleStage) filter.focusLifecycleStages = String(req.query.lifecycleStage).trim();
    if (req.query.region) filter.geographicPreferences = String(req.query.region).trim();
    if (req.query.verified === "true") filter.isVerified = true;

    if (req.query.contact === "email" || req.query.contact === "both") {
      filter.email = { $exists: true, $nin: ["", null] };
    }
    if (req.query.contact === "chat" || req.query.contact === "both") {
      const verifiedUserIds = await User.find({ isEmailVerified: true, isActive: true }).distinct("_id");
      filter.userId = { $in: verifiedUserIds };
    }

    const rawSearch = String(req.query.search || req.query.q || "").trim();
    if (rawSearch) {
      const regex = new RegExp(rawSearch.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
      filter.$or = [
        { name: regex },
        { thesis: regex },
        { bio: regex },
        { location: regex },
        { industries: regex },
        { type: regex },
      ];
    }

    const [rawInvestors, total] = await Promise.all([
      Investor.find(filter)
        .populate("userId", "isEmailVerified email name")
        .sort({ isVerified: -1, isGlobalPartner: -1, createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Investor.countDocuments(filter),
    ]);

    const investors = rawInvestors.map(decorateInvestor);
    res.json({
      success: true,
      items: investors,
      investors,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  })
);

// Logged-in investor's own thesis profile
router.get(
  "/me",
  requireAuth,
  asyncHandler(async (req, res) => {
    const investor = await Investor.findOne({ userId: req.user._id }).lean();
    res.json({ success: true, investor });
  })
);

// Upsert logged-in investor's thesis profile
router.put(
  "/profile",
  requireAuth,
  asyncHandler(async (req, res) => {
    const rawType = String(req.body?.type || "Angel Investor").trim();
    const type = INVESTOR_TYPES.includes(rawType) ? rawType : "Angel Investor";

    const rawLifecycle = Array.isArray(req.body?.focusLifecycleStages)
      ? req.body.focusLifecycleStages.filter((s) => LIFECYCLE_STAGES.includes(s))
      : ["MVP", "Early Revenue", "Growth"];

    const payload = {
      userId: req.user._id,
      name: String(req.body?.name || req.user.name).trim(),
      type,
      email: String(req.body?.email || req.user.email || "").trim().toLowerCase(),
      bio: String(req.body?.bio || "").trim(),
      thesis: String(req.body?.thesis || "").trim(),
      website: String(req.body?.website || "").trim(),
      linkedin: String(req.body?.linkedin || "").trim(),
      location: String(req.body?.location || req.user.city || "").trim(),
      industries: Array.isArray(req.body?.industries)
        ? req.body.industries.map((s) => String(s).trim()).filter(Boolean)
        : [],
      interests: Array.isArray(req.body?.interests)
        ? req.body.interests.map((s) => String(s).trim()).filter(Boolean)
        : [],
      stages: Array.isArray(req.body?.stages)
        ? req.body.stages.map((s) => String(s).trim()).filter(Boolean)
        : [],
      focusLifecycleStages: rawLifecycle.length ? rawLifecycle : ["Early Revenue", "Growth"],
      geographicPreferences: Array.isArray(req.body?.geographicPreferences)
        ? req.body.geographicPreferences.map((s) => String(s).trim()).filter(Boolean)
        : ["India"],
      portfolio: Array.isArray(req.body?.portfolio)
        ? req.body.portfolio.map((s) => String(s).trim()).filter(Boolean)
        : [],
      ticketSize: {
        min: Math.max(0, Number(req.body?.ticketSize?.min || 0)),
        max: Math.max(0, Number(req.body?.ticketSize?.max || 0)),
      },
      isGlobalPartner: true,
    };

    const investor = await Investor.findOneAndUpdate(
      { userId: req.user._id },
      payload,
      { upsert: true, new: true, runValidators: true }
    );

    invalidateCountsCache();
    res.json({ success: true, message: "Investor profile & thesis saved.", investor });
  })
);

// Public detail by id
router.get(
  "/:id",
  asyncHandler(async (req, res) => {
    const doc = await Investor.findById(req.params.id).populate("userId", "isEmailVerified email name").lean();
    if (!doc) throw new AppError(404, "NOT_FOUND", "Investor not found.");
    res.json({ success: true, investor: decorateInvestor(doc) });
  })
);

// Admin create
router.post(
  "/",
  requireAuth,
  requireAdmin,
  asyncHandler(async (req, res) => {
    const investor = await Investor.create(req.body || {});
    invalidateCountsCache();
    res.status(201).json({ success: true, message: "Investor created.", investor });
  })
);

// Admin verify toggle
router.patch(
  "/:id/verified",
  requireAuth,
  requireAdmin,
  asyncHandler(async (req, res) => {
    const investor = await Investor.findByIdAndUpdate(
      req.params.id,
      { isVerified: Boolean(req.body?.isVerified) },
      { new: true }
    );
    if (!investor) throw new AppError(404, "NOT_FOUND", "Investor not found.");
    res.json({ success: true, message: "Investor verification updated.", investor });
  })
);

export default router;
