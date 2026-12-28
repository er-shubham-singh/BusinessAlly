"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Award, Briefcase, CheckCircle2, Eye, GraduationCap, Mail, Phone, X, XCircle } from "lucide-react";
import { PanelAccessGate, PanelShell } from "@/components/PanelShell";
import { ADMIN_NAV } from "@/lib/panel-nav";
import { apiFetch, ApiError } from "@/lib/api";
import { formatINR } from "@/lib/format";
import { useUI } from "@/lib/ui-context";

interface ConRow {
  _id: string;
  name: string;
  slug: string;
  headline: string;
  expertiseField: string;
  currentRole?: string;
  company?: string;
  experienceYears?: number;
  hourlyFeeInr: number;
  availability: string;
  status: string;
  isVerified?: boolean;
  bio?: string;
  highlights?: string;
  skills?: string[];
  education?: string;
  educationHistory?: { degree: string; institution: string; fieldOfStudy: string; graduationYear: string }[];
  workExperience?: { title: string; company: string; startYear: string; endYear: string }[];
  certifications?: { title: string; issuer: string; year: string; credentialUrl?: string }[];
  email?: string;
  phone?: string;
  whatsapp?: string;
  linkedinUrl?: string;
  city?: string;
  rejectionReason?: string;
  timeSlots: unknown[];
}

const STATUS_BADGE: Record<string, string> = {
  pending: "bg-amber-100 text-amber-900 border-amber-200",
  active: "bg-emerald-100 text-emerald-900 border-emerald-200",
  rejected: "bg-red-100 text-red-800 border-red-200",
  draft: "bg-slate-100 text-slate-700 border-slate-200",
  inactive: "bg-slate-200 text-slate-600 border-slate-300",
};

