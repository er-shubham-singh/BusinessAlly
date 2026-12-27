import mongoose from "mongoose";
import { BID_TYPES, INVESTOR_TYPES } from "../config/constants.js";

const bidSchema = new mongoose.Schema(
  {
    businessId: { type: mongoose.Schema.Types.ObjectId, ref: "Business", required: true, index: true },
    investorUserId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null, index: true },
    investorName: { type: String, trim: true, default: "" },
    investorEmail: { type: String, lowercase: true, trim: true, default: "" },
    investorType: { type: String, enum: INVESTOR_TYPES, default: "Angel Investor" },
    organization: { type: String, trim: true, default: "" },
    location: { type: String, trim: true, default: "" },
    amountInr: { type: Number, required: true, min: 0 },
    equityPct: { type: Number, default: 0, min: 0, max: 100 },
    bidType: { type: String, enum: BID_TYPES, default: "Equity" },
    stageInterest: { type: String, trim: true, default: "" },
    message: { type: String, default: "", maxlength: 2000 },
    requestDataRoom: { type: Boolean, default: true },
    source: { type: String, enum: ["investor", "admin"], default: "investor" },
    status: {
      type: String,
      enum: ["pending", "reviewed", "connected", "invested", "declined", "submitted", "under_review", "accepted", "withdrawn"],
      default: "pending",
      index: true,
    },
    ownerResponse: { type: String, default: "" },
    investedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

bidSchema.index({ businessId: 1, createdAt: -1 });
bidSchema.index({ investorUserId: 1, createdAt: -1 });

export const Bid = mongoose.model("Bid", bidSchema);
