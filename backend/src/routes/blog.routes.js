import express from "express";
import { BlogPost } from "../models/BlogPost.js";
import { requireAuth, requireAdmin } from "../middleware/auth.js";
import { asyncHandler, AppError } from "../middleware/errorHandler.js";
import { slugify } from "../utils/helpers.js";
import { broadcastToAudience } from "../utils/notifications.js";
import { invalidateCountsCache } from "../utils/countsCache.js";

const router = express.Router();

// Public list (only published & publishAt <= now)
router.get(
  "/",
  asyncHandler(async (req, res) => {
    const { q = "", category = "", page = 1, limit = 12 } = req.query;
    const filter = { status: "published", publishAt: { $lte: new Date() } };
    if (category) filter.category = category;
    if (q) {
      const regex = new RegExp(String(q).trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
      filter.$or = [{ title: regex }, { excerpt: regex }, { category: regex }, { tags: regex }];
    }
    const p = Math.max(1, Number(page) || 1);
    const lim = Math.min(48, Math.max(1, Number(limit) || 12));
    const [total, items] = await Promise.all([
      BlogPost.countDocuments(filter),
      BlogPost.find(filter).sort({ publishAt: -1 }).skip((p - 1) * lim).limit(lim).lean(),
    ]);
    res.json({
      success: true,
      items,
      pagination: { page: p, limit: lim, total, totalPages: Math.max(1, Math.ceil(total / lim)) },
    });
  })
);

// Sitemap feed
router.get(
  "/sitemap-entries",
  asyncHandler(async (req, res) => {
    const posts = await BlogPost.find({ status: "published", publishAt: { $lte: new Date() } })
      .select("slug updatedAt publishAt")
      .lean();
    res.json({ success: true, posts });
  })
);

// Admin list all (drafts, scheduled, published)
router.get(
  "/admin/all",
  requireAuth,
  requireAdmin,
  asyncHandler(async (req, res) => {
    const posts = await BlogPost.find().sort({ createdAt: -1 }).lean();
    res.json({ success: true, items: posts });
  })
);

// Admin create with unique coverImage 409 guard
router.post(
  "/",
  requireAuth,
  requireAdmin,
  asyncHandler(async (req, res) => {
    const data = req.body || {};
    if (!data.title) throw new AppError(400, "MISSING_TITLE", "Blog title is required.");
    if (data.coverImage && data.coverImage.trim()) {
      const dup = await BlogPost.findOne({ coverImage: data.coverImage.trim() }).lean();
      if (dup) {
        throw new AppError(
          409,
          "DUPLICATE_COVER_IMAGE",
          `This cover image is already used by "${dup.title}". Please choose a unique cover image URL.`
        );
      }
    }

    const slug = data.slug || `${slugify(data.title)}-${Date.now().toString().slice(-4)}`;
    const publishAt = data.publishAt ? new Date(data.publishAt) : new Date();
    const status = data.status || (publishAt > new Date() ? "scheduled" : "published");

    const post = await BlogPost.create({
      ...data,
      slug,
      status,
      publishAt,
      coverImage: data.coverImage?.trim() || "",
    });

    if (status === "published" && publishAt <= new Date() && data.audienceTargets?.length && !data.audienceTargets.includes("none")) {
      post.notifiedAt = new Date();
      await post.save();
      broadcastToAudience({
        audienceTargets: data.audienceTargets,
        title: `New Insight: ${post.title}`,
        body: post.excerpt || "Read our latest article on BusinessAlly.",
        type: "blog",
        linkUrl: `/blog/${post.slug}`,
        emailBadge: "BusinessAlly Insights",
        ctaText: "Read Article",
        category: "blog",
      }).catch(() => {});
    }

    invalidateCountsCache();
    res.status(201).json({ success: true, post });
  })
);

router.delete(
  "/:id",
  requireAuth,
  requireAdmin,
  asyncHandler(async (req, res) => {
    await BlogPost.findByIdAndDelete(req.params.id);
    invalidateCountsCache();
    res.json({ success: true });
  })
);

// Public detail by slug
router.get(
  "/:slug",
  asyncHandler(async (req, res) => {
    const post = await BlogPost.findOne({
      slug: req.params.slug,
      status: "published",
      publishAt: { $lte: new Date() },
    }).lean();
    if (!post) throw new AppError(404, "NOT_FOUND", "Article not found.");
    BlogPost.updateOne({ _id: post._id }, { $inc: { viewCount: 1 } }).catch(() => {});
    const related = await BlogPost.find({
      status: "published",
      publishAt: { $lte: new Date() },
      category: post.category,
      _id: { $ne: post._id },
    })
      .limit(3)
      .lean();
    res.json({ success: true, post, related });
  })
);

export default router;
