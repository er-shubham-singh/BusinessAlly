import mongoose from "mongoose";

const emailPreferenceSchema = new mongoose.Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    unsubscribed: { type: Boolean, default: false, index: true },
    unsubscribedAll: { type: Boolean, default: false },
    mutedCategories: [{ type: String }],
    unsubscribedAt: { type: Date, default: null },
    resubscribedAt: { type: Date, default: null },
    reason: { type: String, default: "" },
  },
  { timestamps: true }
);

export const EmailPreference = mongoose.model("EmailPreference", emailPreferenceSchema);

const notificationSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    title: { type: String, required: true },
    body: { type: String, required: true },
    type: {
      type: String,
      enum: ["system", "approval", "payment", "chat", "meeting", "course", "event", "blog", "bid", "outbid", "bid_competing", "bid_status", "broadcast", "inquiry"],
      default: "system",
    },
    linkUrl: { type: String, default: "" },
    isRead: { type: Boolean, default: false },
    meta: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

notificationSchema.index({ userId: 1, isRead: 1, createdAt: -1 });

export const Notification = mongoose.model("Notification", notificationSchema);

const couponSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    discountType: { type: String, enum: ["percent", "flat"], default: "percent" },
    value: { type: Number, required: true }, // e.g., 100 for 100% off free unlock
    appliesTo: {
      type: String,
      enum: ["all", "credit_pack", "business_plan", "course_enrollment", "consultancy_booking"],
      default: "all",
    },
    maxUses: { type: Number, default: 100 },
    usedCount: { type: Number, default: 0 },
    minAmountInr: { type: Number, default: 0 },
    expiresAt: { type: Date, default: null },
    isActive: { type: Boolean, default: true },
    description: { type: String, default: "" },
  },
  { timestamps: true }
);

export const Coupon = mongoose.model("Coupon", couponSchema);

const inquirySchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null, index: true },
    type: { type: String, enum: ["contact", "service", "career", "partner", "course", "support"], default: "contact" },
    name: { type: String, required: true },
    email: { type: String, required: true, lowercase: true },
    phone: { type: String, default: "" },
    company: { type: String, default: "" },
    subject: { type: String, default: "" },
    message: { type: String, required: true },
    status: { type: String, enum: ["new", "in_progress", "resolved"], default: "new" },
    adminNote: { type: String, default: "" },
    replies: [
      {
        senderRole: { type: String, enum: ["user", "admin"], required: true },
        senderName: { type: String, default: "" },
        body: { type: String, required: true },
        createdAt: { type: Date, default: Date.now },
      },
    ],
    lastReplyAt: { type: Date, default: null },
  },
  { timestamps: true }
);

inquirySchema.index({ status: 1, createdAt: -1 });

export const Inquiry = mongoose.model("Inquiry", inquirySchema);

const cmsContentSchema = new mongoose.Schema(
  {
    section: {
      type: String,
      enum: ["service", "testimonial", "faq", "partner", "career"],
      required: true,
    },
    title: { type: String, required: true },
    subtitle: { type: String, default: "" },
    body: { type: String, default: "" },
    meta: { type: mongoose.Schema.Types.Mixed, default: {} },
    order: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

cmsContentSchema.index({ section: 1, isActive: 1, order: 1 });

export const CmsContent = mongoose.model("CmsContent", cmsContentSchema);

const settingSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true },
    value: { type: mongoose.Schema.Types.Mixed, required: true },
    description: { type: String, default: "" },
  },
  { timestamps: true }
);

export const Setting = mongoose.model("Setting", settingSchema);
