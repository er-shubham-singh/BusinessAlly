import mongoose from "mongoose";
import { LIFECYCLE_STAGES, FUNDING_ROUNDS, BID_TYPES, BID_STATUSES } from "../config/constants.js";

const businessSchema = new mongoose.Schema(
  {
    ownerId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    tagline: { type: String, default: "", trim: true },
    shortDescription: { type: String, default: "", maxlength: 280, trim: true },
    description: { type: String, default: "" },
    industry: { type: String, required: true, trim: true },
    offeringType: {
      type: String,
      enum: ["Products", "Services", "Products & Services"],
      default: "Products & Services",
    },
    products: [
      {
        name: { type: String, required: true, trim: true },
        priceInr: { type: Number, default: 0 },
        description: { type: String, default: "" },
      },
    ],
    services: [
      {
        name: { type: String, required: true, trim: true },
        description: { type: String, default: "" },
      },
    ],
    problemStatement: { type: String, default: "" },
    proposedSolution: { type: String, default: "" },
    uniqueValueProposition: { type: String, default: "" },
    businessModel: { type: String, default: "" },
    targetMarket: { type: String, default: "" },
    competitors: { type: String, default: "" },
    lifecycleStage: { type: String, enum: LIFECYCLE_STAGES, default: "Early Revenue" },
    fundingRound: { type: String, enum: FUNDING_ROUNDS, default: "Bootstrapped" },
    originType: { type: String, enum: ["internal", "external"], default: "internal" },
    cohort: { type: String, default: "PairWork Innovation Alumni" },
    city: { type: String, default: "Bengaluru" },
    country: { type: String, default: "India" },
    foundedYear: { type: Number, default: 2024 },
    teamSize: { type: String, default: "2-10" },
    workEmail: { type: String, default: "", lowercase: true, trim: true },
    whatsappNumber: { type: String, default: "", trim: true },
    website: { type: String, default: "", trim: true },
    googleMapsUrl: { type: String, default: "", trim: true },
    pitchDeckUrl: { type: String, default: "", trim: true },
    videoUrl: { type: String, default: "", trim: true },
    coverImage: { type: String, default: "", trim: true },
    logoUrl: { type: String, default: "", trim: true },
    gallery: [{ type: String, trim: true }],
    founderName: { type: String, default: "", trim: true },
    founderTitle: { type: String, default: "Founder & CEO", trim: true },
    founderBio: { type: String, default: "", trim: true },
    founderLinkedin: { type: String, default: "", trim: true },
    team: [
      {
        name: { type: String, trim: true },
        role: { type: String, trim: true },
        email: { type: String, trim: true, lowercase: true },
        linkedin: { type: String, trim: true },
        bio: { type: String, trim: true },
      },
    ],
    tags: [{ type: String, trim: true }],
    revenueInr: { type: Number, default: 0 },
    valuationInr: { type: Number, default: 0 },
    askingAmountInr: { type: Number, default: 0 },
    fundingRaisedInr: { type: Number, default: 0, min: 0 },
    minBidAmountInr: { type: Number, default: 10000, min: 0 },
    bidStatus: { type: String, enum: BID_STATUSES, default: "open" },
    bidType: { type: String, enum: BID_TYPES, default: "Equity" },
    bidCount: { type: Number, default: 0, min: 0 },
    totalBidAmountInr: { type: Number, default: 0, min: 0 },
    adminBidAdjustCount: { type: Number, default: 0, min: 0 },
    adminBidAdjustAmountInr: { type: Number, default: 0, min: 0 },
    equityOfferedPct: { type: Number, default: 0 },
    traction: {
      monthlyRevenue: { type: String, trim: true, default: "" },
      activeUsers: { type: String, trim: true, default: "" },
      growthRateMoM: { type: String, trim: true, default: "" },
      payingCustomers: { type: String, trim: true, default: "" },
      keyMilestone: { type: String, trim: true, default: "" },
    },
    tractionHighlights: [{ type: String }],
    status: {
      type: String,
      enum: ["draft", "pending", "approved", "rejected"],
      default: "pending",
    },
    adminComment: { type: String, default: "" },
    flaggedFields: [{ type: String }],
    reviewStatus: {
      type: String,
      enum: ["new_pending", "updated_pending", "approved", "needs_changes", "rejected"],
      default: "new_pending",
    },
    changedFields: [
      {
        field: String,
        label: String,
        oldValue: mongoose.Schema.Types.Mixed,
        newValue: mongoose.Schema.Types.Mixed,
      },
    ],
    submittedForReviewAt: { type: Date, default: null },
    pendingChanges: { type: mongoose.Schema.Types.Mixed, default: null },
    hasPendingEdit: { type: Boolean, default: false },
    isFeatured: { type: Boolean, default: false },
    paymentStatus: {
      type: String,
      enum: ["unpaid", "paid", "free_coupon"],
      default: "unpaid",
    },
    listingFeeInr: { type: Number, default: 3000 },
    listingAmountPaidInr: { type: Number, default: 0 },
    listingCouponCode: { type: String, default: "", uppercase: true, trim: true },
    razorpayOrderId: { type: String, default: "" },
    razorpayPaymentId: { type: String, default: "" },
    paidAt: { type: Date, default: null },
    viewCount: { type: Number, default: 0 },
    approvedAt: { type: Date },
  },
  { timestamps: true }
);

businessSchema.index({ status: 1, industry: 1, isFeatured: -1, createdAt: -1 });
businessSchema.index({ status: 1, industry: 1, lifecycleStage: 1 });
businessSchema.index({ status: 1, isFeatured: -1, createdAt: -1 });
businessSchema.index({ status: 1, createdAt: -1 });
businessSchema.index({ status: 1, viewCount: -1 });
businessSchema.index({ status: 1, revenueInr: -1 });
businessSchema.index({ status: 1, valuationInr: -1 });
businessSchema.index({ status: 1, name: 1 }, { collation: { locale: "en", strength: 2 } });
businessSchema.index({ updatedAt: -1, createdAt: -1 });
businessSchema.index({ hasPendingEdit: 1 }, { partialFilterExpression: { hasPendingEdit: true } });
businessSchema.index({ ownerId: 1 });

export const Business = mongoose.model("Business", businessSchema);
