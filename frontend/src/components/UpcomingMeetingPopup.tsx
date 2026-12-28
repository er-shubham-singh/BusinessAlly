"use client";

import React, { useEffect, useState } from "react";
import { Calendar, Clock, Video, X } from "lucide-react";
import { getSocket } from "@/lib/socket";
import { useUI } from "@/lib/ui-context";
import { formatDateIN } from "@/lib/format";
import { MeetingJoinControl } from "@/components/MeetingJoinControl";

interface ReminderPayload {
  bookingId: string;
  consultantName?: string;
  clientName?: string;
  platform: string;
  meetingUrl: string;
  calendarUrl?: string;
  scheduledStart: string;
  minutesUntil: number;
  urgent?: boolean;
}

/**
 * Live Socket.IO Meeting Reminder Popup (5m / 1m) mounted on both Client & Consultant panels.
 */
export function UpcomingMeetingPopup({
  role,
  onRefresh,
}: {
  role: "client" | "consultant";
  onRefresh?: () => void;
}) {
  const { toast } = useUI();
  const [alert, setAlert] = useState<ReminderPayload | null>(null);

  useEffect(() => {
    const socket = getSocket();
    const onReminder = (data: ReminderPayload) => {
      if (!data?.bookingId) return;
      setAlert(data);
      const otherName = role === "consultant" ? data.clientName || "Client" : data.consultantName || "Consultant";
      toast(`Meeting with ${otherName} starts in ${data.minutesUntil <= 1 ? "1 minute" : `${data.minutesUntil} minutes`}!`, "info", {
        title: data.urgent ? "Starting Now!" : "Upcoming Google Meet",
      });
      if (onRefresh) onRefresh();
    };
    socket.on("meeting:reminder", onReminder);
    return () => {
      socket.off("meeting:reminder", onReminder);
    };
  }, [role, onRefresh, toast]);

  if (!alert) return null;

  const otherName = role === "consultant" ? alert.clientName || "Client" : alert.consultantName || "Consultant";
  const platLabel = alert.platform === "zoom" ? "Zoom" : "Google Meet";

  return (
    <div
      role="dialog"
      aria-label="Upcoming meeting reminder"
      className="fixed bottom-4 right-4 z-[140] w-[calc(100vw-2rem)] max-w-[380px] overflow-hidden rounded-2xl border-2 border-[#1d5744] bg-white shadow-2xl dark:border-emerald-500 dark:bg-[#0f172a]"
    >
      <div className={`flex items-center justify-between px-4 py-2.5 text-xs font-bold ${alert.urgent ? "bg-rose-50 text-rose-900" : "bg-[#eef1e8] text-[#0a2e24]"}`}>
        <span className="inline-flex items-center gap-1.5">
          <Video size={13} /> PairWork · {alert.urgent ? `Starting in ${alert.minutesUntil} Min!` : `Starts in ${alert.minutesUntil} Minutes`}
        </span>
        <button type="button" onClick={() => setAlert(null)} className="rounded p-0.5 opacity-75 hover:opacity-100">
          <X size={14} />
        </button>
      </div>
      <div className="space-y-3 p-4">
        <div>
          <p className="text-sm font-bold text-slate-950 dark:text-slate-50">{otherName}</p>
          <p className="mt-0.5 flex items-center gap-2 text-[11px] text-slate-500">
            <span className="inline-flex items-center gap-1"><Calendar size={11} /> {formatDateIN(alert.scheduledStart)}</span>
            <span className="inline-flex items-center gap-1"><Clock size={11} /> {platLabel}</span>
          </p>
        </div>
        <MeetingJoinControl
          booking={{
            _id: alert.bookingId,
            scheduledStart: alert.scheduledStart,
            platform: alert.platform,
            meetingUrl: alert.meetingUrl,
            calendarUrl: alert.calendarUrl,
            canJoin: Boolean(alert.meetingUrl),
          }}
          onUnlockDue={onRefresh}
        />
      </div>
    </div>
  );
}
