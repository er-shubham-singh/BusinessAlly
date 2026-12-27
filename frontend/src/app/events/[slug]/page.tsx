"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Calendar, CheckCircle2, MapPin, Users } from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";
import { formatDateIN } from "@/lib/format";
import { useAuth } from "@/lib/auth-context";
import { useUI } from "@/lib/ui-context";
import { BrandLoader } from "@/components/SharedBits";

interface EventDetail {
  _id: string;
  title: string;
  slug: string;
  summary: string;
  description: string;
  eventType: string;
  mode: string;
  startDate: string;
  timeLabel: string;
  venue: string;
  city: string;
  coverImage: string;
  rsvpCount: number;
  capacity: number;
  speakers: { name: string; role: string; company: string }[];
}

export default function EventDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const { user } = useAuth();
  const { toast } = useUI();
  const [ev, setEv] = useState<EventDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [done, setDone] = useState(false);
  const [form, setForm] = useState({ name: "", email: "", phone: "", company: "" });

  useEffect(() => {
    apiFetch<{ event: EventDetail }>(`/events/${slug}`)
      .then((d) => setEv(d.event))
      .finally(() => setLoading(false));
  }, [slug]);

  useEffect(() => {
    if (user) {
      setForm({ name: user.name, email: user.email, phone: user.phone || "", company: user.companyName || "" });
    }
  }, [user]);

  const submitRsvp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ev) return;
    try {
      const res = await apiFetch<{ message: string }>(`/events/${ev._id}/rsvp`, {
        method: "POST",
        body: JSON.stringify(form),
      });
      setDone(true);
      toast(res.message, "success");
    } catch (err) {
      toast((err as ApiError).message || "RSVP failed.", "error");
    }
  };

  if (loading) return <BrandLoader />;
  if (!ev) return <div className="py-20 text-center text-sm">Event not found.</div>;

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6">
      <Link href="/events" className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1d5744] hover:underline">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to Events
      </Link>

      <div className="ba-card mt-4 overflow-hidden">
        <div className="aspect-[21/9] w-full overflow-hidden rounded-none">
          <img src={ev.coverImage} alt={ev.title} className="h-full w-full rounded-none object-cover" />
        </div>
        <div className="grid gap-6 p-6 lg:grid-cols-3">
          <div className="space-y-4 lg:col-span-2">
            <span className="rounded bg-[#eef3e8] px-2.5 py-0.5 text-[11px] font-semibold text-[#0a2e24]">
              {ev.mode} · {ev.eventType}
            </span>
            <h1 className="text-2xl font-bold text-[#0a2e24] dark:text-slate-50">{ev.title}</h1>
            <p className="text-sm text-slate-600 dark:text-slate-300">{ev.summary}</p>
            <div className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
              <p className="flex items-center gap-2"><Calendar className="h-4 w-4 text-[#1d5744]" /> {formatDateIN(ev.startDate)} · {ev.timeLabel}</p>
              <p className="flex items-center gap-2"><MapPin className="h-4 w-4 text-[#1d5744]" /> {ev.venue}</p>
              <p className="flex items-center gap-2"><Users className="h-4 w-4 text-[#1d5744]" /> {ev.rsvpCount} / {ev.capacity} registered</p>
            </div>
            <p className="pt-2 text-sm leading-relaxed text-slate-700 dark:text-slate-300">{ev.description}</p>
            {ev.speakers?.length > 0 && (
              <div className="pt-2">
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">Speakers</h2>
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  {ev.speakers.map((s) => (
                    <div key={s.name} className="rounded-lg border border-slate-200 p-3 text-xs dark:border-slate-800">
                      <p className="font-bold text-[#0a2e24] dark:text-slate-50">{s.name}</p>
                      <p className="text-slate-500">{s.role}, {s.company}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="rounded-xl border border-[#d7dec9] bg-[#f0f3ee] p-5 dark:border-slate-800 dark:bg-slate-900">
            {done ? (
              <div className="text-center">
                <CheckCircle2 className="mx-auto h-10 w-10 text-[#1d5744]" />
                <p className="mt-3 text-sm font-bold text-[#0a2e24] dark:text-slate-50">You&apos;re Registered!</p>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">Event details have been emailed to {form.email}.</p>
              </div>
            ) : (
              <form onSubmit={submitRsvp} className="space-y-3 text-xs">
                <h2 className="text-sm font-bold text-[#0a2e24] dark:text-slate-50">Reserve Your Seat</h2>
                <p className="text-[11px] text-slate-600 dark:text-slate-400">Open to members &amp; guests.</p>
                <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Full Name" className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 dark:border-slate-700 dark:bg-slate-950" />
                <input required type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="Email Address" className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 dark:border-slate-700 dark:bg-slate-950" />
                <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="Phone (optional)" className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 dark:border-slate-700 dark:bg-slate-950" />
                <input value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} placeholder="Company (optional)" className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 dark:border-slate-700 dark:bg-slate-950" />
                <button type="submit" className="ba-btn-primary w-full rounded-lg py-2.5 font-semibold">Confirm Free RSVP</button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
