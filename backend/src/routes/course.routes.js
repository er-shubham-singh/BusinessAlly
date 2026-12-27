import express from "express";
import PDFDocument from "pdfkit";
import { Course, CourseEnrollment } from "../models/Course.js";
import { Payment } from "../models/Payment.js";
import { Coupon } from "../models/System.js";
import { requireAuth, optionalAuth, requireAdmin } from "../middleware/auth.js";
import { asyncHandler, AppError } from "../middleware/errorHandler.js";
import { slugify } from "../utils/helpers.js";
import { verifyRazorpaySignature } from "../utils/hmac.js";
import { broadcastToAudience } from "../utils/notifications.js";
import { sendTransactionalEmail } from "../utils/mailer.js";
import { invalidateCountsCache } from "../utils/countsCache.js";

const router = express.Router();

// Public course directory
router.get(
  "/",
  optionalAuth,
  asyncHandler(async (req, res) => {
    const { q = "", category = "", level = "", page = 1, limit = 12 } = req.query;
    const filter = { status: "published" };
    if (category) filter.category = category;
    if (level) filter.level = level;
    if (q) {
      const regex = new RegExp(String(q).trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
      filter.$or = [{ title: regex }, { subtitle: regex }, { category: regex }, { instructorName: regex }];
    }
    const p = Math.max(1, Number(page) || 1);
    const lim = Math.min(48, Math.max(1, Number(limit) || 12));
    const [total, items] = await Promise.all([
      Course.countDocuments(filter),
      Course.find(filter).sort({ isFeatured: -1, createdAt: -1 }).skip((p - 1) * lim).limit(lim).lean(),
    ]);
    res.json({
      success: true,
      items,
      pagination: { page: p, limit: lim, total, totalPages: Math.max(1, Math.ceil(total / lim)) },
    });
  })
);

// Free downloadable PDF syllabus (generated cleanly with pdfkit)
router.get(
  "/:slug/syllabus.pdf",
  asyncHandler(async (req, res) => {
    const course = await Course.findOne({ slug: req.params.slug }).lean();
    if (!course) throw new AppError(404, "NOT_FOUND", "Course not found.");

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="${course.slug}-syllabus.pdf"`);

    const doc = new PDFDocument({ margin: 50 });
    doc.pipe(res);

    doc.rect(0, 0, doc.page.width, 6).fill("#0a2e24");
    doc.fillColor("#0a2e24").fontSize(22).text("BusinessAlly", 50, 36);
    doc.fontSize(10).fillColor("#445c52").text("EXECUTIVE LEARNING SYLLABUS", 50, 62);
    doc.moveDown(2);

    doc.fillColor("#0a2e24").fontSize(18).text(course.title);
    doc.moveDown(0.5);
    doc.fillColor("#334155").fontSize(11).text(course.subtitle || "");
    doc.moveDown(1);
    doc.fontSize(10).fillColor("#1d5744").text(`Category: ${course.category}  |  Level: ${course.level}  |  Duration: ${course.totalDurationHours} hrs  |  Instructor: ${course.instructorName}`);
    doc.moveDown(1.5);

    doc.fillColor("#0a2e24").fontSize(13).text("What You Will Learn");
    doc.moveDown(0.4);
    (course.whatYouWillLearn || course.syllabusPoints || []).forEach((pt) => {
      doc.fillColor("#334155").fontSize(10).text(`•  ${pt}`);
    });
    doc.moveDown(1.2);

    doc.fillColor("#0a2e24").fontSize(13).text("Course Curriculum");
    doc.moveDown(0.4);
    (course.sections || []).forEach((sec, idx) => {
      doc.fillColor("#124034").fontSize(11).text(`Module ${idx + 1}: ${sec.title}`);
      (sec.lectures || []).forEach((lec, lIdx) => {
        doc.fillColor("#475569").fontSize(10).text(`    ${idx + 1}.${lIdx + 1}  ${lec.title} (${lec.durationMinutes} min)`);
      });
      doc.moveDown(0.5);
    });

    doc.moveDown(2);
    doc.fillColor("#64748b").fontSize(9).text("BusinessAlly · https://www.businessally.in", { align: "center" });
    doc.end();
  })
);

// Detail by slug
router.get(
  "/:slug",
  optionalAuth,
  asyncHandler(async (req, res) => {
    const course = await Course.findOne({ slug: req.params.slug }).lean();
    if (!course) throw new AppError(404, "NOT_FOUND", "Course not found.");
    let enrollment = null;
    if (req.user) {
      enrollment = await CourseEnrollment.findOne({ courseId: course._id, userId: req.user._id }).lean();
    }
    // Strip locked video URLs unless enrolled or free preview
    const safeSections = (course.sections || []).map((sec) => ({
      ...sec,
      lectures: (sec.lectures || []).map((lec) => ({
        ...lec,
        videoUrl: enrollment || lec.isFreePreview ? lec.videoUrl : "",
      })),
    }));
    res.json({ success: true, course: { ...course, sections: safeSections }, enrollment, isEnrolled: Boolean(enrollment) });
  })
);

// Paid enrollment
router.post(
  "/:id/enroll",
  requireAuth,
  asyncHandler(async (req, res) => {
    const course = await Course.findById(req.params.id);
    if (!course) throw new AppError(404, "NOT_FOUND", "Course not found.");
    const existing = await CourseEnrollment.findOne({ courseId: course._id, userId: req.user._id });
    if (existing) return res.json({ success: true, enrollment: existing, alreadyEnrolled: true });

    const { couponCode = "", razorpayOrderId = "", razorpayPaymentId = "", razorpaySignature = "" } = req.body || {};
    let discountInr = 0;
    let appliedCoupon = "";
    if (couponCode) {
      const coupon = await Coupon.findOne({ code: String(couponCode).toUpperCase().trim(), isActive: true });
      if (coupon && (!coupon.expiresAt || coupon.expiresAt > new Date()) && coupon.usedCount < coupon.maxUses) {
        discountInr =
          coupon.discountType === "percent"
            ? Math.round((course.priceInr * coupon.value) / 100)
            : Math.min(course.priceInr, coupon.value);
        appliedCoupon = coupon.code;
        coupon.usedCount += 1;
        await coupon.save();
      }
    }
    const amountInr = Math.max(0, course.priceInr - discountInr);
    if (amountInr > 0 && razorpayOrderId) {
      const ok = verifyRazorpaySignature({ orderId: razorpayOrderId, paymentId: razorpayPaymentId, signature: razorpaySignature });
      if (!ok) throw new AppError(400, "INVALID_SIGNATURE", "Payment signature invalid.");
    }

    const payment = await Payment.create({
      userId: req.user._id,
      purpose: "course_enrollment",
      referenceId: String(course._id),
      description: `Course: ${course.title}`,
      baseAmountInr: course.priceInr,
      discountInr,
      couponCode: appliedCoupon,
      amountInr,
      commissionPct: 100,
      commissionInr: amountInr,
      razorpayOrderId: razorpayOrderId || `order_course_${Date.now()}`,
      razorpayPaymentId: razorpayPaymentId || `pay_course_${Date.now()}`,
      status: amountInr === 0 ? "free_coupon" : "paid",
      paidAt: new Date(),
    });

    const enrollment = await CourseEnrollment.create({
      courseId: course._id,
      userId: req.user._id,
      paymentId: payment._id,
    });
    course.enrolledCount += 1;
    await course.save();

    sendTransactionalEmail({
      to: req.user.email,
      subject: `Enrolled: ${course.title}`,
      badge: "Course Enrollment",
      heading: "Start Learning Now",
      intro: `You have full lifetime access to "${course.title}".`,
      details: [
        { label: "Course", value: course.title },
        { label: "Amount Paid", value: `₹${amountInr.toLocaleString("en-IN")}` },
      ],
      ctaText: "Open Learning Player",
      ctaUrl: `/courses/${course.slug}/learn`,
      category: "payment",
    }).catch(() => {});

    res.status(201).json({ success: true, enrollment, payment });
  })
);

// Udemy-style learning player updates
router.post(
  "/:id/progress",
  requireAuth,
  asyncHandler(async (req, res) => {
    const course = await Course.findById(req.params.id).lean();
    if (!course) throw new AppError(404, "NOT_FOUND", "Course not found.");
    const enrollment = await CourseEnrollment.findOne({ courseId: course._id, userId: req.user._id });
    if (!enrollment) throw new AppError(403, "NOT_ENROLLED", "Please enroll first.");

    const { lectureId, completed = true } = req.body || {};
    if (lectureId) {
      enrollment.lastLectureId = lectureId;
      const set = new Set(enrollment.completedLectureIds);
      if (completed) set.add(lectureId);
      else set.delete(lectureId);
      enrollment.completedLectureIds = [...set];
    }
    const totalLectures = (course.sections || []).reduce((sum, s) => sum + (s.lectures?.length || 0), 0) || 1;
    enrollment.progressPct = Math.round((enrollment.completedLectureIds.length / totalLectures) * 100);
    await enrollment.save();
    res.json({ success: true, enrollment });
  })
);

router.post(
  "/:id/notes",
  requireAuth,
  asyncHandler(async (req, res) => {
    const enrollment = await CourseEnrollment.findOne({ courseId: req.params.id, userId: req.user._id });
    if (!enrollment) throw new AppError(403, "NOT_ENROLLED", "Please enroll first.");
    const { lectureId = "", timestampSec = 0, content } = req.body || {};
    if (!content) throw new AppError(400, "EMPTY_NOTE", "Note content is required.");
    enrollment.notes.push({ lectureId, timestampSec, content });
    await enrollment.save();
    res.status(201).json({ success: true, notes: enrollment.notes });
  })
);

router.post(
  "/:id/questions",
  requireAuth,
  asyncHandler(async (req, res) => {
    const enrollment = await CourseEnrollment.findOne({ courseId: req.params.id, userId: req.user._id });
    if (!enrollment) throw new AppError(403, "NOT_ENROLLED", "Please enroll first.");
    const { lectureId = "", title, body } = req.body || {};
    if (!title || !body) throw new AppError(400, "MISSING_FIELDS", "Question title and details are required.");
    enrollment.questions.push({ lectureId, title, body, authorName: req.user.name });
    await enrollment.save();
    res.status(201).json({ success: true, questions: enrollment.questions });
  })
);

router.post(
  "/:id/review",
  requireAuth,
  asyncHandler(async (req, res) => {
    const enrollment = await CourseEnrollment.findOne({ courseId: req.params.id, userId: req.user._id });
    if (!enrollment) throw new AppError(403, "NOT_ENROLLED", "Please enroll first.");
    const { rating, comment = "" } = req.body || {};
    enrollment.reviewRating = Math.min(5, Math.max(1, Number(rating) || 5));
    enrollment.reviewComment = comment;
    await enrollment.save();
    res.json({ success: true, enrollment });
  })
);

// Admin course CRUD
router.post(
  "/",
  requireAuth,
  requireAdmin,
  asyncHandler(async (req, res) => {
    const data = req.body || {};
    const slug = data.slug || `${slugify(data.title)}-${Date.now().toString().slice(-4)}`;
    const course = await Course.create({ ...data, slug });
    if (course.status === "published" && data.audienceTargets?.length && !data.audienceTargets.includes("none")) {
      course.notifiedAt = new Date();
      await course.save();
      broadcastToAudience({
        audienceTargets: data.audienceTargets,
        title: `New Course: ${course.title}`,
        body: course.subtitle || "Explore this new BusinessAlly masterclass.",
        type: "course",
        linkUrl: `/courses/${course.slug}`,
        emailBadge: "New Course",
        ctaText: "Explore Course",
        category: "course",
      }).catch(() => {});
    }
    invalidateCountsCache();
    res.status(201).json({ success: true, course });
  })
);

router.delete(
  "/:id",
  requireAuth,
  requireAdmin,
  asyncHandler(async (req, res) => {
    await Course.findByIdAndDelete(req.params.id);
    invalidateCountsCache();
    res.json({ success: true });
  })
);

export default router;
