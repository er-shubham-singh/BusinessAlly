import { Bid } from "../models/Bid.js";
import { Business } from "../models/Business.js";

const INACTIVE_STATUSES = ["declined", "withdrawn"];

/**
 * Recomputes a business's live bid count and total bid volume from active
 * Bid records, combined with any admin-entered base/external figures.
 */
export async function syncBusinessBidStats(businessId) {
  if (!businessId) return null;
  const business = await Business.findById(businessId).select(
    "adminBidAdjustCount adminBidAdjustAmountInr fundingRaisedInr"
  );
  if (!business) return null;

  const [agg] = await Bid.aggregate([
    {
      $match: {
        businessId: business._id,
        status: { $nin: INACTIVE_STATUSES },
      },
    },
    {
      $group: {
        _id: null,
        liveBidCount: { $sum: 1 },
        liveBidAmountInr: { $sum: "$amountInr" },
      },
    },
  ]);

  const liveBidCount = agg?.liveBidCount || 0;
  const liveBidAmountInr = agg?.liveBidAmountInr || 0;
  const baseCount = Math.max(0, Number(business.adminBidAdjustCount || 0));
  const baseAmount = Math.max(0, Number(business.adminBidAdjustAmountInr || 0));

  const bidCount = baseCount + liveBidCount;
  const totalBidAmountInr = baseAmount + liveBidAmountInr;

  await Business.updateOne(
    { _id: business._id },
    { $set: { bidCount, totalBidAmountInr } }
  );

  return {
    bidCount,
    totalBidAmountInr,
    liveBidCount,
    liveBidAmountInr,
    adminBidAdjustCount: baseCount,
    adminBidAdjustAmountInr: baseAmount,
  };
}

export async function attachLiveBidFallback(items) {
  if (!Array.isArray(items) || items.length === 0) return items;
  const ids = items.map((b) => b._id);
  const aggs = await Bid.aggregate([
    { $match: { businessId: { $in: ids }, status: { $nin: INACTIVE_STATUSES } } },
    {
      $group: {
        _id: "$businessId",
        liveBidCount: { $sum: 1 },
        liveBidAmountInr: { $sum: "$amountInr" },
      },
    },
  ]);
  const map = new Map(aggs.map((a) => [String(a._id), a]));

  return items.map((doc) => {
    const obj = typeof doc.toObject === "function" ? doc.toObject() : { ...doc };
    const agg = map.get(String(obj._id));
    const liveBidCount = agg?.liveBidCount || 0;
    const liveBidAmountInr = agg?.liveBidAmountInr || 0;
    const baseCount = Math.max(0, Number(obj.adminBidAdjustCount || 0));
    const baseAmount = Math.max(0, Number(obj.adminBidAdjustAmountInr || 0));
    obj.liveBidCount = liveBidCount;
    obj.liveBidAmountInr = liveBidAmountInr;
    obj.bidCount = baseCount + liveBidCount;
    obj.totalBidAmountInr = baseAmount + liveBidAmountInr;
    obj.bidType = obj.bidType || "Equity";
    obj.bidStatus = obj.bidStatus || "open";
    obj.minBidAmountInr = obj.minBidAmountInr || 10000;
    return obj;
  });
}

export function buildPortfolioSummary(bids) {
  let totalInvested = 0;
  let activePipeline = 0;
  let totalBidVolume = 0;
  let investedCount = 0;
  const backedSet = new Set();
  const byStageMap = {};
  const byIndustryMap = {};

  for (const item of bids) {
    const amt = Number(item.amountInr || 0);
    const status = normalizeBidStatus(item.status);
    if (status !== "declined") {
      totalBidVolume += amt;
    }
    if (status === "invested") {
      totalInvested += amt;
      investedCount += 1;
      const biz = item.businessId;
      if (biz?._id) backedSet.add(String(biz._id));
      const stageKey = biz?.lifecycleStage || item.stageInterest || "Early Revenue";
      byStageMap[stageKey] = (byStageMap[stageKey] || 0) + amt;
      const indKey = biz?.industry || "Other";
      byIndustryMap[indKey] = (byIndustryMap[indKey] || 0) + amt;
    } else if (["pending", "reviewed", "connected"].includes(status)) {
      activePipeline += amt;
    }
  }

  return {
    totalInvested,
    activePipeline,
    totalBidVolume,
    investedCount,
    businessesBacked: backedSet.size,
    byStage: Object.entries(byStageMap).map(([name, amount]) => ({ name, amount })),
    byIndustry: Object.entries(byIndustryMap)
      .map(([name, amount]) => ({ name, amount }))
      .sort((a, b) => b.amount - a.amount),
  };
}

export function normalizeBidStatus(status) {
  if (status === "submitted") return "pending";
  if (status === "under_review") return "reviewed";
  if (status === "accepted") return "invested";
  if (status === "withdrawn") return "declined";
  return status || "pending";
}
