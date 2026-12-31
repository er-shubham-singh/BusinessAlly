"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Briefcase,
  CalendarDays,
  CheckCircle2,
  ExternalLink,
  FileText,
  Mail,
  Search,
  Send,
  SlidersHorizontal,
  Upload,
  UserCheck,
  Video,
  X,
} from "lucide-react";
import { JobCardCompact, type JobCardItem } from "@/components/jobs/JobCardCompact";
import {
  StructuredCandidateFields,
  makeBlankEducation,
  makeBlankExperience,
  type CertificationEntry,
  type EducationEntry,
  type WorkExpEntry,
} from "@/components/jobs/StructuredCandidateFields";
import { ButtonLoader, PageLoader } from "@/components/ui/Loader";
import { API_BASE, apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { useUI } from "@/lib/ui-context";
import {
  ATTRIBUTE_CHIP_STYLES,
  NOTICE_PERIODS,
  formatShortDate,
  getStageMeta,
} from "@/lib/jobs";

interface MyApp {
  _id: string;
  jobTitle: string;
  company?: string;
  status: string;
  currentRound?: string;
  appliedDate?: string;
  createdAt?: string;
  interviewDate?: string | null;
  interviewTime?: string;
  interviewLink?: string;
}

interface Facets {
  departments: string[];
  jobTypes: string[];
  workModes: string[];
  degrees: string[];
  locations: string[];
}

export function JobsBoard() {
  const { user } = useAuth();
  const { toast } = useUI();

  const [activeTab, setActiveTab] = useState<"jobs" | "applied">("jobs");
  const [jobs, setJobs] = useState<JobCardItem[]>([]);
  const [facets, setFacets] = useState<Facets>({
    departments: [],
    jobTypes: [],
    workModes: [],
    degrees: [],
    locations: [],
  });
  const [loading, setLoading] = useState(true);
  const [myApps, setMyApps] = useState<MyApp[]>([]);
  const [loadingApps, setLoadingApps] = useState(false);

  const [search, setSearch] = useState("");
  const [department, setDepartment] = useState("all");
  const [jobType, setJobType] = useState("all");
  const [workMode, setWorkMode] = useState("all");
  const [degree, setDegree] = useState("all");
  const [location, setLocation] = useState("all");
  const [showFiltersDrawer, setShowFiltersDrawer] = useState(false);

  const [selectedJob, setSelectedJob] = useState<JobCardItem | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [uploadingResume, setUploadingResume] = useState(false);
  const [formState, setFormState] = useState<{
    name: string;
    email: string;
    phone: string;
    experienceType: "fresher" | "experienced";
    totalExperienceYears: string;
    totalExperienceMonths: string;
    workExperiences: WorkExpEntry[];
    educations: EducationEntry[];
    certifications: CertificationEntry[];
    location: string;
    noticePeriod: string;
    currentCtc: string;
    expectedCtc: string;
    skills: string;
    linkedin: string;
    resumeUrl: string;
    resumeFileName: string;
    coverLetter: string;
  }>({
    name: "",
    email: "",
    phone: "",
    experienceType: "fresher",
    totalExperienceYears: "",
    totalExperienceMonths: "",
    workExperiences: [makeBlankExperience()],
    educations: [makeBlankEducation()],
    certifications: [],
    location: "",
    noticePeriod: "Immediate",
    currentCtc: "",
    expectedCtc: "",
    skills: "",
    linkedin: "",
    resumeUrl: "",
    resumeFileName: "",
    coverLetter: "",
  });

  async function loadJobs(overrides: Record<string, string> = {}) {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      const q = overrides.search !== undefined ? overrides.search : search;
      const d = overrides.department !== undefined ? overrides.department : department;
      const jt = overrides.jobType !== undefined ? overrides.jobType : jobType;
      const wm = overrides.workMode !== undefined ? overrides.workMode : workMode;
      const deg = overrides.degree !== undefined ? overrides.degree : degree;
      const loc = overrides.location !== undefined ? overrides.location : location;

      if (q.trim()) params.set("search", q.trim());
      if (d !== "all") params.set("department", d);
      if (jt !== "all") params.set("jobType", jt);
      if (wm !== "all") params.set("workMode", wm);
      if (deg !== "all") params.set("degree", deg);
      if (loc !== "all") params.set("location", loc);

      const res = await apiFetch<{ data: { jobs: JobCardItem[]; facets?: Facets } }>(
        `/jobs${params.toString() ? `?${params}` : ""}`
      );
      setJobs(res.data?.jobs || []);
      if (res.data?.facets) setFacets(res.data.facets);
    } catch {
      toast("Unable to load job openings.", "error");
    } finally {
      setLoading(false);
    }
  }

  async function loadMyApplications() {
    if (!user) return;
    setLoadingApps(true);
    try {
      const res = await apiFetch<{ data: { applications: MyApp[] } }>("/jobs/mine");
      setMyApps(res.data?.applications || []);
    } catch {
      // ignore
    } finally {
      setLoadingApps(false);
    }
  }

  useEffect(() => {
    if (typeof window !== "undefined") {
      const sp = new URLSearchParams(window.location.search);
      if (sp.get("tab") === "applied") setActiveTab("applied");
    }
    loadJobs();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (user) {
      setFormState((prev) => ({
        ...prev,
        name: prev.name || user.name || "",
        phone: prev.phone || user.phone || "",
        location: prev.location || user.city || "",
      }));
      loadMyApplications();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?._id]);

  function clearFilters() {
    setSearch("");
    setDepartment("all");
    setJobType("all");
    setWorkMode("all");
    setDegree("all");
    setLocation("all");
    loadJobs({ search: "", department: "all", jobType: "all", workMode: "all", degree: "all", location: "all" });
  }

  const activeChips = useMemo(() => {
    const list: { key: string; label: string; cls: string; clear: () => void }[] = [];
    if (department !== "all") list.push({ key: "dept", label: department, cls: ATTRIBUTE_CHIP_STYLES.role, clear: () => { setDepartment("all"); loadJobs({ department: "all" }); } });
    if (jobType !== "all") list.push({ key: "jt", label: jobType, cls: ATTRIBUTE_CHIP_STYLES.jobType, clear: () => { setJobType("all"); loadJobs({ jobType: "all" }); } });
    if (workMode !== "all") list.push({ key: "wm", label: workMode, cls: ATTRIBUTE_CHIP_STYLES.workMode, clear: () => { setWorkMode("all"); loadJobs({ workMode: "all" }); } });
    if (degree !== "all") list.push({ key: "deg", label: degree, cls: ATTRIBUTE_CHIP_STYLES.degree, clear: () => { setDegree("all"); loadJobs({ degree: "all" }); } });
    if (location !== "all") list.push({ key: "loc", label: location, cls: ATTRIBUTE_CHIP_STYLES.location, clear: () => { setLocation("all"); loadJobs({ location: "all" }); } });
    if (search.trim()) list.push({ key: "q", label: `"${search.trim()}"`, cls: "bg-[#0a2e24] text-white border-[#0a2e24]", clear: () => { setSearch(""); loadJobs({ search: "" }); } });
    return list;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [department, jobType, workMode, degree, location, search]);

  async function handleResumeFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      toast("Resume file must be 10 MB or smaller.", "error");
      e.target.value = "";
      return;
    }
    setUploadingResume(true);
    try {
      const fd = new FormData();
      fd.append("resume", file);
      const r = await fetch(`${API_BASE}/jobs/upload-resume`, { method: "POST", body: fd });
      const p = await r.json();
      if (!r.ok || !p?.success) throw new Error(p.message || "Unable to upload resume.");
      setFormState((prev) => ({
        ...prev,
        resumeUrl: p.data?.url || "",
        resumeFileName: p.data?.fileName || file.name,
      }));
      toast(`Uploaded "${p.data?.fileName || file.name}"!`, "success");
    } catch (err) {
      toast(err instanceof Error ? err.message : "Resume upload failed.", "error");
    } finally {
      setUploadingResume(false);
      e.target.value = "";
    }
  }

  async function handleApply(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedJob) return;
    if (uploadingResume) {
      toast("Please wait for your resume upload to finish.", "warning");
      return;
    }
    setSubmitting(true);
    try {
      const targetId = selectedJob._id || "general";
      const p = await apiFetch<{ message?: string }>(`/jobs/${targetId}/apply`, {
        method: "POST",
        body: JSON.stringify({
          ...formState,
          jobTitle: selectedJob.title || "General Application",
        }),
      });
      toast(p.message || "Application submitted!", "success", { title: "Application Received" });
      setSelectedJob(null);
      setFormState((prev) => ({ ...prev, resumeUrl: "", resumeFileName: "", coverLetter: "" }));
      if (user) loadMyApplications();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Application failed.", "error");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="min-h-screen overflow-x-clip bg-[#faf8f4] dark:bg-[#081511]">
      <section className="border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-[#0b1914]">
        <div className="mx-auto max-w-[1440px] px-3 py-8 sm:px-5 md:py-12 lg:px-6">
          <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#cfe0c9] bg-[#eef3e8] px-3.5 py-1 text-xs font-bold text-[#0a2e24]">
                <Briefcase size={13} /> Jobs &amp; Careers
              </span>
              <h1 className="mt-3 max-w-2xl text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl dark:text-white">
                Build your career with PairWork &amp; partner businesses
              </h1>
              <p className="mt-2 max-w-xl text-sm text-slate-600 dark:text-slate-300">
                Browse verified full-time roles, internships, and remote opportunities. Track your application rounds and interviews live.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSelectedJob({ _id: "", title: "General Application", company: "PairWork" })}
              className="vuronix-gradient-btn inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-full px-5 text-xs font-semibold text-white"
            >
              Send General Application <Send size={13} />
            </button>
          </div>

          <div className="mt-8 flex flex-wrap gap-2 border-t border-slate-100 pt-5 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setActiveTab("jobs")}
              className={`inline-flex h-9 items-center gap-1.5 rounded-full border px-4 text-xs font-semibold transition ${
                activeTab === "jobs" ? "border-[#0a2e24] bg-[#0a2e24] text-white" : "border-slate-200 bg-slate-50 text-slate-700 hover:border-[#1d5744]"
              }`}
            >
              <Briefcase size={13} /> All Jobs ({jobs.length})
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab("applied");
                if (user) loadMyApplications();
              }}
              className={`inline-flex h-9 items-center gap-1.5 rounded-full border px-4 text-xs font-semibold transition ${
                activeTab === "applied" ? "border-[#0a2e24] bg-[#0a2e24] text-white" : "border-slate-200 bg-slate-50 text-slate-700 hover:border-[#1d5744]"
              }`}
            >
              <UserCheck size={13} /> My Applications {user ? `(${myApps.length})` : ""}
            </button>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-[1440px] px-2.5 py-5 sm:px-5 sm:py-8 lg:px-6">
        {activeTab === "jobs" && (
          <div className="space-y-4">
            <div className="space-y-3">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  loadJobs();
                }}
                className="flex items-center gap-2"
              >
                <div className="flex min-w-0 flex-1 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 shadow-xs focus-within:border-[#1d5744]">
                  <Search size={15} className="shrink-0 text-slate-400" />
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search role, skill, degree, location..."
                    className="h-11 min-w-0 flex-1 bg-transparent text-xs outline-none"
                  />
                </div>
                <button type="submit" className="hidden h-11 shrink-0 rounded-xl bg-[#0a2e24] px-5 text-xs font-semibold text-white hover:opacity-90 sm:inline-flex sm:items-center">
                  Search
                </button>
                <button
                  type="button"
                  onClick={() => setShowFiltersDrawer(true)}
                  aria-label="Open job filters"
                  className="inline-flex h-11 shrink-0 items-center justify-center gap-1 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-[#0a2e24] shadow-xs lg:hidden"
                >
                  <SlidersHorizontal size={15} className="text-[#1d5744]" />
                  <span className="hidden min-[390px]:inline">Filters</span>
                  {activeChips.filter((c) => c.key !== "q").length > 0 && (
                    <span className="rounded-full bg-[#0a2e24] px-1.5 py-0.5 text-[10px] font-bold text-white tabular-nums">
                      {activeChips.filter((c) => c.key !== "q").length}
                    </span>
                  )}
                </button>
                {activeChips.length > 0 && (
                  <button type="button" onClick={clearFilters} className="hidden h-11 shrink-0 rounded-xl border border-rose-200 bg-rose-50 px-3 text-xs font-semibold text-rose-700 lg:inline-flex lg:items-center">
                    Clear
                  </button>
                )}
              </form>

              <div className="hidden gap-2 lg:grid lg:grid-cols-5">
                <select value={department} onChange={(e) => { setDepartment(e.target.value); loadJobs({ department: e.target.value }); }} className="h-9 rounded-lg border border-[#cfe0c9] bg-[#f4f8f1] px-2.5 text-xs font-semibold text-[#0a2e24] outline-none">
                  <option value="all">All Departments</option>
                  {facets.departments.map((d) => <option key={d} value={d}>{d}</option>)}
                </select>
                <select value={jobType} onChange={(e) => { setJobType(e.target.value); loadJobs({ jobType: e.target.value }); }} className="h-9 rounded-lg border border-emerald-200 bg-emerald-50/70 px-2.5 text-xs font-semibold text-emerald-900 outline-none">
                  <option value="all">All Job Types</option>
                  {facets.jobTypes.map((d) => <option key={d} value={d}>{d}</option>)}
                </select>
                <select value={workMode} onChange={(e) => { setWorkMode(e.target.value); loadJobs({ workMode: e.target.value }); }} className="h-9 rounded-lg border border-sky-200 bg-sky-50/70 px-2.5 text-xs font-semibold text-sky-900 outline-none">
                  <option value="all">All Work Modes</option>
                  {facets.workModes.map((d) => <option key={d} value={d}>{d}</option>)}
                </select>
                <select value={degree} onChange={(e) => { setDegree(e.target.value); loadJobs({ degree: e.target.value }); }} className="h-9 rounded-lg border border-violet-200 bg-violet-50/70 px-2.5 text-xs font-semibold text-violet-900 outline-none">
                  <option value="all">All Degrees</option>
                  {facets.degrees.map((d) => <option key={d} value={d}>{d}</option>)}
                </select>
                <select value={location} onChange={(e) => { setLocation(e.target.value); loadJobs({ location: e.target.value }); }} className="h-9 rounded-lg border border-teal-200 bg-teal-50/70 px-2.5 text-xs font-semibold text-teal-900 outline-none">
                  <option value="all">All Locations</option>
                  {facets.locations.map((d) => <option key={d} value={d}>{d}</option>)}
                </select>
              </div>

              {activeChips.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {activeChips.map((c) => (
                    <button key={c.key} type="button" onClick={c.clear} className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${c.cls}`}>
                      {c.label} <X size={10} />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {loading ? (
              <PageLoader title="Loading Openings" subtitle="Fetching live jobs..." fullScreen={false} />
            ) : jobs.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-14 text-center">
                <Briefcase size={28} className="mx-auto text-slate-300" />
                <p className="mt-3 text-sm font-semibold text-slate-900">No matching open positions</p>
                <p className="mt-1 text-xs text-slate-500">Clear filters or send us a general application.</p>
                <button
                  type="button"
                  onClick={() => setSelectedJob({ _id: "", title: "General Application", company: "PairWork" })}
                  className="vuronix-gradient-btn mt-5 inline-flex h-10 items-center rounded-full px-5 text-xs font-semibold text-white"
                >
                  Send General Application
                </button>
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {jobs.map((job) => (
                  <JobCardCompact key={job._id} job={job} onQuickApply={setSelectedJob} />
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === "applied" && (
          <div>
            {!user ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center">
                <UserCheck size={28} className="mx-auto text-[#1d5744]" />
                <h2 className="mt-3 text-base font-bold text-slate-950">Sign in to track your applications</h2>
                <p className="mt-1 text-xs text-slate-500">See live hiring status, next-round updates, and scheduled interview dates in one place.</p>
                <Link href="/login?next=/jobs%3Ftab%3Dapplied" className="vuronix-gradient-btn mt-5 inline-flex h-10 items-center rounded-full px-6 text-xs font-semibold text-white">
                  Log In to Track →
                </Link>
              </div>
            ) : loadingApps ? (
              <PageLoader title="Loading Applications" subtitle="Checking your hiring status..." fullScreen={false} />
            ) : myApps.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
                <Briefcase size={28} className="mx-auto text-slate-300" />
                <p className="mt-3 text-sm font-semibold text-slate-900">You haven&apos;t applied to any jobs yet</p>
                <button type="button" onClick={() => setActiveTab("jobs")} className="vuronix-gradient-btn mt-4 inline-flex h-10 items-center rounded-full px-5 text-xs font-semibold text-white">
                  Browse Open Jobs
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {myApps.map((app) => {
                  const stMeta = getStageMeta(app.status);
                  return (
                    <div key={app._id} className="rounded-2xl border border-slate-200 bg-white p-5">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-base font-bold text-slate-950">{app.jobTitle}</h3>
                            <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${stMeta.chip}`}>
                              <span className={`h-1.5 w-1.5 rounded-full ${stMeta.dot}`} /> {stMeta.label}
                            </span>
                          </div>
                          <p className="mt-0.5 text-xs text-slate-500">
                            {app.company || "PairWork"} · Applied {formatShortDate(app.appliedDate || app.createdAt)}
                            {app.currentRound ? ` · Round: ${app.currentRound}` : ""}
                          </p>
                        </div>

                        {app.interviewDate && (
                          <div className="rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-xs text-indigo-900">
                            <p className="inline-flex items-center gap-1 font-bold">
                              <CalendarDays size={12} /> Interview: {formatShortDate(app.interviewDate)}
                              {app.interviewTime ? ` · ${app.interviewTime}` : ""}
                            </p>
                            {app.interviewLink && (
                              <a href={app.interviewLink} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 font-semibold text-indigo-700 underline">
                                <Video size={11} /> Join Meeting <ExternalLink size={10} />
                              </a>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </section>

      {/* Quick Apply Modal */}
      {selectedJob && (
        <div className="fixed inset-0 z-[150] flex items-end justify-center bg-slate-950/60 p-0 backdrop-blur-sm sm:items-center sm:p-4">
          <div className="relative max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-t-[24px] border border-slate-200 bg-white p-6 shadow-2xl sm:rounded-2xl">
            <button type="button" onClick={() => setSelectedJob(null)} aria-label="Close application form" className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 text-slate-500">
              <X size={15} />
            </button>
            <h2 className="pr-8 text-lg font-bold text-slate-950">Apply for {selectedJob.title}</h2>
            <p className="mt-0.5 text-xs text-slate-500">Share your education, role &amp; experience details — our team tracks every stage inside the Hiring Console.</p>

            <form onSubmit={handleApply} autoComplete="off" className="mt-5 space-y-3.5">
              <div className="rounded-xl border border-emerald-200 bg-[#f4f8f1] p-3">
                <label className="block text-[11px] font-bold text-[#0a2e24]">
                  Email Address * <span className="font-normal text-[#1d5744]">(Required for updates)</span>
                  <div className="mt-1.5 flex items-center gap-2 rounded-lg border border-emerald-200 bg-white px-3 focus-within:border-[#0a2e24]">
                    <Mail size={14} className="shrink-0 text-[#1d5744]" />
                    <input
                      type="email"
                      name="applicant_email"
                      autoComplete="off"
                      required
                      value={formState.email}
                      onChange={(e) => setFormState({ ...formState, email: e.target.value })}
                      placeholder="yourname@example.com"
                      className="h-9 min-w-0 flex-1 bg-transparent text-xs font-medium text-slate-900 outline-none"
                    />
                  </div>
                </label>
                <p className="mt-1.5 text-[10px] text-[#1d5744]">
                  Instant application confirmation &amp; all hiring updates (shortlist, next round, interview schedule, rejection) will be sent to this email.
                </p>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <input required value={formState.name} onChange={(e) => setFormState({ ...formState, name: e.target.value })} placeholder="Full Name *" className="h-10 rounded-lg border border-slate-200 px-3 text-xs outline-none focus:border-[#1d5744]" />
                <input value={formState.phone} onChange={(e) => setFormState({ ...formState, phone: e.target.value })} placeholder="Mobile Number" className="h-10 rounded-lg border border-slate-200 px-3 text-xs outline-none focus:border-[#1d5744]" />
                <input value={formState.location} onChange={(e) => setFormState({ ...formState, location: e.target.value })} placeholder="City / Location" className="h-10 rounded-lg border border-slate-200 px-3 text-xs outline-none focus:border-[#1d5744]" />
                <select value={formState.noticePeriod} onChange={(e) => setFormState({ ...formState, noticePeriod: e.target.value })} className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-xs outline-none focus:border-[#1d5744]">
                  {NOTICE_PERIODS.map((np) => <option key={np} value={np}>Notice: {np}</option>)}
                </select>
                <input value={formState.currentCtc} onChange={(e) => setFormState({ ...formState, currentCtc: e.target.value })} placeholder="Current CTC (₹)" className="h-10 rounded-lg border border-slate-200 px-3 text-xs outline-none focus:border-[#1d5744]" />
                <input value={formState.expectedCtc} onChange={(e) => setFormState({ ...formState, expectedCtc: e.target.value })} placeholder="Expected CTC (₹)" className="h-10 rounded-lg border border-slate-200 px-3 text-xs outline-none focus:border-[#1d5744]" />
              </div>

              <StructuredCandidateFields formState={formState} setFormState={setFormState} />

              <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/80 p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800">
                    <FileText size={13} className="text-[#1d5744]" /> Upload Resume (PDF / DOC / DOCX)
                  </span>
                  <span className="text-[10px] text-slate-400">Max 10 MB</span>
                </div>

                {formState.resumeFileName && formState.resumeUrl ? (
                  <div className="flex items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-900">
                    <span className="flex min-w-0 items-center gap-1.5 font-semibold">
                      <CheckCircle2 size={14} className="shrink-0 text-emerald-600" />
                      <span className="truncate">{formState.resumeFileName}</span>
                    </span>
                    <button type="button" onClick={() => setFormState((prev) => ({ ...prev, resumeUrl: "", resumeFileName: "" }))} className="shrink-0 text-[11px] font-bold text-rose-600 hover:underline">
                      Remove
                    </button>
                  </div>
                ) : (
                  <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-[#1d5744]/40 bg-white px-4 py-3 text-xs font-semibold text-[#0a2e24] transition hover:border-[#0a2e24] hover:bg-[#f4f8f1]">
                    <input type="file" accept=".pdf,.doc,.docx" onChange={handleResumeFileChange} disabled={uploadingResume} className="hidden" />
                    {uploadingResume ? <ButtonLoader label="Uploading resume..." /> : <><Upload size={14} className="text-[#1d5744]" /><span>Click to upload resume file</span></>}
                  </label>
                )}

                <input
                  value={formState.resumeUrl}
                  onChange={(e) => setFormState({ ...formState, resumeUrl: e.target.value, resumeFileName: "" })}
                  placeholder="Or paste Resume / Portfolio URL (Google Drive, GitHub, etc.)"
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs outline-none focus:border-[#1d5744]"
                />
              </div>

              <input value={formState.skills} onChange={(e) => setFormState({ ...formState, skills: e.target.value })} placeholder="Key Skills (comma-separated)" className="h-10 w-full rounded-lg border border-slate-200 px-3 text-xs outline-none focus:border-[#1d5744]" />
              <input value={formState.linkedin} onChange={(e) => setFormState({ ...formState, linkedin: e.target.value })} placeholder="LinkedIn Profile URL" className="h-10 w-full rounded-lg border border-slate-200 px-3 text-xs outline-none focus:border-[#1d5744]" />
              <textarea rows={3} value={formState.coverLetter} onChange={(e) => setFormState({ ...formState, coverLetter: e.target.value })} placeholder="Why are you a great fit for this role?" className="w-full rounded-lg border border-slate-200 p-3 text-xs outline-none focus:border-[#1d5744]" />

              <button type="submit" disabled={submitting || uploadingResume} className="vuronix-gradient-btn h-11 w-full rounded-xl text-sm font-semibold text-white disabled:opacity-60">
                {submitting ? <ButtonLoader label="Submitting..." /> : "Submit Application →"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Mobile Bottom Sheet Filters */}
      {showFiltersDrawer && (
        <div className="fixed inset-0 z-[160] flex items-end justify-center bg-slate-950/50 backdrop-blur-xs lg:hidden" onClick={() => setShowFiltersDrawer(false)}>
          <div className="animate-slide-up flex max-h-[85vh] w-full flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="mx-auto mt-2.5 h-1.5 w-10 rounded-full bg-slate-200" />
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
              <div>
                <h2 className="text-sm font-bold text-slate-950">Filter Jobs</h2>
                <p className="text-[11px] text-slate-500">Narrow openings by role, mode &amp; location</p>
              </div>
              <button type="button" onClick={() => setShowFiltersDrawer(false)} aria-label="Close filters" className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 text-slate-500">
                <X size={15} />
              </button>
            </div>
            <div className="flex-1 space-y-3.5 overflow-y-auto p-5 text-xs">
              {[
                { label: "Department", value: department, set: setDepartment, opts: facets.departments },
                { label: "Job Type", value: jobType, set: setJobType, opts: facets.jobTypes },
                { label: "Work Mode", value: workMode, set: setWorkMode, opts: facets.workModes },
                { label: "Degree / Qualification", value: degree, set: setDegree, opts: facets.degrees },
                { label: "Location", value: location, set: setLocation, opts: facets.locations },
              ].map((f) => (
                <label key={f.label} className="block font-semibold text-slate-700">
                  {f.label}
                  <select value={f.value} onChange={(e) => f.set(e.target.value)} className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs outline-none">
                    <option value="all">All {f.label}s</option>
                    {f.opts.map((d) => <option key={d} value={d}>{d}</option>)}
                  </select>
                </label>
              ))}
            </div>
            <div className="flex items-center gap-2.5 border-t border-slate-100 p-4">
              <button type="button" onClick={() => { clearFilters(); setShowFiltersDrawer(false); }} className="h-11 flex-1 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700">
                Reset
              </button>
              <button type="button" onClick={() => { loadJobs(); setShowFiltersDrawer(false); }} className="vuronix-gradient-btn h-11 flex-1 rounded-xl text-xs font-semibold text-white">
                Apply Filters
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
