"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Clock, Lock, LogIn, MessageSquare, Send } from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";
import { formatDateIN } from "@/lib/format";
import { useAuth } from "@/lib/auth-context";
import { useUI } from "@/lib/ui-context";
import { getSocket } from "@/lib/socket";

interface ReplyItem {
  senderRole: "user" | "admin";
  senderName: string;
  body: string;
  createdAt: string;
}

interface InquiryItem {
  _id: string;
  type: string;
  subject: string;
  message: string;
  status: "new" | "in_progress" | "resolved";
  replies: ReplyItem[];
  createdAt: string;
}

const STATUS_BADGE: Record<string, string> = {
  new: "bg-amber-50 text-amber-800 border-amber-200",
  in_progress: "bg-emerald-50 text-[#124034] border-emerald-200",
  resolved: "bg-slate-100 text-slate-600 border-slate-200",
};

export default function ContactPage() {
  const { user, loading: authLoading } = useAuth();
  const { toast } = useUI();

  const [form, setForm] = useState({ type: "contact", phone: "", company: "", subject: "", message: "" });
  const [submitting, setSubmitting] = useState(false);
  const [items, setItems] = useState<InquiryItem[]>([]);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [replyingId, setReplyingId] = useState("");

  const loadMine = useCallback(() => {
    if (!user) return;
    apiFetch<{ items: InquiryItem[] }>("/cms/inquiries/mine")
      .then((d) => setItems(d.items || []))
      .catch(() => {});
  }, [user]);

  useEffect(() => {
    if (!user) return;
    setForm((f) => ({
      ...f,
      phone: f.phone || user.whatsappNumber || user.phone || "",
      company: f.company || user.companyName || "",
    }));
    loadMine();

    const socket = getSocket();
    const onReply = () => loadMine();
    socket.on("inquiry:reply", onReply);
    return () => {
      socket.off("inquiry:reply", onReply);
    };
  }, [user, loadMine]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.message.trim()) return;
    setSubmitting(true);
    try {
      await apiFetch("/cms/inquiries", { method: "POST", body: JSON.stringify(form) });
      setForm((f) => ({ ...f, subject: "", message: "" }));
      toast("Enquiry sent! You'll get a live popup & notification when admin replies.", "success");
      loadMine();
    } catch (err) {
      toast((err as ApiError).message || "Unable to send enquiry.", "error");
    } finally {
      setSubmitting(false);
    }
  };

  const sendFollowUp = async (id: string) => {
    const msg = (replyDrafts[id] || "").trim();
    if (!msg) return;
    setReplyingId(id);
    try {
      await apiFetch(`/cms/inquiries/${id}/reply`, {
        method: "POST",
        body: JSON.stringify({ message: msg }),
      });
      setReplyDrafts((p) => ({ ...p, [id]: "" }));
      toast("Follow-up sent!", "success");
      loadMine();
    } catch (err) {
      toast((err as ApiError).message || "Unable to send reply.", "error");
    } finally {
      setReplyingId("");
    }
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <h1 className="text-3xl font-bold text-[#0a2e24] dark:text-slate-50">Enquiry &amp; Support Desk</h1>
      <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
        Ask about business listings, packages, courses, or partnerships — get real-time replies here and via popup notification.
      </p>

      {/* Login Gate when user is not logged in */}
      {!authLoading && !user ? (
        <div className="ba-card mt-8 p-8 text-center">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#eef3e8] text-[#0a2e24]">
            <Lock className="h-6 w-6" />
          </span>
          <h2 className="mt-4 text-lg font-bold text-[#0a2e24] dark:text-white">
            Please log in to submit an enquiry
          </h2>
          <p className="mx-auto mt-1 max-w-md text-xs text-slate-500">
            Logging in lets us notify you instantly via live popup, notification bell, and email as soon as our admin team replies.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link
              href="/login?next=/contact"
              className="ba-btn-primary inline-flex h-10 items-center gap-2 rounded-xl px-6 text-xs font-bold"
            >
              <LogIn className="h-4 w-4" /> Log in to Enquire
            </Link>
            <Link
              href="/register?next=/contact"
              className="inline-flex h-10 items-center rounded-xl border border-slate-300 bg-white px-5 text-xs font-semibold text-[#0a2e24] hover:bg-[#eef1e8]"
            >
              Create Account
            </Link>
          </div>
        </div>
      ) : (
        <>
          <form onSubmit={submit} className="ba-card mt-6 space-y-4 p-6 text-xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
              <p className="font-bold text-[#0a2e24] dark:text-white">New Enquiry</p>
              <span className="text-[11px] text-slate-500">Sending as <strong>{user?.name}</strong> ({user?.email})</span>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <select
                value={form.type}
                onChange={(e) => setForm({ ...form, type: e.target.value })}
                className="h-10 rounded-lg border border-slate-200 bg-white px-3 dark:border-slate-700 dark:bg-slate-900"
              >
                <option value="contact">General Enquiry</option>
                <option value="service">Business Listing / Plan</option>
                <option value="course">Courses &amp; Certificate</option>
                <option value="partner">Business Partnership</option>
                <option value="support">Technical Support</option>
              </select>
              <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="WhatsApp / Phone" className="h-10 rounded-lg border border-slate-200 px-3 dark:border-slate-700 dark:bg-slate-900" />
              <input value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} placeholder="Company (optional)" className="h-10 rounded-lg border border-slate-200 px-3 dark:border-slate-700 dark:bg-slate-900" />
            </div>

            <input required value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} placeholder="Subject *" className="h-10 w-full rounded-lg border border-slate-200 px-3 dark:border-slate-700 dark:bg-slate-900" />
            <textarea required rows={4} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} placeholder="Write your enquiry in detail..." className="w-full rounded-lg border border-slate-200 p-3 dark:border-slate-700 dark:bg-slate-900" />
            <button type="submit" disabled={submitting} className="ba-btn-primary inline-flex items-center gap-2 rounded-lg px-6 py-2.5 font-semibold disabled:opacity-60">
              <Send className="h-3.5 w-3.5" /> {submitting ? "Sending..." : "Submit Enquiry"}
            </button>
          </form>

          {/* My Enquiries & Real-Time Admin Replies */}
          <div className="mt-8 space-y-4">
            <div className="flex items-center gap-2">
              <MessageSquare className="h-4 w-4 text-[#1d5744]" />
              <h2 className="text-base font-bold text-[#0a2e24] dark:text-white">
                My Enquiries &amp; Replies ({items.length})
              </h2>
            </div>

            {items.length === 0 ? (
              <div className="ba-card p-6 text-center text-xs text-slate-500">
                You haven&apos;t submitted any enquiries yet.
              </div>
            ) : (
              items.map((inq) => (
                <div key={inq._id} className="ba-card space-y-3 p-5 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-bold text-[#0a2e24] dark:text-white">{inq.subject || "General Enquiry"}</p>
                      <p className="text-[11px] text-slate-500">{inq.type} · {formatDateIN(inq.createdAt)}</p>
                    </div>
                    <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase ${STATUS_BADGE[inq.status] || STATUS_BADGE.new}`}>
                      {inq.status === "resolved" ? <CheckCircle2 className="h-3 w-3" /> : <Clock className="h-3 w-3" />}
                      {inq.status === "in_progress" ? "Replied" : inq.status}
                    </span>
                  </div>

                  <div className="rounded-xl bg-[#faf8f4] p-3 text-slate-700 dark:bg-slate-900 dark:text-slate-300">
                    {inq.message}
                  </div>

                  {inq.replies?.length > 0 && (
                    <div className="space-y-2 border-l-2 border-[#c8d4b4] pl-3">
                      {inq.replies.map((r, idx) => (
                        <div
                          key={idx}
                          className={`rounded-xl p-3 ${
                            r.senderRole === "admin"
                              ? "border border-[#c8d4b4] bg-[#eef3e8] text-[#0a2e24]"
                              : "bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-200"
                          }`}
                        >
                          <div className="flex items-center justify-between text-[10px] font-bold opacity-80">
                            <span>{r.senderRole === "admin" ? `PairWork Team (${r.senderName || "Admin"})` : "You"}</span>
                            <span>{formatDateIN(r.createdAt)}</span>
                          </div>
                          <p className="mt-1 whitespace-pre-line">{r.body}</p>
                        </div>
                      ))}
                    </div>
                  )}

                  {inq.status !== "resolved" && (
                    <div className="flex items-center gap-2 pt-1">
                      <input
                        value={replyDrafts[inq._id] || ""}
                        onChange={(e) => setReplyDrafts((p) => ({ ...p, [inq._id]: e.target.value }))}
                        placeholder="Send a follow-up message..."
                        className="h-9 flex-1 rounded-lg border border-slate-200 px-3 dark:border-slate-700 dark:bg-slate-900"
                      />
                      <button
                        type="button"
                        disabled={replyingId === inq._id}
                        onClick={() => sendFollowUp(inq._id)}
                        className="ba-btn-primary h-9 rounded-lg px-4 font-semibold disabled:opacity-60"
                      >
                        {replyingId === inq._id ? "..." : "Reply"}
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </>
      )}
    </div>
  );
}
