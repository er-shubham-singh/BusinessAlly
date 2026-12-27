"use client";

import React, { useEffect, useState } from "react";
import { Plus, Trash2, Calendar, Clock } from "lucide-react";
import { PanelAccessGate, PanelShell } from "@/components/PanelShell";
import { CONSULTANT_NAV } from "@/lib/panel-nav";
import { apiFetch, ApiError } from "@/lib/api";
import { useUI } from "@/lib/ui-context";

interface Slot {
  _id: string;
  date: string;
  startTime: string;
  endTime: string;
  allowedPlatform: string;
  isBooked: boolean;
}

function SlotsInner() {
  const { toast } = useUI();
  const [slots, setSlots] = useState<Slot[]>([]);
  const [form, setForm] = useState({ date: "", startTime: "15:00", endTime: "16:00", allowedPlatform: "both" });

  const load = () => {
    apiFetch<{ profile: { timeSlots: Slot[] } }>("/consultants/me/dashboard")
      .then((d) => setSlots(d.profile?.timeSlots || []))
      .catch(() => {});
  };

  useEffect(() => {
    load();
  }, []);

  const addSlot = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch("/consultants/me/slots", { method: "POST", body: JSON.stringify(form) });
      toast("Time slot published!", "success");
      load();
    } catch (err) {
      toast((err as ApiError).message, "error");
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
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-xl font-bold text-[#0a2e24] dark:text-slate-50">Time Slot Scheduler</h1>
        <p className="text-xs text-slate-500">
          Clients can book only when you publish open slots. Choose Google Meet, Zoom, or Both.
        </p>
      </div>

      <form onSubmit={addSlot} className="ba-card grid gap-3 p-5 text-xs sm:grid-cols-4">
        <input required type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} className="h-10 rounded-lg border border-slate-200 px-3 dark:border-slate-700 dark:bg-slate-900" />
        <input required type="time" value={form.startTime} onChange={(e) => setForm({ ...form, startTime: e.target.value })} className="h-10 rounded-lg border border-slate-200 px-3 dark:border-slate-700 dark:bg-slate-900" />
        <input required type="time" value={form.endTime} onChange={(e) => setForm({ ...form, endTime: e.target.value })} className="h-10 rounded-lg border border-slate-200 px-3 dark:border-slate-700 dark:bg-slate-900" />
        <select value={form.allowedPlatform} onChange={(e) => setForm({ ...form, allowedPlatform: e.target.value })} className="h-10 rounded-lg border border-slate-200 bg-white px-3 dark:border-slate-700 dark:bg-slate-900">
          <option value="both">Google Meet &amp; Zoom</option>
          <option value="google_meet">Google Meet Only</option>
          <option value="zoom">Zoom Only</option>
        </select>
        <button type="submit" className="ba-btn-primary inline-flex h-10 items-center justify-center gap-1.5 rounded-lg font-semibold sm:col-span-4">
          <Plus className="h-4 w-4" /> Publish Open Slot
        </button>
      </form>

      <div className="space-y-2">
        {slots.map((s) => (
          <div key={s._id} className="ba-card flex items-center justify-between px-4 py-3 text-xs">
            <div className="flex flex-wrap items-center gap-4">
              <span className="flex items-center gap-1.5 font-semibold"><Calendar className="h-3.5 w-3.5 text-[#1d5744]" /> {s.date}</span>
              <span className="flex items-center gap-1.5"><Clock className="h-3.5 w-3.5" /> {s.startTime} – {s.endTime} IST</span>
              <span className="rounded bg-[#eef3e8] px-2 py-0.5 text-[10px] font-semibold uppercase text-[#0a2e24]">{s.allowedPlatform.replace("_", " ")}</span>
              {s.isBooked && <span className="rounded bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">BOOKED</span>}
            </div>
            {!s.isBooked && (
              <button type="button" onClick={() => deleteSlot(s._id)} className="text-red-500 hover:text-red-700">
                <Trash2 className="h-4 w-4" />
              </button>
            )}
          </div>
        ))}
        {slots.length === 0 && (
          <div className="ba-card p-8 text-center text-xs text-slate-400">
            No slots published yet. Clients will see &ldquo;No Time Slots Scheduled Yet&rdquo; until you add slots above.
          </div>
        )}
      </div>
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
