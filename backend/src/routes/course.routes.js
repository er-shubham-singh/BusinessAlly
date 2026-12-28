import express from "express";
import PDFDocument from "pdfkit";
import crypto from "crypto";
import { Course, CourseEnrollment } from "../models/Course.js";
import { Payment } from "../models/Payment.js";
import { Coupon } from "../models/System.js";
import { env } from "../config/env.js";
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

// Current user's enrollments
router.get(
  "/my/enrollments",
  requireAuth,
  asyncHandler(async (req, res) => {
    const items = await CourseEnrollment.find({ userId: req.user._id })
      .populate("courseId", "title slug category level thumbnailUrl instructorName totalDurationHours")
      .sort({ updatedAt: -1 })
      .lean();
    res.json({ success: true, items });
  })
);

// Free downloadable PDF syllabus (redirects to admin-uploaded PDF when set, else auto-generates via pdfkit)
router.get(
  "/:slug/syllabus.pdf",
  asyncHandler(async (req, res) => {
    const course = await Course.findOne({ slug: req.params.slug }).lean();
    if (!course) throw new AppError(404, "NOT_FOUND", "Course not found.");

    if (course.syllabusUrl && /^https?:\/\//i.test(course.syllabusUrl)) {
      return res.redirect(course.syllabusUrl);
    }

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="${course.slug}-syllabus.pdf"`);

    const doc = new PDFDocument({ margin: 50 });
    doc.pipe(res);

    doc.rect(0, 0, doc.page.width, 6).fill("#0a2e24");
    doc.fillColor("#0a2e24").fontSize(22).text("PairWork", 50, 36);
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
        doc.fillColor("#475569").fontSize(10).text(`    ${idx + 1}.${lIdx + 1}  ${lec.title} (${lec.durationMinutes} min)${lec.isFreePreview ? " [Free Preview]" : ""}`);
      });
      doc.moveDown(0.5);
    });

    doc.moveDown(2);
    doc.fillColor("#64748b").fontSize(9).text("PairWork Academy · Verified Completion Certificate Included", { align: "center" });
    doc.end();
  })
);

// Landscape Certificate of Completion PDF (unlocked at 100% completion)
router.get(
  "/:slug/certificate.pdf",
  requireAuth,
  asyncHandler(async (req, res) => {
    const course = await Course.findOne({ slug: req.params.slug }).lean();
    if (!course) throw new AppError(404, "NOT_FOUND", "Course not found.");

    const enrollment = await CourseEnrollment.findOne({ courseId: course._id, userId: req.user._id });
    if (!enrollment) throw new AppError(403, "NOT_ENROLLED", "Please enroll in this course first.");

    const totalLectures = (course.sections || []).reduce((sum, s) => sum + (s.lectures?.length || 0), 0) || 1;
    const pct = Math.round(((enrollment.completedLectureIds || []).length / totalLectures) * 100);
    if (pct < 100 && enrollment.progressPct < 100) {
      throw new AppError(403, "COURSE_INCOMPLETE", `Complete all lectures to unlock your certificate (${pct}% completed).`);
    }

    if (!enrollment.certificateId) {
      enrollment.certificateId = `PW-${crypto.randomBytes(3).toString("hex").toUpperCase()}-${Date.now().toString().slice(-4)}`;
      enrollment.completedAt = enrollment.completedAt || new Date();
      enrollment.progressPct = 100;
      await enrollment.save();
    }

    const completedDate = new Date(enrollment.completedAt || Date.now()).toLocaleDateString("en-IN", {
      day: "numeric",
      month: "long",
      year: "numeric",
    });

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="${course.slug}-certificate.pdf"`);

    const doc = new PDFDocument({ size: "A4", layout: "landscape", margin: 0 });
    doc.pipe(res);

    const w = doc.page.width;
    const h = doc.page.height;

    // Warm Cream background + Forest Pine & Sage double border
    doc.rect(0, 0, w, h).fill("#faf8f4");
    doc.rect(20, 20, w - 40, h - 40).lineWidth(8).stroke("#0a2e24");
    doc.rect(34, 34, w - 68, h - 68).lineWidth(1.5).stroke("#1d5744");

    // Brand Badge
    doc.roundedRect(w / 2 - 28, 62, 56, 56, 12).fill("#0a2e24");
    doc.fillColor("#dce4c9").fontSize(22).font("Helvetica-Bold").text("PW", w / 2 - 28, 79, { width: 56, align: "center" });

    doc.fillColor("#1d5744").fontSize(11).font("Helvetica-Bold").text("PAIRWORK ACADEMY · CERTIFICATE OF COMPLETION", 60, 134, { width: w - 120, align: "center", characterSpacing: 2 });

    doc.fillColor("#475569").fontSize(13).font("Helvetica").text("This is proudly presented to", 60, 178, { width: w - 120, align: "center" });

    doc.fillColor("#0a2e24").fontSize(38).font("Helvetica-Bold").text(req.user.name || "Learner", 60, 206, { width: w - 120, align: "center" });
    doc.moveTo(w / 2 - 170, 258).lineTo(w / 2 + 170, 258).lineWidth(1.2).stroke("#c8d4b4");

    doc.fillColor("#475569").fontSize(13).font("Helvetica").text("for successfully completing the executive program", 60, 276, { width: w - 120, align: "center" });

    doc.fillColor("#124034").fontSize(24).font("Helvetica-Bold").text(course.title, 80, 306, { width: w - 160, align: "center" });

    doc.fillColor("#64748b").fontSize(11).font("Helvetica").text(
      `${course.category}  ·  ${course.level}  ·  ${course.totalDurationHours} Hours`,
      60,
      368,
      { width: w - 120, align: "center" }
    );

    // Bottom signatures & verification ID
    const sigY = h - 135;
    doc.moveTo(95, sigY).lineTo(275, sigY).lineWidth(1).stroke("#94a3b8");
    doc.fillColor("#0a2e24").fontSize(12).font("Helvetica-Bold").text(course.instructorName || "PairWork Faculty", 95, sigY + 8, { width: 180, align: "center" });
    doc.fillColor("#64748b").fontSize(9).font("Helvetica").text(course.instructorTitle || "Lead Instructor", 95, sigY + 24, { width: 180, align: "center" });

    doc.moveTo(w / 2 - 90, sigY).lineTo(w / 2 + 90, sigY).lineWidth(1).stroke("#94a3b8");
    doc.fillColor("#0a2e24").fontSize(12).font("Helvetica-Bold").text(completedDate, w / 2 - 90, sigY + 8, { width: 180, align: "center" });
    doc.fillColor("#64748b").fontSize(9).font("Helvetica").text("Date of Completion", w / 2 - 90, sigY + 24, { width: 180, align: "center" });

    doc.moveTo(w - 275, sigY).lineTo(w - 95, sigY).lineWidth(1).stroke("#94a3b8");
    doc.fillColor("#0a2e24").fontSize(11).font("Helvetica-Bold").text(enrollment.certificateId, w - 275, sigY + 8, { width: 180, align: "center" });
    doc.fillColor("#64748b").fontSize(9).font("Helvetica").text("Certificate ID", w - 275, sigY + 24, { width: 180, align: "center" });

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

// Create Razorpay order for paid course enrollment
router.post(
  "/:id/create-order",
  requireAuth,
  asyncHandler(async (req, res) => {
    const course = await Course.findById(req.params.id).lean();
    if (!course) throw new AppError(404, "NOT_FOUND", "Course not found.");

    const existing = await CourseEnrollment.findOne({ courseId: course._id, userId: req.user._id }).lean();
    if (existing) return res.json({ success: true, alreadyEnrolled: true, free: true });

    const { couponCode = "" } = req.body || {};
    let discountInr = 0;
    let appliedCode = "";
    if (couponCode) {
      const code = String(couponCode).toUpperCase().trim();
      const coupon = await Coupon.findOne({ code, isActive: true });
      if (!coupon) throw new AppError(404, "INVALID_COUPON", "Coupon code not found or inactive.");
      if (coupon.expiresAt && coupon.expiresAt < new Date()) throw new AppError(400, "EXPIRED_COUPON", "This coupon has expired.");
      if (coupon.usedCount >= coupon.maxUses) throw new AppError(400, "COUPON_EXHAUSTED", "Coupon usage limit reached.");
      discountInr =
        coupon.discountType === "percent"
          ? Math.round((course.priceInr * coupon.value) / 100)
          : Math.min(course.priceInr, coupon.value);
      appliedCode = coupon.code;
    }

    const finalAmountInr = Math.max(0, course.priceInr - discountInr);
    if (finalAmountInr <= 0) {
      return res.json({ success: true, free: true, baseAmountInr: course.priceInr, discountInr, finalAmountInr: 0, couponCode: appliedCode });
    }

    const keyId = String(env.razorpayKeyId || "").trim();
    const keySecret = String(env.razorpayKeySecret || "").trim();
    if (!keyId || !keySecret) {
      throw new AppError(503, "RAZORPAY_NOT_CONFIGURED", "Razorpay payment gateway is not configured on the server.");
    }

    const auth = Buffer.from(`${keyId}:${keySecret}`).toString("base64");
    const rzpRes = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: { Authorization: `Basic ${auth}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        amount: Math.round(finalAmountInr * 100),
        currency: "INR",
        receipt: `crs_${String(course._id).slice(-8)}_${Date.now().toString().slice(-6)}`,
        notes: { purpose: "course_enrollment", courseId: String(course._id), userId: String(req.user._id), couponCode: appliedCode },
      }),
    });
    const rzpData = await rzpRes.json().catch(() => ({}));
    if (!rzpRes.ok || !rzpData.id) {
      throw new AppError(502, "RAZORPAY_ERROR", rzpData?.error?.description || "Unable to initialize Razorpay order.");
    }

    res.json({
      success: true,
      free: false,
      keyId,
      orderId: rzpData.id,
      amountPaise: rzpData.amount,
      currency: rzpData.currency || "INR",
      baseAmountInr: course.priceInr,
      discountInr,
      finalAmountInr,
      couponCode: appliedCode,
    });
  })
);

// Paid enrollment (strict Razorpay signature verification or verified 100% coupon)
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
    let couponDoc = null;
    if (couponCode) {
      couponDoc = await Coupon.findOne({ code: String(couponCode).toUpperCase().trim(), isActive: true });
      if (!couponDoc) throw new AppError(404, "INVALID_COUPON", "Coupon code not found or inactive.");
      if (couponDoc.expiresAt && couponDoc.expiresAt < new Date()) throw new AppError(400, "EXPIRED_COUPON", "This coupon has expired.");
      if (couponDoc.usedCount >= couponDoc.maxUses) throw new AppError(400, "COUPON_EXHAUSTED", "Coupon usage limit reached.");
      discountInr =
        couponDoc.discountType === "percent"
          ? Math.round((course.priceInr * couponDoc.value) / 100)
          : Math.min(course.priceInr, couponDoc.value);
      appliedCoupon = couponDoc.code;
    }

    const amountInr = Math.max(0, course.priceInr - discountInr);
    if (amountInr > 0) {
      if (!env.razorpayKeyId || !env.razorpayKeySecret) {
        throw new AppError(503, "RAZORPAY_NOT_CONFIGURED", "Razorpay payment gateway is not configured on the server.");
      }
      if (!razorpayOrderId || !razorpayPaymentId || !razorpaySignature) {
        throw new AppError(400, "PAYMENT_REQUIRED", "Complete Razorpay payment to enroll in this course.");
      }
      const ok = verifyRazorpaySignature({ orderId: razorpayOrderId, paymentId: razorpayPaymentId, signature: razorpaySignature });
      if (!ok) throw new AppError(400, "INVALID_SIGNATURE", "Payment signature verification failed.");
      const dup = await Payment.findOne({ razorpayPaymentId }).lean();
      if (dup) throw new AppError(409, "DUPLICATE_PAYMENT", "This payment has already been processed.");
    }

    if (couponDoc) {
      couponDoc.usedCount += 1;
      await couponDoc.save();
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
    if (enrollment.progressPct >= 100) {
      enrollment.progressPct = 100;
      if (!enrollment.completedAt) enrollment.completedAt = new Date();
      if (!enrollment.certificateId) {
        enrollment.certificateId = `PW-${crypto.randomBytes(3).toString("hex").toUpperCase()}-${Date.now().toString().slice(-4)}`;
      }
    }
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
        body: course.subtitle || "Explore this new PairWork masterclass.",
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

router.put(
  "/:id",
  requireAuth,
  requireAdmin,
  asyncHandler(async (req, res) => {
    const data = { ...(req.body || {}) };
    delete data._id;
    delete data.createdAt;
    delete data.updatedAt;
    const course = await Course.findByIdAndUpdate(req.params.id, { $set: data }, { new: true });
    if (!course) throw new AppError(404, "NOT_FOUND", "Course not found.");
    invalidateCountsCache();
    res.json({ success: true, course });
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
