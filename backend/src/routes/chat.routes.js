import express from "express";
import { Conversation, Message } from "../models/Chat.js";
import { User } from "../models/User.js";
import { ContactUnlock } from "../models/ContactUnlock.js";
import { CreditTransaction } from "../models/CreditTransaction.js";
import { requireAuth } from "../middleware/auth.js";
import { asyncHandler, AppError } from "../middleware/errorHandler.js";
import { getCreditCostForTarget } from "../utils/helpers.js";
import { emitToConversation, emitToUser } from "../socket/index.js";
import { sendTransactionalEmail } from "../utils/mailer.js";
import { createNotification } from "../utils/notifications.js";

const router = express.Router();

// Unlock status check (checks both User ID and Business/Profile context ID + existing conversations)
router.get(
  "/unlock-status",
  requireAuth,
  asyncHandler(async (req, res) => {
    const { recipientType = "user", recipientId = "", contextId = "" } = req.query;
    if (req.user.role === "admin") {
      return res.json({
        success: true,
        data: { chatUnlocked: true, emailUnlocked: true, canChat: true, tierLabel: "Admin", creditCost: 0 },
      });
    }
    const idCandidates = [String(recipientId || ""), String(contextId || "")].filter(Boolean);
    const [chatUnlock, mailUnlock, existingConv] = await Promise.all([
      idCandidates.length
        ? ContactUnlock.findOne({ userId: req.user._id, targetId: { $in: idCandidates }, channel: "chat" }).lean()
        : null,
      idCandidates.length
        ? ContactUnlock.findOne({ userId: req.user._id, targetId: { $in: idCandidates }, channel: "mail" }).lean()
        : null,
      recipientId
        ? Conversation.exists({ participants: { $all: [req.user._id, recipientId], $size: 2 } })
        : null,
    ]);
    const pricing = getCreditCostForTarget(String(recipientType), {});
    res.json({
      success: true,
      data: {
        chatUnlocked: Boolean(chatUnlock || existingConv),
        emailUnlocked: Boolean(mailUnlock),
        canChat: true,
        tierLabel: pricing.tier,
        creditCost: pricing.credits,
      },
    });
  })
);

// List user's conversations
router.get(
  "/conversations",
  requireAuth,
  asyncHandler(async (req, res) => {
    const convs = await Conversation.find({ participants: req.user._id })
      .populate("participants", "name email role companyName title avatarUrl isEmailVerified")
      .sort({ lastMessageAt: -1 })
      .lean();

    const items = convs
      .filter((c) => c.participants.some((p) => String(p._id) !== String(req.user._id)))
      .map((c) => {
        const other = c.participants.find((p) => String(p._id) !== String(req.user._id));
        const unread = c.unreadCounts ? Number(c.unreadCounts[String(req.user._id)] || 0) : 0;
        return { ...c, otherParticipant: other, unreadCount: unread };
      });

    res.json({ success: true, items });
  })
);

