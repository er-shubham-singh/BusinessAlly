import express from "express";
import { Notification, EmailPreference } from "../models/System.js";
import { PushSubscription } from "../models/PushSubscription.js";
import { User } from "../models/User.js";
import { requireAuth, optionalAuth, requireAdmin } from "../middleware/auth.js";
import { asyncHandler, AppError } from "../middleware/errorHandler.js";
import { broadcastToAudience } from "../utils/notifications.js";
import { isFcmConfigured } from "../utils/firebasePush.js";
import { isGoogleMeetConfigured, isZoomConfigured } from "../utils/meetingGenerator.js";
import { verifyUnsubscribeToken } from "../utils/hmac.js";

const router = express.Router();

router.get(
  "/",
  requireAuth,
  asyncHandler(async (req, res) => {
    const query = { userId: req.user._id };
    if (req.query.filter === "bids") {
      query.type = { $in: ["bid", "outbid", "bid_competing", "bid_status"] };
    }
    const items = await Notification.find(query)
      .sort({ createdAt: -1 })
      .limit(40)
      .lean();
    const unreadCount = items.filter((n) => !n.isRead).length;
    res.json({ success: true, items, unreadCount });
  })
);

router.post(
  "/mark-read",
  requireAuth,
  asyncHandler(async (req, res) => {
    const { ids } = req.body || {};
    if (Array.isArray(ids) && ids.length) {
      await Notification.updateMany({ _id: { $in: ids }, userId: req.user._id }, { isRead: true });
    } else {
      await Notification.updateMany({ userId: req.user._id, isRead: false }, { isRead: true });
    }
    res.json({ success: true });
  })
);

// Register Web / React Native (Android & iOS) FCM Push Token — allows guests AND logged-in users!
router.post(
  "/fcm-token",
  optionalAuth,
  asyncHandler(async (req, res) => {
    const token = String(req.body?.token || "").trim();
    const rawPlatform = String(req.body?.platform || "web").toLowerCase();
    const platform = ["web", "android", "ios"].includes(rawPlatform) ? rawPlatform : "web";
    if (!token) throw new AppError(400, "MISSING_TOKEN", "FCM device token is required.");

    const audience = req.user ? req.user.role : "guest";

    await PushSubscription.findOneAndUpdate(
      { token },
      {
        token,
        user: req.user?._id || null,
        audience,
        platform,
        userAgent: String(req.headers["user-agent"] || "").slice(0, 240),
        lastSeenAt: new Date(),
      },
      { upsert: true, new: true }
    );

    if (req.user) {
      await User.updateOne({ _id: req.user._id }, { $addToSet: { fcmTokens: token } });
    }

    res.json({ success: true, registered: true, audience, platform });
  })
);

// Admin subscriber stats (Web + React Native devices + channel readiness)
router.get(
  "/subscribers",
  requireAuth,
  requireAdmin,
  asyncHandler(async (req, res) => {
    const [totalDevices, guestDevices, businessDevices, investorDevices, consultantDevices, clientDevices, mobileDevices, emailAccountsCount] =
      await Promise.all([
        PushSubscription.countDocuments(),
        PushSubscription.countDocuments({ audience: "guest" }),
        PushSubscription.countDocuments({ audience: "business" }),
        PushSubscription.countDocuments({ audience: "investor" }),
        PushSubscription.countDocuments({ audience: "consultant" }),
        PushSubscription.countDocuments({ audience: "client" }),
        PushSubscription.countDocuments({ platform: { $in: ["android", "ios"] } }),
        User.countDocuments({ isActive: true, email: { $ne: "" } }),
      ]);

    const zohoEmailConfigured = Boolean(process.env.ZOHO_EMAIL_API_KEY && process.env.ZOHO_EMAIL_FROM);
    res.json({
      success: true,
      data: {
        fcmConfigured: isFcmConfigured(),
        zohoEmailConfigured,
        googleMeetConfigured: isGoogleMeetConfigured(),
        zoomConfigured: isZoomConfigured(),
        totalDevices,
        guestDevices,
        businessDevices,
        investorDevices,
        consultantDevices,
        clientDevices,
        mobileDevices,
        emailAccountsCount,
      },
    });
  })
);

// Admin multi-audience & multi-channel broadcast (In-App + Firebase FCM Push + Zoho Email)
router.post(
  "/broadcast",
  requireAuth,
  requireAdmin,
  asyncHandler(async (req, res) => {
    const {
      title,
      body,
      audienceTargets = ["all"],
      userIds = [],
      extraEmails = [],
      channels = { push: true, email: true },
      linkUrl = "/",
    } = req.body || {};

    if (!title || !body) throw new AppError(400, "MISSING_FIELDS", "Title and message are required.");
    const result = await broadcastToAudience({
      audienceTargets,
      userIds,
      extraEmails,
      channels,
      title,
      body,
      linkUrl,
      type: "broadcast",
    });
    res.json({ success: true, ...result });
  })
);

// HMAC-signed Unsubscribe routes
router.get(
  "/unsubscribe",
  asyncHandler(async (req, res) => {
    const verified = verifyUnsubscribeToken(req.query.token);
    if (!verified) throw new AppError(400, "INVALID_TOKEN", "Invalid or expired unsubscribe link.");
    const pref = await EmailPreference.findOne({ email: verified.email }).lean();
    res.json({ success: true, email: verified.email, category: verified.category, preferences: pref || { unsubscribedAll: false, mutedCategories: [] } });
  })
);

router.post(
  "/unsubscribe",
  asyncHandler(async (req, res) => {
    const { token, unsubscribedAll = true, mutedCategories = [], reason = "" } = req.body || {};
    const verified = verifyUnsubscribeToken(token);
    if (!verified) throw new AppError(400, "INVALID_TOKEN", "Invalid or expired unsubscribe link.");
    const pref = await EmailPreference.findOneAndUpdate(
      { email: verified.email },
      { unsubscribedAll, mutedCategories, reason, unsubscribedAt: unsubscribedAll ? new Date() : null },
      { upsert: true, new: true }
    );
    res.json({ success: true, preferences: pref, message: "Your email preferences have been updated." });
  })
);

export default router;
