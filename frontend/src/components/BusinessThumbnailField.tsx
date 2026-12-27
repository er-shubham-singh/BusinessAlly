"use client";

import React, { useRef, useState } from "react";
import { ImagePlus, Trash2 } from "lucide-react";
import { API_BASE } from "@/lib/api";

function compressImageToDataUrl(file: File, maxWidth = 1200, quality = 0.84): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file || !file.type.startsWith("image/")) {
      return reject(new Error("Please choose a valid image file (PNG, JPG, WebP, or GIF)."));
    }
    if (file.size > 8 * 1024 * 1024) {
      return reject(new Error("Image is too large. Please pick an image under 8 MB."));
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Unable to read image file."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Unable to process image."));
      img.onload = () => {
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const width = Math.round(img.width * scale);
        const height = Math.round(img.height * scale);
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) return reject(new Error("Canvas not available."));
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

async function uploadToCloudinary(file: File): Promise<string | null> {
  try {
    const form = new FormData();
    form.append("image", file);
    form.append("folder", "businesses");
    const headers: Record<string, string> = {};
    try {
      const token = window.localStorage.getItem("ba_token");
      if (token) headers.Authorization = `Bearer ${token}`;
    } catch {
      // ignore
    }
    const res = await fetch(`${API_BASE}/upload/image`, {
      method: "POST",
      headers,
      credentials: "include",
      body: form,
    });
    if (!res.ok) return null;
    const data = await res.json();
    return data?.url || null;
  } catch {
    return null;
  }
}

export function BusinessThumbnailField({
  value = "",
  onChange,
  label = "Business Thumbnail / Cover Image",
}: {
  value: string;
  onChange: (next: string) => void;
  label?: string;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [processing, setProcessing] = useState(false);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError("");
    setNote("");
    setProcessing(true);
    try {
      const cloudUrl = await uploadToCloudinary(file);
      if (cloudUrl) {
        onChange(cloudUrl);
        setNote("Uploaded to Cloudinary ✓");
        return;
      }
      const dataUrl = await compressImageToDataUrl(file);
      onChange(dataUrl);
      setNote("Image ready (compressed for fast loading)");
    } catch (err) {
      setError((err as Error).message || "Failed to process image.");
    } finally {
      setProcessing(false);
      e.target.value = "";
    }
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-[#faf8f4] p-4 dark:border-slate-700 dark:bg-slate-900/60">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{label}</p>
          <p className="text-xs text-slate-500">Upload from your device (Cloudinary CDN, max 8 MB) or paste an image URL.</p>
        </div>
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          disabled={processing}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#1d5744]/30 bg-white px-3.5 text-xs font-semibold text-[#0a2e24] hover:bg-[#eef1e8] disabled:opacity-60"
        >
          <ImagePlus size={14} /> {processing ? "Uploading..." : "Upload Image"}
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          onChange={handleFile}
          className="hidden"
        />
      </div>

      <div className="mt-3 grid gap-4 sm:grid-cols-[1fr_190px] sm:items-start">
        <div className="space-y-2">
          <input
            type="text"
            value={value.startsWith("data:image/") ? "" : value}
            onChange={(e) => {
              setNote("");
              setError("");
              onChange(e.target.value);
            }}
            placeholder={
              value.startsWith("data:image/")
                ? "Uploaded image selected (paste a URL to replace)"
                : "https://images.unsplash.com/... or any image URL"
            }
            className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs outline-none focus:border-[#1d5744] dark:border-slate-700 dark:bg-slate-900"
          />
          {value && (
            <div className="flex flex-wrap items-center gap-3 text-[11px]">
              <span className="font-semibold text-[#1d5744] dark:text-emerald-400">
                ✓ {note || (value.startsWith("data:image/") ? "Thumbnail uploaded" : "Thumbnail URL set")}
              </span>
              <button
                type="button"
                onClick={() => {
                  onChange("");
                  setNote("");
                }}
                className="inline-flex items-center gap-1 font-semibold text-rose-600 hover:underline"
              >
                <Trash2 size={11} /> Remove
              </button>
            </div>
          )}
          {error && <p className="text-[11px] font-medium text-rose-600">{error}</p>}
        </div>

        <div className="flex aspect-video w-full items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-[#eef1e8] text-[11px] font-semibold text-[#445c52] dark:border-slate-700 dark:bg-slate-800">
          {value ? (
            <img src={value} alt="Thumbnail preview" className="h-full w-full object-cover" />
          ) : (
            "16:9 Preview"
          )}
        </div>
      </div>
    </div>
  );
}
