export interface ApiError extends Error {
  status?: number;
  code?: string;
  data?: Record<string, unknown>;
}

export const API_BASE =
  typeof window === "undefined"
    ? (process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000") + "/api/v1"
    : "/api/v1";

export async function apiFetch<T = Record<string, unknown>>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token =
    typeof window !== "undefined" ? localStorage.getItem("ba_token") : null;

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string>),
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
    credentials: "include",
    cache: options.cache ?? "no-store",
  });

  const contentType = res.headers.get("content-type") || "";
  const data = contentType.includes("application/json") ? await res.json() : {};

  if (!res.ok) {
    const err = new Error(data.message || `Request failed (${res.status})`) as ApiError;
    err.status = res.status;
    err.code = data.code || "ERROR";
    err.data = data;
    throw err;
  }

  return data as T;
}
