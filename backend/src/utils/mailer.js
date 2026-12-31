import nodemailer from "nodemailer";
import { env } from "../config/env.js";
import { EmailPreference } from "../models/System.js";
import { buildEnterpriseEmail } from "./emailTemplate.js";

let transporter = null;

function getTransporter() {
  if (transporter) return transporter;
  if (!env.smtpHost || !env.smtpUser) return null;
  transporter = nodemailer.createTransport({
    host: env.smtpHost,
    port: env.smtpPort,
    secure: env.smtpSecure,
    auth: {
      user: env.smtpUser,
      pass: env.smtpPass,
    },
  });
  return transporter;
}

function getZohoConfig() {
  const apiUrl = String(process.env.ZOHO_EMAIL_API_URL || "https://cpaas.zoho.in/v1.1/email").trim();
  const apiKey = String(process.env.ZOHO_EMAIL_API_KEY || "").trim();
  const fromEmail = String(process.env.ZOHO_EMAIL_FROM || "").trim();
  const fromName = String(process.env.ZOHO_EMAIL_FROM_NAME || "PairWork").trim();
  return { apiUrl, apiKey, fromEmail, fromName, configured: Boolean(apiUrl && apiKey && fromEmail) };
}

export function isZohoEmailConfigured() {
  return getZohoConfig().configured;
}

export async function isEmailOptedOut(email, category = "all") {
  if (!email) return true;
  const pref = await EmailPreference.findOne({ email: email.toLowerCase() }).lean();
  if (!pref) return false;
  if (pref.unsubscribed || pref.unsubscribedAll) return true;
  if (category && category !== "all" && pref.mutedCategories?.includes(category)) {
    return true;
  }
  return false;
}

export async function sendTransactionalEmail({
  to,
  subject,
  badge,
  heading,
  intro,
  details = [],
  ctaText,
  ctaUrl,
  footnote,
  category = "all",
  respectUnsubscribe = true,
  replyTo = "",
}) {
  const email = String(to || "").trim().toLowerCase();
  if (!email) return { sent: false, reason: "MISSING_RECIPIENT" };

  if (respectUnsubscribe && (await isEmailOptedOut(email, category))) {
    return { sent: false, reason: "UNSUBSCRIBED" };
  }

  const { html, text } = buildEnterpriseEmail({
    toEmail: email,
    badge,
    heading: heading || subject,
    intro,
    details,
    ctaText,
    ctaUrl,
    footnote,
    unsubscribeCategory: category,
  });

  // 1. Zoho ZeptoMail REST API (matches investorBuddy — zero extra npm packages!)
  const zoho = getZohoConfig();
  if (zoho.configured) {
    try {
      const authHeader = zoho.apiKey.startsWith("Zoho-enczapikey ")
        ? zoho.apiKey
        : `Zoho-enczapikey ${zoho.apiKey}`;
      const res = await fetch(zoho.apiUrl, {
        method: "POST",
        headers: {
          Authorization: authHeader,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          from: { address: zoho.fromEmail, name: zoho.fromName },
          to: [{ email_address: { address: email, name: email.split("@")[0] } }],
          ...(replyTo ? { reply_to: [{ address: replyTo }] } : {}),
          subject,
          htmlbody: html,
          textbody: text,
        }),
      });
      if (res.ok) return { sent: true, provider: "zoho" };
      const body = await res.json().catch(() => ({}));
      const errMsg = body?.error?.details?.[0]?.message || body?.message || `HTTP ${res.status}`;
      console.error(`[MAIL:ZOHO:ERR] ${email}: ${errMsg}`);
      return { sent: false, reason: "PROVIDER_ERROR", error: errMsg };
    } catch (err) {
      console.error(`[MAIL:ZOHO:ERR] ${email}:`, err.message);
      return { sent: false, reason: "PROVIDER_ERROR", error: err.message };
    }
  }

  // 2. Standard SMTP (nodemailer) fallback
  const tx = getTransporter();
  if (tx) {
    try {
      const info = await tx.sendMail({
        from: env.smtpFrom,
        to: email,
        ...(replyTo ? { replyTo } : {}),
        subject,
        html,
        text,
      });
      return { sent: true, provider: "smtp", messageId: info.messageId };
    } catch (err) {
      console.error(`[MAIL:SMTP:ERR] Failed sending to ${email}:`, err.message);
      return { sent: false, reason: "PROVIDER_ERROR", error: err.message };
    }
  }

  // 3. Dev console simulation when neither Zoho nor SMTP is configured
  console.log(`[MAIL:DEV] To: ${email} | Subject: ${subject}`);
  return { sent: true, simulated: true, provider: "console" };
}
