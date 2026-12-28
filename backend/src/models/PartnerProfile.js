import mongoose from "mongoose";

const partnerProfileSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, unique: true, index: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, default: "", lowercase: true, trim: true },
    whatsappNumber: { type: String, default: "", trim: true },
    headline: { type: String, default: "Business Partner", trim: true },
    partnerType: {
      type: String,
      enum: ["idea_and_capital", "operator_to_join", "both"],
      default: "both",
    },
    industries: [{ type: String, trim: true }],
    skills: [{ type: String, trim: true }],
    investmentBudgetInr: { type: Number, default: 0, min: 0 },
    equityPreference: { type: String, default: "", trim: true },
    availability: {
      type: String,
      enum: ["Full-Time", "Part-Time", "Advisory", "Silent Partner"],
      default: "Part-Time",
    },
    experienceYears: { type: Number, default: 0, min: 0 },
    city: { type: String, default: "Bengaluru", trim: true },
    country: { type: String, default: "India", trim: true },
    bio: { type: String, default: "", trim: true },
    ideaSummary: { type: String, default: "", trim: true },
    linkedinUrl: { type: String, default: "", trim: true },
    avatarUrl: { type: String, default: "", trim: true },
    isVerified: { type: Boolean, default: false },
    status: { type: String, enum: ["active", "inactive"], default: "active" },
  },
  { timestamps: true }
);

partnerProfileSchema.index({ status: 1, partnerType: 1 });
partnerProfileSchema.index({ industries: 1 });

export const PartnerProfile = mongoose.model("PartnerProfile", partnerProfileSchema);
