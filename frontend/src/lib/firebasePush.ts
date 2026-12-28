"use client";

import { API_BASE } from "@/lib/api";

const FIREBASE_SDK_VERSION = "11.0.2";
const FIREBASE_APP_CDN = `https://www.gstatic.com/firebasejs/${FIREBASE_SDK_VERSION}/firebase-app-compat.js`;
const FIREBASE_MSG_CDN = `https://www.gstatic.com/firebasejs/${FIREBASE_SDK_VERSION}/firebase-messaging-compat.js`;

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || "",
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || "",
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "",
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || "",
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || "",
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID || "",
};

const VAPID_KEY = process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY || "";

declare global {
  interface Window {
    firebase?: {
      apps?: unknown[];
      initializeApp: (cfg: Record<string, string>) => void;
      messaging: () => {
        getToken: (opts: { vapidKey: string; serviceWorkerRegistration: ServiceWorkerRegistration }) => Promise<string>;
        onMessage: (cb: (payload: { notification?: { title?: string; body?: string }; data?: Record<string, string> }) => void) => void;
      };
    };
  }
}

export function isPushSupportedClient(): boolean {
  if (typeof window === "undefined") return false;
  return Boolean("Notification" in window);
}

export function getNotificationPermission(): NotificationPermission | "unsupported" {
  if (typeof window === "undefined" || !("Notification" in window)) return "unsupported";
  return window.Notification.permission;
}

export function isFirebaseWebPushConfigured(): boolean {
  return Boolean(
    firebaseConfig.apiKey &&
      firebaseConfig.projectId &&
      firebaseConfig.messagingSenderId &&
      VAPID_KEY
  );
}

let loadPromise: Promise<void> | null = null;
let swRegisterPromise: Promise<ServiceWorkerRegistration | null> | null = null;
let foregroundBound = false;

function buildSwUrl() {
  const query = new URLSearchParams({
    apiKey: firebaseConfig.apiKey,
    authDomain: firebaseConfig.authDomain,
    projectId: firebaseConfig.projectId,
    storageBucket: firebaseConfig.storageBucket,
    messagingSenderId: firebaseConfig.messagingSenderId,
    appId: firebaseConfig.appId,
  }).toString();
  return `/firebase-messaging-sw.js?${query}`;
}

export async function ensureServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) return null;
  if (!swRegisterPromise) {
    swRegisterPromise = navigator.serviceWorker
      .register(buildSwUrl())
      .then(() => navigator.serviceWorker.ready)
      .catch(() => {
        swRegisterPromise = null;
        return null;
      });
  }
  return swRegisterPromise;
}

function loadScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${src}"]`);
    if (existing) {
      if (existing.getAttribute("data-loaded") === "true") return resolve();
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener("error", () => reject(new Error(`Failed to load ${src}`)), { once: true });
      return;
    }
    const script = document.createElement("script");
    script.src = src;
    script.async = true;
    script.onload = () => {
      script.setAttribute("data-loaded", "true");
      resolve();
    };
    script.onerror = () => reject(new Error(`Failed to load ${src}`));
    document.head.appendChild(script);
  });
}

async function ensureMessaging() {
  if (!loadPromise) {
    loadPromise = loadScript(FIREBASE_APP_CDN)
      .then(() => loadScript(FIREBASE_MSG_CDN))
      .catch((err) => {
        loadPromise = null;
        throw err;
      });
  }
  await loadPromise;
  const fb = window.firebase;
  if (!fb) throw new Error("Firebase SDK unavailable.");
  if (!fb.apps || fb.apps.length === 0) {
    fb.initializeApp(firebaseConfig);
  }
  return fb.messaging();
}

/**
 * Displays a native OS notification in:
 * - Windows Action Center / laptop sidebar notification tray
 * - macOS Notification Center
 * - Android / iOS mobile notification shade (via Service Worker registration)
 */
export async function showSystemNotification({
  title,
  body,
  link = "/",
  tag = "",
}: {
  title: string;
  body: string;
  link?: string;
  tag?: string;
}): Promise<boolean> {
  if (typeof window === "undefined" || !("Notification" in window)) return false;
  if (window.Notification.permission !== "granted") return false;

  const notifTitle = String(title || "PairWork");
  const notifBody = String(body || "");
  const notifTag = tag || `ba-${Date.now()}`;

  try {
    const reg = await ensureServiceWorker();
    if (reg && typeof reg.showNotification === "function") {
      await reg.showNotification(notifTitle, {
        body: notifBody,
        icon: "/icon.svg",
        badge: "/icon.svg",
        tag: notifTag,
        renotify: true,
        vibrate: [200, 100, 200],
        requireInteraction: false,
        data: { link },
      } as NotificationOptions);
      return true;
    }
  } catch {
    // fall through to window.Notification
  }

  try {
    const n = new window.Notification(notifTitle, {
      body: notifBody,
      icon: "/icon.svg",
      tag: notifTag,
    });
    n.onclick = () => {
      window.focus();
      if (link) window.location.href = link;
      n.close();
    };
    return true;
  } catch {
    return false;
  }
}

export async function enableFirebasePushNotifications(
  onForegroundMessage?: (msg: { title: string; body: string; link: string }) => void
): Promise<string | null> {
  if (!isPushSupportedClient()) {
    throw new Error("Push notifications are not supported in this browser.");
  }

  const permission = await window.Notification.requestPermission();
  if (permission !== "granted") {
    throw new Error("Notification permission was blocked. Allow notifications in browser/OS settings.");
  }

  // Always register Service Worker so OS sidebar / mobile drawer notifications work even without VAPID key
  const readyReg = await ensureServiceWorker();

  // If NEXT_PUBLIC_FIREBASE_VAPID_KEY isn't configured yet, local/Socket.IO OS notifications still work!
  if (!isFirebaseWebPushConfigured()) {
    return null;
  }

  if (!readyReg) return null;

  const messaging = await ensureMessaging();
  const token = await messaging.getToken({
    vapidKey: VAPID_KEY,
    serviceWorkerRegistration: readyReg,
  });

  if (!token) {
    throw new Error("Unable to generate Firebase push token.");
  }

  const headers: Record<string, string> = { "Content-Type": "application/json" };
  try {
    const authToken = window.localStorage.getItem("ba_token");
    if (authToken) headers.Authorization = `Bearer ${authToken}`;
  } catch {
    // ignore storage errors
  }

  await fetch(`${API_BASE}/notifications/fcm-token`, {
    method: "POST",
    headers,
    credentials: "include",
    body: JSON.stringify({ token, platform: "web" }),
  });

  if (!foregroundBound) {
    foregroundBound = true;
    messaging.onMessage((payload) => {
      const title = payload?.notification?.title || payload?.data?.title || "PairWork";
      const body = payload?.notification?.body || payload?.data?.body || "";
      const link = payload?.data?.link || "/";
      const tag = payload?.data?.notificationId || `ba-push-${Date.now()}`;

      showSystemNotification({ title, body, link, tag }).catch(() => {});
      if (onForegroundMessage) onForegroundMessage({ title, body, link });
    });
  }

  return token;
}

export async function syncExistingPushToken(
  onForegroundMessage?: (msg: { title: string; body: string; link: string }) => void
): Promise<string | null> {
  if (!isPushSupportedClient()) return null;
  if (typeof window === "undefined" || window.Notification?.permission !== "granted") return null;
  try {
    await ensureServiceWorker();
    if (!isFirebaseWebPushConfigured()) return null;
    return await enableFirebasePushNotifications(onForegroundMessage);
  } catch {
    return null;
  }
}
