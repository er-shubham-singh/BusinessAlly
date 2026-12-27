"use client";

import React, { useState } from "react";
import { AlertTriangle, Check, MessageSquareWarning, Send } from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";
import { useUI } from "@/lib/ui-context";

const REVIEW_FIELD_OPTIONS = [
  "Business Name",
  "Thumbnail Image",
  "Website URL",
  "Description",
  "Offering Type",
  "Products Listed",
  "Services Listed",
  "Industry",
  "City / Location",
  "Other",
];

export function AdminReviewCommentBox({
  business,
  onSent,
}: {
  business: { _id: string; name: string; adminComment?: string; flaggedFields?: string[] };
  onSent?: () => void;
}) {
  const { toast } = useUI();
  const [comment, setComment] = useState(business.adminComment || "");
  const [flaggedFields, setFlaggedFields] = useState<string[]>(business.flaggedFields || []);
  const [markNeedsChanges, setMarkNeedsChanges] = useState(true);
  const [sending, setSending] = useState(false);

  const toggleField = (field: string) => {
    setFlaggedFields((prev) =>
      prev.includes(field) ? prev.filter((f) => f !== field) : [...prev, field]
    );
  };

  const send = async () => {
    if (!comment.trim()) {
      toast("Please write a comment explaining what needs to be fixed.", "error");
      return;
    }
    setSending(true);
    try {
      const res = await apiFetch<{ message: string }>(`/admin/approvals/${business._id}/review-comment`, {
        method: "POST",
        body: JSON.stringify({ comment: comment.trim(), flaggedFields, markNeedsChanges }),
      });
      toast(res.message || "Feedback sent — business owner notified!", "success", { title: "Feedback Sent" });
      onSent?.();
    } catch (err) {
      toast((err as ApiError).message || "Failed to send feedback.", "error");
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="rounded-2xl border border-amber-200 bg-amber-50/50 p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
          <MessageSquareWarning size={18} />
        </span>
        <div>
          <p className="text-sm font-bold text-slate-950">Admin Feedback / Flag Fields</p>
          <p className="mt-0.5 text-xs text-slate-600">
            Select any field(s) filled incorrectly and write a clear message. The business owner gets an instant <strong>alert, notification &amp; email</strong>.
          </p>
        </div>
      </div>

      <div className="mt-4">
        <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-500">Flag Problem Field(s)</p>
        <div className="flex flex-wrap gap-1.5">
          {REVIEW_FIELD_OPTIONS.map((field) => {
            const active = flaggedFields.includes(field);
            return (
              <button
                key={field}
                type="button"
                onClick={() => toggleField(field)}
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${
                  active ? "border-red-500 bg-red-600 text-white" : "border-slate-200 bg-white text-slate-700 hover:border-amber-300"
                }`}
              >
                {active && <Check size={11} strokeWidth={3} />}
                {field}
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-4">
        <label className="mb-1.5 block text-xs font-semibold text-slate-800">Comment Message for Business Owner *</label>
        <textarea
          rows={3}
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          placeholder="Example: Please upload a clearer thumbnail, verify your website URL, and list pricing for your main products."
          className="w-full rounded-xl border border-amber-200 bg-white p-3 text-xs outline-none focus:border-amber-500"
        />
      </div>

      <div className="mt-3.5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
          <input type="checkbox" checked={markNeedsChanges} onChange={(e) => setMarkNeedsChanges(e.target.checked)} className="h-4 w-4 accent-amber-600" />
          <AlertTriangle size={13} className="text-amber-600" />
          Mark as <strong>Needs Changes</strong>
        </label>

        <button
          type="button"
          disabled={sending || !comment.trim()}
          onClick={send}
          className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-amber-600 px-5 text-xs font-semibold text-white hover:bg-amber-700 disabled:opacity-55"
        >
          <Send size={13} /> {sending ? "Sending..." : "Send Comment & Notify Owner"}
        </button>
      </div>
    </div>
  );
}
