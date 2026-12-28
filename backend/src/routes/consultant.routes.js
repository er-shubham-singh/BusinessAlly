import express from "express";
import { Consultant } from "../models/Consultant.js";
import { ConsultationBooking } from "../models/ConsultationBooking.js";
import { ConsultancyMessage } from "../models/ConsultancyMessage.js";
import { Payment, Payout } from "../models/Payment.js";
import { Coupon, Setting } from "../models/System.js";
import { User } from "../models/User.js";
import { env } from "../config/env.js";
import { requireAuth, optionalAuth, requireRole } from "../middleware/auth.js";
import { asyncHandler, AppError } from "../middleware/errorHandler.js";
import { getCreditCostForTarget, maskEmail, maskPhone, slugify } from "../utils/helpers.js";
import { verifyRazorpaySignature } from "../utils/hmac.js";
import { buildGoogleCalendarUrl, generateConsultationMeeting } from "../utils/meetingGenerator.js";
import { emitToBooking, emitToUser } from "../socket/index.js";
import { createNotification } from "../utils/notifications.js";
import { sendTransactionalEmail } from "../utils/mailer.js";

const router = express.Router();

const JOIN_LEAD_MS = 30 * 60 * 1000; // Unlock & auto-generate 30 min before start
const SESSION_GRACE_MS = 30 * 60 * 1000; // Session ends 30 min past scheduled end