function Inner() {
  const { toast } = useUI();
  const [items, setItems] = useState<ConRow[]>([]);
  const [counts, setCounts] = useState({ total: 0, pending: 0, active: 0, rejected: 0, draft: 0 });
  const [tab, setTab] = useState<string>("all");
  const [selected, setSelected] = useState<ConRow | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [busyId, setBusyId] = useState("");

  const load = useCallback(() => {
    apiFetch<{ items: ConRow[]; counts: typeof counts }>("/admin/consultants")
      .then((d) => {
        setItems(d.items || []);
        if (d.counts) setCounts(d.counts);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const updateStatus = async (id: string, status: "active" | "rejected" | "inactive", reason = "") => {
    setBusyId(id);
    try {
      await apiFetch(`/admin/consultants/${id}/status`, {
        method: "PUT",
        body: JSON.stringify({ status, rejectionReason: reason }),
      });
      toast(`Consultant ${status === "active" ? "approved & live!" : `marked as ${status}.`}`, "success");
      setSelected(null);
      setRejectReason("");
      load();
    } catch (err) {
      toast((err as ApiError).message || "Failed to update status.", "error");
    } finally {
      setBusyId("");
    }
  };

  const filtered = tab === "all" ? items : items.filter((c) => c.status === tab);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#0a2e24] dark:text-slate-50">
            Consultants Review &amp; Approval
          </h1>
          <p className="text-xs text-slate-500">
            Inspect credentials, work experience, education &amp; certifications. Approved profiles go live immediately on the main Consultants panel.
          </p>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: "all", label: `All (${counts.total})` },
          { id: "pending", label: `Pending Approval (${counts.pending})` },
          { id: "active", label: `Approved & Live (${counts.active})` },
          { id: "rejected", label: `Rejected (${counts.rejected})` },
          { id: "draft", label: `Drafts (${counts.draft})` },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
              tab === t.id
                ? "border-[#0a2e24] bg-[#0a2e24] text-[#dce4c9]"
                : "border-slate-200 bg-white text-slate-700 hover:border-[#1d5744]"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="ba-card overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#faf8f4] text-[11px] text-slate-500 dark:bg-slate-900">
            <tr>
              <th className="px-4 py-2.5">Advisor</th>
              <th className="px-4 py-2.5">Expertise</th>
              <th className="px-4 py-2.5">Fee/hr</th>
              <th className="px-4 py-2.5">Status</th>
              <th className="px-4 py-2.5">Slots</th>
              <th className="px-4 py-2.5 text-right">Review</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {filtered.map((c) => (
              <tr key={c._id}>
                <td className="px-4 py-3">
                  <p className="font-semibold text-slate-900 dark:text-slate-100">{c.name}</p>
                  <p className="text-[11px] text-slate-500">{c.email}</p>
                </td>
                <td className="px-4 py-3">{c.expertiseField}</td>
                <td className="px-4 py-3 font-bold">{formatINR(c.hourlyFeeInr)}</td>
                <td className="px-4 py-3">
                  <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase ${STATUS_BADGE[c.status] || STATUS_BADGE.draft}`}>
                    {c.status === "active" ? "Live" : c.status}
                  </span>
                </td>
                <td className="px-4 py-3">{c.timeSlots?.length || 0}</td>
                <td className="px-4 py-3 text-right">
                  <div className="inline-flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setSelected(c);
                        setRejectReason(c.rejectionReason || "");
                      }}
                      className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] font-semibold text-[#0a2e24] hover:bg-[#eef1e8]"
                    >
                      <Eye size={12} /> Inspect
                    </button>
                    {c.status !== "active" && (
                      <button
                        type="button"
                        disabled={busyId === c._id}
                        onClick={() => updateStatus(c._id, "active")}
                        className="ba-btn-primary inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-[11px] font-semibold disabled:opacity-50"
                      >
                        <CheckCircle2 size={12} /> Approve
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                  No consultants in this category.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Inspection & Approval Modal */}
      {selected && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-[#0e1f19]">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
              <div>
                <h2 className="text-lg font-bold text-[#0a2e24] dark:text-white">{selected.name}</h2>
                <p className="text-xs font-semibold text-[#1d5744]">{selected.expertiseField} · {formatINR(selected.hourlyFeeInr)}/hr · {selected.experienceYears || 0} yrs</p>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">{selected.headline}</p>
              </div>
              <button type="button" onClick={() => setSelected(null)} className="rounded-lg border p-1.5 text-slate-500 hover:bg-slate-100">
                <X size={16} />
              </button>
            </div>

            <div className="mt-4 space-y-4 text-xs">
              <div className="flex flex-wrap gap-3 text-slate-600 dark:text-slate-300">
                {selected.email && <span className="inline-flex items-center gap-1"><Mail size={13} /> {selected.email}</span>}
                {selected.phone && <span className="inline-flex items-center gap-1"><Phone size={13} /> {selected.phone}</span>}
                {selected.city && <span>{selected.city}</span>}
              </div>

              {selected.bio && (
                <div>
                  <p className="font-bold text-[#0a2e24] dark:text-white">Bio</p>
                  <p className="mt-1 whitespace-pre-line text-slate-600 dark:text-slate-300">{selected.bio}</p>
                </div>
              )}

              {selected.workExperience && selected.workExperience.length > 0 && (
                <div>
                  <p className="flex items-center gap-1 font-bold text-[#0a2e24] dark:text-white"><Briefcase size={13} /> Work Experience</p>
                  <ul className="mt-1 space-y-1">
                    {selected.workExperience.map((w, i) => (
                      <li key={i} className="rounded-lg bg-[#faf8f4] px-3 py-1.5 dark:bg-slate-900">
                        <strong>{w.title}</strong> at {w.company} ({w.startYear}–{w.endYear})
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {(selected.education || (selected.educationHistory && selected.educationHistory.length > 0)) && (
                <div>
                  <p className="flex items-center gap-1 font-bold text-[#0a2e24] dark:text-white"><GraduationCap size={13} /> Education</p>
                  {selected.education && <p className="mt-1 text-slate-600">{selected.education}</p>}
                  {selected.educationHistory?.map((e, i) => (
                    <p key={i} className="mt-1 rounded-lg bg-[#faf8f4] px-3 py-1.5 dark:bg-slate-900">
                      <strong>{e.degree}</strong> — {e.institution} ({e.graduationYear})
                    </p>
                  ))}
                </div>
              )}

              {selected.certifications && selected.certifications.length > 0 && (
                <div>
                  <p className="flex items-center gap-1 font-bold text-[#0a2e24] dark:text-white"><Award size={13} /> Certifications</p>
                  <div className="mt-1 space-y-1">
                    {selected.certifications.map((cert, i) => (
                      <div key={i} className="flex items-center justify-between rounded-lg bg-[#eef1e8]/70 px-3 py-1.5">
                        <span><strong>{cert.title}</strong> · {cert.issuer} ({cert.year})</span>
                        {cert.credentialUrl && (
                          <a href={cert.credentialUrl} target="_blank" rel="noreferrer" className="font-bold text-[#1d5744] underline">
                            Verify
                          </a>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="border-t border-slate-100 pt-4 dark:border-slate-800">
                <label className="block font-semibold text-slate-700 dark:text-slate-200">
                  Rejection / Change Request Note (sent to consultant if rejected)
                </label>
                <textarea
                  rows={2}
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                  placeholder="e.g., Please add your ICAI verification link or complete your bio."
                  className="mt-1.5 w-full rounded-xl border border-slate-200 p-2.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                />
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
                {selected.status === "active" && (
                  <button
                    type="button"
                    disabled={busyId === selected._id}
                    onClick={() => updateStatus(selected._id, "inactive")}
                    className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700"
                  >
                    Deactivate
                  </button>
                )}
                <button
                  type="button"
                  disabled={busyId === selected._id}
                  onClick={() => updateStatus(selected._id, "rejected", rejectReason)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-xs font-bold text-red-700 hover:bg-red-100"
                >
                  <XCircle size={14} /> Reject / Request Changes
                </button>
                <button
                  type="button"
                  disabled={busyId === selected._id}
                  onClick={() => updateStatus(selected._id, "active")}
                  className="ba-btn-primary inline-flex items-center gap-1.5 rounded-xl px-5 py-2 text-xs font-bold"
                >
                  <CheckCircle2 size={14} /> Approve &amp; Go Live
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function AdminConsultantsPage() {
  return (
    <PanelAccessGate allowedRoles={["admin"]} panelTitle="Admin Console">
      <PanelShell title="Admin Console" subtitle="Advisory review & approval" links={ADMIN_NAV}>
        <Inner />
      </PanelShell>
    </PanelAccessGate>
  );
}
