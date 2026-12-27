import { Notification } from "../models/System.js";
import { User } from "../models/User.js";
import { emitToUser } from "../socket/index.js";
import { sendTransactionalEmail } from "./mailer.js";
import { sendPushToUser, sendBroadcastPush } from "./firebasePush.js";

export async function createNotification({ userId, title, body, type = "system", linkUrl = "", meta = {} }) {
  if (!userId) return null;
  const note = await Notification.create({ userId, title, body, type, linkUrl, meta });
  emitToUser(userId, "notification:new", note);
  // Mirror to Firebase FCM Push (Web + React Native Android/iOS notification bar)
  sendPushToUser(userId, {
    title,
    body,
    link: linkUrl || "/",
    tag: meta?.tag || `${type}-${note._id}`,
    data: { notificationId: String(note._id), type },
  }).catch(() => {});
  return note;
}

export async function broadcastToAudience({
  audienceTargets = ["all"],
  userIds = [],
  extraEmails = [],
  channels = { push: true, email: true },
  title,
  body,
  type = "broadcast",
  linkUrl = "/",
  emailBadge = "BusinessAlly Update",
  ctaText = "View on BusinessAlly",
  category = "broadcast",
}) {
  if (!audienceTargets || audienceTargets.length === 0 || audienceTargets.includes("none")) {
    return { notified: 0, inAppCount: 0, push: { sent: 0, skipped: true }, email: { sent: 0, failed: 0 } };
  }

  let users = [];
  const isSelected = audienceTargets.includes("selected");
  const isGuestOnly = audienceTargets.includes("guest") && !audienceTargets.some((t) => ["all", "business", "consultant", "client", "admin"].includes(t));

  if (isSelected) {
    users = userIds.length
      ? await User.find({ _id: { $in: userIds }, isActive: true }).select("_id email name role").lean()
      : [];
  } else if (!isGuestOnly) {
    const query = { isActive: true };
    if (!audienceTargets.includes("all")) {
      const roles = audienceTargets.filter((t) => ["business", "consultant", "client", "admin"].includes(t));
      query.role = { $in: roles };
    }
    users = await User.find(query).select("_id email name role").lean();
  }

  let inAppCount = 0;
  let emailSent = 0;
  let emailFailed = 0;
  let pushResult = { sent: 0, failed: 0, skipped: true, reason: "channel_disabled" };

  if (channels.push !== false) {
    if (users.length > 0) {
      const docs = users.map((u) => ({
        userId: u._id,
        title,
        body,
        type,
        linkUrl,
        isRead: false,
      }));
      const inserted = await Notification.insertMany(docs, { ordered: false }).catch(() => []);
      for (let i = 0; i < users.length; i++) {
        const u = users[i];
        const savedDoc = inserted[i];
        emitToUser(u._id, "notification:new", {
          _id: savedDoc ? String(savedDoc._id) : `bc-${Date.now()}-${i}`,
          title,
          body,
          type,
          linkUrl,
          isRead: false,
          createdAt: savedDoc?.createdAt || new Date(),
        });
        inAppCount++;
      }
    }

    pushResult = await sendBroadcastPush({
      audienceTargets,
      userIds,
      title,
      body,
      link: linkUrl,
      data: { type },
    });
  }

  if (channels.email !== false) {
    const recipientEmails = Array.from(
      new Set([
        ...users.map((u) => String(u.email || "").toLowerCase()).filter(Boolean),
        ...(Array.isArray(extraEmails) ? extraEmails.map((e) => String(e || "").trim().toLowerCase()).filter(Boolean) : []),
      ])
    );

    for (const addr of recipientEmails) {
      try {
        const res = await sendTransactionalEmail({
          to: addr,
          subject: title,
          badge: emailBadge,
          heading: title,
          intro: body,
          ctaText,
          ctaUrl: linkUrl,
          category,
        });
        if (res.sent) emailSent++;
        else emailFailed++;
      } catch {
        emailFailed++;
      }
    }
  }

  return {
    notified: inAppCount || emailSent || pushResult.sent || 0,
    inAppCount,
    push: pushResult,
    email: { sent: emailSent, failed: emailFailed },
  };
}
