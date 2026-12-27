import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import { USER_ROLES } from "../config/constants.js";

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: USER_ROLES, required: true, default: "client" },
    phone: { type: String, default: "", trim: true },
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

userSchema.methods.computeProfileCompletion = function () {
  const fields = [this.name, this.email, this.phone, this.companyName, this.title, this.bio, this.city, this.linkedinUrl];
  const filled = fields.filter((f) => f && String(f).trim().length > 0).length;
  return Math.min(100, Math.round((filled / fields.length) * 100));
};

userSchema.methods.toSafeJSON = function () {
  const obj = this.toObject();
  delete obj.passwordHash;
  delete obj.verificationToken;
  return obj;
};

export const User = mongoose.model("User", userSchema);
