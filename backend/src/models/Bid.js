import mongoose from "mongoose";

const bidSchema = new mongoose.Schema(
  {
    businessId: { type: mongoose.Schema.Types.ObjectId, ref: "Business", required: true },
    investorUserId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    amountInr: { type: Number, required: true },
    equityPct: { type: Number, default: 0 },
    message: { type: String, default: "" },
    status: {
      type: String,
      enum: ["submitted", "under_review", "accepted", "declined", "withdrawn"],
      default: "submitted",
    },
    ownerResponse: { type: String, default: "" },
  },
  { timestamps: true }
);

bidSchema.index({ businessId: 1, createdAt: -1 });
bidSchema.index({ investorUserId: 1, createdAt: -1 });

export const Bid = mongoose.model("Bid", bidSchema);
