"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Edit3,
  ExternalLink,
  FileText,
  Film,
  Image as ImageIcon,
  Plus,
  Trash2,
  Upload,
} from "lucide-react";
import { PanelAccessGate, PanelShell } from "@/components/PanelShell";
import { ADMIN_NAV } from "@/lib/panel-nav";
import { AUDIENCE_OPTIONS, COURSE_CATEGORIES } from "@/lib/constants";
import { apiFetch, ApiError } from "@/lib/api";
import { formatINR } from "@/lib/format";
import { useUI } from "@/lib/ui-context";

interface LectureForm {
  title: string;
  durationMinutes: number;
  videoUrl: string;
  summary: string;
  isFreePreview: boolean;
}

interface SectionForm {
  title: string;
  lectures: LectureForm[];
}

interface CourseRow {
  _id: string;
  title: string;
  slug: string;
  subtitle: string;
  description: string;
  category: string;
  level: string;
  instructorName: string;
  instructorTitle: string;
  priceInr: number;
  originalPriceInr: number;
  totalDurationHours: number;
  thumbnailUrl: string;
  syllabusUrl: string;
  whatYouWillLearn: string[];
  requirements: string[];
  sections: SectionForm[];
  enrolledCount: number;
  status: string;
  isFeatured: boolean;
  audienceTargets: string[];
}

const EMPTY_FORM = {
  title: "",
  subtitle: "",
  description: "",
  category: COURSE_CATEGORIES[0] || "Business Strategy",
  level: "All Levels",
  priceInr: "1999",
  originalPriceInr: "4999",
  totalDurationHours: "6",
  instructorName: "PairWork Faculty",
  instructorTitle: "Startup Operator & Advisor",
  thumbnailUrl: "https://images.unsplash.com/photo-1552664730-d307ca884978?auto=format&fit=crop&w=1000&q=80",
  syllabusUrl: "",
  whatYouWillLearnText: "Build investor-ready pitch decks\nMaster unit economics & fundraising\nNegotiate term sheets confidently",
  requirementsText: "No prior experience required — ideal for founders & operators",
  isFeatured: true,
  status: "published",
  audienceTargets: ["all"],
  sections: [
    {
      title: "Module 1: Foundations & Strategy",
      lectures: [
        {
          title: "Welcome & Course Overview",
          durationMinutes: 8,
          videoUrl: "",
          summary: "Understand what you will master in this program.",
          isFreePreview: true,
        },
      ],
    },
  ] as SectionForm[],
};

