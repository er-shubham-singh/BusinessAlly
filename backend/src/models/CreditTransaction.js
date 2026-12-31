import mongoose from "mongoose";

const creditTransactionSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    type: {
      type: String,
      enum: ["purchase", "spend", "refund", "bonus", "welcome_bonus", "adjustment"],
      required: true,
    },
    amount: { type: Number, required: true }, // positive for credit, negative for spend
    balanceAfter: { type: Number, required: true },
    reason: { type: String, required: true },
    targetType: { type: String, default: "" },
    targetId: { type: String, default: "" },
    channel: { type: String, default: "" },
    paymentId: { type: mongoose.Schema.Types.ObjectId, ref: "Payment", default: null },
  },
  { timestamps: true }
);

creditTransactionSchema.index({ userId: 1, createdAt: -1 });

export const CreditTransaction = mongoose.model("CreditTransaction", creditTransactionSchema);
