import express from "express";
import multer from "multer";
import { requireAuth } from "../middleware/auth.js";
import { asyncHandler, AppError } from "../middleware/errorHandler.js";
import {
  deleteCloudinaryImage,
  isCloudinaryConfigured,
  uploadImageToCloudinary,
  uploadRawToCloudinary,
  uploadVideoToCloudinary,
} from "../utils/cloudinary.js";

const router = express.Router();

const imageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (file.mimetype && file.mimetype.startsWith("image/")) cb(null, true);
    else cb(new Error("Only image files (PNG, JPG, WebP, GIF) are allowed."));
  },
});

const pdfUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (file.mimetype === "application/pdf" || /\.pdf$/i.test(file.originalname || "")) cb(null, true);
    else cb(new Error("Only PDF files are allowed."));
  },
});

const videoUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 100 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (file.mimetype?.startsWith("video/") || /\.(mp4|webm|mov|m4v)$/i.test(file.originalname || "")) cb(null, true);
    else cb(new Error("Only video files (MP4, WebM, MOV) are allowed."));
  },
});

router.get("/status", (req, res) => {
  res.json({ success: true, configured: isCloudinaryConfigured() });
});

router.post(
  "/image",
  requireAuth,
  imageUpload.single("image"),
  asyncHandler(async (req, res) => {
    const cleanFolder =
      typeof req.body?.folder === "string" && req.body.folder.trim()
        ? `businessally/${req.body.folder.trim().replace(/[^a-zA-Z0-9/_-]/g, "")}`
        : "businessally/businesses";

    let result;
    if (req.file?.buffer) {
      result = await uploadImageToCloudinary({
        buffer: req.file.buffer,
        mimeType: req.file.mimetype || "image/jpeg",
        fileName: req.file.originalname || "thumbnail.jpg",
        folder: cleanFolder,
      });
    } else if (typeof req.body?.image === "string" && req.body.image.startsWith("data:image/")) {
      result = await uploadImageToCloudinary({ dataUrl: req.body.image, folder: cleanFolder });
    } else {
      throw new AppError(400, "MISSING_IMAGE", "Please provide an image file or base64 image data URL.");
    }

    res.status(201).json({
      success: true,
      message: "Image uploaded to Cloudinary.",
      url: result.secure_url,
      publicId: result.public_id,
      width: result.width,
      height: result.height,
      format: result.format,
      provider: "cloudinary",
    });
  })
);

router.post(
  "/pdf",
  requireAuth,
  pdfUpload.single("file"),
  asyncHandler(async (req, res) => {
    if (!req.file?.buffer) throw new AppError(400, "MISSING_FILE", "Please attach a PDF file.");
    const cleanFolder =
      typeof req.body?.folder === "string" && req.body.folder.trim()
        ? `businessally/${req.body.folder.trim().replace(/[^a-zA-Z0-9/_-]/g, "")}`
        : "businessally/documents";

    const result = await uploadRawToCloudinary({
      buffer: req.file.buffer,
      mimeType: req.file.mimetype || "application/pdf",
      fileName: req.file.originalname || "document.pdf",
      folder: cleanFolder,
    });

    res.status(201).json({
      success: true,
      message: "PDF uploaded to Cloudinary.",
      url: result.secure_url,
      publicId: result.public_id,
      bytes: result.bytes,
      provider: "cloudinary",
    });
  })
);

router.post(
  "/video",
  requireAuth,
  videoUpload.single("video"),
  asyncHandler(async (req, res) => {
    if (!req.file?.buffer) throw new AppError(400, "MISSING_VIDEO", "Please attach a video file.");
    const cleanFolder =
      typeof req.body?.folder === "string" && req.body.folder.trim()
        ? `businessally/${req.body.folder.trim().replace(/[^a-zA-Z0-9/_-]/g, "")}`
        : "businessally/courses/videos";

    const result = await uploadVideoToCloudinary({
      buffer: req.file.buffer,
      mimeType: req.file.mimetype || "video/mp4",
      fileName: req.file.originalname || "lecture.mp4",
      folder: cleanFolder,
    });

    res.status(201).json({
      success: true,
      message: "Video uploaded to Cloudinary.",
      url: result.secure_url,
      publicId: result.public_id,
      duration: result.duration || 0,
      bytes: result.bytes,
      provider: "cloudinary",
    });
  })
);

router.delete(
  "/image",
  requireAuth,
  asyncHandler(async (req, res) => {
    const publicId = String(req.body?.publicId || "").trim();
    if (!publicId) throw new AppError(400, "MISSING_PUBLIC_ID", "publicId is required.");
    const result = await deleteCloudinaryImage(publicId);
    res.json({ success: true, result });
  })
);

export default router;
