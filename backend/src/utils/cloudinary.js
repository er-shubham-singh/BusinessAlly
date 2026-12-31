import crypto from "crypto";

function getCloudinaryCreds() {
  const cloudName = String(process.env.CLOUDINARY_CLOUD_NAME || "").trim();
  const apiKey = String(process.env.CLOUDINARY_API_KEY || "").trim();
  const apiSecret = String(process.env.CLOUDINARY_API_SECRET || "").trim();
  return { cloudName, apiKey, apiSecret };
}

export function isCloudinaryConfigured() {
  const { cloudName, apiKey, apiSecret } = getCloudinaryCreds();
  return Boolean(cloudName && apiKey && apiSecret);
}

function signCloudinaryParams(params, apiSecret) {
  const sorted = Object.keys(params)
    .filter((k) => params[k] !== undefined && params[k] !== "")
    .sort()
    .map((k) => `${k}=${params[k]}`)
    .join("&");
  return crypto.createHash("sha1").update(`${sorted}${apiSecret}`).digest("hex");
}

/**
 * Signed upload directly to Cloudinary REST API (zero extra npm dependencies).
 */
export async function uploadImageToCloudinary({
  buffer,
  mimeType = "image/jpeg",
  fileName = "thumbnail.jpg",
  dataUrl,
  folder = "businessally/businesses",
}) {
  const { cloudName, apiKey, apiSecret } = getCloudinaryCreds();
  if (!cloudName || !apiKey || !apiSecret) {
    const err = new Error("Cloudinary is not configured in backend/.env");
    err.statusCode = 503;
    throw err;
  }

  const timestamp = Math.floor(Date.now() / 1000);
  const signature = signCloudinaryParams({ folder, timestamp }, apiSecret);

  const form = new FormData();
  if (buffer) {
    form.append("file", new Blob([buffer], { type: mimeType }), fileName);
  } else if (dataUrl) {
    form.append("file", dataUrl);
  } else {
    const err = new Error("No image data provided.");
    err.statusCode = 400;
    throw err;
  }
  form.append("api_key", apiKey);
  form.append("timestamp", String(timestamp));
  form.append("folder", folder);
  form.append("signature", signature);

  const endpoint = `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/upload`;
  const response = await fetch(endpoint, { method: "POST", body: form });
  const json = await response.json().catch(() => null);

  if (!response.ok || !json?.secure_url) {
    const detail =
      json?.error?.message ||
      response.headers.get("x-cld-error") ||
      `Cloudinary returned HTTP ${response.status}`;
    const err = new Error(`Cloudinary (${response.status}): ${detail}`);
    err.statusCode = response.status || 502;
    throw err;
  }

  return json;
}

export async function uploadRawToCloudinary({
  buffer,
  mimeType = "application/pdf",
  fileName = "document.pdf",
  folder = "businessally/documents",
}) {
  const { cloudName, apiKey, apiSecret } = getCloudinaryCreds();
  if (!cloudName || !apiKey || !apiSecret) {
    const err = new Error("Cloudinary is not configured in backend/.env");
    err.statusCode = 503;
    throw err;
  }

  const timestamp = Math.floor(Date.now() / 1000);
  const cleanOrig = String(fileName || "document.pdf").replace(/[^a-zA-Z0-9._-]/g, "_");
  const extMatch = cleanOrig.match(/(\.[a-zA-Z0-9]+)$/);
  const ext = extMatch ? extMatch[1].toLowerCase() : ".pdf";
  const baseName = cleanOrig.slice(0, cleanOrig.length - (extMatch ? extMatch[1].length : 0)) || "document";
  const publicId = `${baseName}_${timestamp}${ext}`;
  const signature = signCloudinaryParams({ folder, public_id: publicId, timestamp }, apiSecret);

  const form = new FormData();
  form.append("file", new Blob([buffer], { type: mimeType }), fileName);
  form.append("api_key", apiKey);
  form.append("timestamp", String(timestamp));
  form.append("folder", folder);
  form.append("public_id", publicId);
  form.append("signature", signature);

  const endpoint = `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/raw/upload`;
  const response = await fetch(endpoint, { method: "POST", body: form });
  const json = await response.json().catch(() => null);

  if (!response.ok || !json?.secure_url) {
    const detail =
      json?.error?.message ||
      response.headers.get("x-cld-error") ||
      `Cloudinary returned HTTP ${response.status}`;
    const err = new Error(`Cloudinary (${response.status}): ${detail}`);
    err.statusCode = response.status || 502;
    throw err;
  }

  return json;
}

export async function uploadVideoToCloudinary({
  buffer,
  mimeType = "video/mp4",
  fileName = "lecture.mp4",
  folder = "businessally/courses/videos",
}) {
  const { cloudName, apiKey, apiSecret } = getCloudinaryCreds();
  if (!cloudName || !apiKey || !apiSecret) {
    const err = new Error("Cloudinary is not configured in backend/.env");
    err.statusCode = 503;
    throw err;
  }

  const timestamp = Math.floor(Date.now() / 1000);
  const signature = signCloudinaryParams({ folder, timestamp }, apiSecret);

  const form = new FormData();
  form.append("file", new Blob([buffer], { type: mimeType }), fileName);
  form.append("api_key", apiKey);
  form.append("timestamp", String(timestamp));
  form.append("folder", folder);
  form.append("signature", signature);

  const endpoint = `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/video/upload`;
  const response = await fetch(endpoint, { method: "POST", body: form });
  const json = await response.json().catch(() => null);

  if (!response.ok || !json?.secure_url) {
    const detail =
      json?.error?.message ||
      response.headers.get("x-cld-error") ||
      `Cloudinary returned HTTP ${response.status}`;
    const err = new Error(`Cloudinary (${response.status}): ${detail}`);
    err.statusCode = response.status || 502;
    throw err;
  }

  return json;
}

export async function deleteCloudinaryImage(publicId) {
  const { cloudName, apiKey, apiSecret } = getCloudinaryCreds();
  if (!cloudName || !apiKey || !apiSecret || !publicId) return null;

  const timestamp = Math.floor(Date.now() / 1000);
  const signature = signCloudinaryParams({ public_id: publicId, timestamp }, apiSecret);
  const body = new URLSearchParams({
    public_id: publicId,
    api_key: apiKey,
    timestamp: String(timestamp),
    signature,
  });

  const endpoint = `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/destroy`;
  const response = await fetch(endpoint, { method: "POST", body });
  return response.json().catch(() => null);
}
