"use client";

import React, { useEffect, useState } from "react";
import { Bell, CheckCircle2, MessageCircle, ShieldCheck, Video, X } from "lucide-react";
import { useUI } from "@/lib/ui-context";
import {
  enableFirebasePushNotifications,
  isPushSupportedClient,
  syncExistingPushToken,
} from "@/lib/firebasePush";

const DISMISS_KEY = "ba_push_prompt_dismissed_at";
const SNOOZE_MS = 24 * 60 * 60 * 1000; // 24 hours

const ALERT_PERKS = [
  { icon: MessageCircle, label: "Instant message & email-mirror alerts" },
  { icon: CheckCircle2, label: "Business approvals & admin feedback" },
  { icon: Video, label: "Google Meet 5m & 1m reminders" },
];

export function PushPermissionPrompt() {
  const { toast } = useUI();
  const [visible, setVisible] = useState(false);
  const [enabling, setEnabling] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined" || !isPushSupportedClient()) return;

    const onFg = (msg: { title: string; body: string; link: string }) => {
      toast(msg.body || msg.title, "info", {
        title: msg.title,
        duration: 6000,
        action: msg.link
          ? {
              label: "Open →",
              onClick: () => {
                window.location.href = msg.link;
              },
            }
          : undefined,
      });
    };

    const perm = window.Notification?.permission;
    if (perm === "granted") {
      syncExistingPushToken(onFg);
      return;
    }
    if (perm === "denied") return;

    try {
      const dismissedAt = Number(window.localStorage.getItem(DISMISS_KEY) || 0);
      if (dismissedAt && Date.now() - dismissedAt < SNOOZE_MS) return;
    } catch {
      // ignore storage errors
    }

    const timer = setTimeout(() => setVisible(true), 1800);
    return () => clearTimeout(timer);
  }, [toast]);

  async function handleAllow() {
    setEnabling(true);
    try {
      const token = await enableFirebasePushNotifications((msg) => {
        toast(msg.body || msg.title, "info", { title: msg.title, duration: 6000 });
      });
      setVisible(false);
      toast(
        token
          ? "Laptop & mobile bar notifications enabled — even when BusinessAlly is closed!"
          : "Laptop & mobile notification tray alerts enabled! Add NEXT_PUBLIC_FIREBASE_VAPID_KEY for closed-tab background pushes.",
        "success",
        { title: "Notifications Enabled" }
      );
    } catch (err) {
      setVisible(false);
      toast((err as Error).message || "Could not enable notifications.", "error");
    } finally {
      setEnabling(false);
    }
  }

  function handleDismiss() {
    setVisible(false);
    try {
      window.localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch {
      // ignore
    }
  }

  if (!visible) return null;

  return (
    <div
      role="dialog"
      aria-label="Enable notifications"
      className="fixed left-1/2 top-[max(0.75rem,env(safe-area-inset-top))] z-[180] w-[calc(100%-1.5rem)] max-w-[390px] -translate-x-1/2 sm:top-5"
    >
      <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white/95 p-5 shadow-2xl backdrop-blur-xl dark:border-slate-700 dark:bg-[#0f172a]/95">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold tracking-tight text-[#0a2e24] dark:text-emerald-400">
              BusinessAlly
            </p>
            <h3 className="mt-0.5 text-[15px] font-bold leading-tight text-slate-950 dark:text-slate-50">
              Stay ahead with live alerts
            </h3>
          </div>
          <button
            type="button"
            onClick={handleDismiss}
            aria-label="Close notification prompt"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X size={15} />
          </button>
        </div>

        <ul className="mt-4 space-y-2 rounded-xl border border-slate-100 bg-[#faf8f4] p-3.5 dark:border-slate-800 dark:bg-slate-900">
          {ALERT_PERKS.map((perk) => {
            const Icon = perk.icon;
            return (
              <li key={perk.label} className="flex items-center gap-2.5 text-xs font-medium text-slate-700 dark:text-slate-200">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#eef1e8] text-[#0a2e24] dark:bg-emerald-950 dark:text-emerald-300">
                  <Icon size={13} strokeWidth={2.2} />
                </span>
                <span>{perk.label}</span>
              </li>
            );
          })}
        </ul>

        <div className="mt-4 grid grid-cols-[1fr_1.45fr] gap-2.5">
          <button
            type="button"
            onClick={handleDismiss}
            className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
          >
            Maybe later
          </button>
          <button
            type="button"
            disabled={enabling}
            onClick={handleAllow}
            className="vuronix-gradient-btn inline-flex h-10 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-4 text-xs font-semibold text-white disabled:opacity-65"
          >
            <Bell size={13} /> {enabling ? "Enabling..." : "Allow Notifications"}
          </button>
        </div>

        <p className="mt-3 flex items-center justify-center gap-1.5 text-center text-[10px] font-medium text-slate-400">
          <ShieldCheck size={12} className="text-[#1d5744]" />
          Zero spam · Works on desktop &amp; mobile bar · Disable anytime
        </p>
      </div>
    </div>
  );
}
