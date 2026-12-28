import express from "express";
import { BUSINESS_LISTING_FEE_INR, CREDIT_PACKS_BY_ROLE } from "../config/constants.js";
import { env } from "../config/env.js";
import { Coupon } from "../models/System.js";
import { Business } from "../models/Business.js";
import { User } from "../models/User.js";
import { Payment } from "../models/Payment.js";
import { CreditTransaction } from "../models/CreditTransaction.js";
import { ContactUnlock } from "../models/ContactUnlock.js";
import { Investor } from "../models/Investor.js";
import { Consultant } from "../models/Consultant.js";
import { Founder } from "../models/Founder.js";
import { CoFounder } from "../models/CoFounder.js";
import { PartnerProfile } from "../models/PartnerProfile.js";
import { getCreditCostForTarget } from "../utils/helpers.js";
import { requireAuth } from "../middleware/auth.js";
import { asyncHandler, AppError } from "../middleware/errorHandler.js";
import { verifyRazorpaySignature } from "../utils/hmac.js";
import { sendTransactionalEmail } from "../utils/mailer.js";
import { createNotification } from "../utils/notifications.js";
import { invalidateCountsCache } from "../utils/countsCache.js";

const router = express.Router();

async function evaluateCoupon(rawCode, baseAmountInr, appliesTo = "all") {
  const code = String(rawCode || "").toUpperCase().trim();
  if (!code) return { coupon: null, discountInr: 0, finalAmountInr: baseAmountInr, appliedCode: "" };
  const coupon = await Coupon.findOne({ code, isActive: true });
  if (!coupon) throw new AppError(404, "INVALID_COUPON", "Coupon code not found or inactive.");
  if (coupon.expiresAt && coupon.expiresAt < new Date()) throw new AppError(400, "EXPIRED_COUPON", "This coupon has expired.");
  if (coupon.usedCount >= coupon.maxUses) throw new AppError(400, "COUPON_EXHAUSTED", "Coupon usage limit reached.");
  if (coupon.appliesTo !== "all" && coupon.appliesTo !== appliesTo) {
    throw new AppError(400, "COUPON_SCOPE", `This coupon only applies to ${coupon.appliesTo.replace("_", " ")}.`);
  }
  const base = Math.max(0, Number(baseAmountInr) || 0);
  if (coupon.minAmountInr > 0 && base < coupon.minAmountInr) {
    throw new AppError(400, "COUPON_MIN_AMOUNT", `Minimum order of ₹${coupon.minAmountInr.toLocaleString("en-IN")} required for ${coupon.code}.`);
  }
  const discountInr =
    coupon.discountType === "percent" ? Math.round((base * coupon.value) / 100) : Math.min(base, coupon.value);
  return {
    coupon,
    discountInr,
    finalAmountInr: Math.max(0, base - discountInr),
    appliedCode: coupon.code,
  };
}

// List all target keys already unlocked by this user (one-time across details/mail/chat)
router.get(
  "/unlocks",
  requireAuth,
  asyncHandler(async (req, res) => {
    const unlocks = await ContactUnlock.find({ userId: req.user._id }).select("targetType targetId channel").lean();
    const keySet = new Set();
    for (const u of unlocks) {
      keySet.add(`${u.targetType}:${u.targetId}`);
    }
    res.json({ success: true, unlockedKeys: Array.from(keySet) });
  })
);

