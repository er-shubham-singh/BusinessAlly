"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Search, Calendar, MapPin, Users } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { EVENT_TYPES } from "@/lib/constants";
import { formatDateIN } from "@/lib/format";
import { ActiveFilterChips, FilterDrawer, FilterTriggerButton } from "@/components/FilterDrawer";
import { BrandLoader } from "@/components/SharedBits";

interface EventItem {
  _id: string;
  title: string;
  slug: string;
  summary: string;
  eventType: string;
  mode: string;
  startDate: string;
  timeLabel: string;
  city: string;
  coverImage: string;
  rsvpCount: number;
}

function EventsContent() {
  const sp = useSearchParams();
  const [q, setQ] = useState(sp.get("q") || "");
  const [schedule, setSchedule] = useState("all");
  const [mode, setMode] = useState("");
  const [eventType, setEventType] = useState("");

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [draft, setDraft] = useState({ schedule: "all", mode: "", eventType: "" });

  const [items, setItems] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const p = new URLSearchParams({ schedule });
      if (q) p.set("q", q);
      if (mode) p.set("mode", mode);
      if (eventType) p.set("eventType", eventType);
      const data = await apiFetch<{ items: EventItem[] }>(`/events?${p.toString()}`);
      setItems(data.items || []);
    } finally {
      setLoading(false);
    }
  }, [q, schedule, mode, eventType]);

  useEffect(() => {
    load();
  }, [load]);

  const chips = [
    schedule !== "all" ? { label: `Schedule: ${schedule}`, onRemove: () => setSchedule("all") } : null,
    mode ? { label: `Mode: ${mode}`, onRemove: () => setMode("") } : null,
    eventType ? { label: eventType, onRemove: () => setEventType("") } : null,
  ].filter(Boolean) as { label: string; onRemove: () => void }[];

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8">
      <h1 className="text-2xl font-bold tracking-tight text-[#0a2e24] dark:text-slate-50">
        Networking Events
      </h1>
      <p className="text-xs text-slate-600 dark:text-slate-400">
        Open for all founders, investors, and guests to attend via instant RSVP.
      </p>

      <div className="mt-5 flex items-center gap-2.5">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search events, pitch nights, cities..."
            className="h-10 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-4 text-xs focus:border-[#1d5744] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          />
        </div>
        <FilterTriggerButton activeCount={chips.length} onClick={() => { setDraft({ schedule, mode, eventType }); setDrawerOpen(true); }} />
      </div>

      <ActiveFilterChips chips={chips} onClearAll={() => { setSchedule("all"); setMode(""); setEventType(""); }} />

      {loading ? (
        <BrandLoader />
      ) : (
        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((ev) => (
            <Link key={ev._id} href={`/events/${ev.slug}`} className="ba-card flex flex-col overflow-hidden transition hover:border-[#1d5744]/60">
              <div className="aspect-[16/9] w-full overflow-hidden rounded-none bg-slate-100">
                <img src={ev.coverImage} alt={ev.title} className="h-full w-full rounded-none object-cover" />
              </div>
              <div className="flex flex-1 flex-col p-4">
                <div className="flex items-center gap-2 text-[10px] font-semibold">
                  <span className="rounded bg-[#eef3e8] px-2 py-0.5 text-[#0a2e24] dark:bg-sky-950/60 dark:text-sky-300">{ev.mode}</span>
                  <span className="text-slate-500">{ev.eventType}</span>
                </div>
                <h2 className="mt-2.5 text-sm font-bold text-[#0a2e24] dark:text-slate-50">{ev.title}</h2>
                <p className="mt-1 line-clamp-2 text-xs text-slate-600 dark:text-slate-400">{ev.summary}</p>
                <div className="mt-3 space-y-1 text-xs text-slate-600 dark:text-slate-400">
                  <p className="flex items-center gap-1.5"><Calendar className="h-3.5 w-3.5 text-[#1d5744]" /> {formatDateIN(ev.startDate)} · {ev.timeLabel}</p>
                  <p className="flex items-center gap-1.5"><MapPin className="h-3.5 w-3.5 text-[#1d5744]" /> {ev.city}</p>
                </div>
                <div className="mt-auto flex items-center justify-between border-t border-slate-100 pt-3 mt-4 text-[11px] font-semibold dark:border-slate-800">
                  <span className="inline-flex items-center gap-1 text-slate-500"><Users className="h-3.5 w-3.5" /> {ev.rsvpCount} attending</span>
                  <span className="text-[#1d5744] dark:text-emerald-400">RSVP →</span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}

      <FilterDrawer
        open={drawerOpen}
        title="Filter Events"
        onClose={() => setDrawerOpen(false)}
        onReset={() => { setDraft({ schedule: "all", mode: "", eventType: "" }); setSchedule("all"); setMode(""); setEventType(""); setDrawerOpen(false); }}
        onApply={() => { setSchedule(draft.schedule); setMode(draft.mode); setEventType(draft.eventType); setDrawerOpen(false); }}
      >
        <div>
          <label className="mb-1.5 block text-xs font-semibold">Schedule</label>
          <select value={draft.schedule} onChange={(e) => setDraft({ ...draft, schedule: e.target.value })} className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-900">
            <option value="all">All Events</option>
            <option value="upcoming">Upcoming</option>
            <option value="past">Past</option>
          </select>
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-semibold">Format / Mode</label>
          <select value={draft.mode} onChange={(e) => setDraft({ ...draft, mode: e.target.value })} className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-900">
            <option value="">All Modes</option>
            <option value="Online">Online</option>
            <option value="In-Person">In-Person</option>
            <option value="Hybrid">Hybrid</option>
          </select>
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-semibold">Event Type</label>
          <select value={draft.eventType} onChange={(e) => setDraft({ ...draft, eventType: e.target.value })} className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-900">
            <option value="">All Types</option>
            {EVENT_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
        </div>
      </FilterDrawer>
    </div>
  );
}

export default function EventsPage() {
  return (
    <Suspense fallback={<BrandLoader />}>
      <EventsContent />
    </Suspense>
  );
}
