import express from "express";
import { ContactUnlock } from "../models/ContactUnlock.js";
import { CreditTransaction } from "../models/CreditTransaction.js";
import { Conversation, Message } from "../models/Chat.js";
import { Business } from "../models/Business.js";
import { Investor } from "../models/Investor.js";
import { Consultant } from "../models/Consultant.js";
import { Founder } from "../models/Founder.js";
import { CoFounder } from "../models/CoFounder.js";
import { PartnerProfile } from "../models/PartnerProfile.js";
import { User } from "../models/User.js";
import { requireAuth } from "../middleware/auth.js";
import { asyncHandler, AppError } from "../middleware/errorHandler.js";
import { getCreditCostForTarget, buildWhatsAppUrl } from "../utils/helpers.js";
import { emitToConversation, emitToUser } from "../socket/index.js";
import { createNotification } from "../utils/notifications.js";
import { sendTransactionalEmail } from "../utils/mailer.js";

const router = express.Router();

async function resolveTarget(targetType, targetId) {
  if (targetType === "business") {
    const doc = await Business.findById(targetId).populate("ownerId", "email name isEmailVerified whatsappNumber phone").lean();
    if (!doc) return null;
    return {
      doc,
      email: doc.workEmail || doc.ownerId?.email,
      whatsappNumber: doc.whatsappNumber || doc.ownerId?.whatsappNumber || doc.ownerId?.phone || "",
      name: doc.name,
      userId: doc.ownerId?._id || null,
      isVerifiedUser: Boolean(doc.ownerId?.isEmailVerified),
    };
  }
  if (targetType === "investor") {
    const doc = await Investor.findById(targetId).lean();
    if (!doc) return null;
    const owner = doc.userId ? await User.findById(doc.userId).select("_id email isEmailVerified whatsappNumber phone").lean() : null;
    return {
      doc,
      email: doc.email || owner?.email,
      whatsappNumber: owner?.whatsappNumber || owner?.phone || "",
      name: doc.name,
      userId: owner?._id || null,
      isVerifiedUser: Boolean(owner?.isEmailVerified),
    };
  }
  if (targetType === "consultant") {
    const doc = await Consultant.findById(targetId).lean();
    if (!doc) return null;
    const owner = doc.userId ? await User.findById(doc.userId).select("_id isEmailVerified whatsappNumber phone").lean() : null;
    return {
      doc,
      email: doc.email,
      whatsappNumber: doc.phone || owner?.whatsappNumber || owner?.phone || "",
      name: doc.name,
      userId: owner?._id || null,
      isVerifiedUser: Boolean(owner?.isEmailVerified),
    };
  }
  if (targetType === "founder") {
    const doc = await Founder.findById(targetId).lean();
    if (!doc) return null;
    const owner = doc.userId ? await User.findById(doc.userId).select("_id isEmailVerified whatsappNumber phone").lean() : null;
    return {
      doc,
      email: doc.email,
      whatsappNumber: owner?.whatsappNumber || owner?.phone || "",
      name: doc.name,
      userId: owner?._id || null,
      isVerifiedUser: Boolean(owner?.isEmailVerified),
    };
  }
  if (targetType === "cofounder") {
    const doc = await CoFounder.findById(targetId).lean();
    if (!doc) return null;
    const owner = doc.userId ? await User.findById(doc.userId).select("_id isEmailVerified whatsappNumber phone").lean() : null;
    return {
      doc,
      email: doc.email,
      whatsappNumber: owner?.whatsappNumber || owner?.phone || "",
      name: doc.name,
      userId: owner?._id || null,
      isVerifiedUser: Boolean(owner?.isEmailVerified),
    };
  }
  if (targetType === "partner") {
    const doc = await PartnerProfile.findById(targetId).lean();
    if (!doc) return null;
    const owner = doc.userId ? await User.findById(doc.userId).select("_id email isEmailVerified whatsappNumber phone").lean() : null;
    return {
      doc,
      email: doc.email || owner?.email,
      whatsappNumber: doc.whatsappNumber || owner?.whatsappNumber || owner?.phone || "",
      name: doc.name,
      userId: owner?._id || null,
      isVerifiedUser: Boolean(owner?.isEmailVerified),
    };
  }
  return null;
}