// Unified one-time credit unlock for full card details (business, founder, cofounder, consultant, investor)
router.post(
  "/unlock",
  requireAuth,
  asyncHandler(async (req, res) => {
    const { targetType, targetId } = req.body || {};
    const validTypes = ["business", "founder", "cofounder", "consultant", "investor", "partner"];
    if (!validTypes.includes(targetType) || !targetId) {
      throw new AppError(400, "INVALID_TARGET", "Valid targetType and targetId are required.");
    }

    let doc = null;
    if (targetType === "business") doc = await Business.findById(targetId).lean();
    else if (targetType === "founder") doc = await Founder.findById(targetId).lean();
    else if (targetType === "cofounder") doc = await CoFounder.findById(targetId).lean();
    else if (targetType === "consultant") doc = await Consultant.findById(targetId).lean();
    else if (targetType === "investor") doc = await Investor.findById(targetId).lean();
    else if (targetType === "partner") doc = await PartnerProfile.findById(targetId).lean();

    if (!doc) throw new AppError(404, "NOT_FOUND", "Profile not found.");

    const ownerId = doc.ownerId || doc.userId;
    const isAdminOrOwner =
      req.user.role === "admin" || (ownerId && String(ownerId) === String(req.user._id));

    const existing = await ContactUnlock.findOne({
      userId: req.user._id,
      targetType,
      targetId: String(targetId),
    }).lean();

    if (isAdminOrOwner || existing) {
      return res.json({
        success: true,
        unlocked: true,
        alreadyUnlocked: true,
        creditsPaid: 0,
        remainingCredits: req.user.credits,
        details: doc,
      });
    }

    const { credits: cost, tier } = getCreditCostForTarget(targetType, doc);
    const userDoc = await User.findById(req.user._id);
    if (!userDoc) throw new AppError(404, "USER_NOT_FOUND", "User not found.");

    if (userDoc.credits < cost) {
      throw new AppError(
        402,
        "LOW_CREDITS",
        `Your credit is low (${userDoc.credits} cr left). Renew your credit pack to unlock ${doc.name || "full details"} (${cost} cr required).`,
        { requiredCredits: cost, currentCredits: userDoc.credits, tier }
      );
    }

    userDoc.credits -= cost;
    await userDoc.save();

    await ContactUnlock.create({
      userId: userDoc._id,
      targetType,
      targetId: String(targetId),
      channel: "details",
      creditsPaid: cost,
      tier,
    });

    await CreditTransaction.create({
      userId: userDoc._id,
      type: "spend",
      amount: -cost,
      balanceAfter: userDoc.credits,
      reason: `Unlocked full details: ${doc.name || targetType} (${tier})`,
      targetType,
      targetId: String(targetId),
      channel: "details",
    });

    res.json({
      success: true,
      unlocked: true,
      alreadyUnlocked: false,
      creditsPaid: cost,
      tier,
      remainingCredits: userDoc.credits,
      details: doc,
      message: `Unlocked ${doc.name || "profile"}! (${cost} cr deducted — free forever after this.)`,
    });
  })
);

// Role-scoped packs (only accessible inside panels)
router.get(
  "/packs",
  requireAuth,
  asyncHandler(async (req, res) => {
    const role = req.user.role === "admin" ? "business" : req.user.role;
    const packs = CREDIT_PACKS_BY_ROLE[role] || CREDIT_PACKS_BY_ROLE.client;
    const listedCount = await Business.countDocuments({ ownerId: req.user._id });
    const purchasedPlans = Array.isArray(req.user.purchasedPlans) ? req.user.purchasedPlans : [];
    const remainingSlots = Math.max(0, Number(req.user.projectSlots || 0));
    const totalSlots = listedCount + remainingSlots;
    res.json({
      success: true,
      role,
      credits: req.user.credits,
      projectSlots: req.user.projectSlots,
      activePlanName: req.user.activePlanName || "",
      purchasedPlans,
      planSummary: {
        activePlanName: req.user.activePlanName || (purchasedPlans.length ? purchasedPlans[purchasedPlans.length - 1].name : ""),
        totalSlots,
        purchasedSlotsTotal: purchasedPlans.reduce((s, p) => s + Number(p.projectSlots || 0), 0),
        listedCount,
        remainingSlots,
        credits: req.user.credits,
      },
      listingFeeInr: BUSINESS_LISTING_FEE_INR,
      razorpayConfigured: Boolean(env.razorpayKeyId && env.razorpayKeySecret),
      packs,
    });
  })
);

router.get(
  "/history",
  requireAuth,
  asyncHandler(async (req, res) => {
    const [transactions, payments, unlocks] = await Promise.all([
      CreditTransaction.find({ userId: req.user._id }).sort({ createdAt: -1 }).limit(50).lean(),
      Payment.find({ userId: req.user._id }).sort({ createdAt: -1 }).limit(30).lean(),
      ContactUnlock.find({ userId: req.user._id }).sort({ createdAt: -1 }).limit(50).lean(),
    ]);
    res.json({ success: true, transactions, payments, unlocks });
  })
);

