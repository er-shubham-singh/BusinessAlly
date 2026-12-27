"use client";

import React, { useEffect, useState } from "react";
import { PanelAccessGate, PanelShell } from "@/components/PanelShell";
import { ADMIN_NAV } from "@/lib/panel-nav";
import { AUDIENCE_OPTIONS, COURSE_CATEGORIES } from "@/lib/constants";
import { apiFetch, ApiError } from "@/lib/api";
import { formatINR } from "@/lib/format";
import { useUI } from "@/lib/ui-context";

interface CourseRow {
  _id: string;
  title: string;
  category: string;
  level: string;
  priceInr: number;
  enrolledCount: number;
}

function Inner() {
  const { toast, refreshCounts } = useUI();
  const [courses, setCourses] = useState<CourseRow[]>([]);
  const [form, setForm] = useState({
    title: "", subtitle: "", category: "Fundraising & Capital", level: "All Levels",
    priceInr: "1999", originalPriceInr: "4999", instructorName: "BusinessAlly Faculty",
    thumbnailUrl: "https://images.unsplash.com/photo-1552664730-d307ca884978?auto=format&fit=crop&w=1000&q=80",
    audienceTargets: ["all"],
  });

  const load = () => {
    apiFetch<{ items: CourseRow[] }>("/courses?limit=48").then((d) => setCourses(d.items || [])).catch(() => {});
  };
  useEffect(() => { load(); }, []);

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch("/courses", {
        method: "POST",
        body: JSON.stringify({ ...form, priceInr: Number(form.priceInr), originalPriceInr: Number(form.originalPriceInr), status: "published" }),
      });
      toast("Course published!", "success");
      refreshCounts();
      load();
    } catch (err) {
      toast((err as ApiError).message, "error");
    }
  };

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-bold text-[#0a2e24] dark:text-slate-50">Manage Courses</h1>
      <form onSubmit={create} className="ba-card space-y-3 p-5 text-xs">
        <div className="grid gap-3 sm:grid-cols-2">
          <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Course Title" className="h-10 rounded-lg border border-slate-200 px-3 dark:border-slate-700 dark:bg-slate-900" />
          <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="h-10 rounded-lg border border-slate-200 bg-white px-3 dark:border-slate-700 dark:bg-slate-900">
            {COURSE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
        <input required value={form.subtitle} onChange={(e) => setForm({ ...form, subtitle: e.target.value })} placeholder="Course subtitle" className="h-10 w-full rounded-lg border border-slate-200 px-3 dark:border-slate-700 dark:bg-slate-900" />
        <div className="grid gap-3 sm:grid-cols-3">
          <input type="number" value={form.priceInr} onChange={(e) => setForm({ ...form, priceInr: e.target.value })} placeholder="Price (₹)" className="h-10 rounded-lg border border-slate-200 px-3 dark:border-slate-700 dark:bg-slate-900" />
          <input value={form.instructorName} onChange={(e) => setForm({ ...form, instructorName: e.target.value })} placeholder="Instructor" className="h-10 rounded-lg border border-slate-200 px-3 dark:border-slate-700 dark:bg-slate-900" />
          <select value={form.level} onChange={(e) => setForm({ ...form, level: e.target.value })} className="h-10 rounded-lg border border-slate-200 bg-white px-3 dark:border-slate-700 dark:bg-slate-900">
            {["Beginner", "Intermediate", "Advanced", "All Levels"].map((l) => <option key={l} value={l}>{l}</option>)}
          </select>
        </div>
        <div className="flex flex-wrap gap-2">
          {AUDIENCE_OPTIONS.map((a) => (
            <button key={a.id} type="button" onClick={() => setForm((p) => ({ ...p, audienceTargets: a.id === "none" ? ["none"] : p.audienceTargets.includes(a.id) ? p.audienceTargets.filter((x) => x !== a.id) : [...p.audienceTargets.filter((x) => x !== "none"), a.id] }))} className={`rounded-full px-3 py-1 text-[11px] font-semibold ${form.audienceTargets.includes(a.id) ? "bg-[#0a2e24] text-[#dce4c9]" : "border border-slate-200"}`}>
              {a.label}
            </button>
          ))}
        </div>
        <button type="submit" className="ba-btn-primary rounded-lg px-5 py-2 font-semibold">Publish Course</button>
      </form>

      <div className="ba-card overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#faf8f4] text-[11px] text-slate-500 dark:bg-slate-900">
            <tr>
              <th className="px-4 py-2.5">Title</th>
              <th className="px-4 py-2.5">Category</th>
              <th className="px-4 py-2.5">Price</th>
              <th className="px-4 py-2.5">Enrolled</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {courses.map((c) => (
              <tr key={c._id}>
                <td className="px-4 py-3 font-semibold">{c.title}</td>
                <td className="px-4 py-3">{c.category}</td>
                <td className="px-4 py-3 font-bold">{formatINR(c.priceInr)}</td>
                <td className="px-4 py-3">{c.enrolledCount}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function AdminCoursesPage() {
  return (
    <PanelAccessGate allowedRoles={["admin"]} panelTitle="Admin Console">
      <PanelShell title="Admin Console" subtitle="Courses manager" links={ADMIN_NAV}>
        <Inner />
      </PanelShell>
    </PanelAccessGate>
  );
}