async function uploadMedia(endpoint: string, fieldName: string, file: File, folder: string): Promise<string> {
  const token = typeof window !== "undefined" ? localStorage.getItem("ba_token") : "";
  const fd = new FormData();
  fd.append(fieldName, file);
  fd.append("folder", folder);
  const res = await fetch(`/api/v1/upload/${endpoint}`, {
    method: "POST",
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: fd,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.url) throw new Error(data?.message || "Upload failed");
  return data.url as string;
}

function Inner() {
  const { toast, refreshCounts } = useUI();
  const [courses, setCourses] = useState<CourseRow[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [uploadingKey, setUploadingKey] = useState<string>("");
  const [saving, setSaving] = useState(false);

  const load = () => {
    apiFetch<{ items: CourseRow[] }>("/courses?limit=48")
      .then((d) => setCourses(d.items || []))
      .catch(() => {});
  };
  useEffect(() => {
    load();
  }, []);

  const startEdit = (c: CourseRow) => {
    setEditingId(c._id);
    setForm({
      title: c.title || "",
      subtitle: c.subtitle || "",
      description: c.description || "",
      category: c.category || COURSE_CATEGORIES[0],
      level: c.level || "All Levels",
      priceInr: String(c.priceInr || 1999),
      originalPriceInr: String(c.originalPriceInr || 4999),
      totalDurationHours: String(c.totalDurationHours || 6),
      instructorName: c.instructorName || "PairWork Faculty",
      instructorTitle: c.instructorTitle || "Startup Operator & Advisor",
      thumbnailUrl: c.thumbnailUrl || "",
      syllabusUrl: c.syllabusUrl || "",
      whatYouWillLearnText: (c.whatYouWillLearn || []).join("\n"),
      requirementsText: (c.requirements || []).join("\n"),
      isFeatured: Boolean(c.isFeatured),
      status: c.status || "published",
      audienceTargets: c.audienceTargets?.length ? c.audienceTargets : ["all"],
      sections: c.sections?.length
        ? c.sections.map((s) => ({
            title: s.title,
            lectures: (s.lectures || []).map((l) => ({
              title: l.title,
              durationMinutes: Number(l.durationMinutes || 10),
              videoUrl: l.videoUrl || "",
              summary: l.summary || "",
              isFreePreview: Boolean(l.isFreePreview),
            })),
          }))
        : EMPTY_FORM.sections,
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const resetForm = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
  };

  const handleUpload = async (
    key: string,
    endpoint: "image" | "pdf" | "video",
    field: "image" | "file" | "video",
    file: File,
    folder: string,
    onDone: (url: string) => void
  ) => {
    setUploadingKey(key);
    try {
      const url = await uploadMedia(endpoint, field, file, folder);
      onDone(url);
      toast(`${endpoint.toUpperCase()} uploaded successfully!`, "success");
    } catch (err) {
      toast((err as Error).message || "Upload failed.", "error");
    } finally {
      setUploadingKey("");
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        title: form.title.trim(),
        subtitle: form.subtitle.trim(),
        description: form.description.trim(),
        category: form.category,
        level: form.level,
        priceInr: Number(form.priceInr) || 0,
        originalPriceInr: Number(form.originalPriceInr) || 0,
        totalDurationHours: Number(form.totalDurationHours) || 1,
        instructorName: form.instructorName.trim(),
        instructorTitle: form.instructorTitle.trim(),
        thumbnailUrl: form.thumbnailUrl.trim(),
        syllabusUrl: form.syllabusUrl.trim(),
        whatYouWillLearn: form.whatYouWillLearnText.split("\n").map((s) => s.trim()).filter(Boolean),
        syllabusPoints: form.whatYouWillLearnText.split("\n").map((s) => s.trim()).filter(Boolean),
        requirements: form.requirementsText.split("\n").map((s) => s.trim()).filter(Boolean),
        sections: form.sections
          .filter((s) => s.title.trim())
          .map((s) => ({
            title: s.title.trim(),
            lectures: s.lectures
              .filter((l) => l.title.trim())
              .map((l) => ({
                title: l.title.trim(),
                durationMinutes: Number(l.durationMinutes) || 10,
                videoUrl: l.videoUrl.trim(),
                summary: l.summary.trim(),
                isFreePreview: Boolean(l.isFreePreview),
              })),
          })),
        isFeatured: form.isFeatured,
        status: form.status,
        audienceTargets: form.audienceTargets,
      };

      if (editingId) {
        await apiFetch(`/courses/${editingId}`, { method: "PUT", body: JSON.stringify(payload) });
        toast("Course updated!", "success");
      } else {
        await apiFetch("/courses", { method: "POST", body: JSON.stringify(payload) });
        toast("Course published!", "success");
      }
      resetForm();
      refreshCounts();
      load();
    } catch (err) {
      toast((err as ApiError).message || "Unable to save course.", "error");
    } finally {
      setSaving(false);
    }
  };

  const remove = async (id: string) => {
    if (!confirm("Delete this course permanently?")) return;
    try {
      await apiFetch(`/courses/${id}`, { method: "DELETE" });
      toast("Course deleted.", "success");
      refreshCounts();
      load();
    } catch (err) {
      toast((err as ApiError).message || "Delete failed.", "error");
    }
  };

  const addSection = () => {
    setForm((p) => ({
      ...p,
      sections: [
        ...p.sections,
        {
          title: `Module ${p.sections.length + 1}: New Section`,
          lectures: [{ title: "", durationMinutes: 10, videoUrl: "", summary: "", isFreePreview: false }],
        },
      ],
    }));
  };

  const addLecture = (sIdx: number) => {
    setForm((p) => {
      const next = [...p.sections];
      next[sIdx] = {
        ...next[sIdx],
        lectures: [
          ...next[sIdx].lectures,
          { title: "", durationMinutes: 10, videoUrl: "", summary: "", isFreePreview: false },
        ],
      };
      return { ...p, sections: next };
    });
  };

  const updateLecture = (sIdx: number, lIdx: number, patch: Partial<LectureForm>) => {
    setForm((p) => {
      const next = [...p.sections];
      const lecs = [...next[sIdx].lectures];
      lecs[lIdx] = { ...lecs[lIdx], ...patch };
      next[sIdx] = { ...next[sIdx], lectures: lecs };
      return { ...p, sections: next };
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#0a2e24] dark:text-slate-50">
            {editingId ? "Edit Course Curriculum" : "Udemy-Style Course Builder"}
          </h1>
          <p className="text-xs text-slate-500">
            Upload syllabus PDFs, HD lecture videos (Cloudinary or YouTube/MP4 URLs), free previews &amp; auto-issue certificates.
          </p>
        </div>
        {editingId && (
          <button type="button" onClick={resetForm} className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold hover:bg-slate-50">
            Cancel Edit
          </button>
        )}
      </div>

      <form onSubmit={submit} className="ba-card space-y-5 p-5 text-xs">
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="font-semibold">
            Course Title *
            <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. Fundraising & Pitch Deck Mastery" className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-3 dark:border-slate-700 dark:bg-slate-900" />
          </label>
          <label className="font-semibold">
            Category
            <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 dark:border-slate-700 dark:bg-slate-900">
              {COURSE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </label>
        </div>

        <label className="block font-semibold">
          Subtitle *
          <input required value={form.subtitle} onChange={(e) => setForm({ ...form, subtitle: e.target.value })} placeholder="Short outcome-focused tagline" className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-3 dark:border-slate-700 dark:bg-slate-900" />
        </label>

        <label className="block font-semibold">
          Full Course Description
          <textarea rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Detailed overview, projects, and outcomes..." className="mt-1 w-full rounded-lg border border-slate-200 p-3 dark:border-slate-700 dark:bg-slate-900" />
        </label>

        <div className="grid gap-3 sm:grid-cols-4">
          <label className="font-semibold">
            Price (₹)
            <input type="number" min={0} value={form.priceInr} onChange={(e) => setForm({ ...form, priceInr: e.target.value })} className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-3 dark:border-slate-700 dark:bg-slate-900" />
          </label>
          <label className="font-semibold">
            Original Price (₹)
            <input type="number" min={0} value={form.originalPriceInr} onChange={(e) => setForm({ ...form, originalPriceInr: e.target.value })} className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-3 dark:border-slate-700 dark:bg-slate-900" />
          </label>
          <label className="font-semibold">
            Duration (Hours)
            <input type="number" step="0.5" min={0.5} value={form.totalDurationHours} onChange={(e) => setForm({ ...form, totalDurationHours: e.target.value })} className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-3 dark:border-slate-700 dark:bg-slate-900" />
          </label>
          <label className="font-semibold">
            Level
            <select value={form.level} onChange={(e) => setForm({ ...form, level: e.target.value })} className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 dark:border-slate-700 dark:bg-slate-900">
              {["Beginner", "Intermediate", "Advanced", "All Levels"].map((l) => <option key={l} value={l}>{l}</option>)}
            </select>
          </label>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="font-semibold">
            Instructor Name
            <input value={form.instructorName} onChange={(e) => setForm({ ...form, instructorName: e.target.value })} className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-3 dark:border-slate-700 dark:bg-slate-900" />
          </label>
          <label className="font-semibold">
            Instructor Title
            <input value={form.instructorTitle} onChange={(e) => setForm({ ...form, instructorTitle: e.target.value })} className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-3 dark:border-slate-700 dark:bg-slate-900" />
          </label>
        </div>

        {/* Thumbnail & Syllabus PDF Upload */}
        <div className="grid gap-4 rounded-xl border border-slate-200 bg-[#faf8f4] p-4 sm:grid-cols-2 dark:border-slate-700 dark:bg-slate-900">
          <div className="space-y-1.5">
            <label className="flex items-center gap-1.5 font-bold text-[#0a2e24] dark:text-white">
              <ImageIcon className="h-4 w-4 text-[#1d5744]" /> Course Thumbnail
            </label>
            <input value={form.thumbnailUrl} onChange={(e) => setForm({ ...form, thumbnailUrl: e.target.value })} placeholder="https://..." className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 dark:border-slate-700 dark:bg-slate-950" />
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#c8d4b4] bg-[#eef3e8] px-3 py-1.5 font-semibold text-[#0a2e24]">
              <Upload className="h-3.5 w-3.5" /> {uploadingKey === "thumb" ? "Uploading..." : "Upload Image"}
              <input type="file" accept="image/*" className="hidden" onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleUpload("thumb", "image", "image", f, "courses/thumbs", (url) => setForm((p) => ({ ...p, thumbnailUrl: url })));
              }} />
            </label>
          </div>

          <div className="space-y-1.5">
            <label className="flex items-center gap-1.5 font-bold text-[#0a2e24] dark:text-white">
              <FileText className="h-4 w-4 text-[#1d5744]" /> Syllabus PDF (Optional — auto-generated if empty)
            </label>
            <input value={form.syllabusUrl} onChange={(e) => setForm({ ...form, syllabusUrl: e.target.value })} placeholder="https://...syllabus.pdf" className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 dark:border-slate-700 dark:bg-slate-950" />
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#c8d4b4] bg-[#eef3e8] px-3 py-1.5 font-semibold text-[#0a2e24]">
              <Upload className="h-3.5 w-3.5" /> {uploadingKey === "pdf" ? "Uploading PDF..." : "Upload Syllabus PDF"}
              <input type="file" accept="application/pdf" className="hidden" onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleUpload("pdf", "pdf", "file", f, "courses/syllabus", (url) => setForm((p) => ({ ...p, syllabusUrl: url })));
              }} />
            </label>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="font-semibold">
            What You Will Learn (1 bullet per line)
            <textarea rows={3} value={form.whatYouWillLearnText} onChange={(e) => setForm({ ...form, whatYouWillLearnText: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-200 p-3 dark:border-slate-700 dark:bg-slate-900" />
          </label>
          <label className="font-semibold">
            Requirements (1 bullet per line)
            <textarea rows={3} value={form.requirementsText} onChange={(e) => setForm({ ...form, requirementsText: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-200 p-3 dark:border-slate-700 dark:bg-slate-900" />
          </label>
        </div>

        {/* Udemy-Style Curriculum Builder */}
        <div className="space-y-3 rounded-xl border border-[#c8d4b4] bg-[#eef3e8]/40 p-4 dark:border-slate-700 dark:bg-slate-900/50">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="flex items-center gap-1.5 text-sm font-bold text-[#0a2e24] dark:text-white">
                <Film className="h-4 w-4 text-[#1d5744]" /> Curriculum Sections &amp; Video Lectures
              </h2>
              <p className="text-[11px] text-slate-500">Upload MP4/WebM directly to Cloudinary or paste a video / YouTube link. Toggle Free Preview for sample lessons.</p>
            </div>
            <button type="button" onClick={addSection} className="inline-flex items-center gap-1 rounded-lg bg-[#0a2e24] px-3 py-1.5 text-[11px] font-semibold text-[#dce4c9]">
              <Plus className="h-3.5 w-3.5" /> Add Section
            </button>
          </div>

          {form.sections.map((sec, sIdx) => (
            <div key={sIdx} className="space-y-2.5 rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-700 dark:bg-slate-950">
              <div className="flex items-center gap-2">
                <input
                  value={sec.title}
                  onChange={(e) => {
                    const next = [...form.sections];
                    next[sIdx] = { ...next[sIdx], title: e.target.value };
                    setForm({ ...form, sections: next });
                  }}
                  placeholder={`Module ${sIdx + 1} Title`}
                  className="h-9 flex-1 rounded-lg border border-slate-200 px-3 font-bold text-[#0a2e24] dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
                <button type="button" onClick={() => addLecture(sIdx)} className="inline-flex h-9 items-center gap-1 rounded-lg border border-[#c8d4b4] bg-[#eef3e8] px-2.5 text-[11px] font-semibold text-[#0a2e24]">
                  <Plus className="h-3 w-3" /> Lecture
                </button>
                {form.sections.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setForm((p) => ({ ...p, sections: p.sections.filter((_, i) => i !== sIdx) }))}
                    className="flex h-9 w-9 items-center justify-center rounded-lg border border-red-200 text-red-600 hover:bg-red-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              {sec.lectures.map((lec, lIdx) => {
                const uKey = `v-${sIdx}-${lIdx}`;
                return (
                  <div key={lIdx} className="grid gap-2 rounded-lg border border-slate-100 bg-[#faf8f4] p-2.5 sm:grid-cols-12 dark:border-slate-800 dark:bg-slate-900">
                    <input
                      value={lec.title}
                      onChange={(e) => updateLecture(sIdx, lIdx, { title: e.target.value })}
                      placeholder="Lecture title"
                      className="h-8 rounded border border-slate-200 bg-white px-2.5 sm:col-span-4 dark:border-slate-700 dark:bg-slate-950"
                    />
                    <input
                      type="number"
                      min={1}
                      value={lec.durationMinutes}
                      onChange={(e) => updateLecture(sIdx, lIdx, { durationMinutes: Number(e.target.value) })}
                      placeholder="Min"
                      className="h-8 rounded border border-slate-200 bg-white px-2.5 sm:col-span-1 dark:border-slate-700 dark:bg-slate-950"
                    />
                    <input
                      value={lec.videoUrl}
                      onChange={(e) => updateLecture(sIdx, lIdx, { videoUrl: e.target.value })}
                      placeholder="MP4 / YouTube URL"
                      className="h-8 rounded border border-slate-200 bg-white px-2.5 sm:col-span-4 dark:border-slate-700 dark:bg-slate-950"
                    />
                    <div className="flex items-center justify-end gap-1.5 sm:col-span-3">
                      <label className="inline-flex h-8 cursor-pointer items-center gap-1 rounded border border-[#c8d4b4] bg-[#eef3e8] px-2 text-[10px] font-bold text-[#0a2e24]">
                        <Upload className="h-3 w-3" /> {uploadingKey === uKey ? "..." : "Video"}
                        <input
                          type="file"
                          accept="video/mp4,video/webm,video/quicktime"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) handleUpload(uKey, "video", "video", f, "courses/videos", (url) => updateLecture(sIdx, lIdx, { videoUrl: url }));
                          }}
                        />
                      </label>
                      <label className="inline-flex cursor-pointer items-center gap-1 text-[10px] font-semibold">
                        <input type="checkbox" checked={lec.isFreePreview} onChange={(e) => updateLecture(sIdx, lIdx, { isFreePreview: e.target.checked })} />
                        Preview
                      </label>
                      {sec.lectures.length > 1 && (
                        <button
                          type="button"
                          onClick={() => {
                            const next = [...form.sections];
                            next[sIdx] = { ...next[sIdx], lectures: next[sIdx].lectures.filter((_, i) => i !== lIdx) };
                            setForm({ ...form, sections: next });
                          }}
                          className="text-red-500 hover:text-red-700"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                    <input
                      value={lec.summary}
                      onChange={(e) => updateLecture(sIdx, lIdx, { summary: e.target.value })}
                      placeholder="Short lecture summary / takeaway"
                      className="h-8 rounded border border-slate-200 bg-white px-2.5 sm:col-span-12 dark:border-slate-700 dark:bg-slate-950"
                    />
                  </div>
                );
              })}
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {AUDIENCE_OPTIONS.map((a) => (
              <button
                key={a.id}
                type="button"
                onClick={() =>
                  setForm((p) => ({
                    ...p,
                    audienceTargets:
                      a.id === "none"
                        ? ["none"]
                        : p.audienceTargets.includes(a.id)
                          ? p.audienceTargets.filter((x) => x !== a.id)
                          : [...p.audienceTargets.filter((x) => x !== "none"), a.id],
                  }))
                }
                className={`rounded-full px-3 py-1 text-[11px] font-semibold ${
                  form.audienceTargets.includes(a.id) ? "bg-[#0a2e24] text-[#dce4c9]" : "border border-slate-200"
                }`}
              >
                {a.label}
              </button>
            ))}
            <label className="ml-2 inline-flex items-center gap-1.5 font-semibold">
              <input type="checkbox" checked={form.isFeatured} onChange={(e) => setForm({ ...form, isFeatured: e.target.checked })} />
              Featured
            </label>
          </div>
          <button type="submit" disabled={saving} className="ba-btn-primary rounded-lg px-6 py-2.5 text-xs font-bold disabled:opacity-60">
            {saving ? "Saving..." : editingId ? "Update Course" : "Publish Course"}
          </button>
        </div>
      </form>

      {/* Published Courses Table */}
      <div className="ba-card overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#faf8f4] text-[11px] text-slate-500 dark:bg-slate-900">
            <tr>
              <th className="px-4 py-2.5">Title</th>
              <th className="px-4 py-2.5">Category</th>
              <th className="px-4 py-2.5">Price</th>
              <th className="px-4 py-2.5">Sections</th>
              <th className="px-4 py-2.5">Enrolled</th>
              <th className="px-4 py-2.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {courses.map((c) => (
              <tr key={c._id}>
                <td className="px-4 py-3 font-semibold text-[#0a2e24] dark:text-white">{c.title}</td>
                <td className="px-4 py-3">{c.category}</td>
                <td className="px-4 py-3 font-bold">{formatINR(c.priceInr)}</td>
                <td className="px-4 py-3">{c.sections?.length || 0} modules</td>
                <td className="px-4 py-3">{c.enrolledCount || 0}</td>
                <td className="px-4 py-3">
                  <div className="flex items-center justify-end gap-1.5">
                    <button type="button" onClick={() => startEdit(c)} className="inline-flex items-center gap-1 rounded border border-slate-200 px-2 py-1 text-[11px] font-semibold hover:bg-[#eef3e8]">
                      <Edit3 className="h-3 w-3" /> Edit
                    </button>
                    <a href={`/api/v1/courses/${c.slug}/syllabus.pdf`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 rounded border border-[#c8d4b4] bg-[#eef3e8] px-2 py-1 text-[11px] font-semibold text-[#0a2e24]">
                      <FileText className="h-3 w-3" /> PDF
                    </a>
                    <Link href={`/courses/${c.slug}`} className="inline-flex items-center gap-1 rounded border border-slate-200 px-2 py-1 text-[11px] font-semibold hover:bg-slate-100">
                      <ExternalLink className="h-3 w-3" /> View
                    </Link>
                    <button type="button" onClick={() => remove(c._id)} className="inline-flex items-center rounded border border-red-200 p-1 text-red-600 hover:bg-red-50">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </td>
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
      <PanelShell title="Admin Console" subtitle="Udemy-style courses manager" links={ADMIN_NAV}>
        <Inner />
      </PanelShell>
    </PanelAccessGate>
  );
}