// Preview coupon discount
router.post(
  "/validate-coupon",
  requireAuth,
  asyncHandler(async (req, res) => {
    const { code, amountInr = BUSINESS_LISTING_FEE_INR, appliesTo = "all" } = req.body || {};
    const { coupon, discountInr, finalAmountInr } = await evaluateCoupon(code, amountInr, appliesTo);
    res.json({
      success: true,
      coupon: { code: coupon.code, discountType: coupon.discountType, value: coupon.value, description: coupon.description },
      discountInr,
      finalAmountInr,
    });
  })
);

// Create real Razorpay order (or return free:true if 100% coupon like FREE100 brings total to ₹0)
router.post(
  "/create-order",
  requireAuth,
  asyncHandler(async (req, res) => {
    const {
      amountInr = BUSINESS_LISTING_FEE_INR,
      purpose = "business_plan",
      referenceId = "",
      couponCode = "",
    } = req.body || {};

    const base = Math.max(0, Number(amountInr) || 0);
    const { discountInr, finalAmountInr, appliedCode } = await evaluateCoupon(couponCode, base, purpose);

    if (finalAmountInr <= 0) {
      return res.json({
        success: true,
        free: true,
        baseAmountInr: base,
        discountInr,
        finalAmountInr: 0,
        couponCode: appliedCode,
      });
    }

    const amountPaise = Math.round(finalAmountInr * 100);
    const keyId = String(env.razorpayKeyId || "").trim();
    const keySecret = String(env.razorpayKeySecret || "").trim();

    if (keyId && keySecret) {
      const auth = Buffer.from(`${keyId}:${keySecret}`).toString("base64");
      const rzpRes = await fetch("https://api.razorpay.com/v1/orders", {
        method: "POST",
        headers: {
          Authorization: `Basic ${auth}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          amount: amountPaise,
          currency: "INR",
          receipt: `ba_${String(referenceId || req.user._id).slice(-10)}_${Date.now().toString().slice(-6)}`,
          notes: { purpose, userId: String(req.user._id), referenceId: String(referenceId || ""), couponCode: appliedCode },
        }),
      });
      const rzpData = await rzpRes.json().catch(() => ({}));
      if (!rzpRes.ok || !rzpData.id) {
        throw new AppError(502, "RAZORPAY_ERROR", rzpData?.error?.description || "Unable to initialize Razorpay order.");
      }
      return res.json({
        success: true,
        free: false,
        mock: false,
        keyId,
        orderId: rzpData.id,
        amountPaise: rzpData.amount,
        currency: rzpData.currency || "INR",
        baseAmountInr: base,
        discountInr,
        finalAmountInr,
        couponCode: appliedCode,
      });
    }

    // Fallback when Razorpay keys are not loaded
    return res.json({
      success: true,
      free: false,
      mock: true,
      keyId: "",
      orderId: `order_ba_${Date.now()}`,
      amountPaise,
      currency: "INR",
      baseAmountInr: base,
      discountInr,
      finalAmountInr,
      couponCode: appliedCode,
    });
  })
);

// Pay for a specific Business Listing (Razorpay OR FREE100 coupon -> pushes straight to Admin Approval!)
router.post(
  "/pay-business-listing",
  requireAuth,
  asyncHandler(async (req, res) => {
    const {
      businessId,
      couponCode = "",
      razorpayOrderId = "",
      razorpayPaymentId = "",
      razorpaySignature = "",
    } = req.body || {};

    if (!businessId) throw new AppError(400, "MISSING_BUSINESS", "Business ID is required.");
    const business = await Business.findById(businessId);
    if (!business) throw new AppError(404, "NOT_FOUND", "Business listing not found.");
    if (String(business.ownerId) !== String(req.user._id) && req.user.role !== "admin") {
      throw new AppError(403, "FORBIDDEN", "You can only pay for your own business listing.");
    }

    const baseAmountInr = Number(business.listingFeeInr || BUSINESS_LISTING_FEE_INR);
    const { coupon, discountInr, finalAmountInr, appliedCode } = await evaluateCoupon(
      couponCode,
      baseAmountInr,
      "business_plan"
    );

    if (finalAmountInr > 0 && env.razorpayKeyId && env.razorpayKeySecret) {
      if (!razorpayOrderId || !razorpayPaymentId || !razorpaySignature) {
        throw new AppError(400, "PAYMENT_REQUIRED", "Complete Razorpay payment or apply a 100% off coupon (e.g., FREE100).");
      }
      const ok = verifyRazorpaySignature({ orderId: razorpayOrderId, paymentId: razorpayPaymentId, signature: razorpaySignature });
      if (!ok) throw new AppError(400, "INVALID_SIGNATURE", "Payment signature verification failed.");
    }

    if (coupon) {
      coupon.usedCount += 1;
      await coupon.save();
    }

    const payment = await Payment.create({
      userId: req.user._id,
      purpose: "business_plan",
      referenceId: String(business._id),
      planId: "business-listing",
      description: `Business Listing Fee: ${business.name}${appliedCode ? ` (Coupon: ${appliedCode})` : ""}`,
      baseAmountInr,
      discountInr,
      couponCode: appliedCode,
      amountInr: finalAmountInr,
      commissionPct: 100,
      commissionInr: finalAmountInr,
      netPayableInr: 0,
      razorpayOrderId: razorpayOrderId || (finalAmountInr === 0 ? `free_${Date.now()}` : `order_ba_${Date.now()}`),
      razorpayPaymentId: razorpayPaymentId || (finalAmountInr === 0 ? `coupon_${appliedCode || "FREE"}_${Date.now()}` : `pay_ba_${Date.now()}`),
      razorpaySignature: razorpaySignature || "",
      status: finalAmountInr === 0 ? "free_coupon" : "paid",
      paidAt: new Date(),
    });

    business.paymentStatus = finalAmountInr === 0 ? "free_coupon" : "paid";
    business.listingAmountPaidInr = finalAmountInr;
    business.listingCouponCode = appliedCode;
    business.razorpayOrderId = payment.razorpayOrderId;
    business.razorpayPaymentId = payment.razorpayPaymentId;
    business.paidAt = new Date();
    if (business.status !== "approved") {
      business.status = "pending";
      business.reviewStatus = "new_pending";
      business.submittedForReviewAt = new Date();
    }
    await business.save();
    invalidateCountsCache();

    // Notify business owner (Zoho ZeptoMail / SMTP)
    sendTransactionalEmail({
      to: req.user.email,
      subject:
        finalAmountInr === 0
          ? `Listing unlocked free (${appliedCode}): ${business.name} sent for approval`
          : `Payment confirmed: ${business.name} sent for approval`,
      badge: finalAmountInr === 0 ? "Coupon Applied" : "Payment Confirmed",
      heading: `${business.name} is now in the Admin Approval Queue`,
      intro:
        finalAmountInr === 0
          ? `Your coupon ${appliedCode} waived the ₹${baseAmountInr.toLocaleString("en-IN")} listing fee (Total Paid: ₹0). Our team will review and approve your listing shortly.`
          : `Your payment of ₹${finalAmountInr.toLocaleString("en-IN")} is confirmed. Our team will review and approve your listing shortly.`,
      details: [
        { label: "Business", value: business.name },
        { label: "Base Fee", value: `₹${baseAmountInr.toLocaleString("en-IN")}` },
        ...(appliedCode ? [{ label: "Coupon Used", value: `${appliedCode} (-₹${discountInr.toLocaleString("en-IN")})` }] : []),
        { label: "Amount Paid", value: `₹${finalAmountInr.toLocaleString("en-IN")}` },
        { label: "Status", value: "PENDING ADMIN APPROVAL" },
      ],
      ctaText: "View My Businesses",
      ctaUrl: "/business-panel",
      category: "payment",
    }).catch(() => {});

    // Notify all active admins
    const admins = await User.find({ role: "admin", isActive: true }).select("_id email").lean();
    for (const adm of admins) {
      createNotification({
        userId: adm._id,
        title: `Listing awaiting approval: ${business.name}`,
        body: `${req.user.name} submitted via ${finalAmountInr === 0 ? `coupon ${appliedCode} (₹0)` : `Razorpay (₹${finalAmountInr.toLocaleString("en-IN")})`}.`,
        type: "approval",
        linkUrl: "/admin/approvals",
      }).catch(() => {});
      sendTransactionalEmail({
        to: adm.email,
        subject: `[Admin] Review Required: ${business.name}`,
        badge: "Approval Queue",
        heading: `New Business Submission: ${business.name}`,
        intro: `${req.user.name} completed listing checkout (${finalAmountInr === 0 ? `₹0 with ${appliedCode}` : `₹${finalAmountInr.toLocaleString("en-IN")}`}) and submitted for review.`,
        details: [
          { label: "Owner", value: `${req.user.name} (${req.user.email})` },
          { label: "Industry", value: business.industry },
          { label: "Payment", value: finalAmountInr === 0 ? `Free Coupon (${appliedCode})` : `Paid ₹${finalAmountInr.toLocaleString("en-IN")}` },
        ],
        ctaText: "Open Approval Queue",
        ctaUrl: "/admin/approvals",
        category: "approval",
      }).catch(() => {});
    }

    res.json({
      success: true,
      business,
      payment,
      message:
        finalAmountInr === 0
          ? `Coupon ${appliedCode} applied — cost ₹0! Sent for Admin Approval.`
          : "Payment confirmed! Sent for Admin Approval.",
    });
  })
);

// Purchase pack (Razorpay + coupon including 100% off free unlock)
router.post(
  "/checkout",
  requireAuth,
  asyncHandler(async (req, res) => {
    const { packId, couponCode = "", razorpayOrderId = "", razorpayPaymentId = "", razorpaySignature = "" } = req.body || {};
    const role = req.user.role === "admin" ? "business" : req.user.role;
    const packs = CREDIT_PACKS_BY_ROLE[role] || CREDIT_PACKS_BY_ROLE.client;
    const pack = packs.find((p) => p.id === packId);
    if (!pack) throw new AppError(404, "PACK_NOT_FOUND", "Selected credit pack not found.");

    const purpose = pack.projectSlots > 0 ? "business_plan" : "credit_pack";
    const baseAmountInr = pack.amountInr;
    const { coupon, discountInr, finalAmountInr: amountInr, appliedCode: appliedCoupon } = await evaluateCoupon(
      couponCode,
      baseAmountInr,
      purpose
    );

    if (amountInr > 0) {
      if (!env.razorpayKeyId || !env.razorpayKeySecret) {
        throw new AppError(503, "RAZORPAY_NOT_CONFIGURED", "Razorpay payment gateway is not configured on the server.");
      }
      if (!razorpayOrderId || !razorpayPaymentId || !razorpaySignature) {
        throw new AppError(
          400,
          "PAYMENT_REQUIRED",
          "Please complete Razorpay payment before activating this package."
        );
      }
      const ok = verifyRazorpaySignature({
        orderId: razorpayOrderId,
        paymentId: razorpayPaymentId,
        signature: razorpaySignature,
      });
      if (!ok) throw new AppError(400, "INVALID_SIGNATURE", "Payment signature verification failed.");

      const dup = await Payment.findOne({ razorpayPaymentId }).lean();
      if (dup) {
        throw new AppError(409, "DUPLICATE_PAYMENT", "This payment has already been processed.");
      }
    }

    if (coupon) {
      coupon.usedCount += 1;
      await coupon.save();
    }

    const payment = await Payment.create({
      userId: req.user._id,
      purpose,
      planId: pack.id,
      description: `${pack.name} (${pack.credits} credits${pack.projectSlots ? ` + ${pack.projectSlots} slot${pack.projectSlots > 1 ? "s" : ""}` : ""})`,
      baseAmountInr,
      discountInr,
      couponCode: appliedCoupon,
      amountInr,
      commissionPct: 100,
      commissionInr: amountInr,
      netPayableInr: 0,
      razorpayOrderId: razorpayOrderId || `order_ba_${Date.now()}`,
      razorpayPaymentId: razorpayPaymentId || `pay_ba_${Date.now()}`,
      status: amountInr === 0 ? "free_coupon" : "paid",
      paidAt: new Date(),
    });

    req.user.credits += pack.credits;
    req.user.projectSlots += pack.projectSlots || 0;
    req.user.activePlanName = pack.name;
    if (!Array.isArray(req.user.purchasedPlans)) req.user.purchasedPlans = [];
    req.user.purchasedPlans.push({
      packId: pack.id,
      name: pack.name,
      amountInr,
      projectSlots: pack.projectSlots || 0,
      credits: pack.credits,
      couponCode: appliedCoupon,
      purchasedAt: new Date(),
    });
    await req.user.save();

    const listedCount = await Business.countDocuments({ ownerId: req.user._id });
    const remainingSlots = Math.max(0, Number(req.user.projectSlots || 0));
    const totalSlots = listedCount + remainingSlots;

    await CreditTransaction.create({
      userId: req.user._id,
      type: "purchase",
      amount: pack.credits,
      balanceAfter: req.user.credits,
      reason: `Purchased ${pack.name} (+${pack.credits} cr${pack.projectSlots ? `, +${pack.projectSlots} slots` : ""})${appliedCoupon ? ` · Coupon: ${appliedCoupon}` : ""}`,
      paymentId: payment._id,
    });

    const panelLink = req.user.role === "business" ? "/business-panel" : `/${req.user.role}-panel`;

    // Real-time popup + bell + OS/mobile push notification
    createNotification({
      userId: req.user._id,
      title: `Package Activated: ${pack.name}`,
      body: `+${pack.credits.toLocaleString("en-IN")} credits${pack.projectSlots ? ` & +${pack.projectSlots} listing slot(s)` : ""} stacked! Total: ${req.user.credits.toLocaleString("en-IN")} cr · ${remainingSlots} slot(s) remaining.`,
      type: "payment",
      linkUrl: panelLink,
      meta: { tag: `pkg-${payment._id}`, packId: pack.id },
    }).catch(() => {});

    sendTransactionalEmail({
      to: req.user.email,
      subject: `Package Purchased: ${pack.name} — PairWork Receipt`,
      badge: "Package Activated",
      heading: `${pack.name} Added to Your Account`,
      intro: `Your purchase of ${pack.name} is confirmed and stacked onto your current balance.`,
      details: [
        { label: "Active Package", value: pack.name },
        { label: "Credits Added", value: `+${pack.credits.toLocaleString("en-IN")}` },
        { label: "New Credit Balance", value: req.user.credits.toLocaleString("en-IN") },
        { label: "Slots Added", value: `+${pack.projectSlots || 0}` },
        { label: "Total Slots / Listed / Remaining", value: `${totalSlots} total · ${listedCount} listed · ${remainingSlots} remaining` },
        { label: "Amount Paid", value: `₹${amountInr.toLocaleString("en-IN")}` },
      ],
      ctaText: "Go to Workspace",
      ctaUrl: panelLink,
      category: "payment",
      respectUnsubscribe: false,
    }).catch(() => {});

    res.json({
      success: true,
      payment,
      credits: req.user.credits,
      projectSlots: req.user.projectSlots,
      activePlanName: req.user.activePlanName,
      purchasedPlans: req.user.purchasedPlans,
      planSummary: {
        activePlanName: req.user.activePlanName,
        totalSlots,
        purchasedSlotsTotal: req.user.purchasedPlans.reduce((s, p) => s + Number(p.projectSlots || 0), 0),
        listedCount,
        remainingSlots,
        credits: req.user.credits,
      },
      message: `${pack.name} activated! +${pack.credits.toLocaleString("en-IN")} credits${pack.projectSlots ? ` & +${pack.projectSlots} listing slot(s)` : ""} added (${remainingSlots} remaining).`,
    });
  })
);

export default router;
