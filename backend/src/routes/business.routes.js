import express from "express";
import { Business } from "../models/Business.js";
import { Bid } from "../models/Bid.js";
import { User } from "../models/User.js";
import { Founder } from "../models/Founder.js";
import { Coupon } from "../models/System.js";
import { Payment } from "../models/Payment.js";
import { BUSINESS_LISTING_FEE_INR, BID_TYPES, BID_STATUSES, INVESTOR_TYPES } from "../config/constants.js";
import { requireAuth, optionalAuth, requireRole } from "../middleware/auth.js";
import { asyncHandler, AppError } from "../middleware/errorHandler.js";
import { validateCompanyEmail } from "../utils/validateCompanyEmail.js";
import { slugify } from "../utils/helpers.js";
import { sendTransactionalEmail } from "../utils/mailer.js";
import { createNotification, notifyBusinessBiddersOnNewBid } from "../utils/notifications.js";
import {
  getCachedFilterCount,
  getCachedQuery,
  invalidateCountsCache,
  setCachedFilterCount,
  setCachedQuery,
} from "../utils/countsCache.js";
import { computeBusinessChanges } from "../utils/businessDiff.js";
import { attachLiveBidFallback, buildPortfolioSummary, syncBusinessBidStats } from "../utils/bidStats.js";
import { isCloudinaryConfigured, uploadImageToCloudinary } from "../utils/cloudinary.js";

const router = express.Router();

// Helper to decorate businesses with strict contact visibility flags
async function attachContactFlags(items) {
  const ownerIds = [...new Set(items.map((b) => (b.ownerId ? String(b.ownerId?._id || b.ownerId) : "")).filter(Boolean))];
  const owners = ownerIds.length
    ? await User.find({ _id: { $in: ownerIds } }).select("_id isEmailVerified email name whatsappNumber phone").lean()
    : [];
  const ownerMap = new Map(owners.map((u) => [String(u._id), u]));

  return items.map((b) => {
    const owner = b.ownerId ? ownerMap.get(String(b.ownerId?._id || b.ownerId)) : null;
    const hasEmail = Boolean(b.workEmail || owner?.email);
    const hasWhatsapp = Boolean(b.whatsappNumber || owner?.whatsappNumber || owner?.phone);
    const canChat = Boolean(owner && owner.isEmailVerified);
    return {
      ...b,
      hasEmail,
      hasWhatsapp,
      canChat,
      contactEmailAvailable: hasEmail,
      chatUserId: canChat ? String(owner._id) : null,
      creditCost: 2,
      creditTier: "Entry Tier",
    };
  });
}

// Lean projection for directory cards (avoids transferring heavy detail fields)
const LIST_PROJECTION =
  "ownerId name slug tagline industry offeringType products.name products.priceInr services.name lifecycleStage fundingRound city country website coverImage logoUrl workEmail whatsappNumber founderName isFeatured revenueInr valuationInr askingAmountInr fundingRaisedInr bidCount totalBidAmountInr bidStatus bidType minBidAmountInr adminBidAdjustCount adminBidAdjustAmountInr viewCount createdAt";

const CI_COLLATION = { locale: "en", strength: 2 };

