"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { X, Video, Coins, Mail, Send, AlertCircle, AlertTriangle, Lock, Unlock } from "lucide-react";
import { useUI } from "@/lib/ui-context";
import { useAuth } from "@/lib/auth-context";
import { apiFetch, ApiError } from "@/lib/api";
import { buildFirstMessageTemplate, getPanelPathForRole } from "@/lib/format";

const LOW_CREDIT_THRESHOLD = 20;

export function GlobalOverlays() {
  const router = useRouter();
  const pathname = usePathname();
  const { user, updateCredits } = useAuth();
  const {
    lowCreditModal,
    closeLowCreditModal,
    outreachModal,
    closeOutreachModal,
    unlockModal,
    closeUnlockModal,
    markProfileUnlocked,
    openLowCreditModal,
    meetingPopup,
    dismissMeetingPopup,
    toast,
  } = useUI();

  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [sending, setSending] = useState(false);
  const [unlocking, setUnlocking] = useState(false);
  const [showLowReminder, setShowLowReminder] = useState(false);

  const confirmUnlock = async () => {
    if (!unlockModal) return;
    if (!user) {
      closeUnlockModal();
      const next = typeof window !== "undefined" ? `${window.location.pathname}${window.location.search}` : "/";
      router.push(`/login?next=${encodeURIComponent(next)}`);
      return;
    }
    setUnlocking(true);
    try {
      const res = await apiFetch<{
        unlocked: boolean;
        alreadyUnlocked: boolean;
        creditsPaid: number;
        remainingCredits: number;
        details: Record<string, unknown>;
        message?: string;
      }>("/credits/unlock", {
        method: "POST",
        body: JSON.stringify({
          targetType: unlockModal.targetType,
          targetId: unlockModal.targetId,
        }),
      });
      if (typeof res.remainingCredits === "number") updateCredits(res.remainingCredits);
      markProfileUnlocked(unlockModal.targetType, unlockModal.targetId);
      if (!res.alreadyUnlocked && res.creditsPaid > 0) {
        toast(res.message || `Unlocked! ${res.creditsPaid} cr deducted one-time.`, "success");
      }
      const cb = unlockModal.onUnlocked;
      closeUnlockModal();
      cb?.(res.details || {});
    } catch (err) {
      const apiErr = err as ApiError;
      if (apiErr.code === "LOW_CREDITS") {
        closeUnlockModal();
        openLowCreditModal({
          required: apiErr.data?.requiredCredits as number,
          tier: apiErr.data?.tier as string,
          message: apiErr.message,
        });
      } else {
        toast(apiErr.message || "Unable to unlock details.", "error");
      }
    } finally {
      setUnlocking(false);
    }
  };

  // Proactive low-credit popup reminder whenever credits <= LOW_CREDIT_THRESHOLD
  useEffect(() => {
    if (!user || user.role === "admin") {
      setShowLowReminder(false);
      return;
    }
    if (pathname?.endsWith("/credits")) {
      setShowLowReminder(false);
      return;
    }
    if (user.credits <= LOW_CREDIT_THRESHOLD) {
      const storageKey = `pw_low_credit_ack_${user._id}`;
      try {
        const ackVal = window.sessionStorage.getItem(storageKey);
        // Show if not dismissed yet OR if balance dropped even lower than dismissed value
        if (ackVal === null || user.credits < Number(ackVal)) {
          setShowLowReminder(true);
        }
      } catch {
        setShowLowReminder(true);
      }
    } else {
      setShowLowReminder(false);
      try {
        window.sessionStorage.removeItem(`pw_low_credit_ack_${user._id}`);
      } catch {
        // ignore
      }
    }
  }, [user, pathname]);

  const dismissLowReminder = () => {
    setShowLowReminder(false);
    if (!user) return;
    try {
      window.sessionStorage.setItem(`pw_low_credit_ack_${user._id}`, String(user.credits));
    } catch {
      // ignore
    }
  };

  const sendEmailOutreach = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!outreachModal) return;
    if (!user) {
      closeOutreachModal();
      const next = typeof window !== "undefined" ? `${window.location.pathname}${window.location.search}` : "/";
      router.push(`/login?next=${encodeURIComponent(next)}`);
      return;
    }
    setSending(true);
    try {
      const res = await apiFetch<{ remainingCredits: number; message: string; conversationId?: string | null }>("/outreach/email", {
        method: "POST",
        body: JSON.stringify({
          targetType: outreachModal.targetType,
          targetId: outreachModal.targetId,
          subject: subject || `Introduction from ${user.name} via PairWork`,
          message:
            body ||
            buildFirstMessageTemplate({
              senderRole: user.role,
              senderName: user.name,
              targetType: outreachModal.targetType,
              targetName: outreachModal.name,
            }),
        }),
      });
      updateCredits(res.remainingCredits);
      toast(res.message || "Outreach email sent!", "success", res.conversationId ? {
        title: "Message & Email Delivered",
        action: {
          label: "Open Chat →",
          onClick: () => router.push(`/chat?c=${res.conversationId}`),
        },
      } : undefined);
      setSubject("");
      setBody("");
      closeOutreachModal();
    } catch (err) {
      const apiErr = err as ApiError;
      if (apiErr.code === "LOW_CREDITS") {
        closeOutreachModal();
        openLowCreditModal({
          required: apiErr.data?.requiredCredits as number,
          tier: apiErr.data?.tier as string,
          message: apiErr.message,
        });
      } else {
        toast(apiErr.message || "Failed to send email.", "error");
      }
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      {/* Outreach Email Modal (sendCreditEmail) */}
      {outreachModal && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-[2px]">
          <div className="ba-card w-full max-w-lg overflow-hidden shadow-lg">
            <div className="flex items-center justify-between border-b border-slate-200 bg-[#eef3e8] px-5 py-3.5 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center gap-2">
                <Mail className="h-4 w-4 text-[#0a2e24] dark:text-emerald-400" />
                <div>
                  <h3 className="text-sm font-bold text-[#0a2e24] dark:text-slate-50">
                    Email {outreachModal.name}
                  </h3>
                  <p className="text-[11px] text-[#445c52] dark:text-slate-400">
                    {outreachModal.creditTier || "Tiered Unlock"} · One-time {outreachModal.creditCost || 2} credits (follow-ups free)
                  </p>
                </div>
              </div>
              <button type="button" onClick={closeOutreachModal} className="rounded p-1 hover:bg-white/60">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={sendEmailOutreach} className="space-y-4 p-5">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Subject
                </label>
                <input
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder={`Connecting via PairWork — ${user?.companyName || user?.name || "Introduction"}`}
                  className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs focus:border-[#1d5744] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Message
                </label>
                <textarea
                  rows={5}
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  placeholder={buildFirstMessageTemplate({
                    senderRole: user?.role,
                    senderName: user?.name,
                    targetType: outreachModal.targetType,
                    targetName: outreachModal.name,
                  })}
                  className="w-full rounded-lg border border-slate-200 bg-white p-3 text-xs focus:border-[#1d5744] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
              </div>
              <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                <span>Confirmation copy emailed to your inbox automatically.</span>
                {user && <span className="font-semibold text-[#1d5744]">Balance: {user.credits} cr</span>}
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={closeOutreachModal}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold dark:border-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={sending}
                  className="ba-btn-primary inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold disabled:opacity-60"
                >
                  <Send className="h-3.5 w-3.5" /> {sending ? "Sending..." : "Send Email"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* One-Time Credit Unlock Modal (Full Card Details) */}
      {unlockModal && (
        <div className="fixed inset-0 z-[118] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-[2px]">
          <div className="ba-card w-full max-w-md overflow-hidden shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 bg-[#eef3e8] px-5 py-3.5 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center gap-2">
                <Lock className="h-4 w-4 text-[#0a2e24] dark:text-[#9ee0b5]" />
                <h3 className="text-sm font-bold text-[#0a2e24] dark:text-slate-50">
                  Unlock Full Details
                </h3>
              </div>
              <button type="button" onClick={closeUnlockModal} className="rounded p-1 hover:bg-white/60">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-4 p-5 text-center">
              <div>
                <p className="text-base font-bold text-[#0a2e24] dark:text-white">{unlockModal.name}</p>
                {unlockModal.subtitle && (
                  <p className="mt-0.5 text-xs text-slate-500">{unlockModal.subtitle}</p>
                )}
              </div>
              <div className="rounded-xl border border-[#c8d4b4] bg-[#faf8f4] p-3.5 text-xs dark:border-slate-700 dark:bg-slate-900">
                <p className="font-bold text-[#0a2e24] dark:text-[#dce4c9]">
                  One-Time Unlock · {unlockModal.creditCost || 2} Credits ({unlockModal.creditTier || "Entry Tier"})
                </p>
                <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-400">
                  Pay once to permanently view full details, contact info &amp; unlock one-time chat/email access.
                </p>
              </div>
              {user ? (
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  Your balance: <strong className="text-[#1d5744] dark:text-[#9ee0b5]">{user.credits} credits</strong>
                </p>
              ) : (
                <p className="text-xs text-amber-700">Please log in to unlock full details.</p>
              )}
              <div className="flex flex-col gap-2 sm:flex-row sm:justify-center">
                <button
                  type="button"
                  onClick={closeUnlockModal}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold dark:border-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={unlocking}
                  onClick={confirmUnlock}
                  className="ba-btn-primary inline-flex items-center justify-center gap-1.5 rounded-lg px-5 py-2 text-xs font-bold disabled:opacity-60"
                >
                  <Unlock className="h-3.5 w-3.5" />
                  {unlocking
                    ? "Unlocking..."
                    : user
                      ? `Unlock Now (${unlockModal.creditCost || 2} cr)`
                      : "Log in & Unlock"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Low Credit Top-Up Modal (on failed outreach) */}
      {lowCreditModal.open && (
        <div className="fixed inset-0 z-[115] flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-[2px]">
          <div className="ba-card w-full max-w-md p-6 text-center shadow-lg">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
              <AlertCircle className="h-6 w-6" />
            </div>
            <h3 className="mt-3 text-base font-bold text-[#0a2e24] dark:text-slate-50">
              Your Credit Is Low — Renew It
            </h3>
            <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">
              {lowCreditModal.message || "Your outreach credits are running low. Renew your credit pack to unlock direct contact with this member."}
            </p>
            <div className="mt-3 rounded-lg bg-[#eef3e8] px-3 py-2 text-[11px] font-medium text-[#0a2e24] dark:bg-slate-800 dark:text-emerald-300">
              Plans: ₹3,000 → 500 cr · ₹7,000 → 1,500 cr · ₹10,000 → 3,000 cr
            </div>
            <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:justify-center">
              <button
                type="button"
                onClick={closeLowCreditModal}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold dark:border-slate-700"
              >
                Close
              </button>
              <Link
                href={user ? `${getPanelPathForRole(user.role)}/credits` : "/login"}
                onClick={closeLowCreditModal}
                className="ba-btn-primary inline-flex items-center justify-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold"
              >
                <Coins className="h-3.5 w-3.5" /> Renew Credits
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Proactive Low Credit Reminder Popup */}
      {showLowReminder && !lowCreditModal.open && user && (
        <div
          role="alertdialog"
          aria-label="Low credit reminder"
          className="fixed bottom-4 right-4 z-[130] w-[350px] max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border-2 border-amber-400 bg-white shadow-2xl dark:border-amber-500 dark:bg-slate-900"
        >
          <div className="flex items-center justify-between bg-amber-50 px-4 py-2.5 text-xs font-bold text-amber-950 dark:bg-amber-950/60 dark:text-amber-200">
            <span className="inline-flex items-center gap-1.5">
              <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400" />
              Low Credit Reminder
            </span>
            <button
              type="button"
              onClick={dismissLowReminder}
              aria-label="Dismiss low credit reminder"
              className="rounded p-0.5 opacity-75 hover:opacity-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="space-y-3 p-4">
            <div>
              <p className="text-sm font-bold text-[#0a2e24] dark:text-slate-50">
                Your credit is low — renew it!
              </p>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                You have <strong className="text-amber-700 dark:text-amber-400">{user.credits} credits</strong> left. Renew now to keep messaging businesses, founders &amp; advisors.
              </p>
              <p className="mt-1.5 text-[11px] font-medium text-[#1d5744] dark:text-emerald-400">
                ₹3k = 500 cr · ₹7k = 1,500 cr · ₹10k = 3,000 cr
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Link
                href={`${getPanelPathForRole(user.role)}/credits`}
                onClick={dismissLowReminder}
                className="ba-btn-primary inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold"
              >
                <Coins className="h-3.5 w-3.5" /> Renew Credits
              </Link>
              <button
                type="button"
                onClick={dismissLowReminder}
                className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
              >
                Later
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Upcoming Meeting Live Popup (driven by Socket.IO 5m / 1m reminders) */}
      {meetingPopup && (
        <div className="fixed bottom-4 left-4 z-[125] w-[340px] max-w-[calc(100vw-2rem)] rounded-xl border-2 border-[#1d5744] bg-white p-4 shadow-lg dark:border-emerald-500 dark:bg-slate-900">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#0a2e24] text-[#dce4c9]">
                <Video className="h-4 w-4" />
              </span>
              <div>
                <p className="text-xs font-bold text-[#0a2e24] dark:text-slate-50">
                  {meetingPopup.urgent ? "Starting Now!" : `Starts in ${meetingPopup.minutesUntil} min`}
                </p>
                <p className="text-[11px] text-slate-600 dark:text-slate-400">
                  {meetingPopup.consultantName} · {meetingPopup.platform === "zoom" ? "Zoom" : "Google Meet"}
                </p>
              </div>
            </div>
            <button type="button" onClick={dismissMeetingPopup} className="text-slate-400 hover:text-slate-600">
              <X className="h-4 w-4" />
            </button>
          </div>
          <a
            href={meetingPopup.meetingUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="ba-btn-primary mt-3 flex w-full items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold"
          >
            <Video className="h-3.5 w-3.5" /> Join Meeting Link
          </a>
        </div>
      )}
    </>
  );
}