// Start or fetch conversation (enforces strict CHAT_UNAVAILABLE for unverified targets + one-time credit unlock)
router.post(
  "/conversations",
  requireAuth,
  asyncHandler(async (req, res) => {
    const {
      targetUserId,
      targetType = "user",
      targetId = "",
      contextTitle = "",
      targetProfile = {},
      initialMessage = "",
    } = req.body || {};

    if (!targetUserId) {
      throw new AppError(
        403,
        "CHAT_UNAVAILABLE",
        "Direct chat is unavailable because this profile is not linked to a verified PairWork account. Please use Mail outreach instead."
      );
    }

    const receiver = await User.findById(targetUserId);
    if (!receiver || !receiver.isEmailVerified) {
      throw new AppError(
        403,
        "CHAT_UNAVAILABLE",
        "Direct chat is only available with registered users who have verified their email address."
      );
    }

    if (String(receiver._id) === String(req.user._id)) {
      throw new AppError(
        400,
        "SELF_CHAT",
        "You cannot start a chat with your own account. Sign in as a different user to message this listing."
      );
    }

    let conv = await Conversation.findOne({
      participants: { $all: [req.user._id, receiver._id], $size: 2 },
    });

    const unlockKeyId = String(targetId || targetUserId);
    const existingUnlock = await ContactUnlock.findOne({
      userId: req.user._id,
      targetType,
      targetId: unlockKeyId,
    }).lean();

    let creditsCharged = 0;
    if (!existingUnlock && req.user.role !== "admin" && String(receiver._id) !== String(req.user._id)) {
      const { credits, tier } = getCreditCostForTarget(targetType, targetProfile);
      if (req.user.credits < credits) {
        throw new AppError(
          402,
          "LOW_CREDITS",
          `You need ${credits} credits (${tier}) to unlock chat with ${receiver.name}. Your balance is ${req.user.credits} credits.`,
          { requiredCredits: credits, currentCredits: req.user.credits, tier }
        );
      }
      req.user.credits -= credits;
      await req.user.save();
      creditsCharged = credits;

      await ContactUnlock.create({
        userId: req.user._id,
        targetType,
        targetId: unlockKeyId,
        channel: "chat",
        creditsPaid: credits,
        tier,
      });
      await CreditTransaction.create({
        userId: req.user._id,
        type: "spend",
        amount: -credits,
        balanceAfter: req.user.credits,
        reason: `Unlocked chat with ${receiver.name} (${tier})`,
        targetType,
        targetId: unlockKeyId,
        channel: "chat",
      });
    }

    if (!conv) {
      conv = await Conversation.create({
        participants: [req.user._id, receiver._id],
        contextType: targetType,
        contextId: unlockKeyId,
        contextTitle: contextTitle || receiver.companyName || receiver.name,
      });
    }

    // Mirror first message to receiver's email (Internshala-style with Reply-To + direct thread CTA)
    if (initialMessage && initialMessage.trim()) {
      const msg = await Message.create({
        conversationId: conv._id,
        senderId: req.user._id,
        receiverId: receiver._id,
        body: initialMessage.trim(),
        mirroredByEmail: true,
      });
      conv.lastMessageText = msg.body;
      conv.lastMessageAt = new Date();
      if (!conv.emailAlertCounts) conv.emailAlertCounts = new Map();
      if (!conv.lastEmailAlertAt) conv.lastEmailAlertAt = new Map();
      const rKey = String(receiver._id);
      const sentInitCount = Number(conv.emailAlertCounts.get(rKey) || 0);
      if (receiver.email && sentInitCount < 2) {
        conv.emailAlertCounts.set(rKey, sentInitCount + 1);
        conv.lastEmailAlertAt.set(rKey, new Date());
        sendTransactionalEmail({
          to: receiver.email,
          replyTo: req.user.email,
          subject: `New message from ${req.user.name} on PairWork`,
          badge: "Direct Message",
          heading: `${req.user.name} sent you a message`,
          intro: msg.body,
          details: [
            { label: "From", value: `${req.user.name} (${req.user.companyName || req.user.role})` },
            { label: "Context", value: conv.contextTitle || "Direct Outreach" },
          ],
          ctaText: `Reply to ${req.user.name}`,
          ctaUrl: `/chat?c=${conv._id}`,
          footnote: "Reply in PairWork Chat for instant real-time messaging (email alerts are capped at 2 per thread to keep your inbox clean).",
          category: "chat",
        }).catch(() => {});
      }
      await conv.save();
      emitToConversation(conv._id, "chat:message", msg);
      emitToUser(receiver._id, "chat:message", msg);
    }

    const populated = await Conversation.findById(conv._id)
      .populate("participants", "name email role companyName title avatarUrl isEmailVerified")
      .lean();

    res.json({
      success: true,
      conversation: populated,
      creditsCharged,
      remainingCredits: req.user.credits,
    });
  })
);

// Messages for a conversation
router.get(
  "/conversations/:id/messages",
  requireAuth,
  asyncHandler(async (req, res) => {
    const conv = await Conversation.findById(req.params.id);
    if (!conv) throw new AppError(404, "NOT_FOUND", "Conversation not found.");
    if (!conv.participants.some((p) => String(p) === String(req.user._id)) && req.user.role !== "admin") {
      throw new AppError(403, "FORBIDDEN", "Not a participant in this conversation.");
    }
    const messages = await Message.find({ conversationId: conv._id }).sort({ createdAt: 1 }).lean();
    conv.unreadCounts.set(String(req.user._id), 0);
    await conv.save();
    res.json({ success: true, messages });
  })
);

