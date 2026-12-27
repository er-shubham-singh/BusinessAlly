import crypto from "crypto";
import { env } from "../config/env.js";

export function signUnsubscribeToken(email, category = "all") {
  const payload = `${String(email).toLowerCase()}|${category}`;
  const sig = crypto
    .createHmac("sha256", env.unsubscribeSecret)
    .update(payload)
    .digest("hex");
  return `${Buffer.from(payload).toString("base64url")}.${sig}`;
}

export function verifyUnsubscribeToken(token) {
  if (!token || !token.includes(".")) return null;
  const [encoded, sig] = token.split(".");
  if (!encoded || !sig) return null;
  try {
    const payload = Buffer.from(encoded, "base64url").toString("utf8");
    const expected = crypto
      .createHmac("sha256", env.unsubscribeSecret)
      .update(payload)
      .digest("hex");
    const a = Buffer.from(sig, "utf8");
    const b = Buffer.from(expected, "utf8");
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const [email, category] = payload.split("|");
    if (!email) return null;
    return { email: email.toLowerCase(), category: category || "all" };
  } catch {
    return null;
  }
}

export function verifyRazorpaySignature({ orderId, paymentId, signature }) {
  if (!env.razorpayKeySecret) return true; // dev mock mode
  const body = `${orderId}|${paymentId}`;
  const expected = crypto
    .createHmac("sha256", env.razorpayKeySecret)
    .update(body)
    .digest("hex");
  const a = Buffer.from(signature || "", "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function generateMeetingCode(platform = "google_meet") {
  if (platform === "zoom") {
    const id = Math.floor(1000000000 + Math.random() * 8999999999);
    return `${env.zoomBaseUrl}/${id}`;
  }
  const part = (n) => crypto.randomBytes(n).toString("hex").slice(0, n);
  return `${env.googleMeetBaseUrl}/${part(3)}-${part(4)}-${part(3)}`;
}
