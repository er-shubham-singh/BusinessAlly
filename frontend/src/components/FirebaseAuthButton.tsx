"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { apiFetch, ApiError } from "@/lib/api";
import { useAuth, type AuthUser } from "@/lib/auth-context";
import { useUI } from "@/lib/ui-context";
import { isFirebaseConfigured, signInWithFirebaseGoogle } from "@/lib/firebase";
import { getPanelPathForRole } from "@/lib/format";

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z" />
      <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z" />
      <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z" />
      <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z" />
    </svg>
  );
}

export function FirebaseAuthButton({
  label = "Continue with Google",
  role = "client",
  nextPath = "",
  onSuccess,
  className = "",
}: {
  label?: string;
  role?: "business" | "investor" | "consultant" | "partner" | "client";
  nextPath?: string;
  onSuccess?: (user: AuthUser) => void | Promise<void>;
  className?: string;
}) {
  const router = useRouter();
  const { setSession } = useAuth();
  const { toast } = useUI();
  const [loading, setLoading] = useState(false);
  const configured = isFirebaseConfigured();

  const handleGoogleLogin = async () => {
    setLoading(true);
    try {
      const { idToken } = await signInWithFirebaseGoogle();
      const res = await apiFetch<{ token: string; user: AuthUser }>("/auth/firebase-login", {
        method: "POST",
        body: JSON.stringify({ idToken, role, accountType: role }),
      });

      setSession(res.token, res.user);
      toast("Signed in with Google!", "success", { title: "Welcome back" });

      if (onSuccess) {
        await onSuccess(res.user);
      } else {
        router.push(nextPath || getPanelPathForRole(res.user.role));
      }
    } catch (err) {
      const e = err as { code?: string; message?: string };
      if (e?.code === "auth/popup-closed-by-user") {
        toast("Google sign-in popup was closed before finishing.", "warning", {
          title: "Sign-in cancelled",
        });
      } else if (e?.code !== "auth/cancelled-popup-request") {
        toast((err as ApiError)?.message || "Unable to sign in with Google.", "error", {
          title: "Google sign-in failed",
        });
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={className}>
      <button
        type="button"
        onClick={handleGoogleLogin}
        disabled={loading}
        className="flex h-11 w-full items-center justify-center gap-2.5 whitespace-nowrap rounded-xl border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-800 shadow-xs transition hover:border-[#1d5744] hover:bg-slate-50 disabled:opacity-65 sm:h-12 sm:text-sm"
      >
        {loading ? (
          <span>Connecting with Google...</span>
        ) : (
          <>
            <GoogleIcon />
            <span>{label}</span>
          </>
        )}
      </button>

      {!configured && (
        <p className="mt-1.5 text-center text-[11px] text-slate-400">
          Add <code className="rounded bg-slate-100 px-1">NEXT_PUBLIC_FIREBASE_*</code> keys in{" "}
          <code className="rounded bg-slate-100 px-1">frontend/.env.local</code> to enable Google Sign-In.
        </p>
      )}
    </div>
  );
}
