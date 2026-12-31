"use client";

import React from "react";
import { Award, Briefcase, GraduationCap, Plus, Trash2 } from "lucide-react";

export interface WorkExpEntry {
  companyName: string;
  designation: string;
  startDate: string;
  endDate: string;
  currentlyWorking: boolean;
}

export interface EducationEntry {
  collegeName: string;
  degree: string;
  duration: string;
  status: "completed" | "pursuing";
}

export interface CertificationEntry {
  name: string;
  issuer: string;
  year: string;
  url: string;
}

export interface StructuredFormState {
  experienceType: "fresher" | "experienced";
  totalExperienceYears: string;
  totalExperienceMonths: string;
  workExperiences: WorkExpEntry[];
  educations: EducationEntry[];
  certifications: CertificationEntry[];
}

export const makeBlankExperience = (): WorkExpEntry => ({
  companyName: "",
  designation: "",
  startDate: "",
  endDate: "",
  currentlyWorking: false,
});

export const makeBlankEducation = (): EducationEntry => ({
  collegeName: "",
  degree: "",
  duration: "",
  status: "completed",
});

export const makeBlankCertification = (): CertificationEntry => ({
  name: "",
  issuer: "",
  year: "",
  url: "",
});

export function StructuredCandidateFields<T extends StructuredFormState>({
  formState,
  setFormState,
}: {
  formState: T;
  setFormState: React.Dispatch<React.SetStateAction<T>>;
}) {
  const experienceType = formState.experienceType || "fresher";
  const workExperiences = formState.workExperiences?.length ? formState.workExperiences : [makeBlankExperience()];
  const educations = formState.educations?.length ? formState.educations : [makeBlankEducation()];
  const certifications = formState.certifications || [];

  return (
    <div className="space-y-4">
      <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900">
            <Briefcase size={13} className="text-[#1d5744]" /> Experience Status *
          </span>
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5">
            {(["fresher", "experienced"] as const).map((val) => (
              <button
                key={val}
                type="button"
                onClick={() =>
                  setFormState((prev) => ({
                    ...prev,
                    experienceType: val,
                    workExperiences: val === "experienced" && !prev.workExperiences?.length ? [makeBlankExperience()] : prev.workExperiences,
                  }))
                }
                className={`rounded-md px-3 py-1 text-[11px] font-bold capitalize transition ${
                  experienceType === val ? "bg-[#0a2e24] text-white" : "text-slate-600 hover:text-slate-950"
                }`}
              >
                {val}
              </button>
            ))}
          </div>
        </div>

        {experienceType === "fresher" ? (
          <p className="rounded-lg border border-emerald-200 bg-emerald-50/80 px-3 py-2 text-[11px] text-emerald-900">
            Applying as a <strong>Fresher</strong>. You can still add degrees and certifications below!
          </p>
        ) : (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2.5">
              <label className="text-[11px] font-semibold text-slate-700">
                Total Experience (Years) *
                <input
                  type="number"
                  min={0}
                  max={50}
                  value={formState.totalExperienceYears}
                  onChange={(e) => setFormState((p) => ({ ...p, totalExperienceYears: e.target.value }))}
                  placeholder="e.g., 2"
                  className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs outline-none focus:border-[#1d5744]"
                />
              </label>
              <label className="text-[11px] font-semibold text-slate-700">
                Months
                <input
                  type="number"
                  min={0}
                  max={11}
                  value={formState.totalExperienceMonths}
                  onChange={(e) => setFormState((p) => ({ ...p, totalExperienceMonths: e.target.value }))}
                  placeholder="e.g., 6"
                  className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs outline-none focus:border-[#1d5744]"
                />
              </label>
            </div>

            {workExperiences.map((exp, idx) => (
              <div key={idx} className="space-y-2.5 rounded-xl border border-slate-200 bg-white p-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-[#0a2e24]">Company #{idx + 1}</span>
                  {workExperiences.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setFormState((p) => ({ ...p, workExperiences: p.workExperiences.filter((_, i) => i !== idx) }))}
                      className="inline-flex items-center gap-1 text-[10px] font-semibold text-rose-600 hover:underline"
                    >
                      <Trash2 size={11} /> Remove
                    </button>
                  )}
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  <input required value={exp.companyName} onChange={(e) => setFormState((p) => ({ ...p, workExperiences: p.workExperiences.map((w, i) => (i === idx ? { ...w, companyName: e.target.value } : w)) }))} placeholder="Company Name *" className="h-9 rounded-lg border border-slate-200 px-3 text-xs outline-none focus:border-[#1d5744]" />
                  <input required value={exp.designation} onChange={(e) => setFormState((p) => ({ ...p, workExperiences: p.workExperiences.map((w, i) => (i === idx ? { ...w, designation: e.target.value } : w)) }))} placeholder="Designation / Role *" className="h-9 rounded-lg border border-slate-200 px-3 text-xs outline-none focus:border-[#1d5744]" />
                  <label className="text-[10px] font-semibold text-slate-500">
                    Start Date *
                    <input type="month" required value={exp.startDate} onChange={(e) => setFormState((p) => ({ ...p, workExperiences: p.workExperiences.map((w, i) => (i === idx ? { ...w, startDate: e.target.value } : w)) }))} className="mt-0.5 h-9 w-full rounded-lg border border-slate-200 px-2.5 text-xs font-normal" />
                  </label>
                  <label className="text-[10px] font-semibold text-slate-500">
                    End Date {exp.currentlyWorking ? "(Present)" : "*"}
                    <input type="month" required={!exp.currentlyWorking} disabled={exp.currentlyWorking} value={exp.currentlyWorking ? "" : exp.endDate} onChange={(e) => setFormState((p) => ({ ...p, workExperiences: p.workExperiences.map((w, i) => (i === idx ? { ...w, endDate: e.target.value } : w)) }))} className="mt-0.5 h-9 w-full rounded-lg border border-slate-200 px-2.5 text-xs font-normal disabled:bg-slate-100" />
                  </label>
                </div>
                <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] font-semibold text-[#1d5744]">
                  <input
                    type="checkbox"
                    checked={exp.currentlyWorking}
                    onChange={(e) =>
                      setFormState((p) => ({
                        ...p,
                        workExperiences: p.workExperiences.map((w, i) =>
                          i === idx ? { ...w, currentlyWorking: e.target.checked, endDate: e.target.checked ? "" : w.endDate } : w
                        ),
                      }))
                    }
                  />
                  Still working here
                </label>
              </div>
            ))}
            <button
              type="button"
              onClick={() => setFormState((p) => ({ ...p, workExperiences: [...p.workExperiences, makeBlankExperience()] }))}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-dashed border-[#1d5744]/50 bg-white px-3 text-[11px] font-bold text-[#0a2e24] hover:bg-[#f4f8f1]"
            >
              <Plus size={12} /> Add Another Company
            </button>
          </div>
        )}
      </div>

      {/* Education */}
      <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-3">
        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900">
          <GraduationCap size={14} className="text-violet-700" /> Education *
        </span>
        {educations.map((ed, idx) => (
          <div key={idx} className="space-y-2.5 rounded-xl border border-slate-200 bg-white p-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-violet-800">Degree #{idx + 1}</span>
              {educations.length > 1 && (
                <button type="button" onClick={() => setFormState((p) => ({ ...p, educations: p.educations.filter((_, i) => i !== idx) }))} className="inline-flex items-center gap-1 text-[10px] font-semibold text-rose-600 hover:underline">
                  <Trash2 size={11} /> Remove
                </button>
              )}
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              <input required={idx === 0} value={ed.collegeName} onChange={(e) => setFormState((p) => ({ ...p, educations: p.educations.map((x, i) => (i === idx ? { ...x, collegeName: e.target.value } : x)) }))} placeholder="College / University *" className="h-9 rounded-lg border border-slate-200 px-3 text-xs outline-none focus:border-violet-500" />
              <input required={idx === 0} value={ed.degree} onChange={(e) => setFormState((p) => ({ ...p, educations: p.educations.map((x, i) => (i === idx ? { ...x, degree: e.target.value } : x)) }))} placeholder="Degree (e.g., B.Tech CSE, MBA) *" className="h-9 rounded-lg border border-slate-200 px-3 text-xs outline-none focus:border-violet-500" />
              <input value={ed.duration} onChange={(e) => setFormState((p) => ({ ...p, educations: p.educations.map((x, i) => (i === idx ? { ...x, duration: e.target.value } : x)) }))} placeholder="Duration (e.g., 2021 – 2025)" className="h-9 rounded-lg border border-slate-200 px-3 text-xs outline-none focus:border-violet-500" />
              <div className="inline-flex h-9 rounded-lg border border-slate-200 bg-slate-50 p-0.5">
                {(["completed", "pursuing"] as const).map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setFormState((p) => ({ ...p, educations: p.educations.map((x, i) => (i === idx ? { ...x, status: val } : x)) }))}
                    className={`flex-1 rounded-md text-[11px] font-bold capitalize transition ${ed.status === val ? (val === "pursuing" ? "bg-amber-500 text-white" : "bg-emerald-700 text-white") : "text-slate-600"}`}
                  >
                    {val}
                  </button>
                ))}
              </div>
            </div>
          </div>
        ))}
        <button type="button" onClick={() => setFormState((p) => ({ ...p, educations: [...p.educations, makeBlankEducation()] }))} className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-dashed border-violet-400 bg-white px-3 text-[11px] font-bold text-violet-800 hover:bg-violet-50">
          <Plus size={12} /> Add Another Degree
        </button>
      </div>

      {/* Certifications */}
      <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-3">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900">
            <Award size={14} className="text-amber-600" /> Certifications <span className="font-normal text-slate-400">(Optional)</span>
          </span>
          <button type="button" onClick={() => setFormState((p) => ({ ...p, certifications: [...p.certifications, makeBlankCertification()] }))} className="inline-flex h-7 items-center gap-1 rounded-lg border border-amber-300 bg-white px-2.5 text-[11px] font-bold text-amber-800 hover:bg-amber-50">
            <Plus size={11} /> Add Certification
          </button>
        </div>
        {certifications.map((ct, idx) => (
          <div key={idx} className="space-y-2 rounded-xl border border-slate-200 bg-white p-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-amber-800">Certification #{idx + 1}</span>
              <button type="button" onClick={() => setFormState((p) => ({ ...p, certifications: p.certifications.filter((_, i) => i !== idx) }))} className="inline-flex items-center gap-1 text-[10px] font-semibold text-rose-600 hover:underline">
                <Trash2 size={11} /> Remove
              </button>
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              <input value={ct.name} onChange={(e) => setFormState((p) => ({ ...p, certifications: p.certifications.map((x, i) => (i === idx ? { ...x, name: e.target.value } : x)) }))} placeholder="Certificate Name *" className="h-9 rounded-lg border border-slate-200 px-3 text-xs outline-none focus:border-amber-500" />
              <input value={ct.issuer} onChange={(e) => setFormState((p) => ({ ...p, certifications: p.certifications.map((x, i) => (i === idx ? { ...x, issuer: e.target.value } : x)) }))} placeholder="Issuer (e.g., AWS, Coursera)" className="h-9 rounded-lg border border-slate-200 px-3 text-xs outline-none focus:border-amber-500" />
              <input value={ct.year} onChange={(e) => setFormState((p) => ({ ...p, certifications: p.certifications.map((x, i) => (i === idx ? { ...x, year: e.target.value } : x)) }))} placeholder="Year (e.g., 2025)" className="h-9 rounded-lg border border-slate-200 px-3 text-xs outline-none focus:border-amber-500" />
              <input value={ct.url} onChange={(e) => setFormState((p) => ({ ...p, certifications: p.certifications.map((x, i) => (i === idx ? { ...x, url: e.target.value } : x)) }))} placeholder="Credential URL (optional)" className="h-9 rounded-lg border border-slate-200 px-3 text-xs outline-none focus:border-amber-500" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
