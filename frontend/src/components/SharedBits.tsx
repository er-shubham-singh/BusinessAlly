"use client";

import React from "react";
import { useRouter } from "next/navigation";
import { Mail, MessageSquare } from "lucide-react";
import { useUI } from "@/lib/ui-context";
import { useAuth } from "@/lib/auth-context";
import { apiFetch, ApiError } from "@/lib/api";
import { buildFirstMessageTemplate } from "@/lib/format";

/**
 * Strict Contact Visibility Rule:
 * - Mail icon shown whenever ANY email address exists (`hasEmail`).
 * - Chat icon shown ONLY when linked to a registered User with `isEmailVerified === true` (`canChat`).
 */
export function OutreachButtons({
  targetType,
  targetId,
  name,
  subtitle,
  hasEmail,
  canChat,
  chatUserId,
  creditCost = 2,
  creditTier = "Entry Tier",
  compact = false,
}: {
  targetType: "business" | "investor" | "consultant" | "founder" | "cofounder";
  targetId: string;
  name: string;
  subtitle?: string;
  hasEmail?: boolean;
  canChat?: boolean;
  chatUserId?: string | null;
  creditCost?: number;
  creditTier?: string;
  compact?: boolean;
}) {
  const router = useRouter();
  const { user, updateCredits } = useAuth();
  const { openOutreachModal, openLowCreditModal, toast } = useUI();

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

  if (!hasEmail && !canChat) return null;

  return (
    <div className="flex items-center gap-1.5">
      {hasEmail && (
        <button
          type="button"
          onClick={handleMail}
          title={`Email ${name} (${creditCost} credits one-time)`}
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
          title={`Live chat with ${name} (${creditCost} credits one-time)`}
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
