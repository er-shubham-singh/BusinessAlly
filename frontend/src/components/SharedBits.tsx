"use client";

import React from "react";
import { useRouter } from "next/navigation";
import { Mail, MessageSquare } from "lucide-react";
import { useUI } from "@/lib/ui-context";
import { useAuth } from "@/lib/auth-context";
import { apiFetch, ApiError } from "@/lib/api";
import { buildFirstMessageTemplate } from "@/lib/format";

/** Official WhatsApp brand icon (speech bubble + phone handset) */
export function WhatsAppIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91C21.95 6.45 17.5 2 12.04 2Zm5.82 14.01c-.24.68-1.41 1.3-1.95 1.38-.5.08-1.13.11-1.82-.11-.42-.13-.96-.31-1.65-.61-2.9-1.25-4.79-4.18-4.94-4.37-.14-.19-1.18-1.57-1.18-2.99s.75-2.12 1.01-2.41c.26-.29.58-.36.77-.36.19 0 .38 0 .55.01.18.01.41-.07.65.49.24.58.82 2 .89 2.15.07.14.12.31.02.5-.1.19-.14.31-.29.48-.14.17-.3.38-.43.51-.14.14-.29.3-.13.59.17.29.74 1.22 1.59 1.98 1.09.97 2.01 1.27 2.3 1.42.29.14.46.12.63-.07.17-.19.72-.84.91-1.13.19-.29.38-.24.65-.14.26.1 1.68.79 1.97.94.29.14.48.22.55.34.07.12.07.69-.17 1.37Z" />
    </svg>
  );
}

/**
 * Strict Contact Visibility Rule:
 * - Mail icon shown whenever ANY email address exists (`hasEmail`).
 * - Chat icon shown ONLY when linked to a registered User with `isEmailVerified === true` (`canChat`).
 * - WhatsApp icon shown when a WhatsApp/phone number exists (`hasWhatsapp`), unlocks one-time with credits.
 */
