"use client";

import React, { useEffect, useState } from "react";
import { Clock, ExternalLink, Pencil, X } from "lucide-react";
import { PanelAccessGate, PanelShell } from "@/components/PanelShell";
import { ADMIN_NAV } from "@/lib/panel-nav";
import { apiFetch, ApiError } from "@/lib/api";
import { useUI } from "@/lib/ui-context";
import { BusinessChangesDiff, type FieldChange } from "@/components/BusinessChangesDiff";
import { AdminReviewCommentBox } from "@/components/AdminReviewCommentBox";
import { AdminEditBusinessModal } from "@/components/AdminEditBusinessModal";

interface ApprovalItem {
  _id: string;
  name: string;
  slug: string;
  industry: string;
  offeringType?: string;
  lifecycleStage: string;
  city?: string;
  website?: string;
  coverImage?: string;
  status: string;
  reviewStatus?: string;
  hasPendingEdit: boolean;
  changedFields?: FieldChange[];
  pendingChanges?: Record<string, unknown> | null;
  flaggedFields?: string[];
  adminComment?: string;
  submittedForReviewAt?: string;
  tagline: string;
  ownerId?: { name: string; email: string };
}

function ApprovalsInner() {
  const { toast, refreshCounts } = useUI();
  const [items, setItems] = useState<ApprovalItem[]>([]);
  const [decidingId, setDecidingId] = useState("");
  const [feedbackItem, setFeedbackItem] = useState<ApprovalItem | null>(null);
  const [editingItem, setEditingItem] = useState<ApprovalItem | null>(null);

  const load = () => {
    apiFetch<{ items: ApprovalItem[] }>("/admin/approvals")
      .then((d) => setItems(d.items || []))
      .catch(() => {});
  };

  useEffect(() => {
    load();
  }, []);

  const decide = async (id: string, decision: "approve" | "reject") => {
    setDecidingId(id);
    try {
      await apiFetch(`/admin/approvals/${id}/decision`, {
        method: "POST",
        body: JSON.stringify({ decision }),
      });
      toast(
        decision === "approve"
          ? "Approved & published! Business owner notified via email & alert."
          : "Rejected. Business owner notified.",
        "success"
      );
      refreshCounts();
      load();
    } catch (err) {
      toast((err as ApiError).message, "error");
    } finally {
      setDecidingId("");
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-950">Approvals &amp; Verification Queue</h1>
        <p className="text-xs text-slate-500">
          Approve new business listings, inspect Before → After field diffs on edits, or flag specific fields for correction.
        </p>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center gap-2 border-b border-slate-100 px-5 py-4">
          <Clock size={16} className="text-amber-600" />
          <h2 className="text-sm font-semibold text-slate-950">Pending Business Submissions ({items.length})</h2>
        </div>

        {items.length === 0 ? (
          <p className="px-5 py-10 text-center text-xs text-slate-500">All business submissions are reviewed!</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {items.map((item) => {
              const isEdited = item.hasPendingEdit || item.reviewStatus === "updated_pending";
              const changeCount = item.changedFields?.length || Object.keys(item.pendingChanges || {}).length;
              const isBusy = decidingId === item._id;

              // Build fallback diff if older record only has pendingChanges
              const diffList: FieldChange[] =
                item.changedFields && item.changedFields.length > 0
                  ? item.changedFields
                  : Object.entries(item.pendingChanges || {}).map(([field, newValue]) => ({
                      field,
                      label: field,
                      oldValue: "(Previous)",
                      newValue,
                    }));

              return (
                <div
                  key={item._id}
                  className={`space-y-4 px-5 py-5 ${isEdited ? "border-l-4 border-l-[#1d5744] bg-[#f2f5ec]/35" : ""}`}
                >
                  <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                    <div className="flex items-start gap-3.5">
                      <div className="flex h-16 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-[#eef1e8] text-sm font-bold text-[#0a2e24]">
                        {item.coverImage ? (
                          <img src={item.coverImage} alt={item.name} className="h-full w-full object-cover" />
                        ) : (
                          item.name?.charAt(0)
                        )}
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-base font-semibold text-slate-950">{item.name}</p>
                          {isEdited ? (
                            <span className="rounded-full border border-[#c8d4b4] bg-[#e9eee0] px-2.5 py-0.5 text-[11px] font-semibold text-[#0a2e24]">
                              Updated{changeCount > 0 ? ` · ${changeCount} changes` : " · Needs Re-Approval"}
                            </span>
                          ) : (
                            <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
                              New Submission
                            </span>
                          )}
                          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                            {item.offeringType || "Products & Services"}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-slate-500">
                          {item.industry} · {item.lifecycleStage} · {item.city || "India"} · Owner: {item.ownerId?.name} ({item.ownerId?.email})
                        </p>
                        <p className="mt-1 text-xs text-slate-700">{item.tagline}</p>
                        {item.website && (
                          <a href={item.website} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-[#124034] hover:underline">
                            {item.website} <ExternalLink size={11} />
                          </a>
                        )}
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingItem(item)}
                        className="inline-flex items-center gap-1 rounded-xl border border-[#1d5744]/30 bg-[#eef1e8] px-3 py-2 text-xs font-semibold text-[#0a2e24] hover:bg-[#dce4c9]"
                      >
                        <Pencil size={12} /> Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => setFeedbackItem(item)}
                        className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-100"
                      >
                        Send Feedback
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => decide(item._id, "approve")}
                        className="vuronix-gradient-btn rounded-xl px-4 py-2 text-xs font-semibold text-white disabled:opacity-60"
                      >
                        {isBusy ? "Approving..." : "Approve & Publish"}
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => decide(item._id, "reject")}
                        className="rounded-xl border border-red-200 bg-white px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-60"
                      >
                        Reject
                      </button>
                    </div>
                  </div>

                  {isEdited && (
                    <BusinessChangesDiff changes={diffList} submittedAt={item.submittedForReviewAt} />
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Send Feedback Modal */}
      {feedbackItem && (
        <div className="fixed inset-0 z-[130] flex items-end justify-center bg-slate-950/60 p-0 backdrop-blur-sm sm:items-center sm:p-4">
          <div className="relative max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-t-[28px] border border-slate-200 bg-white p-5 shadow-2xl sm:rounded-[28px] sm:p-6">
            <div className="mb-4 flex items-center justify-between gap-3">
              <div>
                <h3 className="text-lg font-bold text-slate-950">Review Feedback: {feedbackItem.name}</h3>
                <p className="text-xs text-slate-500">Alert &amp; notify the business owner about exact fields to correct.</p>
              </div>
              <button type="button" onClick={() => setFeedbackItem(null)} className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 text-slate-500 hover:bg-slate-100">
                <X size={16} />
              </button>
            </div>
            <AdminReviewCommentBox
              business={feedbackItem}
              onSent={() => {
                setFeedbackItem(null);
                load();
              }}
            />
          </div>
        </div>
      )}
      <AdminEditBusinessModal
        business={editingItem}
        onClose={() => setEditingItem(null)}
        onSaved={() => {
          load();
          refreshCounts();
        }}
      />
    </div>
  );
}

export default function AdminApprovalsPage() {
  return (
    <PanelAccessGate allowedRoles={["admin"]} panelTitle="Admin Console">
      <PanelShell title="Admin Console" subtitle="Approvals & diffs" links={ADMIN_NAV}>
        <ApprovalsInner />
      </PanelShell>
    </PanelAccessGate>
  );
}
