"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, MailX } from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";
import { BrandLoader } from "@/components/SharedBits";

function UnsubscribeContent() {
  const sp = useSearchParams();
  const token = sp.get("token") || "";
  const [email, setEmail] = useState("");
  const [unsubAll, setUnsubAll] = useState(true);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!token) {
      setError("Missing unsubscribe token.");
      setLoading(false);
      return;
    }
    apiFetch<{ email: string }>(`/notifications/unsubscribe?token=${encodeURIComponent(token)}`)
      .then((d) => setEmail(d.email))
      .catch((err) => setError((err as ApiError).message || "Invalid unsubscribe link."))
      .finally(() => setLoading(false));
  }, [token]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch("/notifications/unsubscribe", {
        method: "POST",
        body: JSON.stringify({ token, unsubscribedAll: unsubAll }),
      });
      setSaved(true);
    } catch (err) {
      setError((err as ApiError).message);
    }
  };

  if (loading) return <BrandLoader />;

  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <div className="ba-card p-7 text-center">
        <p className="text-lg font-bold text-[#0a2e24] dark:text-slate-50">BusinessAlly</p>
        {saved ? (
          <>
            <CheckCircle2 className="mx-auto mt-4 h-10 w-10 text-[#1d5744]" />
            <h1 className="mt-3 text-base font-bold">Preferences Updated</h1>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
              Your email settings for {email} have been saved.
            </p>
          </>
        ) : error ? (
          <>
            <MailX className="mx-auto mt-4 h-10 w-10 text-red-500" />
            <p className="mt-3 text-xs text-red-700">{error}</p>
          </>
        ) : (
          <form onSubmit={submit} className="mt-4 space-y-4 text-xs">
            <h1 className="text-base font-bold text-[#0a2e24] dark:text-slate-50">Manage Email Preferences</h1>
            <p className="text-slate-600 dark:text-slate-400">Updating preferences for <strong>{email}</strong></p>
            <label className="flex items-center justify-center gap-2 rounded-lg border border-slate-200 p-3 dark:border-slate-700">
              <input type="checkbox" checked={unsubAll} onChange={(e) => setUnsubAll(e.target.checked)} />
              <span>Unsubscribe from all marketing &amp; outreach emails</span>
            </label>
            <button type="submit" className="ba-btn-primary w-full rounded-lg py-2.5 font-semibold">
              Save Preferences
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

export default function UnsubscribePage() {
  return (
    <Suspense fallback={<BrandLoader />}>
      <UnsubscribeContent />
    </Suspense>
  );
}
