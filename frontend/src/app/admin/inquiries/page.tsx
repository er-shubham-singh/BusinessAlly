"use client";

import React, { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Clock, Inbox, Send } from "lucide-react";
import { PanelAccessGate, PanelShell } from "@/components/PanelShell";
import { ADMIN_NAV } from "@/lib/panel-nav";
import { apiFetch, ApiError } from "@/lib/api";
import { formatDateIN } from "@/lib/format";
import { getSocket } from "@/lib/socket";
import { useUI } from "@/lib/ui-context";

interface ReplyItem {
  senderRole: "user" | "admin";
  senderName: string;
  body: string;
  createdAt: string;
}

interface InquiryRow {
  _id: string;
  name: string;
  email: string;
  phone?: string;
  company?: string;
  type: string;
  subject: string;
  message: string;
  status: "new" | "in_progress" | "resolved";
  replies: ReplyItem[];
  createdAt: string;
}

function Inner() {
  const { toast, setAdminNewInquiries } = useUI();
  const [items, setItems] = useState<InquiryRow[]>([]);
  const [filter, setFilter] = useState<"all" | "new" | "in_progress" | "resolved">("all");
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState("");

  const load = useCallback(() => {
    apiFetch<{ items: InquiryRow[]; newCount?: number }>("/admin/inquiries")
      .then((d) => {
        setItems(d.items || []);
        if (typeof d.newCount === "number") setAdminNewInquiries(d.newCount);
      })
      .catch(() => {});
  }, [setAdminNewInquiries]);

  useEffect(() => {
    load();
    const socket = getSocket();
    const onSync = () => load();
    socket.on("inquiry:new", onSync);
    socket.on("inquiry:updated", onSync);
    return () => {
      socket.off("inquiry:new", onSync);
      socket.off("inquiry:updated", onSync);
    };
  }, [load]);

  const sendReply = async (id: string, status: "in_progress" | "resolved" = "in_progress") => {
    const message = (drafts[id] || "").trim();
    if (!message) {
      toast("Type a reply message first.", "warning");
      return;
    }
    setBusyId(id);
    try {
      const res = await apiFetch<{ newCount: number }>(`/admin/inquiries/${id}/reply`, {
        method: "POST",
        body: JSON.stringify({ message, status }),
      });
      setDrafts((p) => ({ ...p, [id]: "" }));
      if (typeof res.newCount === "number") setAdminNewInquiries(res.newCount);
      toast("Reply delivered in real time + popup notification sent!", "success");
      load();
    } catch (err) {
      toast((err as ApiError).message || "Unable to send reply.", "error");
    } finally {
      setBusyId("");
    }
  };

  const markStatus = async (id: string, status: "in_progress" | "resolved") => {
    try {
      const res = await apiFetch<{ newCount: number }>(`/admin/inquiries/${id}`, {
        method: "PUT",
        body: JSON.stringify({ status }),
      });
      if (typeof res.newCount === "number") setAdminNewInquiries(res.newCount);
      toast(`Marked as ${status === "resolved" ? "Resolved" : "In Progress"}.`, "success");
      load();
    } catch (err) {
      toast((err as ApiError).message, "error");
    }
  };

  const newCount = items.filter((i) => i.status === "new").length;
  const visible = filter === "all" ? items : items.filter((i) => i.status === filter);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-bold text-[#0a2e24] dark:text-slate-50">
            <Inbox className="h-5 w-5 text-[#1d5744]" /> Enquiries Inbox
            {newCount > 0 && (
              <span className="rounded-full bg-red-600 px-2 py-0.5 text-[11px] font-bold text-white">
                {newCount} New
              </span>
            )}
          </h1>
          <p className="text-xs text-slate-500">
            Real-time Socket.IO inbox — replying pushes instantly to the user&apos;s page, notification bell, popup toast &amp; email.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5 text-xs">
          {[
            { id: "all", label: `All (${items.length})` },
            { id: "new", label: `New (${newCount})` },
            { id: "in_progress", label: "Replied" },
            { id: "resolved", label: "Resolved" },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id as typeof filter)}
              className={`rounded-full px-3 py-1.5 font-semibold transition ${
                filter === tab.id ? "bg-[#0a2e24] text-[#dce4c9]" : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-4">
        {visible.map((q) => (
          <div key={q._id} className={`ba-card space-y-3 p-5 text-xs ${q.status === "new" ? "border-l-4 border-l-amber-500" : ""}`}>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="text-sm font-bold text-[#0a2e24] dark:text-white">{q.subject || "General Enquiry"}</p>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  <strong>{q.name}</strong> · {q.email}{q.phone ? ` · ${q.phone}` : ""}{q.company ? ` · ${q.company}` : ""} · {q.type}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                  q.status === "new" ? "bg-amber-50 text-amber-800" : q.status === "resolved" ? "bg-slate-100 text-slate-600" : "bg-emerald-50 text-[#124034]"
                }`}>
                  {q.status === "resolved" ? <CheckCircle2 className="h-3 w-3" /> : <Clock className="h-3 w-3" />}
                  {q.status === "in_progress" ? "Replied" : q.status}
                </span>
                <span className="text-[11px] text-slate-400">{formatDateIN(q.createdAt)}</span>
              </div>
            </div>

            <div className="rounded-xl bg-[#faf8f4] p-3 text-slate-700 dark:bg-slate-900 dark:text-slate-300">
              {q.message}
            </div>

            {q.replies?.length > 0 && (
              <div className="space-y-2 border-l-2 border-[#c8d4b4] pl-3">
                {q.replies.map((r, idx) => (
                  <div key={idx} className={`rounded-xl p-3 ${r.senderRole === "admin" ? "border border-[#c8d4b4] bg-[#eef3e8] text-[#0a2e24]" : "bg-slate-100 text-slate-800"}`}>
                    <div className="flex items-center justify-between text-[10px] font-bold opacity-80">
                      <span>{r.senderRole === "admin" ? `Admin (${r.senderName})` : q.name}</span>
                      <span>{formatDateIN(r.createdAt)}</span>
                    </div>
                    <p className="mt-1 whitespace-pre-line">{r.body}</p>
                  </div>
                ))}
              </div>
            )}

            <div className="space-y-2 border-t border-slate-100 pt-3 dark:border-slate-800">
              <textarea
                rows={2}
                value={drafts[q._id] || ""}
                onChange={(e) => setDrafts((p) => ({ ...p, [q._id]: e.target.value }))}
                placeholder="Write a reply to send directly to the user (real-time popup + notification + email)..."
                className="w-full rounded-lg border border-slate-200 p-2.5 dark:border-slate-700 dark:bg-slate-900"
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => markStatus(q._id, "resolved")}
                  disabled={q.status === "resolved"}
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 px-3 font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" /> Mark Resolved
                </button>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={busyId === q._id}
                    onClick={() => sendReply(q._id, "in_progress")}
                    className="ba-btn-primary inline-flex h-8 items-center gap-1.5 rounded-lg px-4 font-semibold disabled:opacity-60"
                  >
                    <Send className="h-3 w-3" /> {busyId === q._id ? "Sending..." : "Send Reply"}
                  </button>
                  <button
                    type="button"
                    disabled={busyId === q._id}
                    onClick={() => sendReply(q._id, "resolved")}
                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#1d5744] bg-[#eef3e8] px-3 font-semibold text-[#0a2e24] hover:bg-[#dce4c9] disabled:opacity-60"
                  >
                    Reply &amp; Resolve
                  </button>
                </div>
              </div>
            </div>
          </div>
        ))}
        {visible.length === 0 && (
          <div className="ba-card p-10 text-center text-xs text-slate-400">
            No enquiries in this filter yet.
          </div>
        )}
      </div>
    </div>
  );
}

export default function AdminInquiriesPage() {
  return (
    <PanelAccessGate allowedRoles={["admin"]} panelTitle="Admin Console">
      <PanelShell title="Admin Console" subtitle="Real-time enquiries desk" links={ADMIN_NAV}>
        <Inner />
      </PanelShell>
    </PanelAccessGate>
  );
}
