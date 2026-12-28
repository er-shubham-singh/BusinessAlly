"use client";

import React, { useEffect, useState } from "react";
import { Calendar, Check, Copy, ExternalLink, Lock, Video } from "lucide-react";
import { useUI } from "@/lib/ui-context";

function formatCountdown(ms: number) {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const days = Math.floor(totalSec / 86400);
  const hrs = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  if (days > 0) return `${days}d ${hrs}h ${mins}m`;
  if (hrs > 0) return `${hrs}h ${mins}m ${secs}s`;
  if (mins > 0) return `${mins}m ${String(secs).padStart(2, "0")}s`;
  return `${secs}s`;
}

export interface MeetingBookingLike {
  _id: string;
  scheduledStart: string;
  platform: string;
  canJoin?: boolean;
  meetingUrl?: string;
  calendarUrl?: string;
  status?: string;
}

/**
 * Shared 5-minute gated Google Meet / Zoom join control for both Client Panel & Consultant Dashboard.
 */
export function MeetingJoinControl({
  booking,
  onUnlockDue,
}: {
  booking: MeetingBookingLike;
  onUnlockDue?: () => void;
}) {
  const { toast } = useUI();
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [copied, setCopied] = useState(false);

  const startMs = new Date(booking.scheduledStart).getTime();
  const opensAtMs = startMs - 30 * 60 * 1000;
  const remainingMs = Math.max(0, opensAtMs - nowMs);
  const isLocked = remainingMs > 0;
  const isEnded = booking.status === "completed";
  const platLabel = booking.platform === "zoom" ? "Zoom" : "Google Meet";

  useEffect(() => {
    if (isEnded || !opensAtMs) return;
    const t = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(t);
  }, [isEnded, opensAtMs]);

  useEffect(() => {
    if (!onUnlockDue || isEnded || isLocked || booking.meetingUrl) return;
    const poll = setInterval(onUnlockDue, 10000);
    return () => clearInterval(poll);
  }, [onUnlockDue, isEnded, isLocked, booking.meetingUrl]);

  const copyLink = async () => {
    if (!booking.meetingUrl) return;
    try {
      await navigator.clipboard.writeText(booking.meetingUrl);
      setCopied(true);
      toast(`${platLabel} link copied!`, "success");
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast("Could not copy link.", "error");
    }
  };

  if (isEnded) {
    return (
      <span className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-100 px-3 text-[11px] font-semibold text-slate-500">
        <Lock size={12} /> Session Ended
      </span>
    );
  }

  if (isLocked) {
    return (
      <div className="space-y-1.5">
        <button
          type="button"
          disabled
          className="inline-flex h-8 cursor-not-allowed items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 text-[11px] font-bold text-amber-900 select-none"
        >
          <Lock size={12} /> Join Locked · Opens in {formatCountdown(remainingMs)}
        </button>
        <p className="text-[10px] text-slate-500">
          Auto-generates your shared <strong>{platLabel}</strong> link 30 min before start on both sides.
        </p>
      </div>
    );
  }

  if (!booking.meetingUrl) {
    return (
      <span className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 text-[11px] font-bold text-[#124034]">
        <Video size={12} className="animate-pulse" /> Generating {platLabel} link...
      </span>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <a
        href={booking.meetingUrl}
        target="_blank"
        rel="noreferrer"
        className="vuronix-gradient-btn inline-flex h-8 items-center gap-1.5 rounded-lg px-3.5 text-[11px] font-semibold text-white"
      >
        <Video size={12} /> Join {platLabel} <ExternalLink size={10} />
      </a>
      <button
        type="button"
        onClick={copyLink}
        className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] font-semibold text-[#0a2e24] hover:bg-[#eef1e8]"
      >
        {copied ? <Check size={11} className="text-[#1d5744]" /> : <Copy size={11} />}
        {copied ? "Copied" : "Copy"}
      </button>
      {booking.calendarUrl && (
        <a
          href={booking.calendarUrl}
          target="_blank"
          rel="noreferrer"
          className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#c8d4b4] bg-[#eef1e8] px-2.5 text-[10px] font-semibold text-[#0a2e24] hover:bg-[#dce4c9]"
        >
          <Calendar size={11} /> Add to Calendar
        </a>
      )}
    </div>
  );
}
