"use client";

import React, { useCallback, useEffect, useState } from "react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";
import { PanelAccessGate, PanelShell } from "@/components/PanelShell";
import { CONSULTANT_NAV } from "@/lib/panel-nav";
import { apiFetch } from "@/lib/api";
import { formatDateIN, formatINR } from "@/lib/format";
import { MeetingJoinControl } from "@/components/MeetingJoinControl";
import { UpcomingMeetingPopup } from "@/components/UpcomingMeetingPopup";

interface BookingRow {
  _id: string;
  scheduledStart: string;
  platform: string;
  amountInr: number;
  payoutInr: number;
  status: string;
  canJoin: boolean;
  meetingUrl: string;
  calendarUrl?: string;
  clientId?: { name: string; email: string; companyName?: string };
}

function Inner() {
  const [bookings, setBookings] = useState<BookingRow[]>([]);
  const [stats, setStats] = useState({ totalBookings: 0, upcomingCount: 0, totalEarnings: 0, openSlots: 0 });

  const load = useCallback(() => {
    apiFetch<{ bookings: BookingRow[]; stats: typeof stats }>("/consultants/me/dashboard")
      .then((d) => {
        setBookings(d.bookings || []);
        if (d.stats) setStats(d.stats);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const chartData = [
    { name: "Week 1", earnings: 3500 },
    { name: "Week 2", earnings: 7200 },
    { name: "Week 3", earnings: 11500 },
    { name: "This Week", earnings: stats.totalEarnings || 3825 },
  ];

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-bold text-[#0a2e24] dark:text-slate-50">Consultant Dashboard</h1>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="ba-card p-4">
          <p className="text-[11px] text-slate-500">Total Bookings</p>
          <p className="mt-1 text-2xl font-bold">{stats.totalBookings}</p>
        </div>
        <div className="ba-card p-4">
          <p className="text-[11px] text-slate-500">Upcoming Sessions</p>
          <p className="mt-1 text-2xl font-bold text-[#1d5744] dark:text-emerald-400">{stats.upcomingCount}</p>
        </div>
        <div className="ba-card p-4">
          <p className="text-[11px] text-slate-500">Net Earnings (INR)</p>
          <p className="mt-1 text-2xl font-bold">{formatINR(stats.totalEarnings)}</p>
        </div>
        <div className="ba-card p-4">
          <p className="text-[11px] text-slate-500">Open Time Slots</p>
          <p className="mt-1 text-2xl font-bold">{stats.openSlots}</p>
        </div>
      </div>

      {/* Overview Graph */}
      <div className="ba-card p-5">
        <h2 className="mb-4 text-xs font-bold text-[#0a2e24] dark:text-slate-100">Weekly Advisory Revenue (₹ INR)</h2>
        <div className="h-52 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData}>
              <XAxis dataKey="name" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip />
              <Bar dataKey="earnings" fill="#0a2e24" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Sessions Table */}
      <div className="ba-card overflow-x-auto">
        <div className="border-b border-slate-200 px-5 py-3 text-xs font-bold dark:border-slate-800">Booked Client Sessions</div>
        <table className="w-full text-left text-xs">
          <thead className="bg-[#faf8f4] text-[11px] text-slate-500 dark:bg-slate-900">
            <tr>
              <th className="px-4 py-2.5">Client</th>
              <th className="px-4 py-2.5">Date</th>
              <th className="px-4 py-2.5">Platform</th>
              <th className="px-4 py-2.5">Your Payout</th>
              <th className="px-4 py-2.5">Meeting Link</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {bookings.map((b) => (
              <tr key={b._id}>
                <td className="px-4 py-3 font-semibold">{b.clientId?.name || "Client"}</td>
                <td className="px-4 py-3">{formatDateIN(b.scheduledStart)}</td>
                <td className="px-4 py-3">{b.platform === "zoom" ? "Zoom" : "Google Meet"}</td>
                <td className="px-4 py-3 font-bold text-[#1d5744]">{formatINR(b.payoutInr)}</td>
                <td className="px-4 py-3">
                  <MeetingJoinControl booking={b} onUnlockDue={load} />
                </td>
              </tr>
            ))}
            {bookings.length === 0 && (
              <tr><td colSpan={5} className="px-4 py-8 text-center text-slate-400">No client sessions booked yet. Publish open slots to start receiving bookings!</td></tr>
            )}
          </tbody>
        </table>
      </div>

      <UpcomingMeetingPopup role="consultant" onRefresh={load} />
    </div>
  );
}

export default function ConsultancyPanelPage() {
  return (
    <PanelAccessGate allowedRoles={["consultant", "admin"]} panelTitle="Consultant Dashboard">
      <PanelShell title="Consultant Panel" subtitle="Sessions, slots & payouts" links={CONSULTANT_NAV}>
        <Inner />
      </PanelShell>
    </PanelAccessGate>
  );
}
