import cron from "node-cron";
import { ConsultationBooking } from "../models/ConsultationBooking.js";
import { BlogPost } from "../models/BlogPost.js";
import { User } from "../models/User.js";
import { generateConsultationMeeting } from "../utils/meetingGenerator.js";
import { emitToUser } from "../socket/index.js";
import { createNotification, broadcastToAudience } from "../utils/notifications.js";
import { sendTransactionalEmail } from "../utils/mailer.js";
import { invalidateCountsCache } from "../utils/countsCache.js";

const SESSION_GRACE_MS = 30 * 60 * 1000; // Auto-close bookings 30 min past scheduledEnd
let meetingTickRunning = false;
let blogTickRunning = false;

export function startSchedulers() {
  // 1. Meeting Cron (every 15 seconds — overlap-guarded, matches investorBuddy meetingScheduler.js)
  //    - Generates real Google Meet / Zoom link + Google Calendar invite at T - 5 min
  //    - Sends 5-min & 1-min reminders via Socket.IO + FCM Push + In-App Bell + Zoho Email to BOTH sides
  //    - Auto-completes/closes sessions 30 min after scheduledEnd so one payment cannot be reused
  cron.schedule("*/15 * * * * *", async () => {
    if (meetingTickRunning) return;
    meetingTickRunning = true;
    try {
      const now = Date.now();
      const inFiveMin = new Date(now + 5 * 60 * 1000);

      const activeBookings = await ConsultationBooking.find({
        status: "confirmed",
        scheduledStart: { $lte: inFiveMin },
      }).populate("consultantId");

      for (const booking of activeBookings) {
        const startMs = new Date(booking.scheduledStart).getTime();
        const endMs = booking.scheduledEnd
          ? new Date(booking.scheduledEnd).getTime()
          : startMs + Math.max(1, Number(booking.hours || 1)) * 60 * 60 * 1000;
        const msUntil = startMs - now;
        const minsUntil = Math.max(0, Math.ceil(msUntil / 60000));
        const consultantUserId = booking.consultantUserId || booking.consultantId?.userId;

        // Auto-close ended sessions (30m grace past end)
        if (now > endMs + SESSION_GRACE_MS) {
          booking.status = "completed";
          await booking.save();
          emitToUser(booking.clientId, "meeting:ended", { bookingId: String(booking._id) });
          if (consultantUserId) {
            emitToUser(consultantUserId, "meeting:ended", { bookingId: String(booking._id) });
          }
          continue;
        }

        const client = await User.findById(booking.clientId).select("name email").lean();
        const consultantName = booking.consultantId?.name || "Consultant";
        const consultantEmail = booking.consultantId?.email || "";

        // Auto-generate REAL Google Meet / Zoom link + Google Calendar invite 5 min before start
        if (!booking.meetingUrl) {
          const generated = await generateConsultationMeeting({
            platform: booking.platform,
            consultantName,
            consultantEmail,
            clientName: client?.name || "Client",
            clientEmail: client?.email || "",
            startDate: booking.scheduledStart,
            endDate: booking.scheduledEnd,
            bookingId: String(booking._id),
          });
          booking.meetingUrl = generated.meetingUrl;
          booking.calendarUrl = generated.calendarUrl;
          booking.meetingProviderNote = generated.meetingProviderNote;
          booking.linkGeneratedAt = new Date();
          await booking.save();
        }

        const payload = {
          bookingId: String(booking._id),
          consultantName,
          clientName: client?.name || "Client",
          platform: booking.platform,
          meetingUrl: booking.meetingUrl,
          calendarUrl: booking.calendarUrl || "",
          scheduledStart: booking.scheduledStart,
          minutesUntil: minsUntil,
        };

        // 5-minute reminder (both Client & Consultant)
        if (!booking.reminder5mSent && msUntil <= 5 * 60 * 1000 && msUntil > 60 * 1000) {
          booking.reminder5mSent = true;
          await booking.save();

          emitToUser(booking.clientId, "meeting:reminder", payload);
          await createNotification({
            userId: booking.clientId,
            title: `Consultation starts in ${minsUntil} min`,
            body: `Your ${booking.platform === "zoom" ? "Zoom" : "Google Meet"} session with ${consultantName} is ready. Join link unlocked.`,
            type: "meeting",
            linkUrl: "/client-panel",
            meta: payload,
          });
          if (client?.email) {
            sendTransactionalEmail({
              to: client.email,
              subject: `Starting in ${minsUntil} min: Session with ${consultantName}`,
              badge: "Meeting Reminder",
              heading: "Your Consultation Link Is Unlocked",
              intro: `Your upcoming ${booking.platform === "zoom" ? "Zoom" : "Google Meet"} session with ${consultantName} starts shortly.`,
              details: [
                { label: "Advisor", value: consultantName },
                { label: "Platform", value: booking.platform === "zoom" ? "Zoom" : "Google Meet" },
                { label: "Meeting Link", value: booking.meetingUrl },
              ],
              ctaText: "Join Meeting Now",
              ctaUrl: booking.meetingUrl,
              category: "meeting",
            }).catch(() => {});
          }

          if (consultantUserId) {
            emitToUser(consultantUserId, "meeting:reminder", payload);
            await createNotification({
              userId: consultantUserId,
              title: `Client session starts in ${minsUntil} min`,
              body: `Your session with ${client?.name || "Client"} is ready. Join link unlocked.`,
              type: "meeting",
              linkUrl: "/consultancy-panel",
              meta: payload,
            });
          }
          if (consultantEmail) {
            sendTransactionalEmail({
              to: consultantEmail,
              subject: `Starting in ${minsUntil} min: Session with ${client?.name || "Client"}`,
              badge: "Meeting Reminder",
              heading: "Your Client Session Starts Soon",
              intro: `Your session link with ${client?.name || "Client"} has been generated and unlocked.`,
              details: [
                { label: "Client", value: client?.name || "Client" },
                { label: "Meeting Link", value: booking.meetingUrl },
              ],
              ctaText: "Join Meeting Now",
              ctaUrl: booking.meetingUrl,
              category: "meeting",
            }).catch(() => {});
          }
        }

        // 1-minute urgent reminder (both Client & Consultant)
        if (!booking.reminder1mSent && msUntil <= 60 * 1000 && now < endMs) {
          booking.reminder1mSent = true;
          await booking.save();

          const urgentPayload = { ...payload, minutesUntil: 1, urgent: true };
          emitToUser(booking.clientId, "meeting:reminder", urgentPayload);
          createNotification({
            userId: booking.clientId,
            title: `Starting in 1 min! Join ${consultantName}`,
            body: `Your ${booking.platform === "zoom" ? "Zoom" : "Google Meet"} session begins now.`,
            type: "meeting",
            linkUrl: "/client-panel",
            meta: urgentPayload,
          }).catch(() => {});

          if (consultantUserId) {
            emitToUser(consultantUserId, "meeting:reminder", urgentPayload);
            createNotification({
              userId: consultantUserId,
              title: `Starting in 1 min! Join ${client?.name || "Client"}`,
              body: `Your ${booking.platform === "zoom" ? "Zoom" : "Google Meet"} session begins now.`,
              type: "meeting",
              linkUrl: "/consultancy-panel",
              meta: urgentPayload,
            }).catch(() => {});
          }
        }
      }
    } catch (err) {
      console.error("[CRON:MEETING]", err.message);
    } finally {
      meetingTickRunning = false;
    }
  });

  // 2. Scheduled Blog Publisher Cron (every 60 seconds — overlap-guarded, matches investorBuddy blogScheduler.js)
  //    - Auto-publishes posts where status === "scheduled" and publishAt <= now
  //    - Broadcasts ONCE via In-App + FCM Push + Zoho Email to selected categories (`notifiedAt` guard)
  cron.schedule("0 * * * * *", async () => {
    if (blogTickRunning) return;
    blogTickRunning = true;
    try {
      const now = new Date();
      const duePosts = await BlogPost.find({
        status: "scheduled",
        publishAt: { $lte: now },
      });

      for (const post of duePosts) {
        post.status = "published";
        if (!post.notifiedAt && post.audienceTargets?.length && !post.audienceTargets.includes("none")) {
          post.notifiedAt = new Date();
          await post.save();
          await broadcastToAudience({
            audienceTargets: post.audienceTargets,
            title: `New Insight: ${post.title}`,
            body: post.excerpt || "A new article is now live on the BusinessAlly Insights blog.",
            type: "blog",
            linkUrl: `/blog/${post.slug}`,
            emailBadge: "BusinessAlly Insights",
            ctaText: "Read Article",
            category: "blog",
          });
        } else {
          await post.save();
        }
        invalidateCountsCache();
        console.log(`[CRON:BLOG] Published scheduled article: ${post.slug}`);
      }
    } catch (err) {
      console.error("[CRON:BLOG]", err.message);
    } finally {
      blogTickRunning = false;
    }
  });

  console.log("[CRON] Meeting scheduler (15s) & Blog publisher (60s) started.");
}
