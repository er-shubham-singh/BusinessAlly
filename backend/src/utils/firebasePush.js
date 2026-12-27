import crypto from "crypto";
import { User } from "../models/User.js";
import { PushSubscription } from "../models/PushSubscription.js";
import { env } from "../config/env.js";

let cachedAccessToken = null;
let cachedTokenExpiry = 0;

function getFcmConfig() {
  const projectId = String(process.env.FIREBASE_PROJECT_ID || "").trim();
  const clientEmail = String(process.env.FIREBASE_CLIENT_EMAIL || "").trim();
  const privateKey = String(process.env.FIREBASE_PRIVATE_KEY || "")
    .trim()
    .replace(/\\n/g, "\n");
  return {
    projectId,
    clientEmail,
    privateKey,
    configured: Boolean(projectId && clientEmail && privateKey),
  };
}

function base64UrlEncode(input) {
  return Buffer.from(input)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

async function getGoogleAccessToken(clientEmail, privateKey) {
  if (cachedAccessToken && Date.now() < cachedTokenExpiry - 60000) {
    return cachedAccessToken;
  }
  const now = Math.floor(Date.now() / 1000);
  const header = base64UrlEncode(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claim = base64UrlEncode(
    JSON.stringify({
      iss: clientEmail,
      scope: "https://www.googleapis.com/auth/firebase.messaging",
      aud: "https://oauth2.googleapis.com/token",
      iat: now,
      exp: now + 3600,
    })
  );
  const unsignedJwt = `${header}.${claim}`;
  const signer = crypto.createSign("RSA-SHA256");
  signer.update(unsignedJwt);
  signer.end();
  const signature = base64UrlEncode(signer.sign(privateKey));
  const assertion = `${unsignedJwt}.${signature}`;

  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion,
    }),
  });
  const payload = await tokenRes.json().catch(() => ({}));
  if (!tokenRes.ok || !payload.access_token) {
    throw new Error(payload.error_description || payload.error || "Unable to fetch Firebase OAuth token");
  }
  cachedAccessToken = payload.access_token;
  cachedTokenExpiry = Date.now() + Number(payload.expires_in || 3600) * 1000;
  return cachedAccessToken;
}

export function isFcmConfigured() {
  return getFcmConfig().configured;
}

