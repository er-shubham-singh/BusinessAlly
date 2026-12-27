"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, CheckCircle2, Download, PlayCircle, Star, Clock, Users } from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";
import { formatINR } from "@/lib/format";
import { useAuth } from "@/lib/auth-context";
import { useUI } from "@/lib/ui-context";
import { BrandLoader } from "@/components/SharedBits";

interface CourseDetail {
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
  thumbnailUrl: string;
  rating: number;
  enrolledCount: number;
  totalDurationHours: number;
  whatYouWillLearn: string[];
  sections: { _id: string; title: string; lectures: { _id: string; title: string; durationMinutes: number; isFreePreview: boolean }[] }[];
}

export default function CourseDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const { toast } = useUI();
  const [course, setCourse] = useState<CourseDetail | null>(null);
  const [isEnrolled, setIsEnrolled] = useState(false);
  const [coupon, setCoupon] = useState("");
  const [loading, setLoading] = useState(true);
  const [enrolling, setEnrolling] = useState(false);

  useEffect(() => {
    apiFetch<{ course: CourseDetail; isEnrolled: boolean }>(`/courses/${slug}`)
      .then((d) => {
        setCourse(d.course);
        setIsEnrolled(d.isEnrolled);
      })
      .finally(() => setLoading(false));
  }, [slug]);

  const enroll = async () => {
    if (!course) return;
    if (!user) {
      router.push("/auth/login");
      return;
    }
    setEnrolling(true);
    try {
      await apiFetch(`/courses/${course._id}/enroll`, {
        method: "POST",
        body: JSON.stringify({ couponCode: coupon }),
      });
      toast("Enrolled successfully! Opening learning player...", "success");
      router.push(`/courses/${course.slug}/learn`);
    } catch (err) {
      toast((err as ApiError).message || "Enrollment failed.", "error");
    } finally {
      setEnrolling(false);
    }
  };

  if (loading) return <BrandLoader />;
  if (!course) return <div className="py-20 text-center text-sm">Course not found.</div>;

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6">
      <Link href="/courses" className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1d5744] hover:underline">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to Courses
      </Link>

      <div className="mt-4 grid gap-6 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          <div className="ba-card overflow-hidden">
            <div className="aspect-[16/9] w-full overflow-hidden rounded-none">
              <img src={course.thumbnailUrl} alt={course.title} className="h-full w-full rounded-none object-cover" />
            </div>
            <div className="p-6">
              <span className="rounded bg-[#eef3e8] px-2.5 py-0.5 text-[11px] font-semibold text-[#0a2e24]">
                {course.category} · {course.level}
              </span>
              <h1 className="mt-3 text-2xl font-bold text-[#0a2e24] dark:text-slate-50">{course.title}</h1>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">{course.subtitle}</p>
              <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-slate-500">
                <span className="inline-flex items-center gap-1 font-semibold text-amber-600"><Star className="h-3.5 w-3.5 fill-amber-500" /> {course.rating}</span>
                <span className="inline-flex items-center gap-1"><Users className="h-3.5 w-3.5" /> {course.enrolledCount} learners</span>
                <span className="inline-flex items-center gap-1"><Clock className="h-3.5 w-3.5" /> {course.totalDurationHours} hrs</span>
              </div>
              <p className="mt-4 text-xs font-semibold text-[#0a2e24] dark:text-slate-200">
                Instructor: {course.instructorName} <span className="font-normal text-slate-500">— {course.instructorTitle}</span>
              </p>
            </div>
          </div>

          <div className="ba-card p-6">
            <h2 className="text-sm font-bold text-[#0a2e24] dark:text-slate-50">What You&apos;ll Learn</h2>
            <ul className="mt-3 grid gap-2 sm:grid-cols-2">
              {course.whatYouWillLearn?.map((pt) => (
                <li key={pt} className="flex items-start gap-2 text-xs text-slate-700 dark:text-slate-300">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#1d5744]" /> {pt}
                </li>
              ))}
            </ul>
          </div>

          <div className="ba-card p-6">
            <h2 className="text-sm font-bold text-[#0a2e24] dark:text-slate-50">Course Curriculum</h2>
            <div className="mt-3 space-y-3">
              {course.sections?.map((sec, idx) => (
                <div key={sec._id} className="rounded-lg border border-slate-200 dark:border-slate-800">
                  <div className="bg-[#faf8f4] px-4 py-2.5 text-xs font-bold text-[#0a2e24] dark:bg-slate-900 dark:text-slate-100">
                    Module {idx + 1}: {sec.title}
                  </div>
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {sec.lectures?.map((lec) => (
                      <div key={lec._id} className="flex items-center justify-between px-4 py-2.5 text-xs">
                        <span className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
                          <PlayCircle className="h-3.5 w-3.5 text-[#1d5744]" /> {lec.title}
                          {lec.isFreePreview && (
                            <span className="rounded bg-[#eef3e8] px-1.5 py-0.5 text-[10px] font-semibold text-[#0a2e24]">Preview</span>
                          )}
                        </span>
                        <span className="text-slate-500">{lec.durationMinutes}m</span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Enroll Sidebar */}
        <div className="ba-card h-fit p-5">
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold text-[#0a2e24] dark:text-slate-50">{formatINR(course.priceInr)}</span>
            <span className="text-sm text-slate-400 line-through">{formatINR(course.originalPriceInr)}</span>
          </div>
          <p className="mt-1 text-[11px] text-slate-500">Full lifetime access · HD Video Lectures</p>

          <a
            href={`/api/v1/courses/${course.slug}/syllabus.pdf`}
            className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg border border-[#0a2e24]/30 bg-white py-2.5 text-xs font-semibold text-[#0a2e24] hover:bg-[#eef3e8] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          >
            <Download className="h-4 w-4" /> Download Free Syllabus PDF
          </a>

          {isEnrolled ? (
            <Link
              href={`/courses/${course.slug}/learn`}
              className="ba-btn-primary mt-3 flex w-full items-center justify-center gap-2 rounded-lg py-2.5 text-xs font-semibold"
            >
              <PlayCircle className="h-4 w-4" /> Continue Learning
            </Link>
          ) : (
            <div className="mt-3 space-y-2.5">
              <input
                value={coupon}
                onChange={(e) => setCoupon(e.target.value)}
                placeholder="Coupon code (try ALLY100)"
                className="h-9 w-full rounded-lg border border-slate-200 px-3 text-xs uppercase dark:border-slate-700 dark:bg-slate-900"
              />
              <button
                type="button"
                disabled={enrolling}
                onClick={enroll}
                className="ba-btn-primary w-full rounded-lg py-2.5 text-xs font-semibold"
              >
                {enrolling ? "Enrolling..." : "Enroll Now"}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
