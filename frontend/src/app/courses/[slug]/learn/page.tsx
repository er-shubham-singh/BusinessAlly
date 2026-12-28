"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Award, CheckCircle2, Circle, Download, Lock, PanelRightClose, PanelRightOpen, PlayCircle } from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";
import { useUI } from "@/lib/ui-context";
import { BrandLoader } from "@/components/SharedBits";

interface Lecture {
  _id: string;
  title: string;
  durationMinutes: number;
  videoUrl: string;
  summary: string;
  isFreePreview: boolean;
}

interface CourseData {
  _id: string;
  title: string;
  slug: string;
  subtitle: string;
  description: string;
  instructorName: string;
  instructorTitle: string;
  sections: { _id: string; title: string; lectures: Lecture[] }[];
  announcements: { title: string; body: string; authorName: string; createdAt: string }[];
}

interface Enrollment {
  completedLectureIds: string[];
  progressPct: number;
  completedAt?: string;
  certificateId?: string;
  notes: { lectureId: string; content: string; createdAt: string }[];
  questions: { title: string; body: string; authorName: string; createdAt: string }[];
  reviewRating: number;
  reviewComment: string;
}

function getEmbedUrl(url = ""): string | null {
  const yt = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([A-Za-z0-9_-]{6,})/);
  if (yt) return `https://www.youtube.com/embed/${yt[1]}`;
  const vm = url.match(/vimeo\.com\/(\d+)/);
  if (vm) return `https://player.vimeo.com/video/${vm[1]}`;
  return null;
}

