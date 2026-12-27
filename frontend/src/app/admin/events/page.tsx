"use client";

import React, { useEffect, useState } from "react";
import { Download } from "lucide-react";
import { PanelAccessGate, PanelShell } from "@/components/PanelShell";
import { ADMIN_NAV } from "@/lib/panel-nav";
import { AUDIENCE_OPTIONS, EVENT_TYPES } from "@/lib/constants";
import { apiFetch, ApiError } from "@/lib/api";
import { formatDateIN } from "@/lib/format";
import { useUI } from "@/lib/ui-context";

interface EventItem {
  _id: string;
  title: string;
  slug: string;
  mode: string;
  eventType: string;
  startDate: string;
  rsvpCount: number;
}

function EventsInner() {
  const { toast, refreshCounts } = useUI();
  const [events, setEvents] = useState<EventItem[]>([]);
  const [form, setForm] = useState({
    title: "", summary: "", eventType: "Founder Meetup", mode: "Online",
    startDate: "", timeLabel: "6:00 PM - 8:00 PM IST", venue: "Zoom", city: "Online",
    coverImage: "https://images.unsplash.com/photo-1540575467063-178a50c2df87?auto=format&fit=crop&w=1000&q=80",
    audienceTargets: ["all"],
  });

  const load = () => {
    apiFetch<{ items: EventItem[] }>("/events?limit=48")
      .then((d) => setEvents(d.items || []))
      .catch(() => {});
  };
  useEffect(() => { load(); }, []);

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch("/events", { method: "POST", body: JSON.stringify(form) });
      toast("Event published!", "success");
      refreshCounts();
      load();
    } catch (err) {
      toast((err as ApiError).message, "error");
    }
  };

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-bold text-[#0a2e24] dark:text-slate-50">Manage Events</h1>
      <form onSubmit={create} className="ba-card space-y-3 p-5 text-xs">
        <div className="grid gap-3 sm:grid-cols-3">
          <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Event Title" className="h-10 rounded-lg border border-slate-200 px-3 dark:border-slate-700 dark:bg-slate-900" />
          <select value={form.eventType} onChange={(e) => setForm({ ...form, eventType: e.target.value })} className="h-10 rounded-lg border border-slate-200 bg-white px-3 dark:border-slate-700 dark:bg-slate-900">
            {EVENT_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
          <select value={form.mode} onChange={(e) => setForm({ ...form, mode: e.target.value })} className="h-10 rounded-lg border border-slate-200 bg-white px-3 dark:border-slate-700 dark:bg-slate-900">
            <option value="Online">Online</option>
            <option value="In-Person">In-Person</option>
            <option value="Hybrid">Hybrid</option>
          </select>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <input required type="datetime-local" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} className="h-10 rounded-lg border border-slate-200 px-3 dark:border-slate-700 dark:bg-slate-900" />
          <input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} placeholder="City" className="h-10 rounded-lg border border-slate-200 px-3 dark:border-slate-700 dark:bg-slate-900" />
          <input value={form.venue} onChange={(e) => setForm({ ...form, venue: e.target.value })} placeholder="Venue / Link" className="h-10 rounded-lg border border-slate-200 px-3 dark:border-slate-700 dark:bg-slate-900" />
        </div>
        <input required value={form.summary} onChange={(e) => setForm({ ...form, summary: e.target.value })} placeholder="Short summary" className="h-10 w-full rounded-lg border border-slate-200 px-3 dark:border-slate-700 dark:bg-slate-900" />
        <div className="flex flex-wrap gap-2">
          {AUDIENCE_OPTIONS.map((a) => (
            <button
              key={a.id}
              type="button"
              onClick={() => setForm((prev) => ({
                ...prev,
                audienceTargets: a.id === "none" ? ["none"] : prev.audienceTargets.includes(a.id) ? prev.audienceTargets.filter((x) => x !== a.id) : [...prev.audienceTargets.filter((x) => x !== "none"), a.id],
              }))}
              className={`rounded-full px-3 py-1 text-[11px] font-semibold ${form.audienceTargets.includes(a.id) ? "bg-[#0a2e24] text-[#dce4c9]" : "border border-slate-200"}`}
            >
              {a.label}
            </button>
          ))}
        </div>
        <button type="submit" className="ba-btn-primary rounded-lg px-5 py-2 font-semibold">Publish Event</button>
      </form>

      <div className="ba-card overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#faf8f4] text-[11px] text-slate-500 dark:bg-slate-900">
            <tr>
              <th className="px-4 py-2.5">Event</th>
              <th className="px-4 py-2.5">Mode</th>
              <th className="px-4 py-2.5">Date</th>
              <th className="px-4 py-2.5">RSVPs</th>
              <th className="px-4 py-2.5">Export</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {events.map((ev) => (
              <tr key={ev._id}>
                <td className="px-4 py-3 font-semibold">{ev.title}</td>
                <td className="px-4 py-3">{ev.mode}</td>
                <td className="px-4 py-3 text-slate-500">{formatDateIN(ev.startDate)}</td>
                <td className="px-4 py-3 font-bold">{ev.rsvpCount}</td>
                <td className="px-4 py-3">
                  <a href={`/api/v1/events/${ev._id}/attendees.csv`} className="inline-flex items-center gap-1 font-semibold text-[#1d5744] hover:underline">
                    <Download className="h-3.5 w-3.5" /> CSV
                  </a>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function AdminEventsPage() {
  return (
    <PanelAccessGate allowedRoles={["admin"]} panelTitle="Admin Console">
      <PanelShell title="Admin Console" subtitle="Events & CSV export" links={ADMIN_NAV}>
        <EventsInner />
      </PanelShell>
    </PanelAccessGate>
  );
}
