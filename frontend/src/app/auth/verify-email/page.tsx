"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, XCircle } from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";
import { BrandLoader } from "@/components/SharedBits";

function VerifyContent() {
  const sp = useSearchParams();
  const token = sp.get("token") || "";
  const [status, setStatus] = useState<"loading" | "ok" | "error">("loading");
  const [msg, setMsg] = useState("");

  useEffect(() => {
    if (!token) {
      setStatus("error");
      setMsg("Verification token is missing.");
      return;
    }
    apiFetch<{ message: string }>("/auth/verify-email", {
      method: "POST",
      body: JSON.stringify({ token }),
    })
      .then((d) => {
        setStatus("ok");
        setMsg(d.message);
      })
      .catch((err) => {
        setStatus("error");
        setMsg((err as ApiError).message || "Invalid verification token.");
      });
  }, [token]);

  if (status === "loading") return <BrandLoader label="Verifying your email..." />;

  return (
    <div className="mx-auto max-w-md px-4 py-20 text-center">
      <div className="ba-card p-8">
        {status === "ok" ? (
          <CheckCircle2 className="mx-auto h-12 w-12 text-[#1d5744]" />
        ) : (
          <XCircle className="mx-auto h-12 w-12 text-red-500" />
        )}
        <h1 className="mt-4 text-lg font-bold text-[#0a2e24] dark:text-slate-50">
          {status === "ok" ? "Email Verified" : "Verification Failed"}
        </h1>
        <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">{msg}</p>
        <Link href="/auth/login" className="ba-btn-primary mt-5 inline-block rounded-lg px-6 py-2.5 text-xs font-semibold">
          Continue to BusinessAlly
        </Link>
      </div>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={<BrandLoader />}>
      <VerifyContent />
    </Suspense>
  );
}
