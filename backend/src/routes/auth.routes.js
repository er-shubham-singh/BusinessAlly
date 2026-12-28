import express from "express";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import { User } from "../models/User.js";
import { Consultant } from "../models/Consultant.js";
import { PartnerProfile } from "../models/PartnerProfile.js";
import { Founder } from "../models/Founder.js";
import { CreditTransaction } from "../models/CreditTransaction.js";
import { PUBLIC_REGISTER_ROLES } from "../config/constants.js";
import { validateCompanyEmail } from "../utils/validateCompanyEmail.js";
import { signToken, setAuthCookie, clearAuthCookie, requireAuth } from "../middleware/auth.js";
import { asyncHandler, AppError } from "../middleware/errorHandler.js";
import { sendTransactionalEmail } from "../utils/mailer.js";
import { createNotification } from "../utils/notifications.js";
import { slugify } from "../utils/helpers.js";
import { invalidateCountsCache } from "../utils/countsCache.js";
import { verifyFirebaseIdToken } from "../utils/verifyFirebaseToken.js";

const router = express.Router();

router.post(
  "/register",
  asyncHandler(async (req, res) => {
    const { name, email, password, role, phone, whatsappNumber, whatsapp, partnerType, companyName, title, city, website } = req.body || {};

    if (!name || !email || !password) {
      throw new AppError(400, "MISSING_FIELDS", "Name, email, and password are required.");
    }
    if (String(password).length < 8) {
      throw new AppError(400, "WEAK_PASSWORD", "Password must be at least 8 characters long.");
    }
    if (!PUBLIC_REGISTER_ROLES.includes(role)) {
      throw new AppError(400, "INVALID_ROLE", "Please choose a valid account type (business, investor, consultant, partner, or client).");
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

    const waNum = String(whatsappNumber || whatsapp || phone || "").trim();
    const welcomeCredits = role === "consultant" ? 100 : 50;
    const user = await User.create({
      name: String(name).trim(),
      email: normalizedEmail,
      passwordHash,
      role,
      phone: phone || waNum,
      whatsappNumber: waNum,
      companyName: companyName || "",
      title: title || "",
      city: city || "",
      website: website || "",
      verificationToken,
      isEmailVerified: false,
      credits: welcomeCredits,
      projectSlots: 0,
    });
    user.profileCompletion = user.computeProfileCompletion();
    await user.save();

    await CreditTransaction.create({
      userId: user._id,
      type: "bonus",
      amount: welcomeCredits,
      balanceAfter: welcomeCredits,
      reason: `Welcome bonus: ${welcomeCredits} free credits on account creation`,
    }).catch(() => {});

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
        cohort: "PairWork Innovation Alumni",
        originType: "internal",
        email: user.email,
        city: user.city || "Bengaluru",
        website: user.website || "",
      });
    }

    if (role === "partner") {
      await PartnerProfile.create({
        userId: user._id,
        name: user.name,
        email: user.email,
        whatsappNumber: user.whatsappNumber,
        headline: title || "Business Partner",
        partnerType: ["idea_and_capital", "operator_to_join", "both"].includes(partnerType) ? partnerType : "both",
        city: user.city || "Bengaluru",
        status: "active",
      });
    }

    invalidateCountsCache();

    const token = signToken(user);
    setAuthCookie(res, token);

    createNotification({
      userId: user._id,
      title: `Welcome to PairWork! +${welcomeCredits} Free Credits`,
      body: `Hi ${user.name}, your account is ready and ${welcomeCredits} free credits have been added to your wallet.`,
      type: "system",
      linkUrl: role === "consultant" ? "/consultancy-panel/profile" : role === "investor" ? "/investor-panel" : role === "business" ? "/business-panel" : role === "partner" ? "/partner-panel" : "/client-panel",
      meta: { tag: `welcome-${user._id}` },
    }).catch(() => {});

    sendTransactionalEmail({
      to: user.email,
      subject: `Welcome to PairWork — ${welcomeCredits} Free Credits Added!`,
      badge: "Welcome Gift",
      heading: `Welcome to PairWork, ${user.name}!`,
      intro: `Your account is ready and we've immediately added ${welcomeCredits} free welcome credits to your wallet. Please verify your email address to unlock real-time chat and full workspace features.`,
      details: [
        { label: "Account Type", value: role.toUpperCase() },
        { label: "Welcome Bonus", value: `${welcomeCredits} Free Credits` },
        { label: "Email", value: user.email },
      ],
      ctaText: "Verify Email & Get Started",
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
    const { email, identifier, password } = req.body || {};
    const rawId = String(identifier || email || "").trim();
    if (!rawId || !password) {
      throw new AppError(400, "MISSING_FIELDS", "Email/mobile and password are required.");
    }
    let user = null;
    if (rawId.includes("@")) {
      user = await User.findOne({ email: rawId.toLowerCase() });
    } else {
      const digits = rawId.replace(/\D/g, "");
      const phoneQuery = [{ phone: rawId }, { whatsappNumber: rawId }];
      if (digits.length >= 7) {
        const tail = digits.slice(-10);
        const rx = new RegExp(`${tail}$`);
        phoneQuery.push({ phone: rx }, { whatsappNumber: rx });
      }
      user = await User.findOne({ $or: phoneQuery });
    }
    if (!user || !(await user.comparePassword(password))) {
      throw new AppError(401, "INVALID_CREDENTIALS", "Incorrect email/mobile or password.");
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

// Cryptographically verified Firebase Google Sign-In handler (works on /firebase-login and /firebase)
const handleFirebaseAuth = asyncHandler(async (req, res) => {
  const { idToken, role: requestedRole, accountType } = req.body || {};
  const projectId = String(process.env.FIREBASE_PROJECT_ID || "").trim();

  let decoded;
  try {
    decoded = await verifyFirebaseIdToken(idToken, projectId);
  } catch (err) {
    throw new AppError(err.statusCode || 401, "FIREBASE_AUTH_FAILED", err.message || "Invalid Firebase token.");
  }

  const firebaseUid = String(decoded.sub || "").trim();
  const normalizedEmail = String(decoded.email || "").trim().toLowerCase();
  if (!normalizedEmail) {
    throw new AppError(400, "MISSING_EMAIL", "Your Google account did not share an email address.");
  }
  const displayName = String(decoded.name || normalizedEmail.split("@")[0]).trim();
  const avatarUrl = String(decoded.picture || "").trim();
  const emailVerified = Boolean(decoded.email_verified);

  let user = await User.findOne({ $or: [{ firebaseUid }, { email: normalizedEmail }] });

  if (!user) {
    const desiredRole = String(requestedRole || accountType || "client").trim().toLowerCase();
    const role = PUBLIC_REGISTER_ROLES.includes(desiredRole) ? desiredRole : "client";

    // Strict work-email enforcement ONLY for new Business accounts
    if (role === "business") {
      const check = validateCompanyEmail(normalizedEmail);
      if (!check.valid) {
        throw new AppError(400, "PERSONAL_EMAIL_NOT_ALLOWED", check.reason);
      }
    }

    const passwordHash = await bcrypt.hash(crypto.randomBytes(24).toString("hex"), 10);
    user = await User.create({
      name: displayName,
      email: normalizedEmail,
      passwordHash,
      firebaseUid,
      authProvider: "google",
      role,
      avatarUrl,
      isEmailVerified: emailVerified,
      credits: role === "consultant" ? 100 : 50,
      projectSlots: 0,
    });
    user.profileCompletion = user.computeProfileCompletion();
    await user.save();

    const welcomeCredits = role === "consultant" ? 100 : 50;
    await CreditTransaction.create({
      userId: user._id,
      type: "bonus",
      amount: welcomeCredits,
      balanceAfter: welcomeCredits,
      reason: `Welcome bonus: ${welcomeCredits} free credits on account creation`,
    }).catch(() => {});

    createNotification({
      userId: user._id,
      title: `Welcome to PairWork! +${welcomeCredits} Free Credits`,
      body: `Hi ${user.name}, your account is ready and ${welcomeCredits} free credits have been added to your wallet.`,
      type: "system",
      linkUrl: role === "consultant" ? "/consultancy-panel/profile" : role === "investor" ? "/investor-panel" : role === "business" ? "/business-panel" : role === "partner" ? "/partner-panel" : "/client-panel",
      meta: { tag: `welcome-${user._id}` },
    }).catch(() => {});

    sendTransactionalEmail({
      to: user.email,
      subject: `Welcome to PairWork — ${welcomeCredits} Free Credits Added!`,
      badge: "Welcome Gift",
      heading: `Welcome to PairWork, ${user.name}!`,
      intro: `Your account has been created via Google Sign-In and ${welcomeCredits} free welcome credits have been immediately added to your wallet.`,
      details: [
        { label: "Account Type", value: role.toUpperCase() },
        { label: "Welcome Bonus", value: `${welcomeCredits} Free Credits` },
        { label: "Email", value: user.email },
      ],
      ctaText: "Open My Workspace",
      ctaUrl: role === "consultant" ? "/consultancy-panel/profile" : role === "investor" ? "/investor-panel" : role === "business" ? "/business-panel" : role === "partner" ? "/partner-panel" : "/client-panel",
      category: "account",
      respectUnsubscribe: false,
    }).catch(() => {});

    if (role === "consultant") {
      const slug = `${slugify(displayName)}-${String(user._id).slice(-4)}`;
      await Consultant.create({
        userId: user._id,
        name: user.name,
        slug,
        headline: "Business Advisor & Consultant",
        expertiseField: "Fundraising & Pitch Decks",
        hourlyFeeInr: 2500,
        availability: "Limited",
        timeSlots: [],
        email: user.email,
        city: "Bengaluru",
      });
    } else if (role === "business") {
      await Founder.create({
        userId: user._id,
        name: user.name,
        roleTitle: "Founder",
        company: `${user.name}'s Venture`,
        cohort: "PairWork Innovation Alumni",
        originType: "internal",
        email: user.email,
        city: "Bengaluru",
      });
    } else if (role === "partner") {
      await PartnerProfile.create({
        userId: user._id,
        name: user.name,
        email: user.email,
        headline: "Business Partner",
        partnerType: "both",
        city: "Bengaluru",
        status: "active",
      });
    }
    invalidateCountsCache();
  } else {
    if (!user.isActive) {
      throw new AppError(403, "ACCOUNT_DISABLED", "This account has been deactivated. Please contact support.");
    }
    if (!user.firebaseUid) user.firebaseUid = firebaseUid;
    if (avatarUrl && !user.avatarUrl) user.avatarUrl = avatarUrl;
    if (emailVerified && !user.isEmailVerified) user.isEmailVerified = true;
    if (user.authProvider === "local") user.authProvider = "google";
  }

  user.lastLoginAt = new Date();
  await user.save();
  const token = signToken(user);
  setAuthCookie(res, token);
  res.json({ success: true, token, user: user.toSafeJSON() });
});

router.post("/firebase-login", handleFirebaseAuth);
router.post("/firebase", handleFirebaseAuth);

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
    const allowed = ["name", "phone", "whatsappNumber", "companyName", "title", "bio", "city", "linkedinUrl", "website", "avatarUrl"];
    for (const key of allowed) {
      if (req.body[key] !== undefined) req.user[key] = String(req.body[key]).trim();
    }
    let verificationEmailSent = false;
    if (req.body.email !== undefined) {
      const nextEmail = String(req.body.email).trim().toLowerCase();
      if (nextEmail && nextEmail !== req.user.email) {
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(nextEmail)) {
          throw new AppError(400, "INVALID_EMAIL", "Please enter a valid email address.");
        }
        if (req.user.role === "business") {
          const check = validateCompanyEmail(nextEmail);
          if (!check.valid) throw new AppError(400, "PERSONAL_EMAIL_NOT_ALLOWED", check.reason);
        }
        const exists = await User.findOne({ email: nextEmail, _id: { $ne: req.user._id } });
        if (exists) throw new AppError(409, "EMAIL_EXISTS", "This email is already in use by another account.");
        req.user.email = nextEmail;
        req.user.isEmailVerified = false;
        req.user.verificationToken = crypto.randomBytes(24).toString("hex");
        verificationEmailSent = true;
      }
    }
    req.user.profileCompletion = req.user.computeProfileCompletion();
    await req.user.save();

    if (verificationEmailSent) {
      sendTransactionalEmail({
        to: req.user.email,
        subject: "Verify your updated PairWork email",
        badge: "Verification",
        heading: "Confirm your new email address",
        intro: "Please verify your updated email address to keep chat and alerts active.",
        ctaText: "Verify Email Address",
        ctaUrl: `/auth/verify-email?token=${req.user.verificationToken}`,
        category: "account",
        respectUnsubscribe: false,
      }).catch(() => {});
    }

    res.json({
      success: true,
      user: req.user.toSafeJSON(),
      verificationEmailSent,
      message: verificationEmailSent
        ? "Profile saved! A verification email has been sent to your new address."
        : "Profile updated successfully.",
    });
  })
);

router.post(
  "/send-email-verification",
  requireAuth,
  asyncHandler(async (req, res) => {
    if (req.user.isEmailVerified) {
      return res.json({ success: true, alreadyVerified: true, message: "Your email address is already verified." });
    }
    if (!req.user.email) {
      throw new AppError(400, "NO_EMAIL", "Please save an email address first.");
    }
    if (!req.user.verificationToken) {
      req.user.verificationToken = crypto.randomBytes(24).toString("hex");
      await req.user.save();
    }
    sendTransactionalEmail({
      to: req.user.email,
      subject: "Verify your PairWork email",
      badge: "Verification",
      heading: `Verify your email, ${req.user.name}`,
      intro: "Click the button below to verify your email address and unlock real-time chat and bid notifications.",
      ctaText: "Verify Email Address",
      ctaUrl: `/auth/verify-email?token=${req.user.verificationToken}`,
      category: "account",
      respectUnsubscribe: false,
    }).catch(() => {});

    res.json({
      success: true,
      alreadyVerified: false,
      message: `Verification link sent to ${req.user.email}.`,
      verificationPreviewUrl: `/auth/verify-email?token=${req.user.verificationToken}`,
    });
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
