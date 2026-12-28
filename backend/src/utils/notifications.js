import { Notification } from "../models/System.js";
import { User } from "../models/User.js";
import { Bid } from "../models/Bid.js";
import { emitToUser } from "../socket/index.js";
import { sendTransactionalEmail } from "./mailer.js";
import { sendPushToUser, sendBroadcastPush } from "./firebasePush.js";
import { formatINR } from "./helpers.js";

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
    data: {
      notificationId: String(note._id),
      type,
      tag: meta?.tag || `${type}-${note._id}`,
    },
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
  emailBadge = "PairWork Update",
  ctaText = "View on PairWork",
  category = "broadcast",
}) {
  if (!audienceTargets || audienceTargets.length === 0 || audienceTargets.includes("none")) {
    return { notified: 0, inAppCount: 0, push: { sent: 0, skipped: true }, email: { sent: 0, failed: 0 } };
  }

  let users = [];
  const validRoles = ["business", "investor", "consultant", "partner", "client", "admin"];
  const isSelected = audienceTargets.includes("selected");
  const isGuestOnly = audienceTargets.includes("guest") && !audienceTargets.some((t) => ["all", ...validRoles].includes(t));

  if (Array.isArray(userIds) && userIds.length > 0) {
    users = await User.find({ _id: { $in: userIds }, isActive: true }).select("_id email name role").lean();
  } else if (isSelected) {
    users = [];
  } else if (!isGuestOnly) {
    const query = { isActive: true };
    if (!audienceTargets.includes("all")) {
      const roles = audienceTargets.filter((t) => validRoles.includes(t));
      query.role = { $in: roles };
    }
    users = await User.find(query).select("_id email name role").lean();
  }

  let inAppCount = 0;
  let emailSent = 0;
  let emailFailed = 0;
  let pushResult = { sent: 0, failed: 0, skipped: true, reason: "channel_disabled" };
  const detailsMap = new Map();

  for (const u of users) {
    const emailKey = String(u.email || "").toLowerCase();
    detailsMap.set(emailKey || String(u._id), {
      userId: String(u._id),
      name: u.name || "User",
      email: emailKey,
      role: u.role || "client",
      inApp: false,
      emailStatus: channels.email !== false ? "pending" : "skipped",
      emailReason: "",
    });
  }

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
        const k = String(u.email || "").toLowerCase() || String(u._id);
        if (detailsMap.has(k)) detailsMap.get(k).inApp = true;
      }
    }

    pushResult = await sendBroadcastPush({
      audienceTargets,
      userIds: users.length > 0 ? users.map((u) => String(u._id)) : userIds,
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
      if (!detailsMap.has(addr)) {
        detailsMap.set(addr, {
          userId: "",
          name: "External Email",
          email: addr,
          role: "external",
          inApp: false,
          emailStatus: "pending",
          emailReason: "",
        });
      }
      const row = detailsMap.get(addr);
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
        if (res.sent) {
          emailSent++;
          row.emailStatus = "delivered";
        } else {
          emailFailed++;
          row.emailStatus = "failed";
          row.emailReason = res.reason || "Not delivered";
        }
      } catch (err) {
        emailFailed++;
        row.emailStatus = "failed";
        row.emailReason = err?.message || "Send error";
      }
    }
  }

  const recipientDetails = Array.from(detailsMap.values());
  const deliveredUsers = recipientDetails.filter((r) => r.inApp || r.emailStatus === "delivered").length;
  const failedUsers = recipientDetails.filter(
    (r) => !r.inApp && r.emailStatus === "failed"
  ).length;

  return {
    notified: inAppCount || emailSent || pushResult.sent || 0,
    inAppCount,
    push: pushResult,
    email: { sent: emailSent, failed: emailFailed },
    deliverySummary: {
      totalTargeted: recipientDetails.length,
      delivered: deliveredUsers,
      notDelivered: failedUsers,
      emailDelivered: emailSent,
      emailFailed,
      inAppDelivered: inAppCount,
      pushDelivered: pushResult.sent || 0,
      pushFailed: pushResult.failed || 0,
      details: recipientDetails,
    },
  };
}

function isDeliverableEmail(email) {
  const clean = String(email || "").trim().toLowerCase();
  if (!clean || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) return false;
  if (clean.endsWith(".local")) return false;
  return true;
}

