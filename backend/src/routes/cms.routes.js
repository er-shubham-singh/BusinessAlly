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
import { COFOUNDER_EXCLUDED_ROLE_REGEX } from "../config/constants.js";
import { getCachedCounts, setCachedCounts } from "../utils/countsCache.js";
import { asyncHandler, AppError } from "../middleware/errorHandler.js";

const router = express.Router();

// Single 60s-cached public counts endpoint for sidebar drawer & hero badges
router.get(
  "/public-counts",
  asyncHandler(async (req, res) => {
    const cached = getCachedCounts();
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

router.post(
  "/inquiries",
  asyncHandler(async (req, res) => {
    const { type = "contact", name, email, phone, company, subject, message } = req.body || {};
    if (!name || !email || !message) {
      throw new AppError(400, "MISSING_FIELDS", "Name, email, and message are required.");
    }
    const inquiry = await Inquiry.create({ type, name, email, phone, company, subject, message });
    res.status(201).json({ success: true, inquiry, message: "Thank you! Our team will reach out shortly." });
  })
);

export default router;
