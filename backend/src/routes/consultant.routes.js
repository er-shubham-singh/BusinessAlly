import express from "express";
import { Consultant } from "../models/Consultant.js";
import { ConsultationBooking } from "../models/ConsultationBooking.js";
import { Payment } from "../models/Payment.js";
import { Coupon, Setting } from "../models/System.js";
import { User } from "../models/User.js";
import { requireAuth, optionalAuth, requireRole } from "../middleware/auth.js";
import { asyncHandler, AppError } from "../middleware/errorHandler.js";
import { getCreditCostForTarget, maskEmail, maskPhone } from "../utils/helpers.js";
import { verifyRazorpaySignature, generateMeetingCode } from "../utils/hmac.js";
import { createNotification } from "../utils/notifications.js";
import { sendTransactionalEmail } from "../utils/mailer.js";

const router = express.Router();

function sanitizeConsultant(c, isUnlocked = false, verifiedSet = new Set()) {
  const openSlots = (c.timeSlots || []).filter((s) => !s.isBooked && new Date(s.startISO) > new Date());
  const canChat = Boolean(c.userId && verifiedSet.has(String(c.userId)));
  const hasEmail = Boolean(c.email);
  const { credits, tier } = getCreditCostForTarget("consultant", c);

  return {
    ...c,
    // Strictly masked unless paid booking exists
    email: isUnlocked ? c.email : maskEmail(c.email),
    phone: isUnlocked ? c.phone : maskPhone(c.phone),
    whatsapp: isUnlocked ? c.whatsapp : maskPhone(c.whatsapp),
    linkedinUrl: isUnlocked ? c.linkedinUrl : "",
    meetingBaseUrl: isUnlocked ? c.meetingBaseUrl : "",
    isContactUnlocked: isUnlocked,
    hasOpenSlots: openSlots.length > 0,
    openSlotsCount: openSlots.length,
    timeSlots: (c.timeSlots || []).filter((s) => new Date(s.startISO) > new Date()),
    hasEmail,
    canChat,
    chatUserId: canChat ? String(c.userId) : null,
    creditCost: credits,
    creditTier: tier,
  };
}

