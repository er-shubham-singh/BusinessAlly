"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Calendar } from "lucide-react";
import { PanelAccessGate, PanelShell } from "@/components/PanelShell";
import { CLIENT_NAV } from "@/lib/panel-nav";
import { apiFetch } from "@/lib/api";
import { formatDateIN, formatINR } from "@/lib/format";
import { MeetingJoinControl } from "@/components/MeetingJoinControl";
import { UpcomingMeetingPopup } from "@/components/UpcomingMeetingPopup";

interface ClientBooking {
  _id: string;
  scheduledStart: string;
  platform: string;
  amountInr: number;
  status: string;
  canJoin: boolean;
  meetingUrl: string;
  calendarUrl?: string;
  consultantId?: { name: string; headline: string; email: string; phone: string };
}

function Inner() {
  const [bookings, setBookings] = useState<ClientBooking[]>([]);
  const load = useCallback(() => {
    apiFetch<{ bookings: ClientBooking[] }>("/consultants/bookings/mine")
      .then((d) => setBookings(d.bookings || []))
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
            Real Google Meet / Zoom links auto-generate &amp; unlock 5 minutes before scheduled start.
          </p>
        </div>
        <Link href="/consultancy" className="ba-btn-primary rounded-lg px-4 py-2 text-xs font-semibold">
          Book a Consultant
        </Link>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {bookings.map((b) => (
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
            </div>
            <div className="mt-4">
              <MeetingJoinControl booking={b} onUnlockDue={load} />
            </div>
          </div>
        ))}
        {bookings.length === 0 && (
          <div className="ba-card col-span-full p-10 text-center text-xs text-slate-400">
            No consultancy sessions booked yet. Explore specialists to book your first 1:1 Google Meet session.
          </div>
        )}
      </div>

      <UpcomingMeetingPopup role="client" onRefresh={load} />
    </div>
  );
}

export default function ClientPanelPage() {
  return (
    <PanelAccessGate allowedRoles={["client", "admin"]} panelTitle="User / Client Panel">
      <PanelShell title="Client Panel" subtitle="Sessions & outreach" links={CLIENT_NAV}>
        <Inner />
      </PanelShell>
    </PanelAccessGate>
  );
}