export default function CourseLearnPlayerPage() {
  const { slug } = useParams<{ slug: string }>();
  const { toast } = useUI();

  const [course, setCourse] = useState<CourseData | null>(null);
  const [enrollment, setEnrollment] = useState<Enrollment | null>(null);
  const [activeLecture, setActiveLecture] = useState<Lecture | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [activeTab, setActiveTab] = useState("Overview");
  const [searchTerm, setSearchTerm] = useState("");
  const [noteText, setNoteText] = useState("");
  const [qaTitle, setQaTitle] = useState("");
  const [qaBody, setQaBody] = useState("");
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<{ course: CourseData; enrollment: Enrollment | null }>(`/courses/${slug}`)
      .then((d) => {
        setCourse(d.course);
        setEnrollment(d.enrollment);
        const first = d.course.sections?.[0]?.lectures?.[0] || null;
        setActiveLecture(first);
      })
      .finally(() => setLoading(false));
  }, [slug]);

  const allLectures = useMemo(
    () => (course?.sections || []).flatMap((s) => s.lectures || []),
    [course]
  );

  const toggleComplete = async (lec: Lecture) => {
    if (!course) return;
    const isDone = enrollment?.completedLectureIds?.includes(lec._id);
    try {
      const res = await apiFetch<{ enrollment: Enrollment }>(`/courses/${course._id}/progress`, {
        method: "POST",
        body: JSON.stringify({ lectureId: lec._id, completed: !isDone }),
      });
      setEnrollment(res.enrollment);
    } catch (err) {
      toast((err as ApiError).message || "Please enroll to save progress.", "error");
    }
  };

  const addNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!course || !noteText.trim()) return;
    try {
      const res = await apiFetch<{ notes: Enrollment["notes"] }>(`/courses/${course._id}/notes`, {
        method: "POST",
        body: JSON.stringify({ lectureId: activeLecture?._id || "", content: noteText }),
      });
      setEnrollment((prev) => (prev ? { ...prev, notes: res.notes } : prev));
      setNoteText("");
      toast("Note saved.", "success");
    } catch (err) {
      toast((err as ApiError).message, "error");
    }
  };

  const addQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!course || !qaTitle.trim() || !qaBody.trim()) return;
    try {
      const res = await apiFetch<{ questions: Enrollment["questions"] }>(`/courses/${course._id}/questions`, {
        method: "POST",
        body: JSON.stringify({ lectureId: activeLecture?._id || "", title: qaTitle, body: qaBody }),
      });
      setEnrollment((prev) => (prev ? { ...prev, questions: res.questions } : prev));
      setQaTitle(""); setQaBody("");
      toast("Question posted!", "success");
    } catch (err) {
      toast((err as ApiError).message, "error");
    }
  };

  const submitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!course) return;
    try {
      const res = await apiFetch<{ enrollment: Enrollment }>(`/courses/${course._id}/review`, {
        method: "POST",
        body: JSON.stringify({ rating: reviewRating, comment: reviewComment }),
      });
      setEnrollment(res.enrollment);
      toast("Thank you for your review!", "success");
    } catch (err) {
      toast((err as ApiError).message, "error");
    }
  };

  if (loading) return <BrandLoader label="Loading Course Player..." />;
  if (!course) return <div className="py-20 text-center text-sm">Course not found.</div>;

  const progress = enrollment?.progressPct || 0;
  const tabs = ["Search", "Overview", "Q&A", "Notes", "Announcements", "Reviews", "Learning tools"];

  const downloadCertificate = async () => {
    try {
      const token = typeof window !== "undefined" ? localStorage.getItem("ba_token") : "";
      const res = await fetch(`/api/v1/courses/${course.slug}/certificate.pdf`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d?.message || "Complete 100% of lectures to unlock your certificate.");
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${course.slug}-certificate.pdf`;
      a.click();
      URL.revokeObjectURL(url);
      toast("Certificate downloaded!", "success");
    } catch (err) {
      toast((err as Error).message || "Certificate unavailable.", "error");
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-white dark:bg-slate-950">
      {/* Slim #0a2e24 Udemy-style Top Bar */}
      <header className="sticky top-0 z-30 flex h-13 items-center justify-between gap-3 bg-[#0a2e24] px-4 text-white">
        <div className="flex min-w-0 items-center gap-3">
          <Link href={`/courses/${course.slug}`} className="text-xs font-semibold text-[#dce4c9] hover:text-white flex items-center gap-1 shrink-0">
            <ArrowLeft className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">PairWork</span>
          </Link>
          <span className="h-4 w-px bg-white/20" />
          <p className="truncate text-xs font-semibold sm:text-sm">{course.title}</p>
        </div>

        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          {progress >= 100 && (
            <button
              type="button"
              onClick={downloadCertificate}
              className="inline-flex items-center gap-1 rounded-full bg-[#dce4c9] px-3 py-1 text-[11px] font-bold text-[#0a2e24] hover:bg-white"
            >
              <Award className="h-3.5 w-3.5" /> Certificate
            </button>
          )}
          <a
            href={`/api/v1/courses/${course.slug}/syllabus.pdf`}
            className="hidden items-center gap-1 rounded border border-white/25 px-2 py-1 text-[11px] text-[#dce4c9] hover:bg-white/10 md:inline-flex"
          >
            <Download className="h-3 w-3" /> Syllabus
          </a>
          {/* Progress ring */}
          <div className="flex items-center gap-2 text-xs">
            <svg className="h-6 w-6 -rotate-90" viewBox="0 0 24 24">
              <circle cx="12" cy="12" r="9" fill="none" stroke="rgba(220,228,201,0.3)" strokeWidth="3" />
              <circle
                cx="12"
                cy="12"
                r="9"
                fill="none"
                stroke="#dce4c9"
                strokeWidth="3"
                strokeDasharray={`${(progress / 100) * 56.5} 56.5`}
              />
            </svg>
            <span className="hidden text-[#dce4c9] sm:inline">{progress}% complete</span>
          </div>
          <button
            type="button"
            onClick={() => setSidebarOpen((v) => !v)}
            className="inline-flex items-center gap-1 rounded border border-white/25 px-2 py-1 text-xs hover:bg-white/10"
          >
            {sidebarOpen ? <PanelRightClose className="h-3.5 w-3.5" /> : <PanelRightOpen className="h-3.5 w-3.5" />}
            <span className="hidden sm:inline">Content</span>
          </button>
        </div>
      </header>

      <div className="flex flex-1 flex-col lg:flex-row">
        {/* Main Theater & Tabs */}
        <div className="min-w-0 flex-1">
          <div className="aspect-video w-full bg-slate-950">
            {activeLecture?.videoUrl ? (
              getEmbedUrl(activeLecture.videoUrl) ? (
                <iframe
                  key={activeLecture._id}
                  src={getEmbedUrl(activeLecture.videoUrl)!}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  className="h-full w-full"
                />
              ) : (
                <video
                  key={activeLecture._id}
                  src={activeLecture.videoUrl}
                  controls
                  className="h-full w-full"
                />
              )
            ) : (
              <div className="flex h-full flex-col items-center justify-center p-6 text-center text-slate-300">
                <Lock className="h-10 w-10 text-amber-400" />
                <p className="mt-3 text-sm font-semibold">This lecture is locked — Enroll to unlock full HD videos &amp; certificate</p>
                <Link href={`/courses/${course.slug}`} className="ba-btn-primary mt-4 rounded-lg px-5 py-2 text-xs font-semibold">
                  Enroll &amp; Unlock Course
                </Link>
              </div>
            )}
          </div>

          {progress >= 100 && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-emerald-200 bg-[#eef3e8] px-5 py-3 text-xs text-[#0a2e24]">
              <div className="flex items-center gap-2">
                <Award className="h-5 w-5 text-[#1d5744]" />
                <div>
                  <p className="font-bold">Congratulations! Course Completed (100%)</p>
                  <p className="text-[11px] opacity-80">Your verified PairWork Certificate of Completion is ready to download.</p>
                </div>
              </div>
              <button type="button" onClick={downloadCertificate} className="ba-btn-primary inline-flex items-center gap-1.5 rounded-lg px-4 py-2 font-bold">
                <Download className="h-3.5 w-3.5" /> Download Certificate PDF
              </button>
            </div>
          )}

          {/* 7 Learning Tabs */}
          <div className="border-b border-slate-200 px-4 dark:border-slate-800">
            <div className="flex gap-5 overflow-x-auto">
              {tabs.map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setActiveTab(tab)}
                  className={`shrink-0 border-b-2 py-3 text-xs font-semibold transition ${
                    activeTab === tab
                      ? "border-[#0a2e24] text-[#0a2e24] dark:border-emerald-400 dark:text-emerald-400"
                      : "border-transparent text-slate-500 hover:text-slate-800"
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
          </div>

          <div className="max-w-3xl p-5 text-xs">
            {activeTab === "Search" && (
              <div className="space-y-3">
                <input value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} placeholder="Search lecture titles..." className="h-10 w-full rounded-lg border border-slate-200 px-3 dark:border-slate-700 dark:bg-slate-900" />
                {allLectures.filter((l) => l.title.toLowerCase().includes(searchTerm.toLowerCase())).map((l) => (
                  <button key={l._id} type="button" onClick={() => setActiveLecture(l)} className="block w-full rounded-lg border border-slate-200 p-3 text-left hover:bg-[#eef3e8] dark:border-slate-800">
                    <p className="font-bold">{l.title}</p>
                    <p className="text-slate-500">{l.summary}</p>
                  </button>
                ))}
              </div>
            )}

            {activeTab === "Overview" && (
              <div className="space-y-3">
                <h2 className="text-base font-bold text-[#0a2e24] dark:text-slate-50">{activeLecture?.title}</h2>
                <p className="leading-relaxed text-slate-600 dark:text-slate-300">{activeLecture?.summary || course.subtitle}</p>
                <p className="pt-2 text-slate-500">Instructor: <strong className="text-[#0a2e24] dark:text-slate-200">{course.instructorName}</strong> — {course.instructorTitle}</p>
                <p className="leading-relaxed text-slate-600 dark:text-slate-300">{course.description}</p>
              </div>
            )}

            {activeTab === "Notes" && (
              <div className="space-y-4">
                <form onSubmit={addNote} className="space-y-2">
                  <textarea rows={3} value={noteText} onChange={(e) => setNoteText(e.target.value)} placeholder="Capture a key takeaway from this lecture..." className="w-full rounded-lg border border-slate-200 p-3 dark:border-slate-700 dark:bg-slate-900" />
                  <button type="submit" className="ba-btn-primary rounded-lg px-4 py-2 font-semibold">Save Note</button>
                </form>
                <div className="space-y-2">
                  {(enrollment?.notes || []).map((n, i) => (
                    <div key={i} className="rounded-lg border border-slate-200 bg-[#faf8f4] p-3 dark:border-slate-800 dark:bg-slate-900">{n.content}</div>
                  ))}
                </div>
              </div>
            )}

            {activeTab === "Q&A" && (
              <div className="space-y-4">
                <form onSubmit={addQuestion} className="space-y-2">
                  <input value={qaTitle} onChange={(e) => setQaTitle(e.target.value)} placeholder="Question title..." className="h-9 w-full rounded-lg border border-slate-200 px-3 dark:border-slate-700 dark:bg-slate-900" />
                  <textarea rows={2} value={qaBody} onChange={(e) => setQaBody(e.target.value)} placeholder="Ask the instructor or peers..." className="w-full rounded-lg border border-slate-200 p-3 dark:border-slate-700 dark:bg-slate-900" />
                  <button type="submit" className="ba-btn-primary rounded-lg px-4 py-2 font-semibold">Post Question</button>
                </form>
                {(enrollment?.questions || []).map((qItem, i) => (
                  <div key={i} className="rounded-lg border border-slate-200 p-3 dark:border-slate-800">
                    <p className="font-bold">{qItem.title}</p>
                    <p className="mt-1 text-slate-600 dark:text-slate-300">{qItem.body}</p>
                  </div>
                ))}
              </div>
            )}

            {activeTab === "Announcements" && (
              <div className="space-y-3">
                {(course.announcements || []).map((a, i) => (
                  <div key={i} className="rounded-lg border border-slate-200 bg-[#eef3e8]/60 p-4 dark:border-slate-800 dark:bg-slate-900">
                    <p className="font-bold text-[#0a2e24] dark:text-slate-50">{a.title}</p>
                    <p className="mt-1 text-slate-700 dark:text-slate-300">{a.body}</p>
                    <p className="mt-2 text-[10px] text-slate-500">By {a.authorName}</p>
                  </div>
                ))}
              </div>
            )}

            {activeTab === "Reviews" && (
              <form onSubmit={submitReview} className="space-y-3">
                <select value={reviewRating} onChange={(e) => setReviewRating(Number(e.target.value))} className="h-9 rounded-lg border border-slate-200 px-3 dark:border-slate-700 dark:bg-slate-900">
                  {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} Stars</option>)}
                </select>
                <textarea rows={3} value={reviewComment} onChange={(e) => setReviewComment(e.target.value)} placeholder="Share how this course helped your business..." className="w-full rounded-lg border border-slate-200 p-3 dark:border-slate-700 dark:bg-slate-900" />
                <button type="submit" className="ba-btn-primary rounded-lg px-4 py-2 font-semibold">Submit Review</button>
              </form>
            )}

            {activeTab === "Learning tools" && (
              <div className="space-y-3">
                <a href={`/api/v1/courses/${course.slug}/syllabus.pdf`} className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-4 py-2 font-semibold hover:bg-[#eef3e8] dark:border-slate-700">
                  Download Syllabus PDF
                </a>
                <p className="text-slate-500">Set weekly reminders and pair lessons with a 1:1 consultant review on PairWork.</p>
              </div>
            )}
          </div>
        </div>

        {/* Collapsible Right Course Content Sidebar */}
        {sidebarOpen && (
          <aside className="w-full shrink-0 border-l border-slate-200 bg-[#faf8f4] lg:w-80 dark:border-slate-800 dark:bg-slate-900">
            <div className="border-b border-slate-200 px-4 py-3 text-xs font-bold text-[#0a2e24] dark:border-slate-800 dark:text-slate-100">
              Course content
            </div>
            <div className="max-h-[calc(100vh-3.25rem)] overflow-y-auto">
              {course.sections?.map((sec, sIdx) => (
                <div key={sec._id}>
                  <div className="bg-slate-100 px-4 py-2.5 text-[11px] font-bold text-slate-800 dark:bg-slate-800 dark:text-slate-200">
                    Module {sIdx + 1}: {sec.title}
                  </div>
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {sec.lectures?.map((lec) => {
                      const done = enrollment?.completedLectureIds?.includes(lec._id);
                      const isActive = activeLecture?._id === lec._id;
                      return (
                        <div
                          key={lec._id}
                          onClick={() => setActiveLecture(lec)}
                          className={`flex cursor-pointer items-start gap-2.5 px-4 py-3 text-xs transition ${
                            isActive ? "bg-[#eef3e8] dark:bg-emerald-950/50" : "hover:bg-white dark:hover:bg-slate-800/70"
                          }`}
                        >
                          <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); toggleComplete(lec); }}
                            className="mt-0.5 shrink-0"
                          >
                            {done ? (
                              <CheckCircle2 className="h-4 w-4 text-[#1d5744] dark:text-emerald-400" />
                            ) : (
                              <Circle className="h-4 w-4 text-slate-400" />
                            )}
                          </button>
                          <div className="min-w-0 flex-1">
                            <p className="flex items-center gap-1 font-medium text-slate-800 dark:text-slate-100">
                              <span className="truncate">{lec.title}</span>
                              {!enrollment && !lec.isFreePreview && <Lock className="h-3 w-3 shrink-0 text-amber-600" />}
                            </p>
                            <p className="mt-0.5 text-[10px] text-slate-500">
                              {lec.durationMinutes} min{lec.isFreePreview && !enrollment ? " · Free Preview" : ""}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}
