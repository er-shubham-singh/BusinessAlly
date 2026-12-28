import { PermissionsAndroid, Platform } from "react-native";
import messaging, { FirebaseMessagingTypes } from "@react-native-firebase/messaging";
import notifee, { AndroidImportance, AndroidVisibility, EventType } from "@notifee/react-native";

export const ANDROID_CHANNEL_ID = "businessally_alerts";

export interface PushInitOptions {
  apiBaseUrl: string; // e.g. "https://api.businessally.in/api/v1"
  authToken?: string | null; // JWT Bearer token when user is signed in
  onNavigate?: (link: string) => void; // e.g. navigate to WebView URL or React Navigation screen
}

/**
 * Creates the high-importance Android notification channel so alerts
 * appear in the mobile notification shade, lock screen, and heads-up banner.
 */
export async function ensureBusinessAllyChannel() {
  if (Platform.OS !== "android") return;
  await notifee.createChannel({
    id: ANDROID_CHANNEL_ID,
    name: "PairWork Alerts",
    description: "Approvals, investor bids, chat messages, and meeting reminders.",
    importance: AndroidImportance.HIGH,
    visibility: AndroidVisibility.PUBLIC,
    sound: "default",
    vibration: true,
    badge: true,
  });
}

async function requestOsPermission(): Promise<boolean> {
  if (Platform.OS === "android") {
    if (Platform.Version >= 33) {
      const granted = await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS
      );
      if (granted !== PermissionsAndroid.RESULTS.GRANTED) return false;
    }
    return true;
  }

  const authStatus = await messaging().requestPermission();
  return (
    authStatus === messaging.AuthorizationStatus.AUTHORIZED ||
    authStatus === messaging.AuthorizationStatus.PROVISIONAL
  );
}

async function registerTokenWithBackend(token: string, apiBaseUrl: string, authToken?: string | null) {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (authToken) headers.Authorization = `Bearer ${authToken}`;

  await fetch(`${apiBaseUrl.replace(/\/+$/, "")}/notifications/fcm-token`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      token,
      platform: Platform.OS === "ios" ? "ios" : "android",
    }),
  });
}

async function displayMobileTrayNotification(message: FirebaseMessagingTypes.RemoteMessage) {
  await ensureBusinessAllyChannel();
  const title = message.notification?.title || String(message.data?.title || "PairWork");
  const body = message.notification?.body || String(message.data?.body || "You have a new update.");
  const link = String(message.data?.link || "/");
  const id = String(message.data?.tag || message.data?.notificationId || message.messageId || `pw-${Date.now()}`);
  const isChat = message.data?.type === "chat" || id.startsWith("pw-chat-");

  await notifee.displayNotification({
    id,
    title,
    body,
    data: { link },
    android: {
      channelId: ANDROID_CHANNEL_ID,
      importance: AndroidImportance.HIGH,
      visibility: AndroidVisibility.PUBLIC,
      smallIcon: "ic_launcher",
      color: "#0a2e24",
      showTimestamp: true,
      vibrationPattern: [300, 200, 100, 200],
      pressAction: { id: "default" },
      actions: isChat ? [{ title: "Reply", pressAction: { id: "default" } }] : undefined,
    },
    ios: {
      sound: "default",
      threadId: id,
      foregroundPresentationOptions: {
        badge: true,
        sound: true,
        banner: true,
        list: true, // ensures notification stays visible in iOS Notification Center
      },
    },
  });
}

/**
 * Call once inside index.js (outside React component tree) so notifications
 * sent while the app is backgrounded or killed ALWAYS appear in the mobile tray.
 */
export function registerBackgroundMessageHandler() {
  messaging().setBackgroundMessageHandler(async (remoteMessage) => {
    // If FCM already carried a `notification` payload, OS renders it automatically.
    if (remoteMessage.notification?.title) return;
    await displayMobileTrayNotification(remoteMessage);
  });
}

/**
 * Call inside App.tsx after mounting (and re-run when authToken changes).
 * Returns an unsubscribe cleanup function.
 */
export async function initBusinessAllyPush({
  apiBaseUrl,
  authToken,
  onNavigate,
}: PushInitOptions): Promise<() => void> {
  await ensureBusinessAllyChannel();
  const allowed = await requestOsPermission();
  if (!allowed) return () => {};

  const token = await messaging().getToken();
  if (token) {
    await registerTokenWithBackend(token, apiBaseUrl, authToken).catch(() => {});
  }

  const unsubTokenRefresh = messaging().onTokenRefresh((nextToken) => {
    registerTokenWithBackend(nextToken, apiBaseUrl, authToken).catch(() => {});
  });

  // Foreground FCM → show in mobile notification drawer (not just in-app toast!)
  const unsubForeground = messaging().onMessage(async (remoteMessage) => {
    await displayMobileTrayNotification(remoteMessage);
  });

  // Tap handlers for both Notifee and FCM
  const unsubNotifee = notifee.onForegroundEvent(({ type, detail }) => {
    if (type === EventType.PRESS && detail.notification?.data?.link) {
      onNavigate?.(String(detail.notification.data.link));
    }
  });

  const unsubOpened = messaging().onNotificationOpenedApp((remoteMessage) => {
    if (remoteMessage?.data?.link) onNavigate?.(String(remoteMessage.data.link));
  });

  // Killed-state cold launch tap
  const initialMsg = await messaging().getInitialNotification();
  if (initialMsg?.data?.link) {
    onNavigate?.(String(initialMsg.data.link));
  }

  return () => {
    unsubTokenRefresh();
    unsubForeground();
    unsubNotifee();
    unsubOpened();
  };
}
