import mongoose from "mongoose";

const paymentSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    purpose: {
      type: String,
      enum: ["credit_pack", "business_plan", "course_enrollment", "consultancy_booking"],
      required: true,
    },
    referenceId: { type: String, default: "" },
    planId: { type: String, default: "" },
    description: { type: String, default: "" },
    baseAmountInr: { type: Number, required: true },
    discountInr: { type: Number, default: 0 },
    couponCode: { type: String, default: "" },
    amountInr: { type: Number, required: true },
    commissionPct: { type: Number, default: 0 },
    commissionInr: { type: Number, default: 0 },
    netPayableInr: { type: Number, default: 0 },
    payeeUserId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    razorpayOrderId: { type: String, default: "" },
    razorpayPaymentId: { type: String, default: "" },
    razorpaySignature: { type: String, default: "" },
    status: {
      type: String,
      enum: ["created", "paid", "failed", "refunded", "free_coupon"],
      default: "created",
    },
    paidAt: { type: Date, default: null },
    metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

paymentSchema.index({ userId: 1, createdAt: -1 });
paymentSchema.index({ status: 1, purpose: 1, createdAt: -1 });

export const Payment = mongoose.model("Payment", paymentSchema);

const payoutSchema = new mongoose.Schema(
  {
    recipientUserId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    recipientRole: { type: String, enum: ["consultant", "partner"], default: "consultant" },
    grossAmountInr: { type: Number, required: true },
    commissionInr: { type: Number, required: true },
    netAmountInr: { type: Number, required: true },
    weekLabel: { type: String, required: true }, // e.g., "2026-W52"
    paymentIds: [{ type: mongoose.Schema.Types.ObjectId, ref: "Payment" }],
    status: {
      type: String,
      enum: ["pending", "processing", "paid", "held"],
      default: "pending",
    },
    referenceNote: { type: String, default: "" },
    paidAt: { type: Date, default: null },
  },
  { timestamps: true }
);

payoutSchema.index({ status: 1, createdAt: -1 });
payoutSchema.index({ recipientUserId: 1 });

export const Payout = mongoose.model("Payout", payoutSchema);