function buildAbsoluteLink(link = "/") {
  const safe = String(link || "/").trim() || "/";
  if (/^https?:\/\//i.test(safe)) return safe;
  return `${env.publicSiteUrl}${safe.startsWith("/") ? safe : `/${safe}`}`;
}

/**
 * Send push notifications via Firebase HTTP v1 API.
 * Includes full native payloads for React Native (Android & iOS) AND Web Push!
 */
export async function sendPushToTokens(tokens, { title, body, link = "/", data = {}, tag = "" }) {
  const cfg = getFcmConfig();
  if (!cfg.configured) {
    return { sent: 0, failed: 0, staleTokens: [], skipped: true, reason: "fcm_not_configured" };
  }
  const uniqueTokens = Array.from(new Set((tokens || []).filter(Boolean)));
  if (uniqueTokens.length === 0) {
    return { sent: 0, failed: 0, staleTokens: [], skipped: true, reason: "no_device_tokens" };
  }

  const accessToken = await getGoogleAccessToken(cfg.clientEmail, cfg.privateKey);
  const endpoint = `https://fcm.googleapis.com/v1/projects/${cfg.projectId}/messages:send`;
  const absoluteLink = buildAbsoluteLink(link);
  const notifTag = tag || `ba-alert-${Date.now()}`;

  let sent = 0;
  let failed = 0;
  let lastError = "";
  const staleTokens = [];

  for (const token of uniqueTokens) {
    try {
      const fcmRes = await fetch(endpoint, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          message: {
            token,
            notification: {
              title: String(title || "BusinessAlly"),
              body: String(body || ""),
            },
            // React Native Android notification channel & styling (shows in mobile drawer!)
            android: {
              priority: "HIGH",
              ttl: "86400s",
              notification: {
                channel_id: "businessally_alerts",
                sound: "default",
                tag: notifTag,
                color: "#0a2e24",
                visibility: "PUBLIC",
                notification_priority: "PRIORITY_MAX",
                default_vibrate_timings: true,
              },
            },
            // React Native iOS APNs payload
            apns: {
              headers: { "apns-priority": "10" },
              payload: {
                aps: {
                  alert: { title: String(title || "BusinessAlly"), body: String(body || "") },
                  sound: "default",
                  badge: 1,
                  "mutable-content": 1,
                },
              },
            },
            // Web Push / Laptop Notification Center & Mobile Browser Shade payload
            webpush: {
              headers: { Urgency: "high", TTL: "86400" },
              notification: {
                title: String(title || "BusinessAlly"),
                body: String(body || ""),
                icon: buildAbsoluteLink("/icon.svg"),
                badge: buildAbsoluteLink("/icon.svg"),
                tag: notifTag,
                renotify: true,
                requireInteraction: false,
                vibrate: [180, 90, 180],
              },
              fcm_options: { link: absoluteLink },
            },
            data: Object.entries({
              ...data,
              title: String(title || "BusinessAlly"),
              body: String(body || ""),
              link,
            }).reduce((acc, [k, v]) => {
              acc[k] = String(v ?? "");
              return acc;
            }, {}),
          },
        }),
      });

      if (fcmRes.ok) {
        sent += 1;
      } else {
        failed += 1;
        const errPayload = await fcmRes.json().catch(() => ({}));
        lastError = errPayload?.error?.message || errPayload?.error?.status || `HTTP ${fcmRes.status}`;
        const code = errPayload?.error?.details?.[0]?.errorCode || errPayload?.error?.status || "";
        if (code === "UNREGISTERED" || code === "NOT_FOUND" || fcmRes.status === 404) {
          staleTokens.push(token);
        }
      }
    } catch (err) {
      failed += 1;
      lastError = err?.message || "Network error sending FCM message";
    }
  }

  if (staleTokens.length > 0) {
    await Promise.all([
      PushSubscription.deleteMany({ token: { $in: staleTokens } }).catch(() => {}),
      User.updateMany({ fcmTokens: { $in: staleTokens } }, { $pull: { fcmTokens: { $in: staleTokens } } }).catch(() => {}),
    ]);
  }

  return { sent, failed, staleTokens, skipped: false, total: uniqueTokens.length, lastError };
}

export async function sendPushToUser(userId, payload) {
  try {
    const [user, subs] = await Promise.all([
      User.findById(userId).select("fcmTokens").lean(),
      PushSubscription.find({ user: userId }).select("token").lean(),
    ]);
    const tokens = [
      ...(Array.isArray(user?.fcmTokens) ? user.fcmTokens : []),
      ...subs.map((s) => s.token),
    ];
    return await sendPushToTokens(tokens, payload);
  } catch (err) {
    return { sent: 0, skipped: true, reason: err.message };
  }
}

export async function sendBroadcastPush({
  audienceTargets = ["all"],
  userIds = [],
  title,
  body,
  link = "/",
  data = {},
}) {
  const subQuery = {};
  const userQuery = { fcmTokens: { $exists: true, $ne: [] } };

  if (audienceTargets.includes("selected")) {
    const validIds = Array.isArray(userIds) ? userIds.filter(Boolean) : [];
    if (validIds.length === 0) {
      return { sent: 0, failed: 0, staleTokens: [], skipped: true, reason: "no_selected_users" };
    }
    subQuery.user = { $in: validIds };
    userQuery._id = { $in: validIds };
  } else if (!audienceTargets.includes("all")) {
    subQuery.audience = { $in: audienceTargets };
    const roleTargets = audienceTargets.filter((t) => ["business", "investor", "consultant", "client", "admin"].includes(t));
    userQuery.role = { $in: roleTargets };
  }

  const [subs, users] = await Promise.all([
    PushSubscription.find(subQuery).select("token").lean(),
    audienceTargets.includes("guest") && !audienceTargets.some((t) => ["business", "investor", "consultant", "client", "admin", "all"].includes(t))
      ? Promise.resolve([])
      : User.find(userQuery).select("fcmTokens").lean(),
  ]);

  const tokens = [
    ...subs.map((s) => s.token),
    ...users.flatMap((u) => (Array.isArray(u.fcmTokens) ? u.fcmTokens : [])),
  ];

  return sendPushToTokens(tokens, {
    title,
    body,
    link,
    data: { ...data, broadcast: "true", audiences: audienceTargets.join(",") },
  });
}
