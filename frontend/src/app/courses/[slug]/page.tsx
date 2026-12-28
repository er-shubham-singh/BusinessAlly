"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  Award,
  BookOpen,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Download,
  Lock,
  MessageCircle,
  PlayCircle,
  Sparkles,
  Star,
  Tag,
  Wallet,
  X,
} from "lucide-react";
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
  sections: {
    _id: string;
    title: string;
    lectures: { _id: string; title: string; durationMinutes: number; isFreePreview: boolean; videoUrl?: string }[];
  }[];
}

interface RazorpayResponse {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

interface RazorpayInstance {
  open: () => void;
  on?: (event: string, cb: (resp: { error?: { description?: string } }) => void) => void;
}

function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof window === "undefined") return resolve(false);
    if (window.Razorpay) return resolve(true);
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

function getEmbedUrl(url = ""): string | null {
  const yt = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([A-Za-z0-9_-]{6,})/);
  if (yt) return `https://www.youtube.com/embed/${yt[1]}?autoplay=1`;
  const vm = url.match(/vimeo\.com\/(\d+)/);
  if (vm) return `https://player.vimeo.com/video/${vm[1]}?autoplay=1`;
  return null;
}

function splitHeadline(title: string): [string, string] {
  const words = title.trim().split(/\s+/);
  if (words.length <= 3) return [title, ""];
  const cut = Math.ceil(words.length * 0.55);
  return [words.slice(0, cut).join(" "), words.slice(cut).join(" ")];
}

