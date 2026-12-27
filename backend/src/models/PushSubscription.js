import mongoose from "mongoose";

const pushSubscriptionSchema = new mongoose.Schema(
  {
    token: { type: String, required: true, unique: true, trim: true, index: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null, index: true },
    audience: {
      type: String,
      enum: ["guest", "business", "investor", "consultant", "client", "admin"],
      default: "guest",
      index: true,
    },
    platform: {
      type: String,
      enum: ["web", "android", "ios"],
      default: "web",
      index: true,
    },
    userAgent: { type: String, trim: true, default: "" },
    lastSeenAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

export const PushSubscription = mongoose.model("PushSubscription", pushSubscriptionSchema);
