import express from "express";
import { Event, EventRsvp } from "../models/Event.js";
import { optionalAuth, requireAuth, requireAdmin } from "../middleware/auth.js";
import { asyncHandler, AppError } from "../middleware/errorHandler.js";
import { slugify } from "../utils/helpers.js";
import { broadcastToAudience } from "../utils/notifications.js";
import { sendTransactionalEmail } from "../utils/mailer.js";
import { invalidateCountsCache, toCSV } from "../utils/countsCache.js";

const router = express.Router();

router.get(
  "/",
  optionalAuth,
  asyncHandler(async (req, res) => {
    const { q = "", schedule = "all", mode = "", eventType = "", page = 1, limit = 12 } = req.query;
    const filter = { status: "published" };
    const now = new Date();
    if (schedule === "upcoming") filter.startDate = { $gte: now };
    if (schedule === "past") filter.startDate = { $lt: now };
    if (mode) filter.mode = mode;
    if (eventType) filter.eventType = eventType;
    if (q) {
      const regex = new RegExp(String(q).trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
      filter.$or = [{ title: regex }, { summary: regex }, { city: regex }, { eventType: regex }];
    }
    const p = Math.max(1, Number(page) || 1);
    const lim = Math.min(48, Math.max(1, Number(limit) || 12));
    const [total, items] = await Promise.all([
      Event.countDocuments(filter),
      Event.find(filter).sort({ startDate: schedule === "past" ? -1 : 1 }).skip((p - 1) * lim).limit(lim).lean(),
    ]);
    res.json({
      success: true,
      items,
      pagination: { page: p, limit: lim, total, totalPages: Math.max(1, Math.ceil(total / lim)) },
    });
  })
);

router.get(
  "/:slug",
  optionalAuth,
  asyncHandler(async (req, res) => {
    const event = await Event.findOne({ slug: req.params.slug }).lean();
    if (!event) throw new AppError(404, "NOT_FOUND", "Event not found.");
    res.json({ success: true, event });
  })
);

// Public RSVP (authenticated OR guest via optionalAuth)
router.post(
  "/:id/rsvp",
  optionalAuth,
  asyncHandler(async (req, res) => {
    const event = await Event.findById(req.params.id);
    if (!event) throw new AppError(404, "NOT_FOUND", "Event not found.");
    const name = req.body?.name || req.user?.name;
    const email = String(req.body?.email || req.user?.email || "").trim().toLowerCase();
    if (!name || !email) throw new AppError(400, "MISSING_FIELDS", "Name and email are required to RSVP.");

    const existing = await EventRsvp.findOne({ eventId: event._id, email });
    if (existing) {
      return res.json({ success: true, rsvp: existing, alreadyRegistered: true, message: "You are already registered for this event!" });
    }

    const rsvp = await EventRsvp.create({
      eventId: event._id,
      userId: req.user?._id || null,
      name,
      email,
      phone: req.body?.phone || req.user?.phone || "",
      company: req.body?.company || req.user?.companyName || "",
      roleLabel: req.body?.roleLabel || req.user?.role || "Guest",
    });

    event.rsvpCount += 1;
    await event.save();

    sendTransactionalEmail({
      to: email,
      subject: `RSVP Confirmed: ${event.title}`,
      badge: "Event Ticket",
      heading: `You're registered for ${event.title}`,
      intro: "We look forward to seeing you at this BusinessAlly networking event.",
      details: [
        { label: "Event", value: event.title },
        { label: "Date", value: new Date(event.startDate).toDateString() },
        { label: "Time", value: event.timeLabel },
        { label: "Mode", value: event.mode },
        { label: "Venue / Link", value: event.venue || event.meetingUrl },
      ],
      ctaText: "View Event Details",
      ctaUrl: `/events/${event.slug}`,
      category: "event",
    }).catch(() => {});

    res.status(201).json({ success: true, rsvp, message: "RSVP confirmed! Check your email for event details." });
  })
);

// Admin: CSV attendee export
router.get(
  "/:id/attendees.csv",
  requireAuth,
  requireAdmin,
  asyncHandler(async (req, res) => {
    const event = await Event.findById(req.params.id).lean();
    if (!event) throw new AppError(404, "NOT_FOUND", "Event not found.");
    const attendees = await EventRsvp.find({ eventId: event._id }).sort({ createdAt: -1 }).lean();
    const csv = toCSV(
      attendees.map((a) => ({
        name: a.name,
        email: a.email,
        phone: a.phone,
        company: a.company,
        roleLabel: a.roleLabel,
        createdAt: new Date(a.createdAt).toISOString(),
      })),
      [
        { key: "name", label: "Name" },
        { key: "email", label: "Email" },
        { key: "phone", label: "Phone" },
        { key: "company", label: "Company" },
        { key: "roleLabel", label: "Role" },
        { key: "createdAt", label: "Registered At" },
      ]
    );
    res.setHeader("Content-Type", "text/csv");
    res.setHeader("Content-Disposition", `attachment; filename="${event.slug}-attendees.csv"`);
    res.send(csv);
  })
);

// Admin: Create event with selective audience broadcast
router.post(
  "/",
  requireAuth,
  requireAdmin,
  asyncHandler(async (req, res) => {
    const data = req.body || {};
    const slug = data.slug || `${slugify(data.title)}-${Date.now().toString().slice(-4)}`;
    const event = await Event.create({ ...data, slug });
    if (event.status === "published" && data.audienceTargets?.length && !data.audienceTargets.includes("none")) {
      event.notifiedAt = new Date();
      await event.save();
      broadcastToAudience({
        audienceTargets: data.audienceTargets,
        title: `Upcoming Event: ${event.title}`,
        body: event.summary || "Reserve your seat for our latest BusinessAlly event.",
        type: "event",
        linkUrl: `/events/${event.slug}`,
        emailBadge: "BusinessAlly Event",
        ctaText: "RSVP Now",
        category: "event",
      }).catch(() => {});
    }
    invalidateCountsCache();
    res.status(201).json({ success: true, event });
  })
);

router.delete(
  "/:id",
  requireAuth,
  requireAdmin,
  asyncHandler(async (req, res) => {
    await Event.findByIdAndDelete(req.params.id);
    invalidateCountsCache();
    res.json({ success: true });
  })
);

export default router;
