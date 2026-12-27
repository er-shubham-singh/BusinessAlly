import mongoose from "mongoose";
import { INVESTOR_TYPES, LIFECYCLE_STAGES } from "../config/constants.js";

const investorSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", index: true },
    name: { type: String, required: true, trim: true },
    type: { type: String, enum: INVESTOR_TYPES, default: "Angel Investor", index: true },
    photo: { type: String, default: "", trim: true },
    companyLogo: { type: String, default: "", trim: true },
    bio: { type: String, default: "", trim: true },
    thesis: { type: String, default: "", trim: true },
    website: { type: String, default: "", trim: true },
    linkedin: { type: String, default: "", trim: true },
    email: { type: String, trim: true, lowercase: true, default: "" },
    categories: [{ type: String, trim: true }],
    interests: [{ type: String, trim: true }],
    industries: [{ type: String, trim: true }],
    stages: [{ type: String, trim: true }],
    focusLifecycleStages: [{ type: String, enum: LIFECYCLE_STAGES }],
    ticketSize: {
      min: { type: Number, default: 0, min: 0 },
      max: { type: Number, default: 0, min: 0 },
    },
    location: { type: String, default: "", trim: true },
    geographicPreferences: [{ type: String, trim: true }],
    portfolio: [{ type: String, trim: true }],
    dealsCompleted: { type: Number, default: 0, min: 0 },
    isGlobalPartner: { type: Boolean, default: false },
    isVerified: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

investorSchema.index({ name: "text", industries: "text", interests: "text", location: "text", thesis: "text" });
investorSchema.index({ isVerified: -1, isGlobalPartner: -1, createdAt: -1 });

export const Investor = mongoose.model("Investor", investorSchema);
