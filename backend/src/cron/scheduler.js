import cron from "node-cron";
import { ConsultationBooking } from "../models/ConsultationBooking.js";
import { BlogPost } from "../models/BlogPost.js";
import { User } from "../models/User.js";
import { generateConsultationMeeting } from "../utils/meetingGenerator.js";
import { emitToUser } from "../socket/index.js";
import { createNotification, broadcastToAudience } from "../utils/notifications.js";
import { sendTransactionalEmail } from "../utils/mailer.js";
import { invalidateCountsCache } from "../utils/countsCache.js";

const JOIN_LEAD_MS = 30 * 60 * 1000; // Auto-generate & unlock URL 30 min before start
const SESSION_GRACE_MS = 30 * 60 * 1000; // Auto-close bookings 30 min past scheduledEnd
let meetingTickRunning = false;
let blogTickRunning = false;

export function startSchedulers() {
  // 1. Meeting Cron (every 15 seconds — overlap-guarded)
  //    - Generates real Google Meet / Zoom (or shared room) link + Google Calendar invite at T - 30 min
  //    - Sends 30-min & 5-min reminders via Socket.IO popup + FCM Push + In-App Bell + Email to BOTH sides
  //    - Auto-completes/closes sessions 30 min after scheduledEnd so one payment cannot be reused
  cron.schedule("*/15 * * * * *", async () => {
    if (meetingTickRunning) return;
    meetingTickRunning = true;
    try {
      const now = Date.now();
      const inThirtyMin = new Date(now + JOIN_LEAD_MS);

      const activeBookings = await ConsultationBooking.find({
        status: "confirmed",
        scheduledStart: { $lte: inThirtyMin },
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
        const platLabel = booking.platform === "zoom" ? "Zoom" : "Google Meet";

        // Auto-generate REAL Google Meet / Zoom link + Google Calendar invite 30 min before start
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

        // 30-minute reminder (unlocks meeting link + notifies & emails BOTH Client & Consultant)
        if (!booking.reminder30mSent && msUntil <= 30 * 60 * 1000 && msUntil > 5 * 60 * 1000) {
          booking.reminder30mSent = true;
          await booking.save();

          emitToUser(booking.clientId, "meeting:reminder", payload);
          createNotification({
            userId: booking.clientId,
            title: `Meeting in ${minsUntil} min — Link Unlocked`,
            body: `Your ${platLabel} session with ${consultantName} unlocks now. Click to join or save the link.`,
            type: "meeting",
            linkUrl: "/client-panel",
            meta: payload,
          }).catch(() => {});
          if (client?.email) {
            sendTransactionalEmail({
              to: client.email,
              subject: `30-Min Reminder: ${platLabel} with ${consultantName} — Link Unlocked`,
              badge: "30-Min Reminder",
              heading: "Your Consultation Link Is Now Unlocked",
              intro: `Your ${platLabel} session with ${consultantName} starts in about ${minsUntil} minutes. Your meeting link is ready below.`,
              details: [
                { label: "Advisor", value: consultantName },
                { label: "Platform", value: platLabel },
                { label: "Meeting Link", value: booking.meetingUrl },
                ...(booking.calendarUrl ? [{ label: "Calendar Invite", value: booking.calendarUrl }] : []),
              ],
              ctaText: `Join ${platLabel}`,
              ctaUrl: booking.meetingUrl,
              category: "meeting",
            }).catch(() => {});
          }

          if (consultantUserId) {
            emitToUser(consultantUserId, "meeting:reminder", payload);
            createNotification({
              userId: consultantUserId,
              title: `Client meeting in ${minsUntil} min — Link Unlocked`,
              body: `Your ${platLabel} session with ${client?.name || "Client"} is unlocked and ready.`,
              type: "meeting",
              linkUrl: "/consultancy-panel",
              meta: payload,
            }).catch(() => {});
          }
          if (consultantEmail) {
            sendTransactionalEmail({
              to: consultantEmail,
              subject: `30-Min Reminder: ${platLabel} with ${client?.name || "Client"} — Link Unlocked`,
              badge: "30-Min Reminder",
              heading: "Your Client Consultation Link Is Unlocked",
              intro: `Your ${platLabel} session with ${client?.name || "Client"} starts in about ${minsUntil} minutes.`,
              details: [
                { label: "Client", value: client?.name || "Client" },
                { label: "Platform", value: platLabel },
                { label: "Meeting Link", value: booking.meetingUrl },
                ...(booking.calendarUrl ? [{ label: "Calendar Invite", value: booking.calendarUrl }] : []),
              ],
              ctaText: `Join ${platLabel}`,
              ctaUrl: booking.meetingUrl,
              category: "meeting",
            }).catch(() => {});
          }
        }

        // 5-minute urgent reminder (both Client & Consultant via Socket.IO + Push + In-App + Email)
        if (!booking.reminder5mSent && msUntil <= 5 * 60 * 1000 && now < endMs) {
          booking.reminder5mSent = true;
          await booking.save();

          const urgentPayload = { ...payload, minutesUntil: Math.max(1, minsUntil), urgent: true };
          emitToUser(booking.clientId, "meeting:reminder", urgentPayload);
          createNotification({
            userId: booking.clientId,
            title: `Starting in ${urgentPayload.minutesUntil} min! Join ${consultantName}`,
            body: `Your ${platLabel} session begins very soon. Join link is ready!`,
            type: "meeting",
            linkUrl: "/client-panel",
            meta: urgentPayload,
          }).catch(() => {});
          if (client?.email) {
            sendTransactionalEmail({
              to: client.email,
              subject: `5-Min Reminder: Join ${platLabel} with ${consultantName} Now`,
              badge: "Final 5-Min Reminder",
              heading: "Your Session Starts Soon!",
              intro: `Your ${platLabel} session with ${consultantName} begins in ${urgentPayload.minutesUntil} minute(s). Click below to join right away.`,
              details: [
                { label: "Advisor", value: consultantName },
                { label: "Platform", value: platLabel },
                { label: "Meeting Link", value: booking.meetingUrl },
                ...(booking.calendarUrl ? [{ label: "Calendar Invite", value: booking.calendarUrl }] : []),
              ],
              ctaText: "Join Meeting Now",
              ctaUrl: booking.meetingUrl,
              category: "meeting",
            }).catch(() => {});
          }

          if (consultantUserId) {
            emitToUser(consultantUserId, "meeting:reminder", urgentPayload);
            createNotification({
              userId: consultantUserId,
              title: `Starting in ${urgentPayload.minutesUntil} min! Join ${client?.name || "Client"}`,
              body: `Your ${platLabel} session begins very soon. Join link is ready!`,
              type: "meeting",
              linkUrl: "/consultancy-panel",
              meta: urgentPayload,
            }).catch(() => {});
          }
          if (consultantEmail) {
            sendTransactionalEmail({
              to: consultantEmail,
              subject: `5-Min Reminder: Join ${platLabel} with ${client?.name || "Client"} Now`,
              badge: "Final 5-Min Reminder",
              heading: "Your Client Session Starts Soon!",
              intro: `Your ${platLabel} session with ${client?.name || "Client"} begins in ${urgentPayload.minutesUntil} minute(s).`,
              details: [
                { label: "Client", value: client?.name || "Client" },
                { label: "Platform", value: platLabel },
                { label: "Meeting Link", value: booking.meetingUrl },
                ...(booking.calendarUrl ? [{ label: "Calendar Invite", value: booking.calendarUrl }] : []),
              ],
              ctaText: "Join Meeting Now",
              ctaUrl: booking.meetingUrl,
              category: "meeting",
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
            body: post.excerpt || "A new article is now live on the PairWork Insights blog.",
            type: "blog",
            linkUrl: `/blog/${post.slug}`,
            emailBadge: "PairWork Insights",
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
