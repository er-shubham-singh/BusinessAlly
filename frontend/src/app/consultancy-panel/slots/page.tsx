"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Calendar, Clock, Trash2 } from "lucide-react";
import { PanelAccessGate, PanelShell } from "@/components/PanelShell";
import { CONSULTANT_NAV } from "@/lib/panel-nav";
import { apiFetch, ApiError } from "@/lib/api";
import { useUI } from "@/lib/ui-context";
import { MeetingJoinControl } from "@/components/MeetingJoinControl";
import { UpcomingMeetingPopup } from "@/components/UpcomingMeetingPopup";

interface Slot {
  _id: string;
  date: string;
  startTime: string;
  endTime: string;
  allowedPlatform: string;
  isBooked: boolean;
  bookedByName?: string;
  meetingPlatform?: string;
  canJoin?: boolean;
  meetingUrl?: string;
  calendarUrl?: string;
  scheduledStart?: string;
}

function getTomorrowIso() {
  const d = new Date(Date.now() + 24 * 60 * 60 * 1000);
  return d.toISOString().slice(0, 10);
}

function SlotsInner() {
  const { toast } = useUI();
  const [slots, setSlots] = useState<Slot[]>([]);
  const [form, setForm] = useState({ date: "", startTime: "10:00", endTime: "11:00", allowedPlatform: "both" });
  const [adding, setAdding] = useState(false);

  const load = useCallback(() => {
    apiFetch<{ profile: { timeSlots: Slot[] } }>("/consultants/me/dashboard")
      .then((d) => setSlots(d.profile?.timeSlots || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const addSlot = async (e: React.FormEvent | null, quick?: typeof form) => {
    if (e) e.preventDefault();
    const payload = quick || form;
    if (!payload.date || !payload.startTime || !payload.endTime) {
      toast("Please choose date, start time & end time.", "error");
      return;
    }
    setAdding(true);
    try {
      await apiFetch("/consultants/me/slots", { method: "POST", body: JSON.stringify(payload) });
      toast("Time slot published!", "success");
      load();
    } catch (err) {
      toast((err as ApiError).message, "error");
    } finally {
      setAdding(false);
    }
  };

  const deleteSlot = async (id: string) => {
    try {
      await apiFetch(`/consultants/me/slots/${id}`, { method: "DELETE" });
      toast("Slot removed.", "info");
      load();
    } catch (err) {
      toast((err as ApiError).message, "error");
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-[#0a2e24] dark:text-slate-50">Time Slot Scheduler</h1>
        <p className="text-xs text-slate-500">
          When a client books and pays, a shared Google Meet or Zoom link unlocks automatically 30 min before start with 30m &amp; 5m reminders.
        </p>
      </div>

      {/* Exact investorBuddy 2-column layout */}
      <div className="grid gap-6 lg:grid-cols-[0.9fr_1.1fr]">
        <form onSubmit={(e) => addSlot(e)} className="ba-card h-fit space-y-4 p-6">
          <div>
            <h2 className="text-base font-bold text-[#0a2e24] dark:text-white">Add Available Time Slot</h2>
            <p className="text-xs text-slate-500">Quick-add tomorrow or choose any custom date &amp; time in IST.</p>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {[
              { label: "Tomorrow 10–11 AM", startTime: "10:00", endTime: "11:00" },
              { label: "Tomorrow 3–4 PM", startTime: "15:00", endTime: "16:00" },
              { label: "Tomorrow 6–7 PM", startTime: "18:00", endTime: "19:00" },
            ].map((q) => (
              <button
                key={q.label}
                type="button"
                disabled={adding}
                onClick={() => addSlot(null, { date: getTomorrowIso(), startTime: q.startTime, endTime: q.endTime, allowedPlatform: form.allowedPlatform })}
                className="rounded-full border border-slate-200 bg-[#faf8f4] px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:border-[#1d5744] hover:bg-[#eef1e8] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                + {q.label}
              </button>
            ))}
          </div>

          <label className="block text-xs font-semibold">
            Date *
            <input required type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 text-xs dark:border-slate-700 dark:bg-slate-900" />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block text-xs font-semibold">
              Start Time *
              <input required type="time" value={form.startTime} onChange={(e) => setForm({ ...form, startTime: e.target.value })} className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 text-xs dark:border-slate-700 dark:bg-slate-900" />
            </label>
            <label className="block text-xs font-semibold">
              End Time *
              <input required type="time" value={form.endTime} onChange={(e) => setForm({ ...form, endTime: e.target.value })} className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 text-xs dark:border-slate-700 dark:bg-slate-900" />
            </label>
          </div>
          <label className="block text-xs font-semibold">
            Allowed Meeting Platform
            <select value={form.allowedPlatform} onChange={(e) => setForm({ ...form, allowedPlatform: e.target.value })} className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-900">
              <option value="both">Client chooses (Google Meet or Zoom)</option>
              <option value="google_meet">Google Meet only</option>
              <option value="zoom">Zoom only</option>
            </select>
          </label>
          <button disabled={adding} className="ba-btn-primary h-11 w-full rounded-xl text-xs font-semibold disabled:opacity-50">
            {adding ? "Adding slot..." : "Add Time Slot"}
          </button>
        </form>

        <div className="ba-card p-6">
          <h2 className="text-base font-bold text-[#0a2e24] dark:text-white">Your Time Slots ({slots.length})</h2>
          <div className="mt-3 space-y-2.5">
            {slots.length === 0 ? (
              <p className="py-10 text-center text-xs text-slate-500">
                No time slots published yet. Clients will see &ldquo;No Time Slots Scheduled Yet&rdquo; until you add slots on the left.
              </p>
            ) : (
              slots.map((s) => (
                <div
                  key={s._id}
                  className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3.5 text-xs ${
                    s.isBooked
                      ? "border-emerald-200 bg-emerald-50/70 dark:border-emerald-800 dark:bg-emerald-950/30"
                      : "border-slate-200 bg-[#faf8f4] dark:border-slate-700 dark:bg-slate-900"
                  }`}
                >
                  <div>
                    <p className="flex items-center gap-1.5 font-bold text-[#0a2e24] dark:text-white">
                      <Calendar className="h-3.5 w-3.5 text-[#1d5744]" /> {s.date} · {s.startTime} – {s.endTime} IST
                    </p>
                    <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-300">
                      <Clock className="h-3 w-3" />
                      {s.isBooked
                        ? `Booked by ${s.bookedByName || "Client"} · ${s.meetingPlatform === "zoom" ? "Zoom" : "Google Meet"}`
                        : `Open · ${s.allowedPlatform === "both" ? "Google Meet or Zoom" : s.allowedPlatform.replace("_", " ")}`}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {s.isBooked && s.scheduledStart && (
                      <MeetingJoinControl
                        booking={{
                          _id: s._id,
                          scheduledStart: s.scheduledStart,
                          platform: s.meetingPlatform || "google_meet",
                          meetingUrl: s.meetingUrl,
                          calendarUrl: s.calendarUrl,
                          canJoin: s.canJoin,
                        }}
                        onUnlockDue={load}
                      />
                    )}
                    {!s.isBooked && (
                      <button
                        type="button"
                        onClick={() => deleteSlot(s._id)}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-400 hover:border-red-200 hover:text-red-600"
                        title="Delete slot"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      <UpcomingMeetingPopup role="consultant" onRefresh={load} />
    </div>
  );
}

export default function ConsultantSlotsPage() {
  return (
    <PanelAccessGate allowedRoles={["consultant", "admin"]} panelTitle="Consultant Dashboard">
      <PanelShell title="Consultant Panel" subtitle="Manage schedule" links={CONSULTANT_NAV}>
        <SlotsInner />
      </PanelShell>
    </PanelAccessGate>
  );
}
