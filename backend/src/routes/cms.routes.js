import express from "express";
import { Business } from "../models/Business.js";
import { Investor } from "../models/Investor.js";
import { Consultant } from "../models/Consultant.js";
import { Founder } from "../models/Founder.js";
import { CoFounder } from "../models/CoFounder.js";
import { PartnerProfile } from "../models/PartnerProfile.js";
import { Course } from "../models/Course.js";
import { Event } from "../models/Event.js";
import { BlogPost } from "../models/BlogPost.js";
import { CmsContent, Inquiry } from "../models/System.js";
import { User } from "../models/User.js";
import { COFOUNDER_EXCLUDED_ROLE_REGEX } from "../config/constants.js";
import { getCachedCounts, setCachedCounts } from "../utils/countsCache.js";
import { requireAuth } from "../middleware/auth.js";
import { asyncHandler, AppError } from "../middleware/errorHandler.js";
import { emitToAdmins } from "../socket/index.js";
import { createNotification } from "../utils/notifications.js";

const router = express.Router();

// Single 60s-cached public counts endpoint for sidebar drawer & hero badges
router.get(
  "/public-counts",
  asyncHandler(async (req, res) => {
    const cached = getCachedCounts();
    res.set("Cache-Control", "public, max-age=30, stale-while-revalidate=120");
    if (cached) return res.json({ success: true, cached: true, counts: cached });

    const [businesses, investors, consultants, founders, cofounders, partners, courses, events, blogs] =
      await Promise.all([
        Business.countDocuments({ status: "approved" }),
        Investor.countDocuments(),
        Consultant.countDocuments({ status: "active" }),
        Founder.countDocuments({ status: "active" }),
        CoFounder.countDocuments({
          status: "active",
          badge: { $ne: "YC Alumni" },
          roleTitle: { $not: COFOUNDER_EXCLUDED_ROLE_REGEX },
        }),
        PartnerProfile.countDocuments({ status: "active" }),
        Course.countDocuments({ status: "published" }),
        Event.countDocuments({ status: "published" }),
        BlogPost.countDocuments({ status: "published", publishAt: { $lte: new Date() } }),
      ]);

    const counts = { businesses, investors, consultants, founders, cofounders, partners, courses, events, blogs };
    setCachedCounts(counts);
    res.json({ success: true, cached: false, counts });
  })
);

router.get(
  "/content/:section",
  asyncHandler(async (req, res) => {
    const { section } = req.params;
    const valid = ["service", "testimonial", "faq", "partner", "career"];
    if (!valid.includes(section)) {
      throw new AppError(400, "INVALID_SECTION", "Unknown CMS section.");
    }
    const items = await CmsContent.find({ section, isActive: true }).sort({ order: 1, createdAt: 1 }).lean();
    res.json({ success: true, items });
  })
);

// Logged-in user's own enquiries & admin replies
router.get(
  "/inquiries/mine",
  requireAuth,
  asyncHandler(async (req, res) => {
    const items = await Inquiry.find({
      $or: [{ userId: req.user._id }, { email: String(req.user.email).toLowerCase() }],
    })
      .sort({ updatedAt: -1, createdAt: -1 })
      .lean();
    res.json({ success: true, items });
  })
);

// Submit new enquiry (login required)
router.post(
  "/inquiries",
  requireAuth,
  asyncHandler(async (req, res) => {
    const { type = "contact", phone, company, subject, message } = req.body || {};
    if (!message || !String(message).trim()) {
      throw new AppError(400, "MISSING_FIELDS", "Please enter your enquiry message.");
    }
    const cleanType = ["contact", "service", "career", "partner", "course", "support"].includes(type) ? type : "contact";
    const inquiry = await Inquiry.create({
      userId: req.user._id,
      type: cleanType,
      name: req.user.name,
      email: String(req.user.email).toLowerCase(),
      phone: String(phone || req.user.whatsappNumber || req.user.phone || "").trim(),
      company: String(company || req.user.companyName || "").trim(),
      subject: String(subject || "General Enquiry").trim(),
      message: String(message).trim(),
      status: "new",
    });

    const newCount = await Inquiry.countDocuments({ status: "new" });
    emitToAdmins("inquiry:new", { inquiry, newCount });
    emitToAdmins("inquiry:count", { count: newCount });

    const admins = await User.find({ role: "admin", isActive: true }).select("_id").lean();
    for (const adm of admins) {
      createNotification({
        userId: adm._id,
        title: `New Enquiry from ${req.user.name}`,
        body: inquiry.subject || inquiry.message.slice(0, 80),
        type: "inquiry",
        linkUrl: "/admin/inquiries",
        meta: { inquiryId: String(inquiry._id) },
      }).catch(() => {});
    }

    res.status(201).json({ success: true, inquiry, message: "Enquiry submitted! You'll be notified instantly when admin replies." });
  })
);

// User follow-up reply on their own enquiry
router.post(
  "/inquiries/:id/reply",
  requireAuth,
  asyncHandler(async (req, res) => {
    const body = String(req.body?.message || "").trim();
    if (!body) throw new AppError(400, "EMPTY_REPLY", "Reply message is required.");
    const inq = await Inquiry.findById(req.params.id);
    if (!inq) throw new AppError(404, "NOT_FOUND", "Enquiry not found.");
    const isOwner =
      (inq.userId && String(inq.userId) === String(req.user._id)) ||
      String(inq.email).toLowerCase() === String(req.user.email).toLowerCase();
    if (!isOwner && req.user.role !== "admin") {
      throw new AppError(403, "FORBIDDEN", "Not allowed to reply to this enquiry.");
    }
    inq.replies.push({ senderRole: "user", senderName: req.user.name, body, createdAt: new Date() });
    inq.status = "new";
    inq.lastReplyAt = new Date();
    await inq.save();

    const newCount = await Inquiry.countDocuments({ status: "new" });
    emitToAdmins("inquiry:updated", { inquiry: inq, newCount });
    emitToAdmins("inquiry:count", { count: newCount });

    res.status(201).json({ success: true, inquiry: inq });
  })
);

export default router;
