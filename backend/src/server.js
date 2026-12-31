import http from "http";
import zlib from "zlib";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import rateLimit from "express-rate-limit";
import path from "path";
import { fileURLToPath } from "url";

import { env } from "./config/env.js";
import { connectDB } from "./config/db.js";
import { initSocket } from "./socket/index.js";
import { startSchedulers } from "./cron/scheduler.js";
import { notFoundHandler, errorHandler } from "./middleware/errorHandler.js";

import authRoutes from "./routes/auth.routes.js";
import cmsRoutes from "./routes/cms.routes.js";
import businessRoutes from "./routes/business.routes.js";
import investorRoutes from "./routes/investor.routes.js";
import bidRoutes from "./routes/bid.routes.js";
import founderRoutes from "./routes/founder.routes.js";
import consultantRoutes from "./routes/consultant.routes.js";
import partnerRoutes from "./routes/partner.routes.js";
import chatRoutes from "./routes/chat.routes.js";
import outreachRoutes from "./routes/outreach.routes.js";
import creditRoutes from "./routes/credit.routes.js";
import courseRoutes from "./routes/course.routes.js";
import eventRoutes from "./routes/event.routes.js";
import blogRoutes from "./routes/blog.routes.js";
import notificationRoutes from "./routes/notification.routes.js";
import uploadRoutes from "./routes/upload.routes.js";
import adminRoutes from "./routes/admin.routes.js";
import emailCampaignRoutes from "./routes/emailCampaign.routes.js";
import { publicJobRouter, adminJobRouter } from "./routes/job.routes.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const httpServer = http.createServer(app);

app.set("trust proxy", 1);
app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
app.use(
  cors({
    origin: [
      env.clientUrl,
      env.publicSiteUrl,
      "https://www.pairwork.cv",
      "https://pairwork.cv",
      "http://localhost:3000",
      "http://127.0.0.1:3000",
    ],
    credentials: true,
  })
);
app.use(express.json({ limit: "2mb" }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// Zero-dependency gzip compression for JSON API responses > 1 KB (~70-80% smaller payloads)
app.use((req, res, next) => {
  const accept = String(req.headers["accept-encoding"] || "");
  if (!accept.includes("gzip")) return next();
  const origJson = res.json.bind(res);
  res.json = (body) => {
    const jsonStr = JSON.stringify(body);
    if (typeof jsonStr !== "string" || jsonStr.length < 1024) return origJson(body);
    const buf = Buffer.from(jsonStr);
    zlib.gzip(buf, (err, compressed) => {
      if (err || res.headersSent) return origJson(body);
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Content-Encoding", "gzip");
      res.setHeader("Vary", "Accept-Encoding");
      res.setHeader("Content-Length", compressed.length);
      res.end(compressed);
    });
    return res;
  };
  next();
});

app.use("/uploads", express.static(path.join(__dirname, "../uploads")));

const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 240,
  standardHeaders: true,
  legacyHeaders: false,
});
app.use("/api/v1", apiLimiter);

app.get("/api/v1/health", (req, res) => {
  res.json({
    success: true,
    service: "PairWork API",
    version: "1.0.0",
    domain: env.publicSiteUrl,
    timestamp: new Date().toISOString(),
  });
});

app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/cms", cmsRoutes);
app.use("/api/v1/businesses", businessRoutes);
app.use("/api/v1/projects", businessRoutes); // alias enforcing identical work-email validation
app.use("/api/v1/investors", investorRoutes);
app.use("/api/v1/bids", bidRoutes);
app.use("/api/v1/interests", bidRoutes);
app.use("/api/v1/founders", founderRoutes);
app.use("/api/v1/consultants", consultantRoutes);
app.use("/api/v1/partners", partnerRoutes);
app.use("/api/v1/chat", chatRoutes);
app.use("/api/v1/outreach", outreachRoutes);
app.use("/api/v1/credits", creditRoutes);
app.use("/api/v1/courses", courseRoutes);
app.use("/api/v1/events", eventRoutes);
app.use("/api/v1/blogs", blogRoutes);
app.use("/api/v1/notifications", notificationRoutes);
app.use("/api/v1/upload", uploadRoutes);
app.use("/api/v1/jobs", publicJobRouter);
app.use("/api/v1/admin/email-campaigns", emailCampaignRoutes);
app.use("/api/v1/admin/jobs", adminJobRouter);
app.use("/api/v1/admin", adminRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

initSocket(httpServer);

async function start() {
  try {
    await connectDB();
    startSchedulers();
    httpServer.listen(env.port, () => {
      console.log(`[SERVER] PairWork API running on http://localhost:${env.port}`);
    });
  } catch (err) {
    console.error("[SERVER:FATAL]", err);
    process.exit(1);
  }
}

start();