export default function CourseDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const { toast } = useUI();

  const [course, setCourse] = useState<CourseDetail | null>(null);
  const [isEnrolled, setIsEnrolled] = useState(false);
  const [coupon, setCoupon] = useState("");
  const [showCoupon, setShowCoupon] = useState(false);
  const [openModule, setOpenModule] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [enrolling, setEnrolling] = useState(false);
  const [tipDismissed, setTipDismissed] = useState(false);
  const [previewLecture, setPreviewLecture] = useState<{ title: string; videoUrl: string } | null>(null);

  useEffect(() => {
    apiFetch<{ course: CourseDetail; isEnrolled: boolean }>(`/courses/${slug}`)
      .then((d) => {
        setCourse(d.course);
        setIsEnrolled(d.isEnrolled);
      })
      .finally(() => setLoading(false));
  }, [slug]);

  const totalLectures = useMemo(() => {
    if (!course?.sections) return 0;
    return course.sections.reduce((sum, s) => sum + (s.lectures?.length || 0), 0);
  }, [course]);

  const finalizeEnroll = async (payment?: RazorpayResponse) => {
    if (!course) return;
    await apiFetch(`/courses/${course._id}/enroll`, {
      method: "POST",
      body: JSON.stringify({
        couponCode: coupon.trim().toUpperCase(),
        razorpayOrderId: payment?.razorpay_order_id || "",
        razorpayPaymentId: payment?.razorpay_payment_id || "",
        razorpaySignature: payment?.razorpay_signature || "",
      }),
    });
    toast("Enrolled successfully! Opening learning player...", "success");
    router.push(`/courses/${course.slug}/learn`);
  };

  const enroll = async () => {
    if (!course) return;
    if (!user) {
      router.push(`/login?next=${encodeURIComponent(`/courses/${course.slug}`)}`);
      return;
    }
    setEnrolling(true);
    try {
      const orderRes = await apiFetch<{
        alreadyEnrolled?: boolean;
        free?: boolean;
        keyId?: string;
        orderId?: string;
        amountPaise?: number;
        currency?: string;
      }>(`/courses/${course._id}/create-order`, {
        method: "POST",
        body: JSON.stringify({ couponCode: coupon.trim().toUpperCase() }),
      });

      if (orderRes.alreadyEnrolled) {
        router.push(`/courses/${course.slug}/learn`);
        return;
      }
      if (orderRes.free) {
        await finalizeEnroll();
        setEnrolling(false);
        return;
      }
      if (!orderRes.keyId || !orderRes.orderId) {
        toast("Razorpay payment gateway is not configured.", "error");
        setEnrolling(false);
        return;
      }

      const loaded = await loadRazorpayScript();
      if (!loaded || !window.Razorpay) {
        toast("Unable to load Razorpay Checkout.", "error");
        setEnrolling(false);
        return;
      }

      const RzpCtor = window.Razorpay as unknown as new (opts: Record<string, unknown>) => RazorpayInstance;
      const rzp = new RzpCtor({
        key: orderRes.keyId,
        amount: orderRes.amountPaise,
        currency: orderRes.currency || "INR",
        name: "PairWork Academy",
        description: `Course Enrollment: ${course.title}`,
        order_id: orderRes.orderId,
        prefill: { name: user.name || "", email: user.email || "", contact: user.phone || "" },
        theme: { color: "#0a2e24" },
        handler: async (resp: RazorpayResponse) => {
          try {
            await finalizeEnroll(resp);
          } catch (err) {
            toast((err as ApiError).message || "Enrollment verification failed.", "error");
          } finally {
            setEnrolling(false);
          }
        },
        modal: { ondismiss: () => setEnrolling(false) },
      });
      rzp.on?.("payment.failed", (resp: { error?: { description?: string } }) => {
        toast(resp?.error?.description || "Payment failed.", "error");
        setEnrolling(false);
      });
      rzp.open();
    } catch (err) {
      toast((err as ApiError).message || "Enrollment failed.", "error");
      setEnrolling(false);
    }
  };

  if (loading) return <BrandLoader label="Loading program details..." />;
  if (!course) return <div className="py-20 text-center text-sm text-slate-600">Course not found.</div>;

  const [headlineLead, headlineAccent] = splitHeadline(course.title);
  const discountPct =
    course.originalPriceInr > course.priceInr
      ? Math.round(((course.originalPriceInr - course.priceInr) / course.originalPriceInr) * 100)
      : 0;
  const ratingVal = Number(course.rating || 4.8).toFixed(1);
  const fullStars = Math.round(Number(course.rating || 4.8));

  const heroBullets = [
    course.subtitle || "Master practical frameworks taught by experienced business leaders and operators.",
    course.whatYouWillLearn?.[0]
      ? `${course.whatYouWillLearn[0]}${course.whatYouWillLearn[1] ? ` — plus ${course.whatYouWillLearn[1].toLowerCase()}` : ""}`
      : `Lifetime access to ${totalLectures || 12}+ HD lessons, case studies, and downloadable PDF syllabus.`,
  ];

  return (
    <div className="min-h-screen overflow-x-hidden bg-[#faf8f4] dark:bg-[#081410]">
      {/* Clean Breadcrumb Bar */}
      <div className="border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-[#0b1914]">
        <div className="mx-auto flex max-w-7xl items-center gap-2 overflow-x-auto px-4 py-2.5 text-xs text-slate-500 sm:px-6 lg:px-8">
          <Link href="/" className="shrink-0 hover:text-[#0a2e24] dark:hover:text-[#dce4c9]">
            Home
          </Link>
          <ChevronRight size={13} className="shrink-0 text-slate-400" />
          <Link href="/courses" className="shrink-0 hover:text-[#0a2e24] dark:hover:text-[#dce4c9]">
            {course.category} Courses
          </Link>
          <ChevronRight size={13} className="shrink-0 text-slate-400" />
          <span className="truncate font-semibold text-slate-900 dark:text-slate-100">
            {course.title}
          </span>
        </div>
      </div>

      {/* Full-Bleed Dark Forest Pine Hero Banner */}
      <section className="relative overflow-hidden bg-[#061f18] text-white">
        {/* Background Thumbnail blended behind dark gradient */}
        {course.thumbnailUrl && (
          <img
            src={course.thumbnailUrl}
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-28 mix-blend-luminosity"
          />
        )}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#061f18] via-[#0a2e24]/92 to-[#061f18]/78"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 h-96 w-96 rounded-full bg-[#4fa068]/20 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-24 bottom-0 h-72 w-72 rounded-full bg-[#dce4c9]/10 blur-3xl"
        />

        <div className="relative mx-auto grid max-w-7xl items-center gap-8 px-4 py-12 sm:px-6 md:py-16 lg:grid-cols-[1.25fr_390px] lg:gap-12 lg:px-8">
          {/* Left Hero Identity */}
          <div className="min-w-0">
            {/* Brand Crest + Accolade Badges (hidden on mobile) */}
            <div className="hidden flex-wrap items-center gap-3 sm:flex">
              <div className="inline-flex items-center gap-2 rounded-xl bg-white px-3.5 py-2 text-[#0a2e24] shadow-md">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#0a2e24] text-xs font-extrabold text-[#dce4c9]">
                  PW
                </span>
                <div className="leading-tight">
                  <p className="text-[11px] font-extrabold tracking-tight">PairWork</p>
                  <p className="text-[9px] font-semibold uppercase tracking-wider text-[#1d5744]">
                    Executive Academy
                  </p>
                </div>
              </div>

              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#dce4c9]/35 bg-white/[0.06] px-3 py-1.5 text-[11px] font-semibold text-[#dce4c9] backdrop-blur-xs">
                <Award size={13} className="text-[#dce4c9]" /> Verified Program
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#dce4c9]/35 bg-white/[0.06] px-3 py-1.5 text-[11px] font-semibold text-[#dce4c9] backdrop-blur-xs">
                <Sparkles size={13} className="text-amber-300" /> Certificate Included
              </span>
            </div>

            {/* Category Pill (hidden on mobile) */}
            <div className="mt-6 hidden sm:block">
              <span className="inline-flex items-center rounded-full border border-white/20 bg-white/10 px-3.5 py-1 text-xs font-semibold text-white backdrop-blur-xs">
                {course.category} · {course.level} Track
              </span>
            </div>

            {/* Two-Tone Hero Headline */}
            <h1 className="max-w-2xl text-3xl font-bold leading-[1.15] tracking-tight text-white sm:mt-4 sm:text-4xl lg:text-[42px]">
              {headlineLead}
              {headlineAccent && (
                <>
                  {" "}
                  <span className="text-[#9ee0b5]">{headlineAccent}</span>
                </>
              )}
            </h1>

            {/* Value-Prop Checkmark Bullets */}
            <ul className="mt-5 max-w-xl space-y-3">
              {heroBullets.map((line, i) => (
                <li key={i} className="flex items-start gap-2.5 text-sm leading-6 text-slate-200">
                  <CheckCircle2 size={17} className="mt-1 shrink-0 text-[#9ee0b5]" />
                  <span>{line}</span>
                </li>
              ))}
            </ul>

            {/* Social Proof Strip */}
            <div className="mt-7 flex flex-wrap items-center gap-4 text-xs text-slate-200">
              <div className="flex items-center gap-2.5">
                <div className="flex -space-x-2">
                  {["AK", "RS", "PM"].map((ini, idx) => (
                    <span
                      key={ini}
                      className={`flex h-7 w-7 items-center justify-center rounded-full text-[10px] font-bold text-[#0a2e24] ring-2 ring-[#0a2e24] ${
                        idx === 0 ? "bg-[#dce4c9]" : idx === 1 ? "bg-[#9ee0b5]" : "bg-amber-200"
                      }`}
                    >
                      {ini}
                    </span>
                  ))}
                </div>
                <span>
                  Join <strong className="text-white">{Number(course.enrolledCount || 0).toLocaleString("en-IN")}+</strong> learners
                </span>
              </div>

              <span className="hidden h-4 w-px bg-white/25 sm:inline-block" />

              <div className="flex items-center gap-1.5">
                <div className="flex items-center gap-0.5">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <Star
                      key={n}
                      size={14}
                      className={n <= fullStars ? "fill-amber-400 text-amber-400" : "text-white/30"}
                    />
                  ))}
                </div>
                <strong className="text-white">{ratingVal}/5</strong>
                <span className="text-slate-300">rating</span>
              </div>
            </div>
          </div>

          {/* Right Floating White Action Card */}
          <div className="rounded-3xl border border-slate-200/80 bg-white p-6 text-slate-900 shadow-[0_24px_64px_-16px_rgba(0,0,0,0.45)] sm:p-7 dark:border-white/15 dark:bg-[#0e1f19] dark:text-slate-100">
            <h2 className="text-xl font-bold tracking-tight text-slate-950 dark:text-white">
              Secure your spot now!
            </h2>

            <div className="mt-5 space-y-4">
              <div className="flex items-center gap-3.5">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#eef1e8] text-[#0a2e24] dark:bg-white/10 dark:text-[#dce4c9]">
                  <Clock size={18} />
                </span>
                <div>
                  <p className="text-[11px] font-medium text-slate-500">Duration</p>
                  <p className="text-sm font-bold text-slate-950 dark:text-white">
                    {course.totalDurationHours} Hours
                    {totalLectures > 0 ? ` · ${totalLectures} Lectures` : ""}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3.5">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#eef1e8] text-[#0a2e24] dark:bg-white/10 dark:text-[#dce4c9]">
                  <Wallet size={18} />
                </span>
                <div>
                  <p className="text-[11px] font-medium text-slate-500">Program Fee</p>
                  <div className="flex flex-wrap items-baseline gap-2">
                    <span className="text-sm font-extrabold text-slate-950 dark:text-white">
                      {formatINR(course.priceInr)}
                    </span>
                    {course.originalPriceInr > course.priceInr && (
                      <span className="text-xs text-slate-400 line-through">
                        {formatINR(course.originalPriceInr)}
                      </span>
                    )}
                    {discountPct > 0 && (
                      <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-[#124034]">
                        {discountPct}% OFF
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-3.5">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#eef1e8] text-[#0a2e24] dark:bg-white/10 dark:text-[#dce4c9]">
                  <Calendar size={18} />
                </span>
                <div>
                  <p className="text-[11px] font-medium text-slate-500">Level &amp; Access</p>
                  <p className="text-sm font-bold text-slate-950 dark:text-white">
                    {course.level} · Full Lifetime Access
                  </p>
                </div>
              </div>
            </div>

            {!isEnrolled && (
              <div className="mt-5">
                {showCoupon ? (
                  <div className="flex gap-2">
                    <input
                      value={coupon}
                      onChange={(e) => setCoupon(e.target.value)}
                      placeholder="Coupon code (try ALLY100)"
                      className="h-9 min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold uppercase outline-none focus:border-[#1d5744]"
                    />
                    <button
                      type="button"
                      onClick={() => setCoupon("ALLY100")}
                      className="h-9 shrink-0 rounded-xl border border-[#c8d4b4] bg-[#eef1e8] px-2.5 text-[10px] font-bold text-[#0a2e24]"
                    >
                      ALLY100
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setShowCoupon(true)}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1d5744] hover:underline dark:text-[#dce4c9]"
                  >
                    <Tag size={12} /> Have a coupon code?
                  </button>
                )}
              </div>
            )}

            {/* Side-by-side CTAs matching reference */}
            <div className="mt-5 grid grid-cols-2 gap-2.5">
              {isEnrolled ? (
                <Link
                  href={`/courses/${course.slug}/learn`}
                  className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 text-xs font-bold text-slate-900 transition hover:border-[#0a2e24] hover:bg-slate-50 dark:border-slate-700 dark:bg-transparent dark:text-white"
                >
                  <PlayCircle size={15} /> Go to Course
                </Link>
              ) : (
                <button
                  type="button"
                  disabled={enrolling}
                  onClick={enroll}
                  className="inline-flex h-11 items-center justify-center rounded-xl border border-slate-300 bg-white px-3 text-xs font-bold text-slate-950 transition hover:border-[#0a2e24] hover:bg-[#eef1e8]/60 disabled:opacity-60 dark:border-slate-700 dark:bg-transparent dark:text-white"
                >
                  {enrolling ? "Enrolling..." : "Apply Now"}
                </button>
              )}

              <a
                href={`/api/v1/courses/${course.slug}/syllabus.pdf`}
                className="vuronix-gradient-btn inline-flex h-11 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-bold text-white transition hover:-translate-y-0.5"
              >
                <Download size={14} /> Syllabus
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* Main Content Section */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 md:py-16 lg:px-8">
        <div className="max-w-4xl">
          <h2 className="text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl md:text-[34px] dark:text-white">
            From Core Strategy to Execution:{" "}
            <span className="text-[#1d5744] dark:text-[#9ee0b5]">
              The Complete Playbook, Not Just Theory
            </span>
          </h2>
          {course.description && (
            <p className="mt-4 whitespace-pre-line text-sm leading-7 text-slate-600 sm:text-base dark:text-slate-300">
              {course.description}
            </p>
          )}
        </div>

        <div className="mt-10 grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div className="min-w-0 space-y-6">
            {/* What You'll Learn */}
            {course.whatYouWillLearn?.length > 0 && (
              <div className="ba-card p-4 shadow-xs sm:p-7">
                <h3 className="flex items-center gap-2 text-base font-bold text-[#0a2e24] dark:text-slate-50">
                  <Sparkles size={17} className="text-[#1d5744]" /> What You&apos;ll Learn
                </h3>
                <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                  {course.whatYouWillLearn.map((pt) => (
                    <li
                      key={pt}
                      className="flex items-start gap-2.5 rounded-xl border border-slate-100 bg-[#faf8f4] p-3 text-xs leading-5 text-slate-700 dark:border-slate-800 dark:bg-white/[0.03] dark:text-slate-200"
                    >
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#1d5744] dark:text-[#9ee0b5]" />
                      <span>{pt}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Expandable Course Curriculum Accordion */}
            <div className="ba-card min-w-0 overflow-hidden shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-3.5 sm:px-6 sm:py-4 dark:border-slate-800">
                <h3 className="flex items-center gap-2 text-base font-bold text-[#0a2e24] dark:text-slate-50">
                  <BookOpen size={17} className="shrink-0 text-[#1d5744]" /> Course Curriculum
                </h3>
                <span className="shrink-0 rounded-full bg-[#eef1e8] px-3 py-1 text-[11px] font-semibold text-[#0a2e24]">
                  {course.sections?.length || 0} Modules · {totalLectures} Lessons
                </span>
              </div>

              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {course.sections?.map((sec, idx) => {
                  const isOpen = openModule === idx;
                  return (
                    <div key={sec._id} className="min-w-0">
                      <button
                        type="button"
                        onClick={() => setOpenModule(isOpen ? -1 : idx)}
                        className="flex w-full items-center justify-between gap-3 bg-white px-4 py-3.5 text-left transition hover:bg-[#faf8f4] sm:px-6 sm:py-4 dark:bg-transparent dark:hover:bg-white/[0.03]"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="text-[11px] font-bold uppercase tracking-wider text-[#1d5744] dark:text-[#9ee0b5]">
                            Module {idx + 1}
                          </p>
                          <p className="mt-0.5 break-words text-sm font-bold text-slate-950 dark:text-white">
                            {sec.title}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-3 text-xs text-slate-500">
                          <span className="hidden sm:inline">{sec.lectures?.length || 0} lectures</span>
                          <ChevronDown
                            size={16}
                            className={`transition-transform ${isOpen ? "rotate-180 text-[#0a2e24]" : ""}`}
                          />
                        </div>
                      </button>

                      {isOpen && (
                        <div className="divide-y divide-slate-100 border-t border-slate-100 bg-[#faf8f4]/70 dark:divide-slate-800 dark:border-slate-800 dark:bg-black/20">
                          {sec.lectures?.map((lec) => {
                            const canWatch = isEnrolled || lec.isFreePreview;
                            return (
                              <div
                                key={lec._id}
                                className="flex flex-col gap-1.5 px-4 py-3 text-xs sm:flex-row sm:items-center sm:justify-between sm:gap-3 sm:px-6"
                              >
                                <div className="flex min-w-0 items-start gap-2.5 text-slate-700 sm:items-center dark:text-slate-200">
                                  {canWatch ? (
                                    <PlayCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#1d5744] sm:mt-0 dark:text-[#9ee0b5]" />
                                  ) : (
                                    <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600 sm:mt-0" />
                                  )}
                                  <span className="min-w-0 break-words font-medium sm:truncate">{lec.title}</span>
                                </div>
                                <div className="flex shrink-0 items-center justify-between gap-2 pl-6 sm:justify-end sm:pl-0">
                                  {lec.isFreePreview && lec.videoUrl ? (
                                    <button
                                      type="button"
                                      onClick={() => setPreviewLecture({ title: lec.title, videoUrl: lec.videoUrl || "" })}
                                      className="shrink-0 rounded-full bg-[#e9eee0] px-2.5 py-0.5 text-[10px] font-bold text-[#0a2e24] hover:bg-[#dce4c9]"
                                    >
                                      ▶ Free Preview
                                    </button>
                                  ) : !isEnrolled ? (
                                    <span className="shrink-0 rounded-full bg-amber-50 px-2.5 py-0.5 text-[10px] font-semibold text-amber-800">
                                      Locked
                                    </span>
                                  ) : null}
                                  <span className="shrink-0 text-[11px] font-medium text-slate-500 tabular-nums">{lec.durationMinutes}m</span>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right Instructor & Quick Guidance Column */}
          <aside className="min-w-0 space-y-5">
            <div className="ba-card p-6 shadow-xs">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#1d5744] dark:text-[#9ee0b5]">
                Program Instructor
              </p>
              <div className="mt-4 flex items-center gap-3.5">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#0a2e24] text-base font-bold text-[#dce4c9]">
                  {course.instructorName?.charAt(0)?.toUpperCase() || "B"}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-slate-950 dark:text-white">
                    {course.instructorName}
                  </p>
                  <p className="text-xs text-slate-500">{course.instructorTitle}</p>
                </div>
              </div>
              <p className="mt-4 text-xs leading-6 text-slate-600 dark:text-slate-300">
                Learn directly from real-world operators and advisors guiding businesses across India.
              </p>
            </div>

            <div className="overflow-hidden rounded-2xl border border-[#0a2e24] bg-[#0a2e24] p-6 text-white shadow-md">
              <p className="text-xs font-semibold text-[#dce4c9]">Need Career or Business Advice?</p>
              <h3 className="mt-1.5 text-lg font-bold">Talk to a PairWork Advisor</h3>
              <p className="mt-2 text-xs leading-5 text-slate-300">
                Unsure if this course fits your stage? Book a 1:1 session with a vetted specialist or download the full syllabus PDF.
              </p>
              <div className="mt-5 flex flex-col gap-2">
                <Link
                  href="/consultancy"
                  className="inline-flex h-10 items-center justify-center rounded-xl bg-white px-4 text-xs font-bold text-[#0a2e24] hover:bg-[#dce4c9]"
                >
                  Explore Advisors
                </Link>
                <a
                  href={`/api/v1/courses/${course.slug}/syllabus.pdf`}
                  className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-white/25 px-4 text-xs font-semibold text-white hover:bg-white/10"
                >
                  <Download size={14} /> Download Free Syllabus
                </a>
              </div>
            </div>
          </aside>
        </div>
      </section>

      {/* Subtle Floating Help Callout (matching reference corner widget) */}
      <div className="fixed bottom-5 right-5 z-40 flex items-end gap-2.5">
        {!tipDismissed && (
          <div className="relative hidden max-w-[230px] rounded-2xl border border-slate-200 bg-white p-3.5 text-xs text-slate-700 shadow-xl sm:block dark:border-slate-700 dark:bg-[#0e1f19] dark:text-slate-200">
            <button
              type="button"
              aria-label="Dismiss tip"
              onClick={() => setTipDismissed(true)}
              className="absolute -right-2 -top-2 flex h-5 w-5 items-center justify-center rounded-full bg-[#0a2e24] text-[10px] font-bold text-white shadow"
            >
              ×
            </button>
            <p className="font-bold text-slate-950 dark:text-white">Want the full program roadmap?</p>
            <p className="mt-0.5 text-[11px] leading-4 text-slate-500">
              Grab the free PDF syllabus or speak with an advisor.
            </p>
          </div>
        )}
        <Link
          href="/contact"
          aria-label="Contact advisor"
          className="vuronix-gradient-btn flex h-12 w-12 items-center justify-center rounded-full text-white shadow-xl transition hover:scale-105"
        >
          <MessageCircle size={20} />
        </Link>
      </div>
      {/* Free Preview Video Modal */}
      {previewLecture && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-3xl overflow-hidden rounded-2xl bg-slate-950 shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 px-4 py-3 text-white">
              <p className="truncate text-sm font-bold">Free Preview: {previewLecture.title}</p>
              <button type="button" onClick={() => setPreviewLecture(null)} className="rounded-lg p-1 hover:bg-white/10">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="aspect-video w-full bg-black">
              {getEmbedUrl(previewLecture.videoUrl) ? (
                <iframe src={getEmbedUrl(previewLecture.videoUrl)!} allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen className="h-full w-full" />
              ) : (
                <video src={previewLecture.videoUrl} controls autoPlay className="h-full w-full" />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