function isSafeHttpUrl(raw) {
  try {
    const u = new URL(String(raw || "").trim());
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
}

function serializeBookingGated(rawBooking, nowMs = Date.now()) {
  if (!rawBooking) return null;
  const b = typeof rawBooking.toObject === "function" ? rawBooking.toObject() : { ...rawBooking };
  const startMs = new Date(b.scheduledStart).getTime();
  const endMs = b.scheduledEnd
    ? new Date(b.scheduledEnd).getTime()
    : startMs + Math.max(1, Number(b.hours || 1)) * 60 * 60 * 1000;
  const opensAtMs = startMs - JOIN_LEAD_MS;
  const closesAtMs = endMs + SESSION_GRACE_MS;

  let meetingStatus = "scheduled";
  let canJoin = false;
  let visibleMeetingUrl = "";
  let visibleNote = b.meetingProviderNote || "";

  if (b.status === "completed" || b.status === "cancelled" || b.status === "refunded" || nowMs > closesAtMs) {
    meetingStatus = "ended";
    canJoin = false;
    visibleMeetingUrl = "";
    visibleNote = "This session has ended. To meet again, please book a new slot and complete payment.";
  } else if (nowMs < opensAtMs) {
    meetingStatus = "scheduled";
    canJoin = false;
    visibleMeetingUrl = "";
    visibleNote =
      "Meeting link auto-generates and unlocks for both sides 30 minutes before the scheduled start time.";
  } else {
    meetingStatus = nowMs >= startMs && nowMs <= endMs ? "live" : "ready";
    canJoin = Boolean(b.meetingUrl);
    visibleMeetingUrl = b.meetingUrl || "";
  }

  return {
    ...b,
    meetingStatus,
    canJoin,
    meetingUrl: visibleMeetingUrl,
    meetingProviderNote: visibleNote,
    slotStartAt: new Date(startMs).toISOString(),
    slotEndAt: new Date(endMs).toISOString(),
    joinOpensAt: new Date(opensAtMs).toISOString(),
    unlocksAtISO: new Date(opensAtMs).toISOString(),
    chatExpiresAt: new Date(closesAtMs).toISOString(),
    chatOpen: meetingStatus !== "ended",
    countdownMs: Math.max(0, opensAtMs - nowMs),
    serverNow: new Date(nowMs).toISOString(),
  };
}

async function computeUnreadMapForBookings(bookingIds, userId) {
  if (!bookingIds.length || !userId) return {};
  const agg = await ConsultancyMessage.aggregate([
    {
      $match: {
        bookingId: { $in: bookingIds },
        senderId: { $ne: userId },
        isRead: false,
      },
    },
    { $group: { _id: "$bookingId", count: { $sum: 1 } } },
  ]);
  const map = {};
  for (const row of agg) map[String(row._id)] = row.count;
  return map;
}

async function resolveBookingChatAccess(bookingId, user) {
  const booking = await ConsultationBooking.findById(bookingId).populate("consultantId");
  if (!booking) throw new AppError(404, "NOT_FOUND", "Booking not found.");
  const consultant = booking.consultantId;
  const isAdmin = user.role === "admin";
  const isClient = String(booking.clientId) === String(user._id);
  const isConsultant = Boolean(consultant?.userId && String(consultant.userId) === String(user._id));
  if (!isAdmin && !isClient && !isConsultant) {
    throw new AppError(403, "FORBIDDEN", "You do not have access to this consultation chat.");
  }
  const gated = serializeBookingGated(booking);
  const isExpired = gated.meetingStatus === "ended";
  const recipientUserId = isConsultant ? booking.clientId : consultant?.userId || null;
  const senderRole = isConsultant ? "consultant" : isClient ? "client" : "admin";
  return { booking, consultant, gated, isExpired, recipientUserId, senderRole };
}

function sanitizeConsultant(c, isUnlocked = false, verifiedSet = new Set()) {
  const now = new Date();
  const openSlots = (c.timeSlots || []).filter((s) => !s.isBooked && new Date(s.startISO) > now);
  const canChat = Boolean(c.userId && verifiedSet.has(String(c.userId)));
  const hasEmail = Boolean(c.email);
  const hasWhatsapp = Boolean(c.whatsapp || c.phone);
  const { credits, tier } = getCreditCostForTarget("consultant", c);

  return {
    ...c,
    // Strictly masked unless paid booking exists (or owner/admin)
    email: isUnlocked ? c.email : maskEmail(c.email),
    phone: isUnlocked ? c.phone : maskPhone(c.phone),
    whatsapp: isUnlocked ? c.whatsapp : maskPhone(c.whatsapp),
    linkedinUrl: isUnlocked ? c.linkedinUrl : "",
    meetingBaseUrl: isUnlocked ? c.meetingBaseUrl : "",
    isContactUnlocked: isUnlocked,
    hasOpenSlots: openSlots.length > 0,
    openSlotsCount: openSlots.length,
    timeSlots: (c.timeSlots || []).filter((s) => new Date(s.startISO) > now),
    hasEmail,
    hasWhatsapp,
    canChat,
    chatUserId: canChat ? String(c.userId) : null,
    creditCost: credits,
    creditTier: tier,
  };
}

async function resolveConsultantForUser(user) {
  let profile = await Consultant.findOne({ userId: user._id });
  if (!profile && user.email) {
    profile = await Consultant.findOne({ email: String(user.email).toLowerCase() });
    if (profile && !profile.userId) {
      profile.userId = user._id;
      await profile.save();
    }
  }
  return profile;
}

async function evaluateCouponDoc(rawCode, baseAmountInr) {
  const code = String(rawCode || "").toUpperCase().trim();
  if (!code) return { coupon: null, discountInr: 0, finalAmountInr: baseAmountInr, appliedCode: "" };
  const coupon = await Coupon.findOne({ code, isActive: true });
  if (!coupon) throw new AppError(404, "INVALID_COUPON", "Coupon code not found or inactive.");
  if (coupon.expiresAt && coupon.expiresAt < new Date()) {
    throw new AppError(400, "EXPIRED_COUPON", "This coupon has expired.");
  }
  if (coupon.usedCount >= coupon.maxUses) {
    throw new AppError(400, "COUPON_EXHAUSTED", "Coupon usage limit reached.");
  }
  if (coupon.appliesTo !== "all" && coupon.appliesTo !== "consultancy_booking") {
    throw new AppError(400, "COUPON_SCOPE", "This coupon does not apply to consultancy bookings.");
  }
  const base = Math.max(0, Number(baseAmountInr) || 0);
  if (coupon.minAmountInr > 0 && base < coupon.minAmountInr) {
    throw new AppError(
      400,
      "COUPON_MIN_AMOUNT",
      `Minimum order of ₹${coupon.minAmountInr.toLocaleString("en-IN")} required for ${coupon.code}.`
    );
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

/**
 * Shared finalizer (matches investorBuddy):
 * - If scheduled > 5 min away: builds Google Calendar URL & leaves meetingUrl blank so cron generates real link at T - 5 min
 * - If within 5 min: immediately generates shared Google Meet / Zoom / Jitsi URL + calendar link & notifies BOTH sides
 * - Emails & notifies BOTH client AND consultant immediately upon payment confirmation
 */
async function finalizeBookingAndNotify({ consultant, booking, slot, clientUser }) {
  const nowMs = Date.now();
  const startMs = new Date(booking.scheduledStart).getTime();
  const platLabel = booking.platform === "zoom" ? "Zoom" : "Google Meet";
  const slotText = `${slot.date} (${slot.startTime} – ${slot.endTime} IST)`;
  const clientName = clientUser?.name || "Client";
  const clientEmail = clientUser?.email || "";
  const shouldGenerateNow = nowMs >= startMs - JOIN_LEAD_MS;

  if (shouldGenerateNow) {
    const generated = await generateConsultationMeeting({
      platform: booking.platform,
      consultantName: consultant.name,
      consultantEmail: consultant.email,
      clientName,
      clientEmail,
      startDate: booking.scheduledStart,
      endDate: booking.scheduledEnd,
      bookingId: String(booking._id),
    });
    booking.meetingUrl = generated.meetingUrl;
    booking.calendarUrl = generated.calendarUrl;
    booking.meetingProviderNote = generated.meetingProviderNote;
    booking.linkGeneratedAt = new Date();
    booking.reminder30mSent = true;
    await booking.save();

    const readyPayload = {
      bookingId: String(booking._id),
      consultantName: consultant.name,
      clientName,
      platform: booking.platform,
      meetingUrl: booking.meetingUrl,
      calendarUrl: booking.calendarUrl,
      scheduledStart: booking.scheduledStart,
      minutesUntil: Math.max(0, Math.ceil((startMs - nowMs) / 60000)),
    };
    emitToUser(booking.clientId, "meeting:reminder", readyPayload);
    if (consultant.userId) emitToUser(consultant.userId, "meeting:reminder", readyPayload);
  } else {
    booking.meetingUrl = "";
    booking.calendarUrl = buildGoogleCalendarUrl({
      title: `Consultation: ${consultant.name} × ${clientName}`,
      details: [
        `PairWork ${platLabel} Consultation`,
        `Advisor: ${consultant.name}`,
        `Client: ${clientName}`,
        `Your shared ${platLabel} link auto-generates and unlocks for both sides 30 minutes before start.`,
        booking.agenda ? `Agenda: ${booking.agenda}` : "",
      ]
        .filter(Boolean)
        .join("\n"),
      startDate: booking.scheduledStart,
      endDate: booking.scheduledEnd,
      attendeeEmails: [consultant.email, clientEmail].filter(Boolean),
      locationUrl: "",
    });
    booking.meetingProviderNote =
      "Meeting link will auto-generate and unlock for both sides 30 minutes before the scheduled start time.";
    await booking.save();
  }

  const gated = serializeBookingGated(booking);
  const linkInfo = shouldGenerateNow
    ? `Your shared ${platLabel} link is ready now: ${booking.meetingUrl}`
    : `Your shared ${platLabel} link will auto-generate and unlock for both sides 30 minutes before the session starts. You will also receive reminders at 30 minutes and 5 minutes before start.`;

  // 1) Client email + in-app notification
  if (clientEmail) {
    sendTransactionalEmail({
      to: clientEmail,
      subject: shouldGenerateNow
        ? `${platLabel} Ready: Session with ${consultant.name}`
        : `Booking Confirmed (${platLabel}): ${consultant.name}`,
      badge: shouldGenerateNow ? "Meeting Link Ready" : "Booking Confirmed",
      heading: shouldGenerateNow ? "Your Consultation Link Is Live" : "Your Consultation Is Confirmed",
      intro: `Your 1:1 session with ${consultant.name} is confirmed. ${linkInfo}`,
      details: [
        { label: "Advisor", value: consultant.name },
        { label: "Date", value: slot.date },
        { label: "Time (IST)", value: `${slot.startTime} – ${slot.endTime}` },
        { label: "Amount Paid", value: `₹${booking.amountInr.toLocaleString("en-IN")}` },
        { label: "Platform", value: platLabel },
        ...(shouldGenerateNow ? [{ label: "Meeting Link", value: booking.meetingUrl }] : []),
        ...(booking.calendarUrl ? [{ label: "Calendar Invite", value: booking.calendarUrl }] : []),
      ],
      ctaText: shouldGenerateNow ? `Join ${platLabel}` : "View Booking",
      ctaUrl: shouldGenerateNow ? booking.meetingUrl : "/client-panel",
      category: "meeting",
    }).catch(() => {});
  }

  createNotification({
    userId: booking.clientId,
    title: shouldGenerateNow
      ? `${platLabel} Ready: ${consultant.name}`
      : `Booked (${platLabel}): ${consultant.name}`,
    message: shouldGenerateNow
      ? `Your session for ${slotText} is ready! Open your booking to join.`
      : `Confirmed for ${slotText}. Meeting link unlocks 30 min before start.`,
    body: shouldGenerateNow
      ? `Your session for ${slotText} is ready! Open your booking to join.`
      : `Confirmed for ${slotText}. Meeting link unlocks 30 min before start.`,
    type: "meeting",
    linkUrl: "/client-panel",
    meta: { bookingId: String(booking._id) },
  }).catch(() => {});

  // 2) Consultant email + in-app notification
  if (consultant.email) {
    sendTransactionalEmail({
      to: consultant.email,
      subject: shouldGenerateNow
        ? `${platLabel} Ready: Client ${clientName}`
        : `New Paid Booking (${platLabel}) from ${clientName}`,
      badge: "New Paid Booking",
      heading: `Session Confirmed with ${clientName}`,
      intro: `${clientName} booked and paid for ${slotText}. ${linkInfo}`,
      details: [
        { label: "Client", value: clientName },
        { label: "Date", value: slot.date },
        { label: "Time (IST)", value: `${slot.startTime} – ${slot.endTime}` },
        { label: "Your Net Payout", value: `₹${booking.payoutInr.toLocaleString("en-IN")}` },
        { label: "Platform", value: platLabel },
        ...(booking.agenda ? [{ label: "Agenda", value: booking.agenda }] : []),
        ...(shouldGenerateNow ? [{ label: "Meeting Link", value: booking.meetingUrl }] : []),
        ...(booking.calendarUrl ? [{ label: "Calendar Invite", value: booking.calendarUrl }] : []),
      ],
      ctaText: shouldGenerateNow ? `Join ${platLabel}` : "Open Consultant Panel",
      ctaUrl: shouldGenerateNow ? booking.meetingUrl : "/consultancy-panel",
      category: "meeting",
    }).catch(() => {});
  }

  if (consultant.userId) {
    createNotification({
      userId: consultant.userId,
      title: `New paid booking from ${clientName}`,
      body: shouldGenerateNow
        ? `${slotText} (₹${booking.amountInr.toLocaleString("en-IN")}) — meeting link is ready!`
        : `${slotText} (₹${booking.amountInr.toLocaleString("en-IN")}) — link unlocks 30 min before start.`,
      type: "meeting",
      linkUrl: "/consultancy-panel",
      meta: { bookingId: String(booking._id) },
    }).catch(() => {});
  }

  return gated;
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

    let unlockedSet = new Set();
    if (req.user) {
      if (req.user.role === "admin") {
        unlockedSet = new Set(rawItems.map((c) => String(c._id)));
      } else {
        const nowMs = Date.now();
        const bookings = await ConsultationBooking.find({
          clientId: req.user._id,
          status: "confirmed",
        }).lean();
        unlockedSet = new Set(
          bookings
            .map((b) => serializeBookingGated(b, nowMs))
            .filter((b) => b && b.meetingStatus !== "ended")
            .map((b) => String(b.consultantId))
        );
      }
    }

    const items = rawItems.map((c) => {
      const isOwner = Boolean(req.user && c.userId && String(c.userId) === String(req.user._id));
      const isUnlocked = isOwner || unlockedSet.has(String(c._id));
      return sanitizeConsultant(c, isUnlocked, verifiedSet);
    });
    res.json({
      success: true,
      items,
      pagination: { page: p, limit: lim, total, totalPages: Math.max(1, Math.ceil(total / lim)) },
    });
  })
);

function getCurrentWeekLabel() {
  const now = new Date();
  const day = now.getDay();
  const diffToMon = (day === 0 ? -6 : 1) - day;
  const mon = new Date(now);
  mon.setDate(now.getDate() + diffToMon);
  const sun = new Date(mon);
  sun.setDate(mon.getDate() + 6);
  const fmt = (d) => d.toLocaleDateString("en-IN", { day: "2-digit", month: "short" });
  return `Week of ${fmt(mon)} – ${fmt(sun)} ${sun.getFullYear()}`;
}

// Consultant's own profile, bookings, escrow wallet, payouts & 14-day analytics (investorBuddy parity)
router.get(
  "/me/dashboard",
  requireAuth,
  requireRole("consultant", "admin"),
  asyncHandler(async (req, res) => {
    const userDoc = await User.findById(req.user._id).select("name email phone payoutDetails").lean();
    const profileDoc = await resolveConsultantForUser(req.user);
    const profile = profileDoc ? profileDoc.toObject() : null;
    const [bookings, payouts, commissionSetting] = await Promise.all([
      profile
        ? ConsultationBooking.find({ consultantId: profile._id })
            .populate("clientId", "name email phone companyName")
            .sort({ scheduledStart: -1 })
            .lean()
        : Promise.resolve([]),
      Payout.find({ recipientUserId: req.user._id, recipientRole: "consultant" }).sort({ createdAt: -1 }).lean(),
      Setting.findOne({ key: "platform_commission_pct" }).lean(),
    ]);

    const commissionPct = Number(commissionSetting?.value ?? 20);
    const validBookings = bookings.filter((b) => b.status !== "refunded" && b.status !== "cancelled");
    const grossEarnedInr = validBookings.reduce((sum, b) => sum + Number(b.amountInr || 0), 0);
    const platformFeeInr = validBookings.reduce((sum, b) => sum + Number(b.commissionInr || 0), 0);
    const netEarnedInr = validBookings.reduce((sum, b) => sum + Number(b.payoutInr || 0), 0);
    const totalHours = validBookings.reduce((sum, b) => sum + Number(b.hours || 1), 0);
    const subscriberSet = new Set(validBookings.map((b) => String(b.clientId?._id || b.clientId)).filter(Boolean));

    let paidOutInr = 0;
    let pendingInr = 0;
    for (const p of payouts) {
      if (p.status === "paid") paidOutInr += Number(p.netAmountInr || 0);
      else if (p.status === "pending" || p.status === "processing") pendingInr += Number(p.netAmountInr || 0);
    }
    const availableBalanceInr = Math.max(0, netEarnedInr - paidOutInr - pendingInr);

    // 14-day chart series
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const start = new Date(today.getTime() - 13 * 24 * 60 * 60 * 1000);
    const dayMap = new Map();
    for (let i = 0; i < 14; i += 1) {
      const d = new Date(start.getTime() + i * 24 * 60 * 60 * 1000);
      const key = d.toISOString().slice(0, 10);
      dayMap.set(key, {
        label: d.toLocaleDateString("en-IN", { day: "2-digit", month: "short" }),
        gross: 0,
        net: 0,
        bookings: 0,
      });
    }
    for (const b of validBookings) {
      const key = new Date(b.createdAt).toISOString().slice(0, 10);
      const entry = dayMap.get(key);
      if (entry) {
        entry.gross += Number(b.amountInr || 0);
        entry.net += Number(b.payoutInr || 0);
        entry.bookings += 1;
      }
    }

    const upcomingCount = bookings.filter(
      (b) => b.status === "confirmed" && new Date(b.scheduledEnd || b.scheduledStart).getTime() + SESSION_GRACE_MS > Date.now()
    ).length;

    const nowMs = Date.now();
    const unreadMap = await computeUnreadMapForBookings(bookings.map((b) => b._id), req.user._id);
    const decoratedBookings = bookings.map((b) => ({
      ...serializeBookingGated(b, nowMs),
      unreadCount: unreadMap[String(b._id)] || 0,
    }));
    const bookingMap = new Map(decoratedBookings.map((b) => [String(b._id), b]));

    if (profile && Array.isArray(profile.timeSlots)) {
      profile.timeSlots = profile.timeSlots.map((s) => {
        const linked = s.bookingId ? bookingMap.get(String(s.bookingId)) : null;
        return {
          ...s,
          bookedByName: linked?.clientId?.name || "",
          meetingPlatform: linked?.platform || s.allowedPlatform,
          meetingStatus: linked?.meetingStatus || (s.isBooked ? "scheduled" : "open"),
          canJoin: Boolean(linked?.canJoin),
          meetingUrl: linked?.meetingUrl || "",
          calendarUrl: linked?.calendarUrl || "",
          scheduledStart: linked?.scheduledStart || s.startISO,
        };
      });
    }

    res.json({
      success: true,
      profile,
      bookings: decoratedBookings,
      payoutDetails: userDoc?.payoutDetails || {},
      payouts,
      currentWeekLabel: getCurrentWeekLabel(),
      wallet: {
        commissionPct,
        grossEarnedInr,
        platformFeeInr,
        netEarnedInr,
        paidOutInr,
        pendingInr,
        availableBalanceInr,
        totalHours,
        totalSubscribers: subscriberSet.size,
        totalBookings: validBookings.length,
      },
      chartSeries: Array.from(dayMap.values()),
      stats: {
        totalBookings: bookings.length,
        upcomingCount,
        totalEarnings: netEarnedInr,
        openSlots: profile
          ? (profile.timeSlots || []).filter((s) => !s.isBooked && new Date(s.startISO) > new Date()).length
          : 0,
      },
    });
  })
);

// Save consultant's UPI / Bank payout details (required before withdrawal request)
router.put(
  "/me/payout-details",
  requireAuth,
  requireRole("consultant", "admin"),
  asyncHandler(async (req, res) => {
    const b = req.body || {};
    const payoutDetails = {
      upiId: String(b.upiId || "").trim(),
      accountHolder: String(b.accountHolder || "").trim(),
      accountNumber: String(b.accountNumber || "").trim(),
      ifscCode: String(b.ifscCode || "").trim().toUpperCase(),
      bankName: String(b.bankName || "").trim(),
    };
    if (!payoutDetails.upiId && (!payoutDetails.accountNumber || !payoutDetails.ifscCode)) {
      throw new AppError(400, "MISSING_PAYOUT_DETAILS", "Provide either a UPI ID or Bank Account Number + IFSC Code.");
    }
    await User.findByIdAndUpdate(req.user._id, { $set: { payoutDetails } });
    res.json({ success: true, payoutDetails, message: "Bank / UPI details saved for weekly payouts!" });
  })
);

// Consultant on-demand weekly withdrawal request (escrow -> Admin approval -> UTR settlement)
router.post(
  "/me/withdrawals",
  requireAuth,
  requireRole("consultant", "admin"),
  asyncHandler(async (req, res) => {
    const userDoc = await User.findById(req.user._id).select("name email payoutDetails").lean();
    const pd = userDoc?.payoutDetails || {};
    if (!pd.upiId && (!pd.accountNumber || !pd.ifscCode)) {
      throw new AppError(400, "MISSING_PAYOUT_DETAILS", "Please save your UPI ID or Bank Account details first.");
    }

    const profile = await resolveConsultantForUser(req.user);
    const [bookings, payouts] = await Promise.all([
      profile
        ? ConsultationBooking.find({ consultantId: profile._id, status: { $in: ["confirmed", "completed"] } }).lean()
        : Promise.resolve([]),
      Payout.find({ recipientUserId: req.user._id, recipientRole: "consultant" }).lean(),
    ]);

    const netEarnedInr = bookings.reduce((s, b) => s + Number(b.payoutInr || 0), 0);
    const grossEarnedInr = bookings.reduce((s, b) => s + Number(b.amountInr || 0), 0);
    const commissionInr = bookings.reduce((s, b) => s + Number(b.commissionInr || 0), 0);
    let paidOutInr = 0;
    let pendingInr = 0;
    for (const p of payouts) {
      if (p.status === "paid") paidOutInr += Number(p.netAmountInr || 0);
      else if (p.status === "pending" || p.status === "processing") pendingInr += Number(p.netAmountInr || 0);
    }
    const availableBalanceInr = Math.max(0, netEarnedInr - paidOutInr - pendingInr);

    const requested = Math.round(Number(req.body?.amountInr || availableBalanceInr));
    if (!Number.isFinite(requested) || requested < 100) {
      throw new AppError(400, "MIN_WITHDRAWAL", "Minimum withdrawal request is ₹100.");
    }
    if (requested > availableBalanceInr) {
      throw new AppError(
        400,
        "INSUFFICIENT_BALANCE",
        `Insufficient available balance (₹${availableBalanceInr.toLocaleString("en-IN")} available).`
      );
    }

    const ratio = netEarnedInr > 0 ? requested / netEarnedInr : 1;
    const payout = await Payout.create({
      recipientUserId: req.user._id,
      recipientRole: "consultant",
      grossAmountInr: Math.round(grossEarnedInr * ratio),
      commissionInr: Math.round(commissionInr * ratio),
      netAmountInr: requested,
      weekLabel: getCurrentWeekLabel(),
      status: "pending",
      referenceNote: String(req.body?.notes || "Weekly withdrawal request").trim().slice(0, 400),
    });

    createNotification({
      userId: req.user._id,
      title: `Withdrawal requested: ₹${requested.toLocaleString("en-IN")}`,
      body: `Your payout request for ${payout.weekLabel} was submitted to Admin.`,
      type: "payment",
      linkUrl: "/consultancy-panel",
    }).catch(() => {});

    const admins = await User.find({ role: "admin" }).select("_id email").lean();
    for (const adm of admins) {
      createNotification({
        userId: adm._id,
        title: `Consultant withdrawal request: ₹${requested.toLocaleString("en-IN")}`,
        body: `${req.user.name} requested a weekly payout (${pd.upiId || pd.bankName || "Bank"}).`,
        type: "payment",
        linkUrl: "/admin/payouts",
      }).catch(() => {});
      if (adm.email) {
        sendTransactionalEmail({
          to: adm.email,
          subject: `Payout Request: ₹${requested.toLocaleString("en-IN")} from ${req.user.name}`,
          badge: "Withdrawal Request",
          heading: "Consultant Weekly Payout Request",
          intro: `${req.user.name} (${req.user.email}) requested a withdrawal from their escrow balance.`,
          details: [
            { label: "Amount", value: `₹${requested.toLocaleString("en-IN")}` },
            { label: "Cycle", value: payout.weekLabel },
            { label: "Method", value: pd.upiId ? `UPI: ${pd.upiId}` : `${pd.bankName} · ${pd.accountNumber} (${pd.ifscCode})` },
            { label: "Note", value: payout.referenceNote || "—" },
          ],
          ctaText: "Review Payouts",
          ctaUrl: "/admin/payouts",
          category: "payment",
        }).catch(() => {});
      }
    }

    res.status(201).json({
      success: true,
      payout,
      message: `Weekly withdrawal request of ₹${requested.toLocaleString("en-IN")} submitted to Admin!`,
    });
  })
);

// Client's booked consultations (accessible to any logged-in user who booked a consultant)
router.get(
  "/bookings/mine",
  requireAuth,
  asyncHandler(async (req, res) => {
    const bookings = await ConsultationBooking.find({ clientId: req.user._id })
      .populate("consultantId", "name slug headline expertiseField email phone whatsapp linkedinUrl avatarUrl")
      .sort({ scheduledStart: -1 })
      .lean();

    const nowMs = Date.now();
    const unreadMap = await computeUnreadMapForBookings(bookings.map((b) => b._id), req.user._id);
    const decorated = bookings.map((b) => ({
      ...serializeBookingGated(b, nowMs),
      unreadCount: unreadMap[String(b._id)] || 0,
    }));
    res.json({ success: true, bookings: decorated });
  })
);

// Global unread consultation chat message count (for nav badges across all pages)
router.get(
  "/bookings/unread-count",
  requireAuth,
  asyncHandler(async (req, res) => {
    const myConsultant = await Consultant.findOne({ userId: req.user._id }).select("_id").lean();
    const matchOr = [{ clientId: req.user._id }];
    if (myConsultant) matchOr.push({ consultantId: myConsultant._id });
    const myBookings = await ConsultationBooking.find({ $or: matchOr }).select("_id").lean();
    const byBooking = await computeUnreadMapForBookings(
      myBookings.map((b) => b._id),
      req.user._id
    );
    const total = Object.values(byBooking).reduce((sum, n) => sum + Number(n || 0), 0);
    res.json({ success: true, total, byBooking });
  })
);

// List messages for a booked consultation & mark incoming as read
router.get(
  "/bookings/:bookingId/messages",
  requireAuth,
  asyncHandler(async (req, res) => {
    const access = await resolveBookingChatAccess(req.params.bookingId, req.user);
    const messages = await ConsultancyMessage.find({ bookingId: access.booking._id })
      .sort({ createdAt: 1 })
      .limit(400)
      .lean();

    const readResult = await ConsultancyMessage.updateMany(
      { bookingId: access.booking._id, senderId: { $ne: req.user._id }, isRead: false },
      { $set: { isRead: true } }
    );
    if (readResult.modifiedCount > 0) {
      emitToBooking(access.booking._id, "consultancy:read", {
        bookingId: String(access.booking._id),
        readerId: String(req.user._id),
      });
    }

    const clientUser = await User.findById(access.booking.clientId).select("name email").lean();
    res.json({
      success: true,
      myRole: access.senderRole,
      messages,
      booking: {
        _id: access.gated._id,
        clientName: clientUser?.name || "Client",
        consultantName: access.consultant?.name || "Consultant",
        scheduledStart: access.gated.scheduledStart,
        scheduledEnd: access.gated.scheduledEnd,
        platform: access.gated.platform,
        meetingStatus: access.gated.meetingStatus,
        meetingUrl: access.gated.meetingUrl,
        canJoin: access.gated.canJoin,
        chatExpiresAt: access.gated.chatExpiresAt,
        chatOpen: !access.isExpired,
        isExpired: access.isExpired,
        serverNow: access.gated.serverNow,
      },
    });
  })
);

// Send a real-time message in a booked consultation (strictly expires 30 min after meeting ends)
router.post(
  "/bookings/:bookingId/messages",
  requireAuth,
  asyncHandler(async (req, res) => {
    const text = String(req.body?.text || "").trim();
    if (!text) throw new AppError(400, "EMPTY_MESSAGE", "Please type a message.");
    if (text.length > 2000) throw new AppError(400, "TOO_LONG", "Message must be under 2,000 characters.");

    const access = await resolveBookingChatAccess(req.params.bookingId, req.user);
    if (access.isExpired) {
      throw new AppError(
        403,
        "CHAT_EXPIRED",
        "This consultation chat expired 30 minutes after the session ended. Book a new session to chat again."
      );
    }

    const msg = await ConsultancyMessage.create({
      bookingId: access.booking._id,
      consultantId: access.consultant._id,
      senderId: req.user._id,
      senderName: req.user.name || (access.senderRole === "consultant" ? access.consultant?.name : "Client"),
      senderRole: access.senderRole,
      text,
      isRead: false,
    });

    const payload = {
      ...msg.toObject(),
      recipientUserId: access.recipientUserId ? String(access.recipientUserId) : null,
      clientName: access.senderRole === "client" ? msg.senderName : undefined,
      consultantName: access.consultant?.name || "Consultant",
    };

    // Instant Socket.IO broadcast to open chat window AND recipient's global user room (cross-page!)
    emitToBooking(access.booking._id, "consultancy:message", payload);
    if (access.recipientUserId && String(access.recipientUserId) !== String(req.user._id)) {
      const deepLink =
        access.senderRole === "consultant"
          ? `/client-panel?chat=${access.booking._id}`
          : `/consultancy-panel?tab=chat&booking=${access.booking._id}`;
      emitToUser(access.recipientUserId, "consultancy:message", { ...payload, linkUrl: deepLink });
      createNotification({
        userId: access.recipientUserId,
        title: `New message from ${msg.senderName}`,
        body: text.slice(0, 140),
        type: "chat",
        linkUrl: deepLink,
        meta: {
          bookingId: String(access.booking._id),
          senderRole: access.senderRole,
          tag: `pw-chat-${access.booking._id}`,
        },
      }).catch(() => {});

      // Cap email notifications at MAX 2 per recipient per booking (15-min cooldown) to save Zoho email credits.
      // Real-time Socket.IO popup, unread count badge, in-app bell & OS/mobile push still fire on EVERY message.
      const isRecipientClient = String(access.recipientUserId) === String(access.booking.clientId);
      const countField = isRecipientClient ? "chatEmailSentClient" : "chatEmailSentConsultant";
      const timeField = isRecipientClient ? "chatLastEmailClientAt" : "chatLastEmailConsultantAt";
      const sentCount = Number(access.booking[countField] || 0);
      const lastSentAt = access.booking[timeField] ? new Date(access.booking[timeField]).getTime() : 0;
      const cooldownPassed = Date.now() - lastSentAt >= 15 * 60 * 1000;

      if (sentCount < 2 && (sentCount === 0 || cooldownPassed)) {
        const receiver = await User.findById(access.recipientUserId).select("name email").lean();
        if (receiver?.email) {
          access.booking[countField] = sentCount + 1;
          access.booking[timeField] = new Date();
          await access.booking.save();
          sendTransactionalEmail({
            to: receiver.email,
            subject: `New Consultation Message from ${msg.senderName} — PairWork`,
            badge: "Session Chat",
            heading: `${msg.senderName} sent you a message`,
            intro: text.slice(0, 500),
            ctaText: "Reply in Session Chat",
            ctaUrl: deepLink,
            footnote:
              sentCount + 1 >= 2
                ? "To avoid inbox spam, future messages in this session will notify you in real time inside PairWork & push notifications."
                : "Reply inside PairWork Session Chat for instant real-time messaging.",
            category: "chat",
          }).catch(() => {});
        }
      }
    }

    res.status(201).json({ success: true, message: msg });
  })
);

// Consultant/Admin updates or regenerates meeting URL for a booked session (investorBuddy parity)
router.patch(
  "/bookings/:bookingId/meeting",
  requireAuth,
  asyncHandler(async (req, res) => {
    const booking = await ConsultationBooking.findById(req.params.bookingId).populate("consultantId");
    if (!booking) throw new AppError(404, "NOT_FOUND", "Booking not found.");

    const consultant = booking.consultantId;
    const isAdmin = req.user.role === "admin";
    const isOwner = Boolean(consultant?.userId && String(consultant.userId) === String(req.user._id));
    if (!isAdmin && !isOwner) {
      throw new AppError(403, "FORBIDDEN", "Only the assigned consultant or admin can update the meeting link.");
    }

    const gatedBefore = serializeBookingGated(booking);
    if (gatedBefore.meetingStatus === "ended") {
      throw new AppError(400, "SESSION_ENDED", "This session has ended. A new booking is required.");
    }

    const clientUser = await User.findById(booking.clientId).select("name email").lean();
    const platform = req.body?.platform === "zoom" ? "zoom" : req.body?.platform === "google_meet" ? "google_meet" : booking.platform;
    booking.platform = platform;

    if (req.body?.regenerate) {
      const gen = await generateConsultationMeeting({
        platform,
        consultantName: consultant?.name || "Consultant",
        consultantEmail: consultant?.email || "",
        clientName: clientUser?.name || "Client",
        clientEmail: clientUser?.email || "",
        startDate: booking.scheduledStart,
        endDate: booking.scheduledEnd,
        bookingId: `${booking._id}-${Date.now()}`,
      });
      booking.meetingUrl = gen.meetingUrl;
      booking.calendarUrl = gen.calendarUrl;
      booking.meetingProviderNote = gen.meetingProviderNote;
    } else {
      let rawUrl = String(req.body?.meetingUrl || "").trim();
      if (!rawUrl) throw new AppError(400, "INVALID_URL", "Please paste a valid Google Meet or Zoom URL.");
      if (!/^https?:\/\//i.test(rawUrl)) rawUrl = `https://${rawUrl}`;
      if (!isSafeHttpUrl(rawUrl)) throw new AppError(400, "INVALID_URL", "Meeting link must be a valid http/https URL.");
      booking.meetingUrl = rawUrl;
      booking.calendarUrl = buildGoogleCalendarUrl({
        title: `Consultation: ${consultant?.name || "Consultant"} × ${clientUser?.name || "Client"}`,
        details: `Updated ${platform === "zoom" ? "Zoom" : "Google Meet"} Link: ${rawUrl}`,
        startDate: booking.scheduledStart,
        endDate: booking.scheduledEnd,
        attendeeEmails: [consultant?.email, clientUser?.email].filter(Boolean),
        locationUrl: rawUrl,
      });
      booking.meetingProviderNote = "Custom meeting link provided by the consultant.";
    }
    booking.linkGeneratedAt = new Date();
    await booking.save();

    const gatedAfter = serializeBookingGated(booking);
    const platLabel = platform === "zoom" ? "Zoom" : "Google Meet";
    emitToUser(booking.clientId, "meeting:reminder", {
      bookingId: String(booking._id),
      consultantName: consultant?.name || "Consultant",
      clientName: clientUser?.name || "Client",
      platform,
      meetingUrl: gatedAfter.meetingUrl,
      calendarUrl: gatedAfter.calendarUrl,
      scheduledStart: booking.scheduledStart,
      minutesUntil: Math.max(0, Math.ceil((new Date(booking.scheduledStart).getTime() - Date.now()) / 60000)),
    });
    createNotification({
      userId: booking.clientId,
      title: `${platLabel} link updated by ${consultant?.name || "your advisor"}`,
      body:
        gatedAfter.meetingStatus === "scheduled"
          ? "The link will unlock automatically 30 minutes before your session."
          : "Your updated meeting link is ready now.",
      type: "meeting",
      linkUrl: "/client-panel",
      meta: { bookingId: String(booking._id) },
    }).catch(() => {});

    res.json({ success: true, booking: gatedAfter, message: "Meeting link updated and synced!" });
  })
);

// Consultant updates or creates full profile (supports Save Draft or Submit for Admin Approval)
router.put(
  "/me/profile",
  requireAuth,
  requireRole("consultant", "admin"),
  asyncHandler(async (req, res) => {
    const submitForApproval = Boolean(req.body?.submitForApproval);
    let profile = await resolveConsultantForUser(req.user);

    const allowed = [
      "name", "headline", "expertiseField", "currentRole", "company", "skills", "industriesServed",
      "experienceYears", "education", "educationHistory", "workExperience",
      "certifications", "bio", "highlights", "websiteUrl", "portfolioUrl", "timezone",
      "hourlyFeeInr", "minHours", "responseTime", "consultationModes",
      "availability", "email", "phone", "whatsapp", "linkedinUrl", "meetingBaseUrl",
      "avatarUrl", "city", "languages",
    ];

    if (!profile) {
      const baseName = String(req.body?.name || req.user.name || "Consultant").trim();
      const baseSlug = slugify(`${baseName}-${Date.now().toString().slice(-4)}`);
      profile = new Consultant({
        userId: req.user._id,
        name: baseName,
        slug: baseSlug,
        expertiseField: String(req.body?.expertiseField || "Business Strategy").trim(),
        hourlyFeeInr: Math.max(100, Number(req.body?.hourlyFeeInr || 1000)),
        email: String(req.body?.email || req.user.email || "").toLowerCase().trim(),
        status: req.user.role === "admin" ? "active" : "draft",
      });
    }

    for (const k of allowed) {
      if (req.body[k] !== undefined) profile[k] = req.body[k];
    }

    if (submitForApproval) {
      if (!String(profile.name || "").trim()) throw new AppError(400, "MISSING_NAME", "Full name is required.");
      if (!String(profile.headline || "").trim()) throw new AppError(400, "MISSING_HEADLINE", "Headline is required before submitting.");
      if (!String(profile.expertiseField || "").trim()) throw new AppError(400, "MISSING_FIELD", "Primary expertise field is required.");
      if (!Number.isFinite(Number(profile.hourlyFeeInr)) || Number(profile.hourlyFeeInr) < 100) {
        throw new AppError(400, "INVALID_FEE", "Hourly fee must be at least ₹100.");
      }
      if (!profile.email && !profile.phone && !profile.whatsapp) {
        throw new AppError(400, "MISSING_CONTACT", "Provide at least one contact method (email, phone, or WhatsApp).");
      }

      if (req.user.role === "admin") {
        profile.status = "active";
        profile.isVerified = true;
        profile.approvedAt = new Date();
      } else {
        profile.status = "pending";
        profile.submittedForApprovalAt = new Date();
        profile.rejectionReason = "";
      }
    }

    await profile.save();

    if (submitForApproval && req.user.role !== "admin") {
      // Notify & email all admins to review
      const admins = await User.find({ role: "admin" }).select("_id email").lean();
      for (const adm of admins) {
        createNotification({
          userId: adm._id,
          title: `Consultant approval pending: ${profile.name}`,
          body: `${profile.expertiseField} · ₹${Number(profile.hourlyFeeInr).toLocaleString("en-IN")}/hr submitted for review.`,
          type: "approval",
          linkUrl: "/admin/consultants",
        }).catch(() => {});
        if (adm.email) {
          sendTransactionalEmail({
            to: adm.email,
            subject: `Approval Needed: Consultant Profile — ${profile.name}`,
            badge: "Consultant Approval",
            heading: "New Consultant Profile Submitted",
            intro: `${profile.name} (${profile.email || req.user.email}) submitted their full profile for admin review.`,
            details: [
              { label: "Name", value: profile.name },
              { label: "Expertise", value: profile.expertiseField },
              { label: "Hourly Fee", value: `₹${Number(profile.hourlyFeeInr).toLocaleString("en-IN")}/hr` },
              { label: "Experience", value: `${profile.experienceYears || 0} yrs` },
            ],
            ctaText: "Review & Approve",
            ctaUrl: "/admin/consultants",
            category: "approval",
            respectUnsubscribe: false,
          }).catch(() => {});
        }
      }

      // Confirmation to consultant
      createNotification({
        userId: req.user._id,
        title: "Profile submitted for Admin approval",
        body: "Once Admin verifies your details, your profile will go live on the Consultants directory.",
        type: "approval",
        linkUrl: "/consultancy-panel/profile",
      }).catch(() => {});
      if (req.user.email) {
        sendTransactionalEmail({
          to: req.user.email,
          subject: "Your Consultant Profile Is Under Review — PairWork",
          badge: "Submitted for Approval",
          heading: "Profile Received for Verification",
          intro: "Thank you for completing your consultant profile. Our admin team will review your details and publish your listing once approved.",
          details: [
            { label: "Profile Name", value: profile.name },
            { label: "Status", value: "Pending Admin Approval" },
          ],
          ctaText: "View My Profile",
          ctaUrl: "/consultancy-panel/profile",
          category: "approval",
          respectUnsubscribe: false,
        }).catch(() => {});
      }
    }

    res.json({
      success: true,
      profile,
      message: submitForApproval
        ? req.user.role === "admin"
          ? "Profile saved & published live!"
          : "Profile submitted for Admin approval! You'll be notified once approved."
        : "Profile draft saved.",
    });
  })
);

// Dedicated submit-for-approval endpoint
router.post(
  "/me/submit-approval",
  requireAuth,
  requireRole("consultant", "admin"),
  asyncHandler(async (req, res) => {
    const profile = await resolveConsultantForUser(req.user);
    if (!profile) throw new AppError(404, "NOT_FOUND", "Please save your profile details first.");
    if (!String(profile.name || "").trim() || !String(profile.headline || "").trim()) {
      throw new AppError(400, "INCOMPLETE_PROFILE", "Name and headline are required before submitting.");
    }
    if (!profile.email && !profile.phone && !profile.whatsapp) {
      throw new AppError(400, "MISSING_CONTACT", "Provide at least one contact method (email, phone, or WhatsApp).");
    }
    profile.status = req.user.role === "admin" ? "active" : "pending";
    profile.submittedForApprovalAt = new Date();
    profile.rejectionReason = "";
    await profile.save();
    res.json({
      success: true,
      profile,
      message: "Submitted for Admin approval!",
    });
  })
);

router.post(
  "/me/slots",
  requireAuth,
  requireRole("consultant", "admin"),
  asyncHandler(async (req, res) => {
    const profile = await resolveConsultantForUser(req.user);
    if (!profile) throw new AppError(404, "NOT_FOUND", "Consultant profile not found.");
    const { date, startTime, endTime, allowedPlatform = "both" } = req.body || {};
    if (!date || !startTime || !endTime) {
      throw new AppError(400, "MISSING_FIELDS", "Date, start time, and end time are required.");
    }
    const startISO = new Date(`${date}T${startTime}:00+05:30`);
    const endISO = new Date(`${date}T${endTime}:00+05:30`);
    if (isNaN(startISO.getTime()) || endISO <= startISO) {
      throw new AppError(400, "INVALID_SLOT", "End time must be after start time.");
    }
    if (startISO.getTime() <= Date.now()) {
      throw new AppError(400, "PAST_SLOT", "Please choose a future date and start time.");
    }
    const dup = (profile.timeSlots || []).some(
      (s) => s.date === date && s.startTime === startTime && s.endTime === endTime
    );
    if (dup) {
      throw new AppError(409, "DUPLICATE_SLOT", "This time slot is already published.");
    }
    const safePlatform = ["google_meet", "zoom", "both"].includes(allowedPlatform) ? allowedPlatform : "both";
    profile.timeSlots.push({ date, startTime, endTime, startISO, endISO, allowedPlatform: safePlatform, isBooked: false });
    profile.timeSlots.sort((a, b) => new Date(a.startISO).getTime() - new Date(b.startISO).getTime());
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
    const profile = await resolveConsultantForUser(req.user);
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

// Step 1 (investorBuddy parity): Create Razorpay order OR instant unlock for 100% coupon
router.post(
  "/:id/order",
  requireAuth,
  asyncHandler(async (req, res) => {
    const consultant = await Consultant.findById(req.params.id);
    if (!consultant) throw new AppError(404, "NOT_FOUND", "Consultant not found.");
    if (consultant.userId && String(consultant.userId) === String(req.user._id)) {
      throw new AppError(400, "SELF_BOOKING", "You cannot book your own consultancy profile.");
    }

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

    const { slotId, platform = "google_meet", agenda = "", couponCode = "", hours: reqHours } = req.body || {};
    const slot = consultant.timeSlots.id(slotId);
    if (!slot || slot.isBooked || new Date(slot.startISO) <= new Date()) {
      throw new AppError(409, "SLOT_UNAVAILABLE", "Selected time slot is no longer available.");
    }

    const chosenPlatform =
      slot.allowedPlatform === "both" ? (platform === "zoom" ? "zoom" : "google_meet") : slot.allowedPlatform;

    const minH = Math.max(1, Number(consultant.minHours || 1));
    const hours = Math.min(Math.max(Math.round(Number(reqHours || minH)), minH), 10);
    const baseAmountInr = consultant.hourlyFeeInr * hours;
    const { coupon, discountInr, finalAmountInr, appliedCode } = await evaluateCouponDoc(couponCode, baseAmountInr);

    // 100% OFF COUPON — book & confirm immediately
    if (finalAmountInr === 0 && coupon) {
      const commissionSetting = await Setting.findOne({ key: "platform_commission_pct" }).lean();
      const commissionPct = Number(commissionSetting?.value ?? 20);

      const payment = await Payment.create({
        userId: req.user._id,
        purpose: "consultancy_booking",
        referenceId: String(consultant._id),
        description: `1:1 Consultation with ${consultant.name}`,
        baseAmountInr,
        discountInr,
        couponCode: appliedCode,
        amountInr: 0,
        commissionPct,
        commissionInr: 0,
        netPayableInr: 0,
        payeeUserId: consultant.userId || null,
        razorpayOrderId: `free_${String(consultant._id).slice(-6)}_${Date.now().toString().slice(-6)}`,
        razorpayPaymentId: `free_${Date.now()}`,
        status: "free_coupon",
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
        meetingUrl: "",
        agenda: String(agenda || "").trim().slice(0, 600),
        hours,
        amountInr: 0,
        commissionPct,
        commissionInr: 0,
        payoutInr: 0,
        paymentId: payment._id,
        status: "confirmed",
      });

      slot.isBooked = true;
      slot.bookingId = booking._id;
      consultant.sessionsCompleted += 1;
      if (!consultant.timeSlots.some((s) => !s.isBooked && new Date(s.startISO) > new Date())) {
        consultant.availability = "Limited";
      }
      await consultant.save();

      coupon.usedCount += 1;
      await coupon.save();

      const gated = await finalizeBookingAndNotify({ consultant, booking, slot, clientUser: req.user });

      return res.json({
        success: true,
        freeUnlock: true,
        booking: gated,
        unlockedContacts: {
          email: consultant.email,
          phone: consultant.phone,
          whatsapp: consultant.whatsapp,
          linkedinUrl: consultant.linkedinUrl,
        },
        message:
          gated.meetingStatus === "scheduled"
            ? `Booked! ${chosenPlatform === "zoom" ? "Zoom" : "Google Meet"} link unlocks 30 min before start for both sides.`
            : `Booked! ${chosenPlatform === "zoom" ? "Zoom" : "Google Meet"} link is ready for both sides!`,
      });
    }

    const keyId = String(env.razorpayKeyId || "").trim();
    const keySecret = String(env.razorpayKeySecret || "").trim();
    if (!keyId || !keySecret) {
      throw new AppError(503, "PAYMENT_UNAVAILABLE", "Razorpay is not configured on the server yet.");
    }

    const amountPaise = Math.round(finalAmountInr * 100);
    const auth = Buffer.from(`${keyId}:${keySecret}`).toString("base64");
    const rzpRes = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: { Authorization: `Basic ${auth}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        amount: amountPaise,
        currency: "INR",
        receipt: `cns_${String(consultant._id).slice(-6)}_${Date.now().toString().slice(-6)}`,
        notes: {
          purpose: "consultancy_booking",
          consultantId: String(consultant._id),
          slotId: String(slot._id),
          clientUserId: String(req.user._id),
          hours: String(hours),
          couponCode: appliedCode,
        },
      }),
    });
    const rzpOrder = await rzpRes.json().catch(() => ({}));
    if (!rzpRes.ok || !rzpOrder?.id) {
      throw new AppError(502, "RAZORPAY_ERROR", rzpOrder?.error?.description || "Unable to create Razorpay order.");
    }

    res.json({
      success: true,
      freeUnlock: false,
      keyId,
      orderId: rzpOrder.id,
      amountPaise,
      currency: "INR",
      baseAmountInr,
      discountInr,
      finalAmountInr,
      couponCode: appliedCode,
      hours,
      slotId: String(slot._id),
      platform: chosenPlatform,
      agenda: String(agenda || "").trim().slice(0, 600),
      consultantName: consultant.name,
      prefill: {
        name: req.user.name || "",
        email: req.user.email || "",
        contact: req.user.phone || req.user.whatsappNumber || "",
      },
    });
  })
);

// Step 2 (investorBuddy parity): Verify Razorpay payment, reserve slot, generate/defer URL & notify both sides
router.post(
  "/:id/verify-payment",
  requireAuth,
  asyncHandler(async (req, res) => {
    const {
      slotId,
      platform = "google_meet",
      agenda = "",
      hours: reqHours,
      couponCode = "",
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
    } = req.body || {};

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      throw new AppError(400, "MISSING_PAYMENT_FIELDS", "Missing Razorpay payment confirmation fields.");
    }
    const valid = verifyRazorpaySignature({
      orderId: razorpay_order_id,
      paymentId: razorpay_payment_id,
      signature: razorpay_signature,
    });
    if (!valid) throw new AppError(400, "INVALID_SIGNATURE", "Payment verification failed.");

    const consultant = await Consultant.findById(req.params.id);
    if (!consultant) throw new AppError(404, "NOT_FOUND", "Consultant not found.");
    const slot = consultant.timeSlots.id(slotId);
    if (!slot || slot.isBooked) {
      throw new AppError(409, "SLOT_UNAVAILABLE", "Selected time slot was just booked by someone else.");
    }

    const chosenPlatform =
      slot.allowedPlatform === "both" ? (platform === "zoom" ? "zoom" : "google_meet") : slot.allowedPlatform;

    const commissionSetting = await Setting.findOne({ key: "platform_commission_pct" }).lean();
    const commissionPct = Number(commissionSetting?.value ?? 20);
    const minH = Math.max(1, Number(consultant.minHours || 1));
    const hours = Math.min(Math.max(Math.round(Number(reqHours || minH)), minH), 10);
    const baseAmountInr = consultant.hourlyFeeInr * hours;
    const { coupon, discountInr, finalAmountInr, appliedCode } = couponCode
      ? await evaluateCouponDoc(couponCode, baseAmountInr)
      : { coupon: null, discountInr: 0, finalAmountInr: baseAmountInr, appliedCode: "" };

    const commissionInr = Math.round((finalAmountInr * commissionPct) / 100);
    const payoutInr = Math.max(0, finalAmountInr - commissionInr);

    const payment = await Payment.create({
      userId: req.user._id,
      purpose: "consultancy_booking",
      referenceId: String(consultant._id),
      description: `1:1 Consultation with ${consultant.name}`,
      baseAmountInr,
      discountInr,
      couponCode: appliedCode,
      amountInr: finalAmountInr,
      commissionPct,
      commissionInr,
      netPayableInr: payoutInr,
      payeeUserId: consultant.userId || null,
      razorpayOrderId: razorpay_order_id,
      razorpayPaymentId: razorpay_payment_id,
      status: "paid",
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
      meetingUrl: "",
      agenda: String(agenda || "").trim().slice(0, 600),
      hours,
      amountInr: finalAmountInr,
      commissionPct,
      commissionInr,
      payoutInr,
      paymentId: payment._id,
      status: "confirmed",
    });

    slot.isBooked = true;
    slot.bookingId = booking._id;
    consultant.sessionsCompleted += 1;
    if (!consultant.timeSlots.some((s) => !s.isBooked && new Date(s.startISO) > new Date())) {
      consultant.availability = "Limited";
    }
    await consultant.save();

    if (coupon) {
      coupon.usedCount += 1;
      await coupon.save();
    }

    const gated = await finalizeBookingAndNotify({ consultant, booking, slot, clientUser: req.user });

    res.status(201).json({
      success: true,
      booking: gated,
      unlockedContacts: {
        email: consultant.email,
        phone: consultant.phone,
        whatsapp: consultant.whatsapp,
        linkedinUrl: consultant.linkedinUrl,
      },
      message:
        gated.meetingStatus === "scheduled"
          ? `Payment verified! ${chosenPlatform === "zoom" ? "Zoom" : "Google Meet"} link unlocks 30 min before start for both sides.`
          : `Payment verified! ${chosenPlatform === "zoom" ? "Zoom" : "Google Meet"} link is ready for both sides!`,
    });
  })
);

// Legacy single-step booking route (now uses the exact same meeting generation & dual-notification flow)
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
      slot.allowedPlatform === "both" ? (platform === "zoom" ? "zoom" : "google_meet") : slot.allowedPlatform;

    const commissionSetting = await Setting.findOne({ key: "platform_commission_pct" }).lean();
    const commissionPct = Number(commissionSetting?.value ?? 20);
    const hours = Math.max(consultant.minHours || 1, 1);
    const baseAmountInr = consultant.hourlyFeeInr * hours;
    const { coupon, discountInr, finalAmountInr, appliedCode } = couponCode
      ? await evaluateCouponDoc(couponCode, baseAmountInr)
      : { coupon: null, discountInr: 0, finalAmountInr: baseAmountInr, appliedCode: "" };

    if (finalAmountInr > 0 && razorpayOrderId) {
      const valid = verifyRazorpaySignature({ orderId: razorpayOrderId, paymentId: razorpayPaymentId, signature: razorpaySignature });
      if (!valid) throw new AppError(400, "INVALID_SIGNATURE", "Payment verification failed.");
    }

    const commissionInr = Math.round((finalAmountInr * commissionPct) / 100);
    const payoutInr = Math.max(0, finalAmountInr - commissionInr);

    const payment = await Payment.create({
      userId: req.user._id,
      purpose: "consultancy_booking",
      referenceId: String(consultant._id),
      description: `1:1 Consultation with ${consultant.name}`,
      baseAmountInr,
      discountInr,
      couponCode: appliedCode,
      amountInr: finalAmountInr,
      commissionPct,
      commissionInr,
      netPayableInr: payoutInr,
      payeeUserId: consultant.userId || null,
      razorpayOrderId: razorpayOrderId || `order_mock_${Date.now()}`,
      razorpayPaymentId: razorpayPaymentId || `pay_mock_${Date.now()}`,
      status: finalAmountInr === 0 ? "free_coupon" : "paid",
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
      meetingUrl: "",
      agenda,
      hours,
      amountInr: finalAmountInr,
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
    if (coupon) {
      coupon.usedCount += 1;
      await coupon.save();
    }

    const gated = await finalizeBookingAndNotify({ consultant, booking, slot, clientUser: req.user });

    res.status(201).json({
      success: true,
      booking: gated,
      unlockedContacts: {
        email: consultant.email,
        phone: consultant.phone,
        whatsapp: consultant.whatsapp,
        linkedinUrl: consultant.linkedinUrl,
      },
    });
  })
);

// Detail by slug (masks contacts unless viewer has an active paid booking; also returns gated activeBooking)
router.get(
  "/:slug",
  optionalAuth,
  asyncHandler(async (req, res) => {
    const c = await Consultant.findOne({ slug: req.params.slug }).lean();
    if (!c) throw new AppError(404, "NOT_FOUND", "Consultant not found.");

    let isUnlocked = false;
    let activeBooking = null;
    let pastBookingCount = 0;
    const isOwner = Boolean(req.user && c.userId && String(c.userId) === String(req.user._id));
    const isAdmin = req.user?.role === "admin";
    if (c.status !== "active" && !isOwner && !isAdmin) {
      throw new AppError(404, "NOT_FOUND", "Consultant profile is pending approval.");
    }
    if (req.user) {
      if (isAdmin || isOwner) {
        isUnlocked = true;
      } else {
        const bookings = await ConsultationBooking.find({
          consultantId: c._id,
          clientId: req.user._id,
          status: { $in: ["confirmed", "completed"] },
        })
          .sort({ scheduledStart: -1 })
          .lean();
        const nowMs = Date.now();
        const gatedList = bookings.map((b) => serializeBookingGated(b, nowMs));
        const liveOnes = gatedList.filter((b) => b.status === "confirmed" && b.meetingStatus !== "ended");
        if (liveOnes[0]) {
          const unreadMap = await computeUnreadMapForBookings([liveOnes[0]._id], req.user._id);
          activeBooking = { ...liveOnes[0], unreadCount: unreadMap[String(liveOnes[0]._id)] || 0 };
        }
        pastBookingCount = gatedList.length - liveOnes.length;
        if (activeBooking) isUnlocked = true;
      }
    }

    const verifiedSet = new Set();
    if (c.userId) {
      const u = await User.findById(c.userId).select("isEmailVerified").lean();
      if (u?.isEmailVerified) verifiedSet.add(String(c.userId));
    }

    res.json({
      success: true,
      consultant: { ...sanitizeConsultant(c, isUnlocked, verifiedSet), isOwner },
      activeBooking,
      pastBookingCount,
    });
  })
);

export default router;
