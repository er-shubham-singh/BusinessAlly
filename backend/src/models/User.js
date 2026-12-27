import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import { USER_ROLES } from "../config/constants.js";

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    firebaseUid: { type: String, unique: true, sparse: true, index: true },
    authProvider: { type: String, enum: ["local", "firebase", "google"], default: "local" },
    role: { type: String, enum: USER_ROLES, required: true, default: "client" },
    phone: { type: String, default: "", trim: true },
    whatsappNumber: { type: String, default: "", trim: true },
    companyName: { type: String, default: "", trim: true },
    title: { type: String, default: "", trim: true },
    bio: { type: String, default: "", trim: true },
    city: { type: String, default: "", trim: true },
    linkedinUrl: { type: String, default: "", trim: true },
    website: { type: String, default: "", trim: true },
    avatarUrl: { type: String, default: "", trim: true },
    isEmailVerified: { type: Boolean, default: false },
    verificationToken: { type: String, default: "" },
    isActive: { type: Boolean, default: true },
    credits: { type: Number, default: 25, min: 0 },
    projectSlots: { type: Number, default: 0, min: 0 },
    savedBusinesses: [{ type: mongoose.Schema.Types.ObjectId, ref: "Business" }],
    fcmTokens: [{ type: String }],
    profileCompletion: { type: Number, default: 40, min: 0, max: 100 },
    lastLoginAt: { type: Date },
  },
  { timestamps: true }
);

userSchema.index({ role: 1, isActive: 1 });
userSchema.index({ isEmailVerified: 1 });

userSchema.methods.comparePassword = async function (plain) {
  return bcrypt.compare(plain, this.passwordHash);
};

userSchema.methods.getProfileCompletionDetails = function () {
  const fields = [
    { key: "name", label: "Full Name" },
    { key: "email", label: "Email Address" },
    { key: "phone", label: "Mobile Number" },
    { key: "whatsappNumber", label: "WhatsApp Number" },
    { key: "city", label: "City / Location" },
    { key: "companyName", label: "Company / Firm" },
    { key: "title", label: "Role / Designation" },
    { key: "bio", label: "Short Bio" },
    { key: "linkedinUrl", label: "LinkedIn Profile" },
  ];
  const missingFields = fields.filter((f) => !this[f.key] || String(this[f.key]).trim().length === 0);
  const completedCount = fields.length - missingFields.length;
  return {
    percentage: Math.min(100, Math.round((completedCount / fields.length) * 100)),
    completedCount,
    totalCount: fields.length,
    missingFields,
  };
};

userSchema.methods.computeProfileCompletion = function () {
  return this.getProfileCompletionDetails().percentage;
};

userSchema.methods.toSafeJSON = function () {
  const obj = this.toObject();
  delete obj.passwordHash;
  delete obj.verificationToken;
  const details = this.getProfileCompletionDetails();
  obj.profileCompletion = details.percentage;
  obj.missingProfileFields = details.missingFields;
  return obj;
};

export const User = mongoose.model("User", userSchema);
