import express from "express";
import { Bid } from "../models/Bid.js";
import { Business } from "../models/Business.js";
import { requireAuth } from "../middleware/auth.js";
import { asyncHandler, AppError } from "../middleware/errorHandler.js";
import {
  buildPortfolioSummary,
  normalizeBidStatus,
  syncBusinessBidStats,
} from "../utils/bidStats.js";
import { createNotification } from "../utils/notifications.js";
import { sendTransactionalEmail } from "../utils/mailer.js";
import { formatINR } from "../utils/helpers.js";

const router = express.Router();

const POPULATE_BUSINESS_FIELDS =
  "name slug lifecycleStage fundingRound originType industry askingAmountInr fundingRaisedInr valuationInr city coverImage bidCount totalBidAmountInr bidType bidStatus minBidAmountInr";

// Investor's own bids, business owner's received bids, or admin's all bids
router.get(
  "/mine",
  requireAuth,
  asyncHandler(async (req, res) => {
    if (req.user.role === "admin") {
      const bids = await Bid.find()
        .populate("businessId", POPULATE_BUSINESS_FIELDS)
        .sort({ createdAt: -1 })
        .limit(200)
        .lean();
      return res.json({
        success: true,
        items: bids,
        mode: "admin",
        summary: buildPortfolioSummary(bids),
      });
    }

    if (req.user.role === "investor") {
      const bids = await Bid.find({
        $or: [
          { investorUserId: req.user._id },
          ...(req.user.email ? [{ investorEmail: req.user.email.toLowerCase() }] : []),
        ],
      })
        .populate("businessId", POPULATE_BUSINESS_FIELDS)
        .sort({ createdAt: -1 })
        .lean();
      return res.json({
        success: true,
        items: bids,
        mode: "investor",
        summary: buildPortfolioSummary(bids),
      });
    }

    const myBusinesses = await Business.find({ ownerId: req.user._id }).select("_id").lean();
    const ids = myBusinesses.map((b) => b._id);
    const bids = await Bid.find({ businessId: { $in: ids } })
      .populate("businessId", POPULATE_BUSINESS_FIELDS)
      .sort({ createdAt: -1 })
      .lean();

    res.json({
      success: true,
      items: bids,
      mode: "business",
      summary: buildPortfolioSummary(bids),
    });
  })
);

// Update bid status (owner of the business or admin)
router.patch(
  "/:id/status",
  requireAuth,
  asyncHandler(async (req, res) => {
    const allowed = ["pending", "reviewed", "connected", "invested", "declined"];
    const nextStatus = normalizeBidStatus(req.body?.status);
    if (!allowed.includes(nextStatus)) {
      throw new AppError(400, "INVALID_STATUS", "Invalid bid status.");
    }

    const bid = await Bid.findById(req.params.id).populate("businessId", "ownerId name slug fundingRaisedInr");
    if (!bid) throw new AppError(404, "NOT_FOUND", "Bid record not found.");

    const isOwner =
      bid.businessId?.ownerId && String(bid.businessId.ownerId) === String(req.user._id);
    if (req.user.role !== "admin" && !isOwner) {
      throw new AppError(403, "FORBIDDEN", "Only the business owner or admin can update this bid status.");
    }

    const wasInvested = normalizeBidStatus(bid.status) === "invested";
    const becomingInvested = nextStatus === "invested";

    bid.status = nextStatus;
    if (req.body?.ownerResponse !== undefined) {
      bid.ownerResponse = String(req.body.ownerResponse).trim();
    }
    if (becomingInvested && !wasInvested) {
      bid.investedAt = new Date();
      if (bid.amountInr > 0 && bid.businessId?._id) {
        await Business.updateOne(
          { _id: bid.businessId._id },
          { $inc: { fundingRaisedInr: bid.amountInr } }
        );
      }
    } else if (wasInvested && !becomingInvested && bid.amountInr > 0 && bid.businessId?._id) {
      const nextRaised = Math.max(0, Number(bid.businessId.fundingRaisedInr || 0) - bid.amountInr);
      await Business.updateOne(
        { _id: bid.businessId._id },
        { $set: { fundingRaisedInr: nextRaised } }
      );
    }
    await bid.save();

    const bidStats = bid.businessId?._id ? await syncBusinessBidStats(bid.businessId._id) : null;

    if (bid.businessId) {
      const labelMap = {
        reviewed: "reviewed by the business team",
        connected: "connected for next steps",
        invested: "confirmed as invested",
        declined: "declined",
        pending: "moved back to pending",
      };
      const statusText = labelMap[nextStatus] || nextStatus;
      const bodyText = `Your ${formatINR(bid.amountInr)} bid on ${bid.businessId.name} has been ${statusText}.`;

      if (bid.investorUserId) {
        createNotification({
          userId: bid.investorUserId,
          type: "bid_status",
          title: `Bid status updated — ${bid.businessId.name}`,
          body: bodyText,
          linkUrl: "/investor-panel?tab=investments",
          meta: { status: nextStatus, bidId: String(bid._id), businessId: String(bid.businessId._id), tag: `bid-status-${bid._id}` },
        }).catch(() => {});
      }

      if (bid.investorEmail && !String(bid.investorEmail).toLowerCase().endsWith(".local")) {
        sendTransactionalEmail({
          to: bid.investorEmail,
          subject: `Bid status updated: ${bid.businessId.name} (${nextStatus.toUpperCase()})`,
          badge: "Bid Status Update",
          heading: `Your bid on ${bid.businessId.name} is now ${nextStatus.toUpperCase()}`,
          intro: bodyText,
          details: [
            { label: "Business", value: bid.businessId.name },
            { label: "Bid Amount", value: formatINR(bid.amountInr) },
            { label: "New Status", value: nextStatus.toUpperCase() },
            ...(bid.ownerResponse ? [{ label: "Response", value: bid.ownerResponse }] : []),
          ],
          ctaText: "View in Investor Panel",
          ctaUrl: "/investor-panel?tab=investments",
          category: "bid",
          respectUnsubscribe: false,
        }).catch(() => {});
      }
    }

    res.json({ success: true, message: "Bid status updated.", bid, bidStats });
  })
);

export default router;
