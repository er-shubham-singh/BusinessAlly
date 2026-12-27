import express from "express";
import { User } from "../models/User.js";
import { Business } from "../models/Business.js";
import { Consultant } from "../models/Consultant.js";
import { Founder } from "../models/Founder.js";
import { Course } from "../models/Course.js";
import { Event } from "../models/Event.js";
import { BlogPost } from "../models/BlogPost.js";
import { Payment, Payout } from "../models/Payment.js";
import { Coupon, Inquiry, Setting } from "../models/System.js";
import { requireAuth, requireAdmin } from "../middleware/auth.js";
import { asyncHandler, AppError } from "../middleware/errorHandler.js";
import { normalizeDomain } from "../utils/validateCompanyEmail.js";
import { sendTransactionalEmail } from "../utils/mailer.js";
import { createNotification } from "../utils/notifications.js";
import { invalidateCountsCache } from "../utils/countsCache.js";
import { computeBusinessChanges } from "../utils/businessDiff.js";

const router = express.Router();

router.use(requireAuth, requireAdmin);

// Analytics Overview
router.get(
  "/analytics",
  asyncHandler(async (req, res) => {
    const [
      usersCount,
      businessesCount,
      pendingApprovals,
      consultantsCount,
      coursesCount,
      eventsCount,
      blogsCount,
      payments,
      pendingPayouts,
      newInquiries,
    ] = await Promise.all([
      User.countDocuments(),
      Business.countDocuments({ status: "approved" }),
      Business.countDocuments({ $or: [{ status: "pending" }, { hasPendingEdit: true }] }),
      Consultant.countDocuments({ status: "active" }),
      Course.countDocuments(),
      Event.countDocuments(),
      BlogPost.countDocuments(),
      Payment.find({ status: { $in: ["paid", "free_coupon"] } }).sort({ createdAt: -1 }).lean(),
      Payout.countDocuments({ status: { $in: ["pending", "processing"] } }),
      Inquiry.countDocuments({ status: "new" }),
    ]);

    const totalRevenueInr = payments.reduce((sum, p) => sum + (p.amountInr || 0), 0);
    const totalCommissionInr = payments.reduce((sum, p) => sum + (p.commissionInr || 0), 0);

    const byRole = await User.aggregate([{ $group: { _id: "$role", count: { $sum: 1 } } }]);
    const revenueByPurpose = await Payment.aggregate([
      { $match: { status: "paid" } },
      { $group: { _id: "$purpose", total: { $sum: "$amountInr" }, count: { $sum: 1 } } },
    ]);

    res.json({
      success: true,
      kpis: {
        usersCount,
        businessesCount,
        pendingApprovals,
        consultantsCount,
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
    });
  })
);

// Users CRUD
router.get(
  "/users",
  asyncHandler(async (req, res) => {
    const { role = "", q = "" } = req.query;
    const filter = {};
    if (role) filter.role = role;
    if (q) {
      const regex = new RegExp(String(q).trim(), "i");
      filter.$or = [{ name: regex }, { email: regex }, { companyName: regex }];
    }
    const users = await User.find(filter).select("-passwordHash -verificationToken").sort({ createdAt: -1 }).limit(100).lean();
    res.json({ success: true, items: users });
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
    const { decision, comment = "" } = req.body || {}; // approve | reject | comment
    const biz = await Business.findById(req.params.id).populate("ownerId", "name email");
    if (!biz) throw new AppError(404, "NOT_FOUND", "Business not found.");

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
    } else {
      biz.adminComment = comment;
    }
    await biz.save();

    if (biz.ownerId) {
      createNotification({
        userId: biz.ownerId._id,
        title: `Update on ${biz.name}: ${decision.toUpperCase()}`,
        body: biz.adminComment,
        type: "approval",
        linkUrl: "/business-panel",
      }).catch(() => {});

      sendTransactionalEmail({
        to: biz.ownerId.email,
        subject: `[${decision.toUpperCase()}] ${biz.name} — BusinessAlly Review`,
        badge: "Editorial Review",
        heading: `Decision on ${biz.name}: ${decision.toUpperCase()}`,
        intro: biz.adminComment,
        details: [
          { label: "Listing", value: biz.name },
          { label: "Status", value: biz.status.toUpperCase() },
        ],
        ctaText: "View in Business Panel",
        ctaUrl: "/business-panel",
        category: "approval",
      }).catch(() => {});
    }

    invalidateCountsCache();
    res.json({ success: true, business: biz });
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

    if (biz.ownerId) {
      const flaggedLabel = biz.flaggedFields.length ? ` Fields: ${biz.flaggedFields.join(", ")}.` : "";
      createNotification({
        userId: biz.ownerId._id,
        title: `Action needed: ${biz.name}`,
        body: `${cleanComment}${flaggedLabel}`,
        type: "approval",
        linkUrl: "/business-panel",
        meta: { flaggedFields: biz.flaggedFields, businessId: String(biz._id) },
      }).catch(() => {});

      sendTransactionalEmail({
        to: biz.ownerId.email,
        subject: `Action needed on ${biz.name} — BusinessAlly Review`,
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
      }).catch(() => {});
    }

    invalidateCountsCache();
    res.json({ success: true, business: biz, message: "Feedback comment sent — business owner notified!" });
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
      .populate("ownerId", "name email companyName")
      .sort({ updatedAt: -1, createdAt: -1 })
      .limit(200)
      .lean();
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
    if (shouldNotify && business.ownerId && (changes.length > 0 || payload.status)) {
      const changedLabels = changes.map((c) => c.label).join(", ");
      const noteText =
        sanitizedPayload.adminComment ||
        (changedLabels
          ? `An administrator updated the following details: ${changedLabels}.`
          : `An administrator updated your business listing status to ${business.status.toUpperCase()}.`);

      createNotification({
        userId: business.ownerId._id,
        title: `Listing updated by Admin: ${business.name}`,
        body: noteText,
        type: "approval",
        linkUrl: "/business-panel",
      }).catch(() => {});

      sendTransactionalEmail({
        to: business.ownerId.email,
        subject: `Your listing "${business.name}" was updated — BusinessAlly`,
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
      Payout.find().populate("recipientUserId", "name email role").sort({ createdAt: -1 }).lean(),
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

// Inquiries
router.get(
  "/inquiries",
  asyncHandler(async (req, res) => {
    const items = await Inquiry.find().sort({ createdAt: -1 }).lean();
    res.json({ success: true, items });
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
    res.json({ success: true, inquiry: inq });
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
    const items = await Consultant.find().sort({ createdAt: -1 }).limit(100).lean();
    res.json({ success: true, items });
  })
);

export default router;
