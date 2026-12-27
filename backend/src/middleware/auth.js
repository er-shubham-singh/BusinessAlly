import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import { User } from "../models/User.js";

export function signToken(user) {
  return jwt.sign({ sub: String(user._id), role: user.role }, env.jwtSecret, {
    expiresIn: "7d",
  });
}

export function setAuthCookie(res, token) {
  res.cookie("ba_token", token, {
    httpOnly: true,
    sameSite: env.isProd ? "none" : "lax",
    secure: env.isProd,
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: "/",
  });
}

export function clearAuthCookie(res) {
  res.clearCookie("ba_token", {
    httpOnly: true,
    sameSite: env.isProd ? "none" : "lax",
    secure: env.isProd,
    path: "/",
  });
}

function extractToken(req) {
  if (req.cookies?.ba_token) return req.cookies.ba_token;
  const authHeader = req.headers.authorization || "";
  if (authHeader.startsWith("Bearer ")) return authHeader.slice(7).trim();
  return null;
}

export async function optionalAuth(req, res, next) {
  try {
    const token = extractToken(req);
    if (!token) return next();
    const decoded = jwt.verify(token, env.jwtSecret);
    const user = await User.findById(decoded.sub);
    if (user && user.isActive) {
      req.user = user;
    }
  } catch {
    // ignore invalid optional token
  }
  next();
}

export async function requireAuth(req, res, next) {
  try {
    const token = extractToken(req);
    if (!token) {
      return res.status(401).json({ success: false, code: "UNAUTHORIZED", message: "Please sign in to continue." });
    }
    const decoded = jwt.verify(token, env.jwtSecret);
    const user = await User.findById(decoded.sub);
    if (!user || !user.isActive) {
      return res.status(401).json({ success: false, code: "UNAUTHORIZED", message: "Session expired or account inactive." });
    }
    req.user = user;
    next();
  } catch {
    return res.status(401).json({ success: false, code: "UNAUTHORIZED", message: "Invalid or expired session token." });
  }
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ success: false, code: "UNAUTHORIZED", message: "Authentication required." });
    }
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        code: "FORBIDDEN_ROLE",
        message: `Access restricted. This action requires one of: ${roles.join(", ")}.`,
      });
    }
    next();
  };
}

export function requireAdmin(req, res, next) {
  return requireRole("admin")(req, res, next);
}