export function OutreachButtons({
  targetType,
  targetId,
  name,
  subtitle,
  hasEmail,
  hasWhatsapp,
  canChat,
  chatUserId,
  creditCost = 2,
  creditTier = "Entry Tier",
  compact = false,
}: {
  targetType: "business" | "investor" | "consultant" | "partner" | "founder" | "cofounder";
  targetId: string;
  name: string;
  subtitle?: string;
  hasEmail?: boolean;
  hasWhatsapp?: boolean;
  canChat?: boolean;
  chatUserId?: string | null;
  creditCost?: number;
  creditTier?: string;
  compact?: boolean;
}) {
  const router = useRouter();
  const { user, updateCredits } = useAuth();
  const { openOutreachModal, openLowCreditModal, markProfileUnlocked, isProfileUnlocked, toast } = useUI();

  const handleWhatsApp = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!user) {
      const next = typeof window !== "undefined" ? `${window.location.pathname}${window.location.search}` : "/businesses";
      router.push(`/login?next=${encodeURIComponent(next)}`);
      return;
    }
    try {
      const res = await apiFetch<{
        waUrl: string;
        remainingCredits: number;
        creditsUsed: number;
        message: string;
      }>("/outreach/whatsapp", {
        method: "POST",
        body: JSON.stringify({
          targetType,
          targetId,
          message: `Hi ${name}, I found your profile on PairWork and would love to connect!`,
        }),
      });
      if (typeof res.remainingCredits === "number") updateCredits(res.remainingCredits);
      markProfileUnlocked?.(targetType, targetId);
      toast(res.message, "success");
      if (res.waUrl) window.open(res.waUrl, "_blank", "noopener,noreferrer");
    } catch (err) {
      const apiErr = err as ApiError;
      if (apiErr.code === "LOW_CREDITS") {
        openLowCreditModal({
          required: apiErr.data?.requiredCredits as number,
          tier: apiErr.data?.tier as string,
          message: apiErr.message,
        });
      } else {
        toast(apiErr.message || "WhatsApp is not available for this profile.", "error");
      }
    }
  };

  const handleChat = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!user) {
      const next = typeof window !== "undefined" ? `${window.location.pathname}${window.location.search}` : "/businesses";
      router.push(`/login?next=${encodeURIComponent(next)}`);
      return;
    }
    try {
      const res = await apiFetch<{ conversation: { _id: string }; remainingCredits: number }>("/chat/conversations", {
        method: "POST",
        body: JSON.stringify({
          targetUserId: chatUserId,
          targetType,
          targetId,
          contextTitle: name,
          initialMessage: "",
        }),
      });
      if (typeof res.remainingCredits === "number") updateCredits(res.remainingCredits);
      const template = buildFirstMessageTemplate({
        senderRole: user.role,
        senderName: user.name,
        targetType,
        targetName: name,
      });
      router.push(`/chat?c=${res.conversation._id}&draft=${encodeURIComponent(template)}`);
    } catch (err) {
      const apiErr = err as ApiError;
      if (apiErr.code === "LOW_CREDITS") {
        openLowCreditModal({
          required: apiErr.data?.requiredCredits as number,
          tier: apiErr.data?.tier as string,
          message: apiErr.message,
        });
      } else {
        toast(apiErr.message || "Chat unavailable for this profile.", "error");
      }
    }
  };

  const handleMail = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!user) {
      const next = typeof window !== "undefined" ? `${window.location.pathname}${window.location.search}` : "/businesses";
      router.push(`/login?next=${encodeURIComponent(next)}`);
      return;
    }
    openOutreachModal({ targetType, targetId, name, subtitle, creditCost, creditTier });
  };

  if (!hasEmail && !canChat && !hasWhatsapp) return null;
  const alreadyUnlocked = isProfileUnlocked?.(targetType, targetId);

  return (
    <div className="flex items-center gap-1.5">
      {hasWhatsapp && (
        <button
          type="button"
          onClick={handleWhatsApp}
          title={alreadyUnlocked ? `WhatsApp ${name} (Free — unlocked)` : `WhatsApp ${name} (${creditCost} credits one-time)`}
          className={`inline-flex items-center justify-center gap-1 rounded-lg border border-[#25D366]/50 bg-[#25D366]/10 font-semibold text-[#128C7E] transition hover:border-[#25D366] hover:bg-[#25D366] hover:text-white dark:border-[#25D366]/40 dark:bg-[#25D366]/15 dark:text-[#25D366] dark:hover:bg-[#25D366] dark:hover:text-white ${
            compact ? "h-8 w-8" : "h-8 px-2.5 text-[11px]"
          }`}
        >
          <WhatsAppIcon className="h-4 w-4 shrink-0" />
          {!compact && <span>WhatsApp</span>}
        </button>
      )}
      {hasEmail && (
        <button
          type="button"
          onClick={handleMail}
          title={alreadyUnlocked ? `Email ${name} (Free — unlocked)` : `Email ${name} (${creditCost} credits one-time)`}
          className={`inline-flex items-center justify-center gap-1 rounded-lg border border-slate-200 bg-white font-semibold text-[#0a2e24] transition hover:border-[#1d5744] hover:bg-[#eef3e8] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:border-emerald-500 ${
            compact ? "h-8 w-8" : "h-8 px-2.5 text-[11px]"
          }`}
        >
          <Mail className="h-3.5 w-3.5 text-[#1d5744] dark:text-emerald-400" />
          {!compact && <span>Mail</span>}
        </button>
      )}
      {canChat && chatUserId && (
        <button
          type="button"
          onClick={handleChat}
          title={alreadyUnlocked ? `Live chat with ${name} (Free — unlocked)` : `Live chat with ${name} (${creditCost} credits one-time)`}
          className={`ba-btn-primary inline-flex items-center justify-center gap-1 rounded-lg font-semibold ${
            compact ? "h-8 w-8" : "h-8 px-2.5 text-[11px]"
          }`}
        >
          <MessageSquare className="h-3.5 w-3.5" />
          {!compact && <span>Chat</span>}
        </button>
      )}
    </div>
  );
}

export function Pagination({
  page,
  totalPages,
  onChange,
}: {
  page: number;
  totalPages: number;
  onChange: (p: number) => void;
}) {
  if (totalPages <= 1) return null;
  return (
    <div className="mt-8 flex items-center justify-center gap-2">
      <button
        type="button"
        disabled={page <= 1}
        onClick={() => onChange(page - 1)}
        className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
      >
        Previous
      </button>
      <span className="px-3 text-xs font-medium text-slate-600 dark:text-slate-400">
        Page {page} of {totalPages}
      </span>
      <button
        type="button"
        disabled={page >= totalPages}
        onClick={() => onChange(page + 1)}
        className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
      >
        Next
      </button>
    </div>
  );
}

export function BrandLoader({ label = "Loading PairWork..." }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-16">
      <div className="relative flex h-14 w-14 items-center justify-center">
        <span className="absolute inset-0 animate-ping rounded-full bg-emerald-500/15" />
        <span className="absolute inset-1 animate-spin rounded-full border-[3px] border-[#dce4c9] border-r-[#1d6f42] border-t-[#0a2e24] dark:border-slate-700 dark:border-r-[#4fa068] dark:border-t-[#9ee0b5]" />
      </div>
      <p className="mt-3 text-xs font-semibold tracking-wide text-[#0a2e24] dark:text-[#dce4c9]">
        PairWork
      </p>
      <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">{label}</p>
      <div className="mt-3 flex items-center gap-1.5">
        <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#0a2e24] [animation-delay:0ms] dark:bg-[#dce4c9]" />
        <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#1d6f42] [animation-delay:150ms] dark:bg-[#9ee0b5]" />
        <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#6d8a64] [animation-delay:300ms]" />
      </div>
    </div>
  );
}
