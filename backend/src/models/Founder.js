import mongoose from "mongoose";

const founderSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    businessId: { type: mongoose.Schema.Types.ObjectId, ref: "Business", default: null },
    name: { type: String, required: true, trim: true },
    roleTitle: { type: String, default: "Founder & CEO", trim: true },
    company: { type: String, required: true, trim: true },
    industry: { type: String, default: "SaaS & Enterprise", trim: true },
    cohort: {
      type: String,
      enum: ["YC Alumni", "PairWork Innovation Alumni", "BusinessAlly Innovation Alumni", "WTFund", "Other"],
      default: "Other",
    },
    badge: { type: String, default: "" },
    originType: { type: String, enum: ["internal", "external"], default: "external" },
    email: { type: String, default: "", lowercase: true, trim: true },
    city: { type: String, default: "Bengaluru" },
    bio: { type: String, default: "" },
    linkedinUrl: { type: String, default: "" },
    website: { type: String, default: "" },
    avatarUrl: { type: String, default: "" },
    stage: { type: String, default: "Seed" },
    isFeatured: { type: Boolean, default: false },
    status: { type: String, enum: ["active", "inactive"], default: "active" },
  },
  { timestamps: true }
);

founderSchema.index({ status: 1, cohort: 1, industry: 1 });
founderSchema.index({ status: 1, badge: 1, industry: 1 });
founderSchema.index({ name: "text", company: "text", bio: "text", roleTitle: "text", industry: "text" });

export const Founder = mongoose.model("Founder", founderSchema);
