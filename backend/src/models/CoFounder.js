import mongoose from "mongoose";

const coFounderSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    name: { type: String, required: true, trim: true },
    roleTitle: { type: String, required: true, trim: true }, // e.g., CTO / IT Head, CFO, CXO Executive, Agency Owner, Director
    category: {
      type: String,
      enum: ["Tech & Product", "Growth & Sales", "Finance & Ops", "Design & Brand", "Agency & Leadership", "Domain Expert"],
      default: "Tech & Product",
    },
    availability: {
      type: String,
      enum: ["Full-Time", "Part-Time", "Advisory", "Open to Explore"],
      default: "Full-Time",
    },
    industry: { type: String, default: "SaaS & Enterprise", trim: true },
    skills: [{ type: String }],
    experienceYears: { type: Number, default: 5 },
    equityExpectation: { type: String, default: "10% - 25%" },
    city: { type: String, default: "Bengaluru" },
    email: { type: String, default: "", lowercase: true, trim: true },
    linkedinUrl: { type: String, default: "" },
    bio: { type: String, default: "" },
    avatarUrl: { type: String, default: "" },
    lookingFor: { type: String, default: "" },
    isRegisteredProfile: { type: Boolean, default: false },
    badge: { type: String, default: "" },
    status: { type: String, enum: ["active", "inactive"], default: "active" },
  },
  { timestamps: true }
);

coFounderSchema.index({ status: 1, isRegisteredProfile: -1, category: 1, availability: 1 });
coFounderSchema.index({ roleTitle: 1, industry: 1 });
coFounderSchema.index({ name: "text", roleTitle: "text", bio: "text", skills: "text", industry: "text" });

export const CoFounder = mongoose.model("CoFounder", coFounderSchema);
