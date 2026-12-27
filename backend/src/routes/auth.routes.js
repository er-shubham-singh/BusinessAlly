import express from "express";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import { User } from "../models/User.js";
import { Consultant } from "../models/Consultant.js";
import { Founder } from "../models/Founder.js";
import { PUBLIC_REGISTER_ROLES } from "../config/constants.js";
import { validateCompanyEmail } from "../utils/validateCompanyEmail.js";
import { signToken, setAuthCookie, clearAuthCookie, requireAuth } from "../middleware/auth.js";
import { asyncHandler, AppError } from "../middleware/errorHandler.js";
import { sendTransactionalEmail } from "../utils/mailer.js";
import { slugify } from "../utils/helpers.js";
import { invalidateCountsCache } from "../utils/countsCache.js";

const router = express.Router();

router.post(
  "/register",
  asyncHandler(async (req, res) => {
    const { name, email, password, role, phone, companyName, title, city, website } = req.body || {};

    if (!name || !email || !password) {
      throw new AppError(400, "MISSING_FIELDS", "Name, email, and password are required.");
    }
    if (String(password).length < 8) {
      throw new AppError(400, "WEAK_PASSWORD", "Password must be at least 8 characters long.");
    }
    if (!PUBLIC_REGISTER_ROLES.includes(role)) {
      throw new AppError(400, "INVALID_ROLE", "Please choose a valid account type (business, investor, consultant, or client).");
    }

    // Strict work-email enforcement ONLY for new Business/Startup accounts
    if (role === "business") {
      const check = validateCompanyEmail(email);
      if (!check.valid) {
        throw new AppError(400, "PERSONAL_EMAIL_NOT_ALLOWED", check.reason);
      }
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const existing = await User.findOne({ email: normalizedEmail });
    if (existing) {
      throw new AppError(409, "EMAIL_EXISTS", "An account with this email already exists.");
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const verificationToken = crypto.randomBytes(24).toString("hex");

    const user = await User.create({
      name: String(name).trim(),
      email: normalizedEmail,
      passwordHash,
      role,
      phone: phone || "",
      companyName: companyName || "",
      title: title || "",
      city: city || "",
      website: website || "",
      verificationToken,
      isEmailVerified: false,
      credits: 25,
      projectSlots: 0,
    });
    user.profileCompletion = user.computeProfileCompletion();
    await user.save();

    // Auto-create linked consultant directory profile stub when consultant registers
    if (role === "consultant") {
      const slug = `${slugify(name)}-${String(user._id).slice(-4)}`;
      await Consultant.create({
        userId: user._id,
        name: user.name,
        slug,
        headline: title || "Business Advisor & Consultant",
        expertiseField: "Fundraising & Pitch Decks",
        hourlyFeeInr: 2500,
        availability: "Limited",
        timeSlots: [],
        email: user.email,
        phone: user.phone,
        city: user.city || "Bengaluru",
      });
    }

    if (role === "business") {
      await Founder.create({
        userId: user._id,
        name: user.name,
        roleTitle: user.title || "Founder",
        company: user.companyName || `${user.name}'s Venture`,
        cohort: "BusinessAlly Innovation Alumni",
        originType: "internal",
        email: user.email,
        city: user.city || "Bengaluru",
        website: user.website || "",
      });
    }

    invalidateCountsCache();

    const token = signToken(user);
    setAuthCookie(res, token);

    sendTransactionalEmail({
      to: user.email,
      subject: "Welcome to BusinessAlly — Verify your email",
      badge: "Welcome",
      heading: `Welcome to BusinessAlly, ${user.name}`,
      intro: "Your account is ready. Please verify your email address to unlock real-time chat and full workspace features.",
      details: [
        { label: "Account Type", value: role.toUpperCase() },
        { label: "Starter Credits", value: "25 credits" },
        { label: "Email", value: user.email },
      ],
      ctaText: "Verify Email Address",
      ctaUrl: `/auth/verify-email?token=${verificationToken}`,
      category: "account",
      respectUnsubscribe: false,
    }).catch(() => {});

    res.status(201).json({
      success: true,
      token,
      user: user.toSafeJSON(),
      verificationPreviewUrl: `/auth/verify-email?token=${verificationToken}`,
    });
  })
);

router.post(
  "/login",
  asyncHandler(async (req, res) => {
    const { email, password } = req.body || {};
    if (!email || !password) {
      throw new AppError(400, "MISSING_FIELDS", "Email and password are required.");
    }
    const user = await User.findOne({ email: String(email).trim().toLowerCase() });
    if (!user || !(await user.comparePassword(password))) {
      throw new AppError(401, "INVALID_CREDENTIALS", "Incorrect email or password.");
    }
    if (!user.isActive) {
      throw new AppError(403, "ACCOUNT_DISABLED", "This account has been deactivated. Please contact support.");
    }
    user.lastLoginAt = new Date();
    await user.save();

    const token = signToken(user);
    setAuthCookie(res, token);
    res.json({ success: true, token, user: user.toSafeJSON() });
  })
);

// New Firebase login endpoint enforces work email ONLY for new business accounts
router.post(
  "/firebase-login",
  asyncHandler(async (req, res) => {
    const { email, name, role = "client", avatarUrl = "" } = req.body || {};
    if (!email) throw new AppError(400, "MISSING_EMAIL", "Email is required.");
    const normalizedEmail = String(email).trim().toLowerCase();
    let user = await User.findOne({ email: normalizedEmail });

    if (!user) {
      if (!PUBLIC_REGISTER_ROLES.includes(role)) {
        throw new AppError(400, "INVALID_ROLE", "Invalid account type.");
      }
      if (role === "business") {
        const check = validateCompanyEmail(normalizedEmail);
        if (!check.valid) {
          throw new AppError(400, "PERSONAL_EMAIL_NOT_ALLOWED", check.reason);
        }
      }
      const passwordHash = await bcrypt.hash(crypto.randomBytes(24).toString("hex"), 10);
      user = await User.create({
        name: name || normalizedEmail.split("@")[0],
        email: normalizedEmail,
        passwordHash,
        role,
        avatarUrl,
        isEmailVerified: true,
        credits: 25,
      });
    }

    user.lastLoginAt = new Date();
    await user.save();
    const token = signToken(user);
    setAuthCookie(res, token);
    res.json({ success: true, token, user: user.toSafeJSON() });
  })
);

router.post("/logout", (req, res) => {
  clearAuthCookie(res);
  res.json({ success: true, message: "Signed out successfully." });
});

router.get(
  "/me",
  requireAuth,
  asyncHandler(async (req, res) => {
    res.json({ success: true, user: req.user.toSafeJSON() });
  })
);

router.post(
  "/verify-email",
  asyncHandler(async (req, res) => {
    const { token } = req.body || {};
    if (!token) throw new AppError(400, "MISSING_TOKEN", "Verification token is required.");
    const user = await User.findOne({ verificationToken: token });
    if (!user) throw new AppError(400, "INVALID_TOKEN", "Verification link is invalid or already used.");
    user.isEmailVerified = true;
    user.verificationToken = "";
    await user.save();
    res.json({ success: true, message: "Email verified successfully! Live chat is now unlocked.", user: user.toSafeJSON() });
  })
);

router.put(
  "/profile",
  requireAuth,
  asyncHandler(async (req, res) => {
    const allowed = ["name", "phone", "companyName", "title", "bio", "city", "linkedinUrl", "website", "avatarUrl"];
    for (const key of allowed) {
      if (req.body[key] !== undefined) req.user[key] = String(req.body[key]).trim();
    }
    req.user.profileCompletion = req.user.computeProfileCompletion();
    await req.user.save();
    res.json({ success: true, user: req.user.toSafeJSON() });
  })
);

router.post(
  "/fcm-token",
  requireAuth,
  asyncHandler(async (req, res) => {
    const { token } = req.body || {};
    if (token && !req.user.fcmTokens.includes(token)) {
      req.user.fcmTokens.push(token);
      await req.user.save();
    }
    res.json({ success: true });
  })
);

export default router;
