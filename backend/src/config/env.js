import dotenv from "dotenv";
dotenv.config();

export const env = {
  nodeEnv: process.env.NODE_ENV || "development",
  isProd: process.env.NODE_ENV === "production",
  port: Number(process.env.PORT || 5000),
  mongodbUri: process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/businessally",
  jwtSecret: process.env.JWT_SECRET || "ba-dev-jwt-secret-key-change-me",
  unsubscribeSecret: process.env.UNSUBSCRIBE_SECRET || "ba-dev-hmac-secret-change-me",
  clientUrl: process.env.CLIENT_URL || "http://localhost:3000",
  publicSiteUrl: (process.env.PUBLIC_SITE_URL || "https://www.businessally.in").replace(/\/+$/, ""),
  razorpayKeyId: process.env.RAZORPAY_KEY_ID || "",
  razorpayKeySecret: process.env.RAZORPAY_KEY_SECRET || "",
  razorpayWebhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET || "",
  smtpHost: process.env.SMTP_HOST || "",
  smtpPort: Number(process.env.SMTP_PORT || 587),
  smtpSecure: process.env.SMTP_SECURE === "true",
  smtpUser: process.env.SMTP_USER || "",
  smtpPass: process.env.SMTP_PASS || "",
  smtpFrom: process.env.SMTP_FROM || "BusinessAlly <noreply@businessally.in>",
  fcmServerKey: process.env.FCM_SERVER_KEY || "",
  googleMeetBaseUrl: (process.env.GOOGLE_MEET_BASE_URL || "https://meet.google.com").replace(/\/+$/, ""),
  zoomBaseUrl: (process.env.ZOOM_BASE_URL || "https://zoom.us/j").replace(/\/+$/, ""),
};