// sendCreditEmail: tiered one-time deduction + Internshala-style chat thread sync + sender copy + refund protection
router.post(
  "/email",
  requireAuth,
  asyncHandler(async (req, res) => {
    const { targetType, targetId, subject, message } = req.body || {};
    if (!targetType || !targetId || !subject || !message) {
      throw new AppError(400, "MISSING_FIELDS", "Target, subject, and message are required.");
    }

    const resolved = await resolveTarget(targetType, targetId);
    if (!resolved || !resolved.email) {
      throw new AppError(404, "NO_EMAIL", "Recipient email address is not available.");
    }

    const existingUnlock = await ContactUnlock.findOne({
      userId: req.user._id,
      targetType,
      targetId: String(targetId),
    }).lean();

    let deducted = 0;
    let tier = "Unlocked (Free Follow-up)";
    if (!existingUnlock && req.user.role !== "admin") {
      const pricing = getCreditCostForTarget(targetType, resolved.doc);
      tier = pricing.tier;
      if (req.user.credits < pricing.credits) {
        throw new AppError(
          402,
          "LOW_CREDITS",
          `You need ${pricing.credits} credits (${pricing.tier}) to email ${resolved.name}. Current balance: ${req.user.credits}.`,
          { requiredCredits: pricing.credits, currentCredits: req.user.credits, tier: pricing.tier }
        );
      }
      req.user.credits -= pricing.credits;
      await req.user.save();
      deducted = pricing.credits;

      await ContactUnlock.create({
        userId: req.user._id,
        targetType,
        targetId: String(targetId),
        channel: "mail",
        creditsPaid: deducted,
        tier,
      });
      await CreditTransaction.create({
        userId: req.user._id,
        type: "spend",
        amount: -deducted,
        balanceAfter: req.user.credits,
        reason: `Outreach email to ${resolved.name} (${tier})`,
        targetType,
        targetId: String(targetId),
        channel: "mail",
      });
    }

    // Internshala-style: if recipient has a registered PairWork account, also mirror into /chat so they can reply in-app!
    let conversationId = null;
    if (resolved.userId && String(resolved.userId) !== String(req.user._id)) {
      let conv = await Conversation.findOne({
        participants: { $all: [req.user._id, resolved.userId], $size: 2 },
      });
      if (!conv) {
        conv = await Conversation.create({
          participants: [req.user._id, resolved.userId],
          contextType: targetType,
          contextId: String(targetId),
          contextTitle: resolved.name,
        });
      }
      const msg = await Message.create({
        conversationId: conv._id,
        senderId: req.user._id,
        receiverId: resolved.userId,
        body: `[${String(subject).trim()}]\n\n${String(message).trim()}`,
        mirroredByEmail: true,
      });
      conv.lastMessageText = msg.body;
      conv.lastMessageAt = new Date();
      const prevUnread = Number(conv.unreadCounts.get(String(resolved.userId)) || 0);
      conv.unreadCounts.set(String(resolved.userId), prevUnread + 1);
      await conv.save();

      conversationId = String(conv._id);
      emitToConversation(conv._id, "chat:message", msg);
      emitToUser(resolved.userId, "chat:message", { ...msg.toObject(), senderName: req.user.name });

      await createNotification({
        userId: resolved.userId,
        title: `New message from ${req.user.name}`,
        body: String(subject).trim(),
        type: "chat",
        linkUrl: `/chat?c=${conv._id}`,
      });
    }

    // Deliver email to recipient (with Reply-To + direct link to reply in /chat)
    const sendResult = await sendTransactionalEmail({
      to: resolved.email,
      replyTo: req.user.email,
      subject: String(subject).trim(),
      badge: "New Message on PairWork",
      heading: `${req.user.name} sent you a message`,
      intro: String(message).trim(),
      details: [
        { label: "From", value: `${req.user.name} (${req.user.companyName || req.user.role})` },
        { label: "Subject", value: String(subject).trim() },
        { label: "Reply Email", value: req.user.email },
      ],
      ctaText: conversationId ? `Reply to ${req.user.name}` : "View on PairWork",
      ctaUrl: conversationId ? `/chat?c=${conversationId}` : "/",
      footnote: conversationId
        ? "Reply inside PairWork Chat — both sides receive instant email alerts on every reply."
        : "You can reply directly to the sender's email above.",
      category: "outreach",
    });

    // Refund protection if delivery failed or recipient unsubscribed
    if (!sendResult.sent && deducted > 0) {
      req.user.credits += deducted;
      await req.user.save();
      await ContactUnlock.deleteOne({
        userId: req.user._id,
        targetType,
        targetId: String(targetId),
        channel: "mail",
      });
      await CreditTransaction.create({
        userId: req.user._id,
        type: "refund",
        amount: deducted,
        balanceAfter: req.user.credits,
        reason: `Auto-refund: email to ${resolved.name} could not be delivered (${sendResult.reason})`,
        targetType,
        targetId: String(targetId),
        channel: "mail",
      });
      throw new AppError(
        400,
        "DELIVERY_FAILED_REFUNDED",
        `Email could not be delivered (${sendResult.reason}). ${deducted} credits have been automatically refunded to your balance.`
      );
    }

    // Non-blocking sender confirmation copy
    sendTransactionalEmail({
      to: req.user.email,
      subject: `[Copy] Sent to ${resolved.name}: ${subject}`,
      badge: "Outreach Confirmation",
      heading: "Your Message Was Delivered",
      intro: `Here is a confirmation copy of the message you sent to ${resolved.name}. You'll get an email notification automatically when they reply.`,
      details: [
        { label: "Recipient", value: resolved.name },
        { label: "Subject", value: subject },
        { label: "Credits Used", value: deducted === 0 ? "0 credits (already unlocked)" : `${deducted} credits` },
        { label: "Remaining Balance", value: `${req.user.credits} credits` },
      ],
      ctaText: conversationId ? "Open Chat Thread" : "Go to Dashboard",
      ctaUrl: conversationId ? `/chat?c=${conversationId}` : "/business-panel",
      footnote: "Future follow-ups to this same contact are free (0 credits).",
      category: "outreach_copy",
      respectUnsubscribe: false,
    }).catch(() => {});

    res.json({
      success: true,
      creditsUsed: deducted,
      tier,
      remainingCredits: req.user.credits,
      conversationId,
      message: `Email delivered to ${resolved.name}! Confirmation copy sent to ${req.user.email}.`,
    });
  })
);

