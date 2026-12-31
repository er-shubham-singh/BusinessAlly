"use client";

import React, { useState } from "react";
import { AlertTriangle, Trash2, X } from "lucide-react";
import { ButtonLoader } from "@/components/ui/Loader";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { useUI } from "@/lib/ui-context";

const REASONS = [
  "No longer need this account",
  "Privacy concerns",
  "Created a duplicate account",
  "Not finding relevant matches",
  "Too many emails or notifications",
  "Other",
];

export function DeleteAccountCard({
  sourcePanel = "user-panel",
  className = "",
}: {
  sourcePanel?: string;
  className?: string;
}) {
  const { user, logout } = useAuth();
  const { toast } = useUI();
  const [open, setOpen] = useState(false);
  const [confirmText, setConfirmText] = useState("");
  const [selectedReason, setSelectedReason] = useState("");
  const [customNote, setCustomNote] = useState("");
  const [deleting, setDeleting] = useState(false);

  if (!user || user.role === "admin") return null;

  const canConfirm = confirmText.trim().toUpperCase() === "DELETE" && !deleting;

  async function handleConfirmDelete(e: React.FormEvent) {
    e.preventDefault();
    if (!canConfirm) return;
    setDeleting(true);
    const reason =
      selectedReason === "Other"
        ? customNote.trim() || "Other"
        : customNote.trim()
          ? `${selectedReason ? `${selectedReason} — ` : ""}${customNote.trim()}`
          : selectedReason;

    try {
      await apiFetch("/auth/me", {
        method: "DELETE",
        body: JSON.stringify({
          confirmText: "DELETE",
          sourcePanel,
          reason,
        }),
      });
      await logout();
      toast("Your account has been permanently deleted.", "success", { title: "Account Deleted" });
      window.location.href = "/";
    } catch (err) {
      toast(err instanceof Error ? err.message : "Account deletion failed.", "error", { title: "Delete Failed" });
      setDeleting(false);
    }
  }

  return (
    <>
      <div className={`rounded-2xl border border-red-200 bg-red-50/50 p-5 dark:border-red-900/60 dark:bg-red-950/20 ${className}`}>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-red-100 text-red-700 dark:bg-red-950/70 dark:text-red-300">
              <AlertTriangle size={18} />
            </span>
            <div>
              <h3 className="text-sm font-bold text-red-950 dark:text-red-200">Delete Account</h3>
              <p className="mt-0.5 text-xs leading-relaxed text-red-800/80 dark:text-red-300/80">
                Permanently remove your account, login access, and linked panel data from PairWork. This action cannot be undone.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setConfirmText("");
              setSelectedReason("");
              setCustomNote("");
              setOpen(true);
            }}
            className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-red-300 bg-white px-4 text-xs font-semibold text-red-700 transition hover:bg-red-600 hover:text-white dark:border-red-800 dark:bg-red-950/40 dark:text-red-200 dark:hover:bg-red-700"
          >
            <Trash2 size={14} /> Delete Account
          </button>
        </div>
      </div>

      {open && (
        <div className="fixed inset-0 z-[120] flex items-end justify-center bg-slate-950/60 p-0 backdrop-blur-sm sm:items-center sm:p-4">
          <div className="relative w-full max-w-md overflow-hidden rounded-t-3xl border border-slate-200 bg-white shadow-2xl sm:rounded-3xl dark:border-slate-700 dark:bg-[#0e1f19]">
            <div className="h-1.5 w-full bg-red-600" />
            <form onSubmit={handleConfirmDelete} className="space-y-4 p-5 sm:p-6">
              <button
                type="button"
                onClick={() => !deleting && setOpen(false)}
                aria-label="Close delete confirmation"
                className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 text-slate-500 hover:bg-slate-100 dark:border-slate-700"
              >
                <X size={15} />
              </button>

              <div className="flex items-start gap-3 pr-8">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-100 text-red-700">
                  <AlertTriangle size={20} />
                </span>
                <div>
                  <h3 className="text-base font-bold text-slate-950 dark:text-white">
                    Permanently Delete Account?
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    {user.name || "Your account"}
                    {user.email ? ` (${user.email})` : ""} will be permanently removed.
                  </p>
                </div>
              </div>

              <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-[11px] leading-relaxed text-red-900 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-200">
                Your login, notifications, and active panel profile will be deleted immediately. An audit record of the deletion (category, time, and reason) is kept for admin records.
              </div>

              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Reason <span className="font-normal text-slate-400">(Optional)</span>
                <select
                  value={selectedReason}
                  onChange={(e) => setSelectedReason(e.target.value)}
                  className="mt-1.5 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-normal text-slate-900 outline-none focus:border-red-400 focus:bg-white"
                >
                  <option value="">Select a reason...</option>
                  {REASONS.map((r) => (
                    <option key={r} value={r}>{r}</option>
                  ))}
                </select>
              </label>

              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Additional note <span className="font-normal text-slate-400">(Optional)</span>
                <textarea
                  rows={2}
                  maxLength={300}
                  value={customNote}
                  onChange={(e) => setCustomNote(e.target.value)}
                  placeholder="Tell us anything that could help us improve..."
                  className="mt-1.5 w-full resize-none rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs font-normal text-slate-900 outline-none focus:border-red-400 focus:bg-white"
                />
              </label>

              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Type <span className="rounded bg-red-100 px-1.5 py-0.5 font-mono text-red-700">DELETE</span> to confirm *
                <input
                  type="text"
                  autoComplete="off"
                  value={confirmText}
                  onChange={(e) => setConfirmText(e.target.value)}
                  placeholder="DELETE"
                  className="mt-1.5 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold uppercase tracking-wider text-red-700 outline-none focus:border-red-500"
                />
              </label>

              <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  disabled={deleting}
                  onClick={() => setOpen(false)}
                  className="h-10 rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!canConfirm}
                  className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-red-600 px-5 text-xs font-semibold text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {deleting ? (
                    <ButtonLoader label="Deleting..." />
                  ) : (
                    <>
                      <Trash2 size={13} /> Confirm Delete Account
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
