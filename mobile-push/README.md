# BusinessAlly React Native Push Notifications (Android & iOS)

Drop-in module using `@react-native-firebase/messaging` + `@notifee/react-native` so every BusinessAlly notification (approvals, rejections, feedback, admin edits, investor bids, competing bids, chats, meetings) appears in the **mobile notification shade / lock screen / Notification Center** — foreground, background, and killed state.

## 1. Install packages in your React Native app
```bash
npm install @react-native-firebase/app @react-native-firebase/messaging @notifee/react-native
cd ios && pod install && cd ..
```

## 2. Add Firebase configs (same project as `backend/.env`)
- **Android**: Download `google-services.json` into `android/app/google-services.json` and add the `POST_NOTIFICATIONS` permission in `android/app/src/main/AndroidManifest.xml`:
  ```xml
  <uses-permission android:name="android.permission.POST_NOTIFICATIONS" />
  ```
- **iOS**: Download `GoogleService-Info.plist` into Xcode, enable **Push Notifications** and **Background Modes → Remote notifications**, and upload your APNs key in Firebase Console → Cloud Messaging.

## 3. Register background handler in `index.js`
```ts
import { AppRegistry } from "react-native";
import App from "./App";
import { name as appName } from "./app.json";
import { registerBackgroundMessageHandler } from "./businessAllyPush";

registerBackgroundMessageHandler();
AppRegistry.registerComponent(appName, () => App);
```

## 4. Initialize inside `App.tsx`
```tsx
import { useEffect } from "react";
import { initBusinessAllyPush } from "./businessAllyPush";

export function usePushSetup(authToken: string | null, navigateTo: (path: string) => void) {
  useEffect(() => {
    let cleanup: (() => void) | undefined;
    initBusinessAllyPush({
      apiBaseUrl: "https://YOUR_API_DOMAIN/api/v1",
      authToken,
      onNavigate: navigateTo,
    }).then((fn) => {
      cleanup = fn;
    });
    return () => cleanup?.();
  }, [authToken]);
}
```

## Backend Compatibility
Already configured in `Business Ally/backend/src/utils/firebasePush.js`:
- Android channel ID: **`businessally_alerts`** (`PRIORITY_MAX`, `visibility: PUBLIC`, sound, vibration)
- iOS APNs: `apns-priority: 10`, `sound: default`, `badge: 1`, `mutable-content: 1`
- Registration endpoint: `POST /api/v1/notifications/fcm-token` with `{ token, platform: "android" | "ios" }`