// Public directory listing (indexed, projected, TTL-cached)
router.get(
  "/",
  optionalAuth,
  asyncHandler(async (req, res) => {
    const {
      q = "",
      stage = "",
      industry = "",
      industries = "",
      category = "",
      categories = "",
      offeringType = "",
      fundingRound = "",
      sort = "featured",
      page = 1,
      limit = 12,
    } = req.query;

    const toList = (val) => {
      if (!val) return [];
      const arr = Array.isArray(val) ? val : [val];
      return [...new Set(arr.flatMap((v) => String(v).split(",")).map((s) => s.trim()).filter(Boolean))];
    };

    const isFeaturedOnly = req.query.featured === "true" || req.query.featured === "1";
    const selectedCategories = [
      ...new Set([
        ...toList(industry),
        ...toList(industries),
        ...toList(category),
        ...toList(categories),
      ]),
    ].sort();

    const p = Math.max(1, Number(page) || 1);
    const lim = Math.min(48, Math.max(1, Number(limit) || 12));
    const qClean = String(q || "").trim();

    const countCacheKey = JSON.stringify({
      f: isFeaturedOnly,
      s: stage || "",
      c: selectedCategories,
      o: offeringType || "",
      r: fundingRound || "",
      q: qClean.toLowerCase(),
    });
    const listCacheKey = `${countCacheKey}|sort=${sort}|p=${p}|l=${lim}`;

    res.set("Cache-Control", "public, max-age=30, stale-while-revalidate=60");
    const cachedPayload = getCachedQuery(listCacheKey);
    if (cachedPayload) {
      return res.json(cachedPayload);
    }

    const baseFilter = { status: "approved" };
    if (isFeaturedOnly) baseFilter.isFeatured = true;
    if (stage) baseFilter.lifecycleStage = stage;
    if (selectedCategories.length === 1) {
      baseFilter.industry = selectedCategories[0];
    } else if (selectedCategories.length > 1) {
      baseFilter.industry = { $in: selectedCategories };
    }
    if (offeringType) baseFilter.offeringType = offeringType;
    if (fundingRound) baseFilter.fundingRound = fundingRound;

    let sortObj = { isFeatured: -1, createdAt: -1 };
    if (sort === "newest") sortObj = { createdAt: -1 };
    if (sort === "valuation_desc") sortObj = { valuationInr: -1 };
    if (sort === "revenue_desc") sortObj = { revenueInr: -1 };
    if (sort === "views") sortObj = { viewCount: -1 };

    let total = getCachedFilterCount(countCacheKey);
    let rawItems = [];

    if (qClean) {
      const escaped = qClean.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      // Uses collated B-tree index range scan on { status: 1, name: 1 } (~0-2ms even on 303k docs!)
      const prefixFilter = {
        ...baseFilter,
        name: { $gte: qClean, $lt: `${qClean}\uffff` },
      };

      const [prefixTotal, prefixItems] = await Promise.all([
        total !== null
          ? Promise.resolve(total)
          : Business.countDocuments(prefixFilter).collation(CI_COLLATION).maxTimeMS(4000),
        Business.find(prefixFilter)
          .collation(CI_COLLATION)
          .select(LIST_PROJECTION)
          .sort(sortObj)
          .skip((p - 1) * lim)
          .limit(lim)
          .lean()
          .maxTimeMS(4000),
      ]);

      if (prefixTotal > 0) {
        total = prefixTotal;
        rawItems = prefixItems;
      } else {
        // Fallback: broader 5-field substring search (bounded by maxTimeMS)
        const regex = new RegExp(escaped, "i");
        const fallbackFilter = {
          ...baseFilter,
          $or: [{ name: regex }, { tagline: regex }, { industry: regex }, { founderName: regex }, { city: regex }],
        };
        [total, rawItems] = await Promise.all([
          Business.countDocuments(fallbackFilter).maxTimeMS(5000),
          Business.find(fallbackFilter)
            .select(LIST_PROJECTION)
            .sort(sortObj)
            .skip((p - 1) * lim)
            .limit(lim)
            .lean()
            .maxTimeMS(5000),
        ]);
      }
    } else {
      const [resolvedTotal, found] = await Promise.all([
        total !== null
          ? Promise.resolve(total)
          : Business.countDocuments(baseFilter).maxTimeMS(5000),
        Business.find(baseFilter)
          .select(LIST_PROJECTION)
          .sort(sortObj)
          .skip((p - 1) * lim)
          .limit(lim)
          .lean()
          .maxTimeMS(5000),
      ]);
      total = resolvedTotal;
      rawItems = found;
    }

    if (total !== null) setCachedFilterCount(countCacheKey, total);

    const itemsWithBids = await attachLiveBidFallback(rawItems);
    const items = await attachContactFlags(itemsWithBids);
    const payload = {
      success: true,
      items,
      pagination: { page: p, limit: lim, total, totalPages: Math.max(1, Math.ceil(total / lim)) },
    };
    setCachedQuery(listCacheKey, payload);
    res.json(payload);
  })
);