// Direct WhatsApp chat unlock (one-time credit deduction shared across details/mail/chat/whatsapp)
router.post(
  "/whatsapp",
  requireAuth,
  asyncHandler(async (req, res) => {
    const { targetType, targetId, message = "" } = req.body || {};
    const validTypes = ["business", "investor", "consultant", "founder", "cofounder", "partner"];
    if (!validTypes.includes(targetType) || !targetId) {
      throw new AppError(400, "INVALID_TARGET", "Valid targetType and targetId are required.");
    }

    const resolved = await resolveTarget(targetType, targetId);
    if (!resolved) throw new AppError(404, "NOT_FOUND", "Profile not found.");

    if (!resolved.whatsappNumber) {
      throw new AppError(404, "NO_WHATSAPP", "WhatsApp number is not available for this profile yet.");
    }

    const isAdminOrOwner =
      req.user.role === "admin" || (resolved.userId && String(resolved.userId) === String(req.user._id));

    const existingUnlock = await ContactUnlock.findOne({
      userId: req.user._id,
      targetType,
      targetId: String(targetId),
    }).lean();

    let deducted = 0;
    let tier = "Unlocked (Free)";
    if (!isAdminOrOwner && !existingUnlock) {
      const pricing = getCreditCostForTarget(targetType, resolved.doc);
      tier = pricing.tier;
      if (req.user.credits < pricing.credits) {
        throw new AppError(
          402,
          "LOW_CREDITS",
          `You need ${pricing.credits} credits (${pricing.tier}) to open WhatsApp with ${resolved.name}. Current balance: ${req.user.credits}.`,
          { requiredCredits: pricing.credits, currentCredits: req.user.credits, tier: pricing.tier }
        );
      }
      req.user.credits -= pricing.credits;
      await req.user.save();
      deducted = pricing.credits;

      await ContactUnlock.create({
        userId: req.user._id,
        targetType,
        targetId: String(targetId),
        channel: "whatsapp",
        creditsPaid: deducted,
        tier,
      });
      await CreditTransaction.create({
        userId: req.user._id,
        type: "spend",
        amount: -deducted,
        balanceAfter: req.user.credits,
        reason: `Unlocked WhatsApp chat with ${resolved.name} (${tier})`,
        targetType,
        targetId: String(targetId),
        channel: "whatsapp",
      });
    }

    const prefill =
      String(message || "").trim() ||
      `Hi ${resolved.name}, I found your profile on PairWork and would love to connect!`;
    const waUrl = buildWhatsAppUrl(resolved.whatsappNumber, prefill);
    if (!waUrl) {
      throw new AppError(400, "INVALID_WHATSAPP", "The saved WhatsApp number is invalid.");
    }

    res.json({
      success: true,
      whatsappNumber: resolved.whatsappNumber,
      waUrl,
      creditsUsed: deducted,
      alreadyUnlocked: Boolean(isAdminOrOwner || existingUnlock),
      tier,
      remainingCredits: req.user.credits,
      message:
        deducted > 0
          ? `WhatsApp unlocked for ${resolved.name}! (${deducted} cr deducted — free forever after this.)`
          : `Opening WhatsApp chat with ${resolved.name} (0 cr — already unlocked).`,
    });
  })
);

export default router;