// Public directory
router.get(
  "/",
  optionalAuth,
  asyncHandler(async (req, res) => {
    const {
      q = "",
      expertise = "",
      availability = "",
      maxFee = "",
      minExp = "",
      sort = "featured",
      page = 1,
      limit = 12,
    } = req.query;

    const filter = { status: "active" };
    if (expertise) filter.expertiseField = expertise;
    if (availability) filter.availability = availability;
    if (maxFee) filter.hourlyFeeInr = { $lte: Number(maxFee) };
    if (minExp) filter.experienceYears = { $gte: Number(minExp) };
    if (q) {
      const regex = new RegExp(String(q).trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
      filter.$or = [{ name: regex }, { headline: regex }, { expertiseField: regex }, { skills: regex }, { city: regex }];
    }

    let sortObj = { isFeatured: -1, rating: -1 };
    if (sort === "fee_asc") sortObj = { hourlyFeeInr: 1 };
    if (sort === "fee_desc") sortObj = { hourlyFeeInr: -1 };
    if (sort === "exp_desc") sortObj = { experienceYears: -1 };
    if (sort === "rating") sortObj = { rating: -1, reviewsCount: -1 };

    const p = Math.max(1, Number(page) || 1);
    const lim = Math.min(48, Math.max(1, Number(limit) || 12));

    const [total, rawItems] = await Promise.all([
      Consultant.countDocuments(filter),
      Consultant.find(filter).sort(sortObj).skip((p - 1) * lim).limit(lim).lean(),
    ]);

    const userIds = [...new Set(rawItems.map((c) => c.userId).filter(Boolean).map(String))];
    const verifiedUsers = userIds.length
      ? await User.find({ _id: { $in: userIds }, isEmailVerified: true }).select("_id").lean()
      : [];
    const verifiedSet = new Set(verifiedUsers.map((u) => String(u._id)));

    const items = rawItems.map((c) => sanitizeConsultant(c, false, verifiedSet));
    res.json({
      success: true,
      items,
      pagination: { page: p, limit: lim, total, totalPages: Math.max(1, Math.ceil(total / lim)) },
    });
  })
);

// Consultant's own profile & bookings (for /consultancy-panel)
router.get(
  "/me/dashboard",
  requireAuth,
  requireRole("consultant", "admin"),
  asyncHandler(async (req, res) => {
    let profile = await Consultant.findOne({ userId: req.user._id }).lean();
    if (!profile) {
      profile = await Consultant.findOne({ email: req.user.email }).lean();
    }
    const bookings = profile
      ? await ConsultationBooking.find({ consultantId: profile._id })
          .populate("clientId", "name email phone companyName")
          .sort({ scheduledStart: -1 })
          .lean()
      : [];
    const totalEarnings = bookings
      .filter((b) => b.status !== "refunded")
      .reduce((sum, b) => sum + (b.payoutInr || 0), 0);
    const upcomingCount = bookings.filter((b) => b.status === "confirmed" && new Date(b.scheduledStart) > new Date()).length;

    const now = Date.now();
    const decoratedBookings = bookings.map((b) => {
      const unlockAt = new Date(b.scheduledStart).getTime() - 5 * 60 * 1000;
      const canJoin = now >= unlockAt;
      return { ...b, canJoin, meetingUrl: canJoin ? b.meetingUrl : "" };
    });

    res.json({
      success: true,
      profile,
      bookings: decoratedBookings,
      stats: {
        totalBookings: bookings.length,
        upcomingCount,
        totalEarnings,
        openSlots: profile ? (profile.timeSlots || []).filter((s) => !s.isBooked && new Date(s.startISO) > new Date()).length : 0,
      },
    });
  })
);

// Client's booked consultations (for /client-panel)
router.get(
  "/bookings/mine",
  requireAuth,
  asyncHandler(async (req, res) => {
    const bookings = await ConsultationBooking.find({ clientId: req.user._id })
      .populate("consultantId", "name slug headline expertiseField email phone whatsapp linkedinUrl avatarUrl")
      .sort({ scheduledStart: -1 })
      .lean();

    const now = Date.now();
    const decorated = bookings.map((b) => {
      const unlockAt = new Date(b.scheduledStart).getTime() - 5 * 60 * 1000;
      const canJoin = now >= unlockAt;
      return {
        ...b,
        canJoin,
        unlocksAtISO: new Date(unlockAt).toISOString(),
        meetingUrl: canJoin ? b.meetingUrl : "",
      };
    });

    res.json({ success: true, bookings: decorated });
  })
);

// Consultant updates profile & publishes time slots
router.put(
  "/me/profile",
  requireAuth,
  requireRole("consultant", "admin"),
  asyncHandler(async (req, res) => {
    const profile = await Consultant.findOne({ userId: req.user._id });
    if (!profile) throw new AppError(404, "NOT_FOUND", "Consultant profile not found.");
    const allowed = [
      "headline", "expertiseField", "skills", "experienceYears", "education",
      "certifications", "bio", "hourlyFeeInr", "minHours", "responseTime",
      "consultationModes", "availability", "phone", "whatsapp", "linkedinUrl", "city", "languages",
    ];
    for (const k of allowed) {
      if (req.body[k] !== undefined) profile[k] = req.body[k];
    }
    await profile.save();
    res.json({ success: true, profile });
  })
);

router.post(
  "/me/slots",
  requireAuth,
  requireRole("consultant", "admin"),
  asyncHandler(async (req, res) => {
    const profile = await Consultant.findOne({ userId: req.user._id });
    if (!profile) throw new AppError(404, "NOT_FOUND", "Consultant profile not found.");
    const { date, startTime, endTime, allowedPlatform = "google_meet" } = req.body || {};
    if (!date || !startTime || !endTime) {
      throw new AppError(400, "MISSING_FIELDS", "Date, start time, and end time are required.");
    }
    const startISO = new Date(`${date}T${startTime}:00+05:30`);
    const endISO = new Date(`${date}T${endTime}:00+05:30`);
    if (isNaN(startISO.getTime()) || endISO <= startISO) {
      throw new AppError(400, "INVALID_SLOT", "Please select a valid future time range.");
    }
    profile.timeSlots.push({ date, startTime, endTime, startISO, endISO, allowedPlatform, isBooked: false });
    profile.availability = "Available";
    await profile.save();
    res.status(201).json({ success: true, timeSlots: profile.timeSlots });
  })
);

router.delete(
  "/me/slots/:slotId",
  requireAuth,
  requireRole("consultant", "admin"),
  asyncHandler(async (req, res) => {
    const profile = await Consultant.findOne({ userId: req.user._id });
    if (!profile) throw new AppError(404, "NOT_FOUND", "Consultant profile not found.");
    const slot = profile.timeSlots.id(req.params.slotId);
    if (!slot) throw new AppError(404, "NOT_FOUND", "Slot not found.");
    if (slot.isBooked) throw new AppError(400, "SLOT_BOOKED", "Booked slots cannot be deleted.");
    slot.deleteOne();
    if (!profile.timeSlots.some((s) => !s.isBooked && new Date(s.startISO) > new Date())) {
      profile.availability = "Limited";
    }
    await profile.save();
    res.json({ success: true, timeSlots: profile.timeSlots });
  })
);

// Book & pay for a single consultation session (strict NO_TIME_SLOTS guard)
router.post(
  "/:id/book",
  requireAuth,
  asyncHandler(async (req, res) => {
    const consultant = await Consultant.findById(req.params.id);
    if (!consultant) throw new AppError(404, "NOT_FOUND", "Consultant not found.");

    const futureOpenSlots = (consultant.timeSlots || []).filter(
      (s) => !s.isBooked && new Date(s.startISO) > new Date()
    );
    if (futureOpenSlots.length === 0) {
      throw new AppError(
        400,
        "NO_TIME_SLOTS",
        "No Time Slots Scheduled Yet. This consultant has not published any open consultation slots."
      );
    }

    const { slotId, platform = "google_meet", agenda = "", couponCode = "", razorpayOrderId = "", razorpayPaymentId = "", razorpaySignature = "" } = req.body || {};
    const slot = consultant.timeSlots.id(slotId);
    if (!slot || slot.isBooked) {
      throw new AppError(400, "SLOT_UNAVAILABLE", "Selected time slot is no longer available.");
    }

    const chosenPlatform =
      slot.allowedPlatform === "both"
        ? platform === "zoom"
          ? "zoom"
          : "google_meet"
        : slot.allowedPlatform;

    const commissionSetting = await Setting.findOne({ key: "platform_commission_pct" }).lean();
    const commissionPct = Number(commissionSetting?.value ?? 15);

    const hours = Math.max(consultant.minHours || 1, 1);
    const baseAmountInr = consultant.hourlyFeeInr * hours;
    let discountInr = 0;
    let appliedCoupon = "";

    if (couponCode) {
      const coupon = await Coupon.findOne({ code: String(couponCode).toUpperCase(), isActive: true });
      if (coupon && (!coupon.expiresAt || coupon.expiresAt > new Date()) && coupon.usedCount < coupon.maxUses) {
        discountInr =
          coupon.discountType === "percent"
            ? Math.round((baseAmountInr * coupon.value) / 100)
            : Math.min(baseAmountInr, coupon.value);
        appliedCoupon = coupon.code;
        coupon.usedCount += 1;
        await coupon.save();
      }
    }

    const amountInr = Math.max(0, baseAmountInr - discountInr);
    if (amountInr > 0 && razorpayOrderId) {
      const valid = verifyRazorpaySignature({ orderId: razorpayOrderId, paymentId: razorpayPaymentId, signature: razorpaySignature });
      if (!valid) throw new AppError(400, "INVALID_SIGNATURE", "Payment verification failed.");
    }

    const commissionInr = Math.round((amountInr * commissionPct) / 100);
    const payoutInr = Math.max(0, amountInr - commissionInr);

    const payment = await Payment.create({
      userId: req.user._id,
      purpose: "consultancy_booking",
      referenceId: String(consultant._id),
      description: `1:1 Consultation with ${consultant.name}`,
      baseAmountInr,
      discountInr,
      couponCode: appliedCoupon,
      amountInr,
      commissionPct,
      commissionInr,
      netPayableInr: payoutInr,
      payeeUserId: consultant.userId || null,
      razorpayOrderId: razorpayOrderId || `order_mock_${Date.now()}`,
      razorpayPaymentId: razorpayPaymentId || `pay_mock_${Date.now()}`,
      status: amountInr === 0 ? "free_coupon" : "paid",
      paidAt: new Date(),
    });

    const booking = await ConsultationBooking.create({
      consultantId: consultant._id,
      consultantUserId: consultant.userId || null,
      clientId: req.user._id,
      slotId: slot._id,
      scheduledStart: slot.startISO,
      scheduledEnd: slot.endISO,
      platform: chosenPlatform,
      meetingUrl: generateMeetingCode(chosenPlatform),
      agenda,
      hours,
      amountInr,
      commissionPct,
      commissionInr,
      payoutInr,
      paymentId: payment._id,
      status: "confirmed",
    });

    slot.isBooked = true;
    slot.bookingId = booking._id;
    consultant.sessionsCompleted += 1;
    await consultant.save();

    sendTransactionalEmail({
      to: req.user.email,
      subject: `Booking confirmed: ${consultant.name}`,
      badge: "Booking Confirmed",
      heading: "Your Consultation Is Confirmed",
      intro: `Your 1:1 session with ${consultant.name} is booked. The meeting join link will unlock automatically 5 minutes before start.`,
      details: [
        { label: "Advisor", value: consultant.name },
        { label: "Date", value: slot.date },
        { label: "Time (IST)", value: `${slot.startTime} - ${slot.endTime}` },
        { label: "Amount Paid", value: `₹${amountInr.toLocaleString("en-IN")}` },
        { label: "Platform", value: chosenPlatform === "zoom" ? "Zoom" : "Google Meet" },
      ],
      ctaText: "View My Sessions",
      ctaUrl: "/client-panel",
      category: "payment",
    }).catch(() => {});

    if (consultant.userId) {
      createNotification({
        userId: consultant.userId,
        title: `New consultation booked by ${req.user.name}`,
        body: `${slot.date} · ${slot.startTime}-${slot.endTime} IST (₹${amountInr.toLocaleString("en-IN")})`,
        type: "meeting",
        linkUrl: "/consultancy-panel",
      }).catch(() => {});
    }

    res.status(201).json({
      success: true,
      booking,
      unlockedContacts: {
        email: consultant.email,
        phone: consultant.phone,
        whatsapp: consultant.whatsapp,
        linkedinUrl: consultant.linkedinUrl,
      },
    });
  })
);

// Detail by slug (masks contacts unless viewer has a paid booking)
router.get(
  "/:slug",
  optionalAuth,
  asyncHandler(async (req, res) => {
    const c = await Consultant.findOne({ slug: req.params.slug }).lean();
    if (!c) throw new AppError(404, "NOT_FOUND", "Consultant not found.");

    let isUnlocked = false;
    if (req.user) {
      if (req.user.role === "admin" || String(c.userId) === String(req.user._id)) {
        isUnlocked = true;
      } else {
        const booking = await ConsultationBooking.findOne({
          consultantId: c._id,
          clientId: req.user._id,
          status: { $in: ["confirmed", "completed"] },
        }).lean();
        if (booking) isUnlocked = true;
      }
    }

    const verifiedSet = new Set();
    if (c.userId) {
      const u = await User.findById(c.userId).select("isEmailVerified").lean();
      if (u?.isEmailVerified) verifiedSet.add(String(c.userId));
    }

    res.json({ success: true, consultant: sanitizeConsultant(c, isUnlocked, verifiedSet) });
  })
);

export default router;
