import mongoose from "mongoose";

const contactUnlockSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    targetType: {
      type: String,
      enum: ["business", "investor", "consultant", "partner", "founder", "cofounder", "user"],
      required: true,
    },
    targetId: { type: String, required: true },
    channel: { type: String, enum: ["mail", "chat", "details", "whatsapp"], required: true },
    creditsPaid: { type: Number, default: 0 },
    tier: { type: String, default: "Entry Tier" },
  },
  { timestamps: true }
);

contactUnlockSchema.index({ userId: 1, targetType: 1, targetId: 1, channel: 1 }, { unique: true });

export const ContactUnlock = mongoose.model("ContactUnlock", contactUnlockSchema);