/**
 * When a new bid is placed on a business:
 * 1) Notify + EMAIL every other active bidder whether the new bid is HIGHER (outbid),
 *    LOWER (still leading), or EQUAL (matched).
 * 2) Notify + EMAIL the business's registered email (workEmail & owner email).
 * 3) Send confirmation EMAIL to the new bidder.
 */
export async function notifyBusinessBiddersOnNewBid({ business, newBid, actorUserId }) {
  if (!business?._id || !newBid) return;
  const newAmount = Number(newBid.amountInr || 0);
  if (newAmount <= 0) return;

  const businessLink = business.slug ? `/businesses/${business.slug}` : "/businesses";
  const newBidderEmail = String(newBid.investorEmail || "").trim().toLowerCase();
  const bidTypeLabel = newBid.bidType || business.bidType || "Equity";

  // 1) Fetch ALL other active bids on this same business (even offline/admin bids with investorEmail)
  const otherBids = await Bid.find({
    businessId: business._id,
    _id: { $ne: newBid._id },
    status: { $nin: ["declined", "withdrawn"] },
  })
    .select("investorUserId investorEmail amountInr investorName")
    .lean();

  // Deduplicate per bidder (by userId if present, else by email) keeping their highest previous bid
  const linkedUserIds = [...new Set(otherBids.map((b) => (b.investorUserId ? String(b.investorUserId) : "")).filter(Boolean))];
  const linkedUsers = linkedUserIds.length
    ? await User.find({ _id: { $in: linkedUserIds } }).select("_id email name").lean()
    : [];
  const userEmailMap = new Map(linkedUsers.map((u) => [String(u._id), String(u.email || "").trim().toLowerCase()]));

  const highestByKey = new Map();
  for (const bid of otherBids) {
    const uid = bid.investorUserId ? String(bid.investorUserId) : "";
    const email = String(bid.investorEmail || userEmailMap.get(uid) || "").trim().toLowerCase();
    // Skip the current actor placing the new bid
    if (actorUserId && uid && uid === String(actorUserId)) continue;
    if (newBidderEmail && email && email === newBidderEmail) continue;
    const key = uid || email;
    if (!key) continue;

    const amt = Number(bid.amountInr || 0);
    const prev = highestByKey.get(key);
    if (!prev || amt > prev.amount) {
      highestByKey.set(key, {
        userId: bid.investorUserId || null,
        email,
        name: bid.investorName || "Investor",
        amount: amt,
      });
    }
  }

  for (const { userId, email, name, amount: prevAmount } of highestByKey.values()) {
    const diff = Math.abs(newAmount - prevAmount);
    let title;
    let body;
    let comparison;
    let badge;
    let subject;

    if (newAmount > prevAmount) {
      comparison = "higher";
      badge = "Higher Bid Alert";
      title = `Higher bid on ${business.name}`;
      subject = `Higher bid alert on ${business.name} — ${formatINR(newAmount)}`;
      body = `Another investor just placed a ${formatINR(newAmount)} bid (${bidTypeLabel}) — ${formatINR(diff)} higher than your ${formatINR(prevAmount)} bid on ${business.name}.`;
    } else if (newAmount < prevAmount) {
      comparison = "lower";
      badge = "New Competing Bid";
      title = `New lower bid on ${business.name}`;
      subject = `New bid placed on ${business.name} (your bid still leads)`;
      body = `Another investor placed a ${formatINR(newAmount)} bid (${formatINR(diff)} below your ${formatINR(prevAmount)} bid) on ${business.name}. Your bid is still higher!`;
    } else {
      comparison = "equal";
      badge = "Matched Bid Alert";
      title = `Matched bid on ${business.name}`;
      subject = `Someone matched your bid on ${business.name} — ${formatINR(newAmount)}`;
      body = `Another investor just matched your ${formatINR(prevAmount)} bid on ${business.name}.`;
    }

    // In-App Panel + Firebase Mobile/Web Push (for registered users)
    if (userId) {
      createNotification({
        userId,
        type: comparison === "higher" ? "outbid" : "bid_competing",
        title,
        body,
        linkUrl: businessLink,
        meta: {
          comparison,
          newAmount,
          yourAmount: prevAmount,
          difference: diff,
          businessId: String(business._id),
          bidId: String(newBid._id),
          tag: `bid-comp-${business._id}`,
        },
      }).catch(() => {});
    }

    // Transactional EMAIL to previous bidder (guaranteed delivery)
    if (isDeliverableEmail(email)) {
      sendTransactionalEmail({
        to: email,
        subject,
        badge,
        heading: title,
        intro: `Hi ${name}, ${body}`,
        details: [
          { label: "Business", value: business.name },
          { label: "Your Previous Bid", value: formatINR(prevAmount) },
          { label: "New Competing Bid", value: formatINR(newAmount) },
          { label: "Bid Type", value: bidTypeLabel },
          ...(diff > 0 ? [{ label: "Difference", value: formatINR(diff) }] : []),
        ],
        ctaText: "View Business & Update Bid",
        ctaUrl: businessLink,
        category: "bid",
        respectUnsubscribe: false,
      }).catch(() => {});
    }
  }

  // 2) Notify + EMAIL the business's registered email(s) (business.workEmail & owner.email)
  let owner = null;
  if (business.ownerId) {
    owner = await User.findById(business.ownerId).select("_id name email").lean();
  }

  if (business.ownerId && (!actorUserId || String(business.ownerId) !== String(actorUserId))) {
    createNotification({
      userId: business.ownerId,
      type: "bid",
      title: `New bid received on ${business.name}`,
      body: `${newBid.investorName || "An investor"} placed a ${bidTypeLabel} bid of ${formatINR(newAmount)} on your business.`,
      linkUrl: "/business-panel/bids",
      meta: {
        newAmount,
        bidType: bidTypeLabel,
        businessId: String(business._id),
        bidId: String(newBid._id),
        tag: `biz-bid-${business._id}`,
      },
    }).catch(() => {});
  }

  const businessEmails = new Set();
  if (isDeliverableEmail(business.workEmail)) {
    businessEmails.add(String(business.workEmail).trim().toLowerCase());
  }
  if (owner && isDeliverableEmail(owner.email)) {
    businessEmails.add(String(owner.email).trim().toLowerCase());
  }
  // Never spam the business if the owner placed a test bid with their own email
  if (newBidderEmail && businessEmails.size > 1) {
    businessEmails.delete(newBidderEmail);
  }

  for (const recipientEmail of businessEmails) {
    sendTransactionalEmail({
      to: recipientEmail,
      subject: `New bid on ${business.name}: ${formatINR(newAmount)} (${bidTypeLabel})`,
      badge: "New Investor Bid",
      heading: `You received a new bid on ${business.name}`,
      intro: `${newBid.investorName || "An investor"}${newBid.organization ? ` (${newBid.organization})` : ""} placed a ${bidTypeLabel} bid of ${formatINR(newAmount)} on your listed business.`,
      details: [
        { label: "Business", value: business.name },
        { label: "Investor Name", value: newBid.investorName || "Investor" },
        { label: "Investor Type", value: newBid.investorType || "Angel Investor" },
        { label: "Bid Amount", value: formatINR(newAmount) },
        { label: "Bid Type", value: bidTypeLabel },
        ...(newBid.equityPct > 0 ? [{ label: "Equity Offered", value: `${newBid.equityPct}%` }] : []),
        ...(newBid.message ? [{ label: "Investor Note", value: newBid.message }] : []),
      ],
      ctaText: "Review Incoming Bids",
      ctaUrl: "/business-panel/bids",
      category: "bid",
      respectUnsubscribe: false,
    }).catch(() => {});
  }

  // 3) Send confirmation EMAIL to the new bidder
  if (isDeliverableEmail(newBidderEmail)) {
    sendTransactionalEmail({
      to: newBidderEmail,
      subject: `Bid confirmed: ${formatINR(newAmount)} on ${business.name}`,
      badge: "Bid Confirmation",
      heading: `Your bid on ${business.name} is placed`,
      intro: `We have recorded your ${bidTypeLabel} bid of ${formatINR(newAmount)} and notified ${business.name}. You'll receive instant email & panel alerts if another investor places a competing bid or when the business responds.`,
      details: [
        { label: "Business", value: business.name },
        { label: "Your Bid Amount", value: formatINR(newAmount) },
        { label: "Bid Type", value: bidTypeLabel },
        ...(newBid.equityPct > 0 ? [{ label: "Equity %", value: `${newBid.equityPct}%` }] : []),
        { label: "Status", value: String(newBid.status || "pending").toUpperCase() },
      ],
      ctaText: "Track in Investor Panel",
      ctaUrl: "/investor-panel?tab=investments",
      category: "bid",
      respectUnsubscribe: false,
    }).catch(() => {});
  }
}
