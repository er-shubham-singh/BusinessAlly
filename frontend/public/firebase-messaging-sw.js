/* eslint-disable no-undef */
importScripts("https://www.gstatic.com/firebasejs/11.0.2/firebase-app-compat.js");
importScripts("https://www.gstatic.com/firebasejs/11.0.2/firebase-messaging-compat.js");

const params = new URLSearchParams(self.location.search);
const firebaseConfig = {
  apiKey: params.get("apiKey") || "",
  authDomain: params.get("authDomain") || "",
  projectId: params.get("projectId") || "",
  storageBucket: params.get("storageBucket") || "",
  messagingSenderId: params.get("messagingSenderId") || "",
  appId: params.get("appId") || "",
};

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

if (firebaseConfig.apiKey && firebaseConfig.projectId && firebaseConfig.messagingSenderId) {
  firebase.initializeApp(firebaseConfig);
  const messaging = firebase.messaging();

  messaging.onBackgroundMessage((payload) => {
    // Avoid duplicate notifications if the browser already auto-displayed `payload.notification`
    if (payload?.notification?.title) return;

    const title = payload?.data?.title || "PairWork";
    const body = payload?.data?.body || "You have a new update.";
    const link = payload?.data?.link || "/";
    const isChat = payload?.data?.type === "chat" || String(payload?.data?.tag || "").startsWith("pw-chat-");
    const tag = payload?.data?.tag || payload?.data?.notificationId || `pw-push-${Date.now()}`;

    self.registration.showNotification(title, {
      body,
      icon: "/icon.svg",
      badge: "/icon.svg",
      tag,
      renotify: true,
      requireInteraction: false,
      vibrate: [200, 100, 200],
      actions: isChat ? [{ action: "open", title: "Reply" }] : undefined,
      data: { link },
    });
  });
}

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl = event.notification?.data?.link || "/";
  const fullUrl = /^https?:\/\//i.test(targetUrl)
    ? targetUrl
    : `${self.location.origin}${targetUrl.startsWith("/") ? targetUrl : `/${targetUrl}`}`;

  event.waitUntil(
    clients.matchAll({ type: "window", includeUncontrolled: true }).then((windowClients) => {
      for (const client of windowClients) {
        if (client.url.startsWith(self.location.origin) && "focus" in client) {
          client.navigate(fullUrl);
          return client.focus();
        }
      }
      if (clients.openWindow) {
        return clients.openWindow(fullUrl);
      }
      return undefined;
    })
  );
});
