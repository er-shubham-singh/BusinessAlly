"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Calendar, MessageCircle } from "lucide-react";
import { PanelAccessGate, PanelShell } from "@/components/PanelShell";
import { CLIENT_NAV } from "@/lib/panel-nav";
import { apiFetch } from "@/lib/api";
import { useUI } from "@/lib/ui-context";
import { formatDateIN, formatINR } from "@/lib/format";
import { MeetingJoinControl } from "@/components/MeetingJoinControl";
import { UpcomingMeetingPopup } from "@/components/UpcomingMeetingPopup";
import { BookingChatModal } from "@/components/BookingChatPanel";
import { DeleteAccountCard } from "@/components/DeleteAccountCard";

interface ClientBooking {
  _id: string;
  scheduledStart: string;
  platform: string;
  amountInr: number;
  agenda?: string;
  status: string;
  canJoin: boolean;
  meetingUrl: string;
  calendarUrl?: string;
  meetingProviderNote?: string;
  meetingStatus?: string;
  unreadCount?: number;
  chatOpen?: boolean;
  consultantId?: { name: string; slug?: string; headline: string; email: string; phone: string };
}

function Inner() {
  const { unreadConsultancyByBooking } = useUI();
  const [bookings, setBookings] = useState<ClientBooking[]>([]);
  const [chatBooking, setChatBooking] = useState<ClientBooking | null>(null);

  const load = useCallback(() => {
    apiFetch<{ bookings: ClientBooking[] }>("/consultants/bookings/mine")
      .then((d) => {
        const list = d.bookings || [];
        setBookings(list);
        if (typeof window !== "undefined") {
          const cid = new URLSearchParams(window.location.search).get("chat");
          if (cid) {
            const match = list.find((b) => b._id === cid);
            if (match) setChatBooking(match);
          }
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold text-[#0a2e24] dark:text-slate-50">Client Workspace</h1>
          <p className="text-xs text-slate-500">
            Meeting links auto-unlock 30 min before start with 30m &amp; 5m reminders. Real-time chat stays open until 30 min after meeting ends.
          </p>
        </div>
        <Link href="/consultancy" className="ba-btn-primary rounded-lg px-4 py-2 text-xs font-semibold">
          Book a Consultant
        </Link>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {bookings.map((b) => {
          const unread = unreadConsultancyByBooking[b._id] ?? b.unreadCount ?? 0;
          return (
            <div key={b._id} className="ba-card p-5 text-xs">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-[#0a2e24] dark:text-slate-50">{b.consultantId?.name}</h2>
                  <p className="text-slate-500">{b.consultantId?.headline}</p>
                </div>
                <span className="font-bold text-[#0a2e24] dark:text-emerald-300">{formatINR(b.amountInr)}</span>
              </div>
              <div className="mt-3 space-y-1 text-slate-600 dark:text-slate-300">
                <p className="flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5 text-[#1d5744]" />
                  {formatDateIN(b.scheduledStart)} · {b.platform === "zoom" ? "Zoom" : "Google Meet"}
                </p>
                <p>Contact unlocked: {b.consultantId?.email} · {b.consultantId?.phone}</p>
                {b.agenda && <p className="text-[11px] text-slate-500">Agenda: {b.agenda}</p>}
                {b.meetingProviderNote && <p className="text-[11px] text-slate-500">{b.meetingProviderNote}</p>}
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <MeetingJoinControl booking={b} onUnlockDue={load} />
                <button
                  type="button"
                  onClick={() => setChatBooking(b)}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#c8d4b4] bg-[#eef1e8] px-3 text-[11px] font-bold text-[#0a2e24] hover:bg-[#dce4c9]"
                >
                  <MessageCircle size={12} /> Open Chat
                  {unread > 0 && (
                    <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-[#0a2e24] px-1 text-[9px] text-[#dce4c9]">
                      {unread}
                    </span>
                  )}
                </button>
              </div>
            </div>
          );
        })}
        {bookings.length === 0 && (
          <div className="ba-card col-span-full p-10 text-center text-xs text-slate-400">
            No consultancy sessions booked yet. Explore specialists to book your first 1:1 Google Meet session.
          </div>
        )}
      </div>

      <BookingChatModal
        bookingId={chatBooking?._id || null}
        title={chatBooking?.consultantId?.name || "Session Chat"}
        subtitle={chatBooking ? formatDateIN(chatBooking.scheduledStart) : ""}
        onClose={() => setChatBooking(null)}
        onRead={load}
      />

      <UpcomingMeetingPopup role="client" onRefresh={load} />
      <DeleteAccountCard sourcePanel="client-panel" />
    </div>
  );
}

export default function ClientPanelPage() {
  return (
    <PanelAccessGate allowedRoles={["client", "admin"]} panelTitle="User / Client Panel">
      <PanelShell title="Client Panel" subtitle="Sessions & live chat" links={CLIENT_NAV}>
        <Inner />
      </PanelShell>
    </PanelAccessGate>
  );
}
