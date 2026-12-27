"use client";

import React, { useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";
import { useUI } from "@/lib/ui-context";

export default function ContactPage() {
  const { toast } = useUI();
  const [form, setForm] = useState({ name: "", email: "", phone: "", company: "", subject: "", message: "" });
  const [sent, setSent] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch("/cms/inquiries", { method: "POST", body: JSON.stringify(form) });
      setSent(true);
      toast("Message sent! We will respond shortly.", "success");
    } catch (err) {
      toast((err as ApiError).message, "error");
    }
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-10 sm:px-6">
      <h1 className="text-3xl font-bold text-[#0a2e24] dark:text-slate-50">Contact BusinessAlly</h1>
      <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
        Questions about onboarding, partnerships, or enterprise plans? Drop us a note.
      </p>

      {sent ? (
        <div className="ba-card mt-6 p-10 text-center">
          <CheckCircle2 className="mx-auto h-10 w-10 text-[#1d5744]" />
          <h2 className="mt-3 text-base font-bold">Inquiry Received</h2>
          <p className="mt-1 text-xs text-slate-500">Our team will reach out to {form.email} shortly.</p>
        </div>
      ) : (
        <form onSubmit={submit} className="ba-card mt-6 space-y-4 p-6 text-xs">
          <div className="grid gap-3 sm:grid-cols-2">
            <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Full Name *" className="h-10 rounded-lg border border-slate-200 px-3 dark:border-slate-700 dark:bg-slate-900" />
            <input required type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="Email *" className="h-10 rounded-lg border border-slate-200 px-3 dark:border-slate-700 dark:bg-slate-900" />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="Phone (optional)" className="h-10 rounded-lg border border-slate-200 px-3 dark:border-slate-700 dark:bg-slate-900" />
            <input value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} placeholder="Company (optional)" className="h-10 rounded-lg border border-slate-200 px-3 dark:border-slate-700 dark:bg-slate-900" />
          </div>
          <input value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} placeholder="Subject" className="h-10 w-full rounded-lg border border-slate-200 px-3 dark:border-slate-700 dark:bg-slate-900" />
          <textarea required rows={4} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} placeholder="How can we help?" className="w-full rounded-lg border border-slate-200 p-3 dark:border-slate-700 dark:bg-slate-900" />
          <button type="submit" className="ba-btn-primary rounded-lg px-6 py-2.5 font-semibold">Send Message</button>
        </form>
      )}
    </div>
  );
}