// Send message (follow-ups are FREE after initial unlock; mirrored to receiver email!)
router.post(
  "/conversations/:id/messages",
  requireAuth,
  asyncHandler(async (req, res) => {
    const { body } = req.body || {};
    if (!body || !String(body).trim()) {
      throw new AppError(400, "EMPTY_MESSAGE", "Message cannot be empty.");
    }
    const conv = await Conversation.findById(req.params.id);
    if (!conv) throw new AppError(404, "NOT_FOUND", "Conversation not found.");
    if (!conv.participants.some((p) => String(p) === String(req.user._id))) {
      throw new AppError(403, "FORBIDDEN", "Not a participant in this conversation.");
    }

    const receiverId = conv.participants.find((p) => String(p) !== String(req.user._id));
    if (!receiverId) {
      throw new AppError(
        400,
        "INVALID_CONVERSATION",
        "This conversation has no other participant (cannot message yourself). Please message a different user account."
      );
    }
    const receiver = await User.findById(receiverId).select("name email role isEmailVerified").lean();

    const msg = await Message.create({
      conversationId: conv._id,
      senderId: req.user._id,
      receiverId,
      body: String(body).trim(),
      mirroredByEmail: true,
    });

    conv.lastMessageText = msg.body;
    conv.lastMessageAt = new Date();
    const prevUnread = Number(conv.unreadCounts.get(String(receiverId)) || 0);
    conv.unreadCounts.set(String(receiverId), prevUnread + 1);
    await conv.save();

    emitToConversation(conv._id, "chat:message", msg);
    emitToUser(receiverId, "chat:message", { ...msg.toObject(), senderName: req.user.name });

    // Check if this is a reply vs brand-new message for Internshala-style subject
    const messageCount = await Message.countDocuments({ conversationId: conv._id });
    const isReply = messageCount > 1;

    await createNotification({
      userId: receiverId,
      title: isReply ? `${req.user.name} replied to your message` : `New message from ${req.user.name}`,
      body: msg.body.slice(0, 120),
      type: "chat",
      linkUrl: `/chat?c=${conv._id}`,
    });

    // Cap email alerts at MAX 2 per recipient per conversation (15-min cooldown) to protect Zoho email credits.
    // Real-time Socket.IO, in-app bell & push notifications still fire on EVERY message.
    const rKey = String(receiverId);
    const sentCount = Number(conv.emailAlertCounts?.get(rKey) || 0);
    const lastSentAt = conv.lastEmailAlertAt?.get(rKey) ? new Date(conv.lastEmailAlertAt.get(rKey)).getTime() : 0;
    const cooldownPassed = Date.now() - lastSentAt >= 15 * 60 * 1000;

    if (receiver?.email && sentCount < 2 && (sentCount === 0 || cooldownPassed)) {
      if (!conv.emailAlertCounts) conv.emailAlertCounts = new Map();
      if (!conv.lastEmailAlertAt) conv.lastEmailAlertAt = new Map();
      conv.emailAlertCounts.set(rKey, sentCount + 1);
      conv.lastEmailAlertAt.set(rKey, new Date());
      await conv.save();

      sendTransactionalEmail({
        to: receiver.email,
        replyTo: req.user.email,
        subject: isReply
          ? `${req.user.name} replied to your message on PairWork`
          : `New message from ${req.user.name} on PairWork`,
        badge: isReply ? "New Reply" : "New Message",
        heading: isReply
          ? `${req.user.name} replied to you on PairWork`
          : `${req.user.name} sent you a message`,
        intro: msg.body,
        details: [
          { label: "From", value: `${req.user.name} (${req.user.companyName || req.user.role})` },
          { label: "Topic", value: conv.contextTitle || "Direct Conversation" },
          { label: "Sender Email", value: req.user.email },
        ],
        ctaText: `Reply to ${req.user.name}`,
        ctaUrl: `/chat?c=${conv._id}`,
        footnote:
          sentCount + 1 >= 2
            ? "To save your inbox, further replies in this thread will notify you inside PairWork Chat & push notifications."
            : "Reply in PairWork Chat so your full thread stays synced.",
        category: "chat",
      }).catch(() => {});
    }

    res.status(201).json({ success: true, message: msg });
  })
);

export default router;