// Helper to sanitize rich business listing payloads (shared across create/update)
function sanitizeBusinessPayload(body = {}) {
  const stringFields = [
    "name", "tagline", "shortDescription", "description", "industry", "offeringType",
    "lifecycleStage", "fundingRound", "cohort", "city", "country", "teamSize",
    "workEmail", "website", "pitchDeckUrl", "videoUrl", "coverImage", "logoUrl",
    "problemStatement", "proposedSolution", "uniqueValueProposition", "businessModel",
    "targetMarket", "competitors", "founderName", "founderTitle", "founderBio", "founderLinkedin",
  ];
  const out = {};
  for (const k of stringFields) {
    if (body[k] !== undefined) out[k] = String(body[k] ?? "").trim();
  }
  if (out.shortDescription !== undefined) out.shortDescription = out.shortDescription.slice(0, 280);
  if (out.workEmail !== undefined) out.workEmail = out.workEmail.toLowerCase();

  for (const k of ["foundedYear", "revenueInr", "valuationInr", "askingAmountInr", "equityOfferedPct", "minBidAmountInr"]) {
    if (body[k] !== undefined) {
      const n = Number(body[k]);
      out[k] = Number.isFinite(n) && n >= 0 ? n : 0;
    }
  }
  if (body.bidType !== undefined && BID_TYPES.includes(body.bidType)) {
    out.bidType = body.bidType;
  }
  if (body.bidStatus !== undefined && BID_STATUSES.includes(body.bidStatus)) {
    out.bidStatus = body.bidStatus;
  }

  if (Array.isArray(body.products)) {
    out.products = body.products
      .filter((p) => p && String(p.name || "").trim())
      .map((p) => ({
        name: String(p.name).trim(),
        priceInr: Math.max(0, Number(p.priceInr) || 0),
        description: String(p.description || "").trim(),
      }));
  }
  if (Array.isArray(body.services)) {
    out.services = body.services
      .filter((s) => s && String(s.name || "").trim())
      .map((s) => ({
        name: String(s.name).trim(),
        description: String(s.description || "").trim(),
      }));
  }
  if (Array.isArray(body.team)) {
    out.team = body.team
      .filter((m) => m && String(m.name || "").trim() && String(m.role || "").trim())
      .map((m) => ({
        name: String(m.name).trim(),
        role: String(m.role).trim(),
        email: String(m.email || "").trim().toLowerCase(),
        linkedin: String(m.linkedin || "").trim(),
        bio: String(m.bio || "").trim(),
      }));
  }
  if (Array.isArray(body.tags)) {
    out.tags = [...new Set(body.tags.map((t) => String(t || "").trim().replace(/^#+/, "")).filter(Boolean))].slice(0, 15);
  }
  if (Array.isArray(body.gallery)) {
    out.gallery = body.gallery.map((g) => String(g || "").trim()).filter(Boolean).slice(0, 12);
  }
  if (Array.isArray(body.tractionHighlights)) {
    out.tractionHighlights = body.tractionHighlights.map((t) => String(t || "").trim()).filter(Boolean);
  }
  if (body.traction && typeof body.traction === "object") {
    out.traction = {
      monthlyRevenue: String(body.traction.monthlyRevenue || "").trim(),
      activeUsers: String(body.traction.activeUsers || "").trim(),
      growthRateMoM: String(body.traction.growthRateMoM || "").trim(),
      payingCustomers: String(body.traction.payingCustomers || "").trim(),
      keyMilestone: String(body.traction.keyMilestone || "").trim(),
    };
  }
  return out;
}

// Owner's own businesses + live package/slot summary
router.get(
  "/mine",
  requireAuth,
  asyncHandler(async (req, res) => {
    const items = await Business.find({ ownerId: req.user._id }).sort({ createdAt: -1 }).lean();
    const purchasedPlans = Array.isArray(req.user.purchasedPlans) ? req.user.purchasedPlans : [];
    const listedCount = items.length;
    const remainingSlots = Math.max(0, Number(req.user.projectSlots || 0));
    const totalSlots = listedCount + remainingSlots;
    res.json({
      success: true,
      items,
      planSummary: {
        activePlanName:
          req.user.activePlanName ||
          (purchasedPlans.length ? purchasedPlans[purchasedPlans.length - 1].name : ""),
        purchasedPlans,
        totalSlots,
        listedCount,
        remainingSlots,
        credits: req.user.credits,
      },
    });
  })
);

// Single owner business (for edit mode /submit-startup?edit=<id>)
router.get(
  "/mine/:id",
  requireAuth,
  asyncHandler(async (req, res) => {
    const business = await Business.findById(req.params.id).lean();
    if (!business) throw new AppError(404, "NOT_FOUND", "Business not found.");
    if (String(business.ownerId) !== String(req.user._id) && req.user.role !== "admin") {
      throw new AppError(403, "FORBIDDEN", "You do not have permission to edit this business.");
    }
    res.json({ success: true, business });
  })
);

// Bids received on owner's businesses
router.get(
  "/bids/received",
  requireAuth,
  requireRole("business", "admin"),
  asyncHandler(async (req, res) => {
    const myBusinesses = await Business.find({ ownerId: req.user._id }).select("_id name slug").lean();
    const ids = myBusinesses.map((b) => b._id);
    const bids = await Bid.find({ businessId: { $in: ids } })
      .populate("businessId", "name slug industry")
      .populate("investorUserId", "name companyName email isEmailVerified")
      .sort({ createdAt: -1 })
      .lean();
    res.json({ success: true, items: bids });
  })
);

// Investor's placed bids
router.get(
  "/bids/mine",
  requireAuth,
  asyncHandler(async (req, res) => {
    const bids = await Bid.find({
      $or: [
        { investorUserId: req.user._id },
        ...(req.user.email ? [{ investorEmail: req.user.email.toLowerCase() }] : []),
      ],
    })
      .populate("businessId", "name slug industry lifecycleStage fundingRound coverImage valuationInr askingAmountInr fundingRaisedInr bidCount totalBidAmountInr bidType bidStatus minBidAmountInr")
      .sort({ createdAt: -1 })
      .lean();
    res.json({ success: true, items: bids, summary: buildPortfolioSummary(bids) });
  })
);

// Public bid summary & recent bids for a business
router.get(
  "/:id/bids",
  optionalAuth,
  asyncHandler(async (req, res) => {
    const business = await Business.findById(req.params.id).select(
      "name slug status bidStatus bidType bidCount totalBidAmountInr minBidAmountInr adminBidAdjustCount adminBidAdjustAmountInr"
    );
    if (!business) throw new AppError(404, "NOT_FOUND", "Business not found.");
    const isAdmin = req.user && req.user.role === "admin";
    if (business.status !== "approved" && !isAdmin) {
      throw new AppError(404, "NOT_FOUND", "Business not found.");
    }

    const bids = await Bid.find({
      businessId: business._id,
      ...(isAdmin ? {} : { status: { $nin: ["declined", "withdrawn"] } }),
    })
      .sort({ createdAt: -1 })
      .limit(isAdmin ? 100 : 20)
      .select(
        isAdmin
          ? "investorName investorEmail investorType organization location amountInr equityPct bidType status source message createdAt investedAt"
          : "investorName investorType organization amountInr equityPct bidType status source createdAt"
      )
      .lean();

    const liveAgg = await Bid.aggregate([
      { $match: { businessId: business._id, status: { $nin: ["declined", "withdrawn"] } } },
      { $group: { _id: null, count: { $sum: 1 }, total: { $sum: "$amountInr" } } },
    ]);
    const liveBidCount = liveAgg[0]?.count || 0;
    const liveBidAmountInr = liveAgg[0]?.total || 0;
    const adminBidAdjustCount = Math.max(0, Number(business.adminBidAdjustCount || 0));
    const adminBidAdjustAmountInr = Math.max(0, Number(business.adminBidAdjustAmountInr || 0));

    res.json({
      success: true,
      summary: {
        bidCount: adminBidAdjustCount + liveBidCount,
        totalBidAmountInr: adminBidAdjustAmountInr + liveBidAmountInr,
        liveBidCount,
        liveBidAmountInr,
        adminBidAdjustCount,
        adminBidAdjustAmountInr,
        bidType: business.bidType || "Equity",
        bidStatus: business.bidStatus || "open",
        minBidAmountInr: business.minBidAmountInr || 10000,
      },
      bids,
    });
  })
);

// Save / unsave business
router.post(
  "/:id/toggle-save",
  requireAuth,
  asyncHandler(async (req, res) => {
    const id = req.params.id;
    const exists = req.user.savedBusinesses.some((s) => String(s) === id);
    if (exists) {
      req.user.savedBusinesses = req.user.savedBusinesses.filter((s) => String(s) !== id);
    } else {
      req.user.savedBusinesses.push(id);
    }
    await req.user.save();
    res.json({ success: true, saved: !exists, savedBusinesses: req.user.savedBusinesses });
  })
);

// Place investment bid / interest (investor accounts only, mirrors investorBuddy)
router.post(
  "/:id/bids",
  requireAuth,
  asyncHandler(async (req, res) => {
    if (req.user.role !== "investor" && req.user.role !== "admin") {
      throw new AppError(403, "INVESTOR_REQUIRED", "Only investor accounts can place a bid. Please sign in with an investor account.");
    }
    const business = await Business.findById(req.params.id);
    if (!business || business.status !== "approved") {
      throw new AppError(404, "NOT_FOUND", "Business not found or not yet published.");
    }
    if (business.bidStatus === "closed") {
      throw new AppError(400, "BIDDING_CLOSED", "Bidding is currently closed for this business.");
    }

    const body = req.body || {};
    const amountInr = Number(body.amountInr ?? body.ticketAmount ?? body.bidAmount ?? 0);
    if (!Number.isFinite(amountInr) || amountInr <= 0) {
      throw new AppError(400, "INVALID_AMOUNT", "Please provide a valid bid amount greater than ₹0.");
    }

    const bidType = BID_TYPES.includes(body.bidType) ? body.bidType : business.bidType || "Equity";
    const investorType = INVESTOR_TYPES.includes(body.investorType) ? body.investorType : "Angel Investor";
    const commitDirect = Boolean(body.commitDirect);

    const bid = await Bid.create({
      businessId: business._id,
      investorUserId: req.user._id,
      investorName: String(body.investorName || req.user.name).trim(),
      investorEmail: String(body.investorEmail || req.user.email).trim().toLowerCase(),
      investorType,
      organization: String(body.organization || req.user.companyName || "").trim(),
      location: String(body.location || req.user.city || "").trim(),
      amountInr,
      equityPct: Math.max(0, Number(body.equityPct ?? body.equityPercent ?? 0)),
      bidType,
      stageInterest: String(body.stageInterest || business.lifecycleStage || "").trim(),
      message: String(body.message || "").trim(),
      requestDataRoom: body.requestDataRoom !== false,
      source: "investor",
      status: commitDirect ? "invested" : "pending",
      investedAt: commitDirect ? new Date() : null,
    });

    if (commitDirect && amountInr > 0) {
      await Business.updateOne({ _id: business._id }, { $inc: { fundingRaisedInr: amountInr } });
    }
    const bidStats = await syncBusinessBidStats(business._id);

    notifyBusinessBiddersOnNewBid({ business, newBid: bid, actorUserId: req.user._id }).catch(() => {});

    res.status(201).json({
      success: true,
      bid,
      bidStats,
      message: commitDirect
        ? "Bid confirmed and added to your portfolio."
        : "Your bid has been placed successfully!",
    });
  })
);

// Create new business / project submission (work email enforced on non-draft submissions!)
router.post(
  "/",
  requireAuth,
  requireRole("business", "admin"),
  asyncHandler(async (req, res) => {
    const sanitized = sanitizeBusinessPayload(req.body || {});
    const requestedStatus = req.body?.status;

    if (!sanitized.name || !sanitized.industry) {
      throw new AppError(400, "MISSING_FIELDS", "Business name and industry are required.");
    }

    const emailToValidate = sanitized.workEmail || req.user.email;
    const isDraft = requestedStatus === "draft" && req.user.role !== "admin";
    const emailCheck = validateCompanyEmail(emailToValidate);
    if (!emailCheck.valid && req.user.role !== "admin" && !isDraft) {
      throw new AppError(400, "PERSONAL_EMAIL_NOT_ALLOWED", emailCheck.reason);
    }

    // Paid listing check with instant coupon support (e.g., FREE100 -> ₹0 -> goes to Admin Approval!)
    const rawCouponCode = String(req.body?.couponCode || "").toUpperCase().trim();
    let paymentStatus = req.user.role === "admin" ? "paid" : "unpaid";
    let listingAmountPaidInr = 0;
    let listingCouponCode = "";
    let appliedCouponDoc = null;
    let discountInr = 0;
    let requiresPayment = false;
    let usedProjectSlot = false;

    if (req.user.role === "business" && !isDraft) {
      if (rawCouponCode) {
        const coupon = await Coupon.findOne({ code: rawCouponCode, isActive: true });
        if (!coupon) throw new AppError(404, "INVALID_COUPON", "Coupon code not found or inactive.");
        if (coupon.expiresAt && coupon.expiresAt < new Date()) throw new AppError(400, "EXPIRED_COUPON", "This coupon has expired.");
        if (coupon.usedCount >= coupon.maxUses) throw new AppError(400, "COUPON_EXHAUSTED", "Coupon usage limit reached.");
        if (coupon.appliesTo !== "all" && coupon.appliesTo !== "business_plan") {
          throw new AppError(400, "COUPON_SCOPE", "This coupon does not apply to business listings.");
        }
        discountInr =
          coupon.discountType === "percent"
            ? Math.round((BUSINESS_LISTING_FEE_INR * coupon.value) / 100)
            : Math.min(BUSINESS_LISTING_FEE_INR, coupon.value);
        const finalCost = Math.max(0, BUSINESS_LISTING_FEE_INR - discountInr);
        if (finalCost === 0) {
          paymentStatus = "free_coupon";
          listingAmountPaidInr = 0;
          listingCouponCode = coupon.code;
          appliedCouponDoc = coupon;
        } else {
          // Partial coupon: save as draft so owner completes Razorpay checkout
          requiresPayment = true;
        }
      } else if (req.user.projectSlots > 0) {
        paymentStatus = "paid";
        usedProjectSlot = true;
      } else {
        // Save listing as draft & prompt user to pay via Razorpay or apply FREE100
        requiresPayment = true;
      }
    }

    const baseSlug = slugify(sanitized.name);
    let slug = baseSlug;
    let counter = 1;
    while (await Business.exists({ slug })) {
      slug = `${baseSlug}-${counter++}`;
    }

    const finalStatus =
      req.user.role === "admin"
        ? ["draft", "pending", "approved"].includes(requestedStatus)
          ? requestedStatus
          : "approved"
        : isDraft || requiresPayment
          ? "draft"
          : "pending";

    if (sanitized.coverImage?.startsWith("data:image/") && isCloudinaryConfigured()) {
      try {
        const up = await uploadImageToCloudinary({ dataUrl: sanitized.coverImage, folder: "businessally/businesses" });
        sanitized.coverImage = up.secure_url;
      } catch (err) {
        console.error("[CLOUDINARY:CREATE]", err.message);
      }
    }
    if (sanitized.logoUrl?.startsWith("data:image/") && isCloudinaryConfigured()) {
      try {
        const up = await uploadImageToCloudinary({ dataUrl: sanitized.logoUrl, folder: "businessally/logos" });
        sanitized.logoUrl = up.secure_url;
      } catch (err) {
        console.error("[CLOUDINARY:LOGO]", err.message);
      }
    }

    const business = await Business.create({
      ...sanitized,
      ownerId: req.user._id,
      slug,
      offeringType: sanitized.offeringType || "Products & Services",
      lifecycleStage: sanitized.lifecycleStage || "Early Revenue",
      fundingRound: sanitized.fundingRound || "Bootstrapped",
      originType: "internal",
      cohort: sanitized.cohort || "PairWork Innovation Alumni",
      city: sanitized.city || req.user.city || "Bengaluru",
      country: sanitized.country || "India",
      foundedYear: sanitized.foundedYear || new Date().getFullYear(),
      teamSize: sanitized.teamSize || "2-10",
      workEmail: String(emailToValidate).toLowerCase(),
      founderName: sanitized.founderName || req.user.name,
      founderTitle: sanitized.founderTitle || req.user.title || "Founder & CEO",
      status: finalStatus,
      reviewStatus: finalStatus === "approved" ? "approved" : "new_pending",
      submittedForReviewAt: finalStatus === "pending" ? new Date() : null,
      approvedAt: finalStatus === "approved" ? new Date() : null,
      paymentStatus,
      listingFeeInr: BUSINESS_LISTING_FEE_INR,
      listingAmountPaidInr,
      listingCouponCode,
      paidAt: paymentStatus !== "unpaid" ? new Date() : null,
    });

    if (appliedCouponDoc) {
      appliedCouponDoc.usedCount += 1;
      await appliedCouponDoc.save();
      await Payment.create({
        userId: req.user._id,
        purpose: "business_plan",
        referenceId: String(business._id),
        planId: "business-listing",
        description: `Business Listing Fee: ${business.name} (Coupon: ${listingCouponCode})`,
        baseAmountInr: BUSINESS_LISTING_FEE_INR,
        discountInr,
        couponCode: listingCouponCode,
        amountInr: 0,
        commissionPct: 100,
        commissionInr: 0,
        netPayableInr: 0,
        razorpayOrderId: `free_${Date.now()}`,
        razorpayPaymentId: `coupon_${listingCouponCode}_${Date.now()}`,
        status: "free_coupon",
        paidAt: new Date(),
      });
    }

    if (usedProjectSlot) {
      req.user.projectSlots = Math.max(0, req.user.projectSlots - 1);
      await req.user.save();
    }

    // Link founder entry
    await Founder.findOneAndUpdate(
      { userId: req.user._id, company: business.name },
      {
        userId: req.user._id,
        businessId: business._id,
        name: business.founderName,
        roleTitle: business.founderTitle,
        company: business.name,
        industry: business.industry,
        cohort: "PairWork Innovation Alumni",
        originType: "internal",
        email: business.workEmail,
        city: business.city,
        stage: business.fundingRound,
      },
      { upsert: true, new: true }
    );

    // Notify owner + active admins only if submitted for review / approved (not unpaid draft)
    if (finalStatus !== "draft") {
      sendTransactionalEmail({
        to: req.user.email,
        subject: `Submission received: ${business.name}`,
        badge: paymentStatus === "free_coupon" ? `Coupon ${listingCouponCode}` : "Business Submission",
        heading: "We Received Your Business Listing",
        intro:
          paymentStatus === "free_coupon"
            ? `${business.name} was unlocked at ₹0 using coupon ${listingCouponCode} and submitted for Admin Approval.`
            : `${business.name} has been submitted for editorial verification by the PairWork team.`,
        details: [
          { label: "Business Name", value: business.name },
          { label: "Industry", value: business.industry },
          { label: "Stage", value: business.lifecycleStage },
          { label: "Payment", value: paymentStatus === "free_coupon" ? `₹0 (Coupon: ${listingCouponCode})` : paymentStatus.toUpperCase() },
          { label: "Status", value: business.status.toUpperCase() },
        ],
        ctaText: "View My Businesses",
        ctaUrl: "/business-panel",
        category: "approval",
      }).catch(() => {});

      const admins = await User.find({ role: "admin", isActive: true }).select("_id email").lean();
      for (const adm of admins) {
        createNotification({
          userId: adm._id,
          title: `New business awaiting review: ${business.name}`,
          body: `Submitted by ${req.user.name} (${business.industry})${listingCouponCode ? ` · Coupon ${listingCouponCode} (₹0)` : ""}.`,
          type: "approval",
          linkUrl: "/admin/approvals",
        }).catch(() => {});
        sendTransactionalEmail({
          to: adm.email,
          subject: `[Admin] Review Required: ${business.name}`,
          badge: "Approval Queue",
          heading: `New Submission: ${business.name}`,
          intro: `${req.user.name} submitted a new listing requiring approval.`,
          details: [
            { label: "Owner", value: `${req.user.name} (${req.user.email})` },
            { label: "Industry", value: business.industry },
            { label: "Payment", value: paymentStatus === "free_coupon" ? `Free Coupon (${listingCouponCode})` : paymentStatus.toUpperCase() },
          ],
          ctaText: "Open Approval Queue",
          ctaUrl: "/admin/approvals",
          category: "approval",
        }).catch(() => {});
      }
    }

    invalidateCountsCache();
    res.status(201).json({
      success: true,
      business,
      requiresPayment,
      listingFeeInr: BUSINESS_LISTING_FEE_INR,
      message: requiresPayment
        ? "Listing saved! Complete payment or apply coupon FREE100 to submit for Admin Approval."
        : paymentStatus === "free_coupon"
          ? `Coupon ${listingCouponCode} applied — cost ₹0! Sent for Admin Approval.`
          : "Business submitted for Admin Approval!",
    });
  })
);

// Update existing business (stores field-level pendingChanges for admin approval if business owner edits approved listing)
router.put(
  "/:id",
  requireAuth,
  asyncHandler(async (req, res) => {
    const business = await Business.findById(req.params.id);
    if (!business) throw new AppError(404, "NOT_FOUND", "Business not found.");
    if (String(business.ownerId) !== String(req.user._id) && req.user.role !== "admin") {
      throw new AppError(403, "FORBIDDEN", "You can only edit your own listings.");
    }

    const sanitized = sanitizeBusinessPayload(req.body || {});
    const requestedStatus = req.body?.status;

    if (sanitized.coverImage?.startsWith("data:image/") && isCloudinaryConfigured()) {
      try {
        const up = await uploadImageToCloudinary({ dataUrl: sanitized.coverImage, folder: "businessally/businesses" });
        sanitized.coverImage = up.secure_url;
      } catch (err) {
        console.error("[CLOUDINARY:UPDATE]", err.message);
      }
    }
    if (sanitized.logoUrl?.startsWith("data:image/") && isCloudinaryConfigured()) {
      try {
        const up = await uploadImageToCloudinary({ dataUrl: sanitized.logoUrl, folder: "businessally/logos" });
        sanitized.logoUrl = up.secure_url;
      } catch (err) {
        console.error("[CLOUDINARY:LOGO]", err.message);
      }
    }

    if (req.user.role === "admin" || business.status !== "approved") {
      const prevStatus = business.status;
      const changes = req.user.role === "admin" ? computeBusinessChanges(business, sanitized) : [];
      Object.assign(business, sanitized);
      if (requestedStatus && ["draft", "pending"].includes(requestedStatus) && req.user.role !== "admin") {
        business.status = requestedStatus;
        if (requestedStatus === "pending") {
          business.reviewStatus = "new_pending";
          business.submittedForReviewAt = new Date();
        }
      } else if (req.user.role === "admin" && ["draft", "pending", "approved", "rejected"].includes(requestedStatus)) {
        business.status = requestedStatus;
        if (requestedStatus === "approved") {
          business.approvedAt = business.approvedAt || new Date();
          business.reviewStatus = "approved";
          business.hasPendingEdit = false;
          business.pendingChanges = null;
          business.changedFields = [];
          business.flaggedFields = [];
        } else if (requestedStatus === "rejected") {
          business.reviewStatus = "rejected";
        }
      } else if (business.status === "rejected" && req.user.role !== "admin") {
        // Resubmitting after feedback puts it back into pending review
        business.status = "pending";
        business.reviewStatus = "new_pending";
        business.submittedForReviewAt = new Date();
      }
      await business.save();
      invalidateCountsCache();

      // Notify business owner on Panel + Mobile Push + Email when Admin updates their business
      if (req.user.role === "admin" && business.ownerId && (changes.length > 0 || business.status !== prevStatus)) {
        const owner = await User.findById(business.ownerId).select("_id name email").lean();
        if (owner) {
          const changedLabels = changes.map((c) => c.label).join(", ");
          const bodyText = changedLabels
            ? `Admin updated ${changedLabels} on your listing. Status: ${business.status.toUpperCase()}.`
            : `Admin updated your business listing status to ${business.status.toUpperCase()}.`;
          await createNotification({
            userId: owner._id,
            title: `Listing updated by Admin: ${business.name}`,
            body: bodyText,
            type: "approval",
            linkUrl: "/business-panel",
            meta: { businessId: String(business._id), changedCount: changes.length, tag: `biz-edit-${business._id}` },
          }).catch(() => {});
          sendTransactionalEmail({
            to: owner.email,
            subject: `Your listing "${business.name}" was updated — PairWork`,
            badge: "Listing Updated",
            heading: `Admin updated ${business.name}`,
            intro: bodyText,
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
      }

      return res.json({
        success: true,
        business,
        message: req.user.role === "admin" ? "Business updated & owner notified." : "Business updated.",
      });
    }

    // Store field-level Before -> After diff for admin re-approval without breaking live listing
    const changes = computeBusinessChanges(business, sanitized);
    if (changes.length === 0) {
      return res.json({ success: true, business, message: "No changes detected." });
    }
    const diff = {};
    for (const key of Object.keys(sanitized)) {
      diff[key] = sanitized[key];
    }
    business.pendingChanges = diff;
    business.changedFields = changes;
    business.hasPendingEdit = true;
    business.reviewStatus = "updated_pending";
    business.submittedForReviewAt = new Date();
    await business.save();

    const admins = await User.find({ role: "admin", isActive: true }).select("_id email").lean();
    for (const adm of admins) {
      createNotification({
        userId: adm._id,
        title: `Edit submitted for review: ${business.name}`,
        body: `${changes.length} field(s) updated by ${req.user.name}. Review Before → After diff.`,
        type: "approval",
        linkUrl: "/admin/approvals",
      }).catch(() => {});
    }

    res.json({ success: true, business, pendingReview: true, message: "Edits submitted for admin re-approval." });
  })
);

// Detail by slug
router.get(
  "/:slug",
  optionalAuth,
  asyncHandler(async (req, res) => {
    const b = await Business.findOne({ slug: req.params.slug }).lean();
    if (!b) throw new AppError(404, "NOT_FOUND", "Business not found.");
    if (
      b.status !== "approved" &&
      String(b.ownerId) !== String(req.user?._id) &&
      req.user?.role !== "admin"
    ) {
      throw new AppError(404, "NOT_FOUND", "Business listing is not publicly available.");
    }
    Business.updateOne({ _id: b._id }, { $inc: { viewCount: 1 } }).catch(() => {});
    const [bWithBids] = await attachLiveBidFallback([b]);
    const [decorated] = await attachContactFlags([bWithBids]);
    const recentBids = await Bid.find({
      businessId: b._id,
      status: { $nin: ["declined", "withdrawn"] },
    })
      .sort({ createdAt: -1 })
      .limit(12)
      .select("investorName investorType organization amountInr equityPct bidType status source createdAt")
      .lean();
    decorated.recentBids = recentBids;
    const relatedRaw = await Business.find({
      status: "approved",
      industry: b.industry,
      _id: { $ne: b._id },
    })
      .limit(3)
      .lean();
    const relatedWithBids = await attachLiveBidFallback(relatedRaw);
    const related = await attachContactFlags(relatedWithBids);
    res.json({ success: true, business: decorated, related });
  })
);

export default router;
