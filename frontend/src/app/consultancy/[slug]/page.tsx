"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  Award,
  BadgeCheck,
  Briefcase,
  CheckCircle2,
  Clock,
  ExternalLink,
  Globe,
  GraduationCap,
  Link2,
  Lock,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  ShieldCheck,
  Star,
  Tag,
  Video,
} from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";
import { formatDateIN, formatINR, getInitials } from "@/lib/format";
import { useAuth } from "@/lib/auth-context";
import { useUI } from "@/lib/ui-context";
import { ButtonLoader, PageLoader } from "@/components/ui/Loader";
import { MeetingJoinControl } from "@/components/MeetingJoinControl";
import { UpcomingMeetingPopup } from "@/components/UpcomingMeetingPopup";
import { BookingChatModal } from "@/components/BookingChatPanel";

interface Slot {
  _id: string;
  date: string;
  startTime: string;
  endTime: string;
  allowedPlatform: "google_meet" | "zoom" | "both";
  isBooked: boolean;
}

interface ActiveBooking {
  _id: string;
  scheduledStart: string;
  scheduledEnd?: string;
  platform: string;
  amountInr: number;
  hours?: number;
  agenda?: string;
  status: string;
  canJoin: boolean;
  meetingUrl: string;
  calendarUrl?: string;
  meetingProviderNote?: string;
  meetingStatus?: string;
  unreadCount?: number;
}

interface ConsultantDetail {
  _id: string;
  name: string;
  slug: string;
  headline: string;
  expertiseField: string;
  skills: string[];
  experienceYears: number;
  education: string;
  certifications: { title: string; issuer: string; year: string; credentialUrl: string }[];
  bio: string;
  hourlyFeeInr: number;
  minHours?: number;
  responseTime: string;
  consultationModes?: string[];
  languages?: string[];
  rating: number;
  reviewsCount: number;
  sessionsCompleted: number;
  city: string;
  email: string;
  phone: string;
  whatsapp: string;
  linkedinUrl: string;
  websiteUrl?: string;
  portfolioUrl?: string;
  avatarUrl?: string;
  isContactUnlocked: boolean;
  isOwner?: boolean;
  hasOpenSlots: boolean;
  timeSlots: Slot[];
}

interface RazorpayResponse {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
  }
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

export default function ConsultantDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const { toast, unreadConsultancyByBooking } = useUI();

  const [consultant, setConsultant] = useState<ConsultantDetail | null>(null);
  const [booking, setBooking] = useState<ActiveBooking | null>(null);
  const [pastBookingCount, setPastBookingCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [chatOpen, setChatOpen] = useState(false);

  const [selectedSlotId, setSelectedSlotId] = useState("");
  const [platform, setPlatform] = useState<"google_meet" | "zoom">("google_meet");
  const [hours, setHours] = useState(1);
  const [agenda, setAgenda] = useState("");
  const [couponInput, setCouponInput] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState("");
  const [discountInr, setDiscountInr] = useState(0);
  const [checkingCoupon, setCheckingCoupon] = useState(false);
  const [paying, setPaying] = useState(false);
  const [showRebookForm, setShowRebookForm] = useState(false);

  const loadData = useCallback(() => {
    apiFetch<{
      consultant: ConsultantDetail;
      activeBooking?: ActiveBooking | null;
      pastBookingCount?: number;
    }>(`/consultants/${slug}`)
      .then((d) => {
        setConsultant(d.consultant);
        setBooking(d.activeBooking || null);
        setPastBookingCount(Number(d.pastBookingCount || 0));
        if (d.consultant?.minHours && d.consultant.minHours > 1) {
          setHours(d.consultant.minHours);
        }
      })
      .catch(() => setConsultant(null))
      .finally(() => setLoading(false));
  }, [slug]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const baseTotal = (consultant?.hourlyFeeInr || 0) * hours;
  const finalTotal = Math.max(0, baseTotal - discountInr);

  const applyCoupon = async () => {
    if (!consultant) return;
    if (!user) {
      router.push(`/login?next=${encodeURIComponent(`/consultancy/${slug}`)}`);
      return;
    }
    const code = couponInput.toUpperCase().trim();
    if (!code) {
      setAppliedCoupon("");
      setDiscountInr(0);
      return;
    }
    setCheckingCoupon(true);
    try {
      const res = await apiFetch<{ coupon: { code: string }; discountInr: number }>("/credits/validate-coupon", {
        method: "POST",
        body: JSON.stringify({ code, amountInr: baseTotal, appliesTo: "consultancy_booking" }),
      });
      setAppliedCoupon(res.coupon.code);
      setDiscountInr(res.discountInr);
      toast(`Coupon ${res.coupon.code} applied!`, "success");
    } catch (err) {
      setAppliedCoupon("");
      setDiscountInr(0);
      toast((err as ApiError).message || "Invalid coupon code.", "error");
    } finally {
      setCheckingCoupon(false);
    }
  };

  const handleUnlockPay = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!consultant) return;
    if (!user) {
      toast("Please log in to book and unlock this consultant.", "info");
      router.push(`/login?next=${encodeURIComponent(`/consultancy/${slug}`)}`);
      return;
    }
    if (!selectedSlotId) {
      toast("Please choose an available time slot.", "error");
      return;
    }

    setPaying(true);
    try {
      const orderRes = await apiFetch<{
        freeUnlock?: boolean;
        booking?: ActiveBooking;
        message?: string;
        keyId?: string;
        orderId?: string;
        amountPaise?: number;
        currency?: string;
        slotId?: string;
        platform?: "google_meet" | "zoom";
        agenda?: string;
        hours?: number;
        couponCode?: string;
        consultantName?: string;
        prefill?: { name: string; email: string; contact: string };
      }>(`/consultants/${consultant._id}/order`, {
        method: "POST",
        body: JSON.stringify({
          slotId: selectedSlotId,
          platform,
          hours,
          agenda: agenda.trim(),
          couponCode: appliedCoupon || couponInput.trim().toUpperCase(),
        }),
      });

      if (orderRes.freeUnlock) {
        setBooking(orderRes.booking || null);
        setShowRebookForm(false);
        setSelectedSlotId("");
        setAppliedCoupon("");
        setDiscountInr(0);
        setCouponInput("");
        toast(orderRes.message || "Contact details unlocked!", "success", { title: "Booked!" });
        loadData();
        setPaying(false);
        return;
      }

      const loaded = await loadRazorpayScript();
      if (!loaded || !window.Razorpay || !orderRes.keyId || !orderRes.orderId) {
        throw new Error("Could not load Razorpay checkout. Please check your internet connection.");
      }

      const rzp = new window.Razorpay({
        key: orderRes.keyId,
        amount: orderRes.amountPaise,
        currency: orderRes.currency || "INR",
        name: "PairWork Consultancy",
        description: `${orderRes.hours} hr session with ${orderRes.consultantName || consultant.name}`,
        order_id: orderRes.orderId,
        prefill: orderRes.prefill,
        theme: { color: "#0a2e24" },
        handler: async (resp: RazorpayResponse) => {
          try {
            const vRes = await apiFetch<{ booking: ActiveBooking; message: string }>(
              `/consultants/${consultant._id}/verify-payment`,
              {
                method: "POST",
                body: JSON.stringify({
                  slotId: orderRes.slotId,
                  platform: orderRes.platform,
                  hours: orderRes.hours,
                  agenda: orderRes.agenda,
                  couponCode: orderRes.couponCode || "",
                  razorpay_order_id: resp.razorpay_order_id,
                  razorpay_payment_id: resp.razorpay_payment_id,
                  razorpay_signature: resp.razorpay_signature,
                }),
              }
            );
            setBooking(vRes.booking);
            setShowRebookForm(false);
            setSelectedSlotId("");
            setAppliedCoupon("");
            setDiscountInr(0);
            setCouponInput("");
            toast(vRes.message || "Payment confirmed!", "success", { title: "Booking Confirmed" });
            loadData();
          } catch (vErr) {
            toast((vErr as ApiError).message || "Payment verification failed.", "error");
          } finally {
            setPaying(false);
          }
        },
        modal: {
          ondismiss: () => setPaying(false),
        },
      });
      rzp.open();
    } catch (err) {
      toast((err as ApiError).message || "Checkout failed.", "error");
      setPaying(false);
    }
  };

  if (loading) {
    return (
      <PageLoader
        title="Loading Consultant Profile"
        subtitle="Checking access, open slots & hourly fee..."
        fullScreen
      />
    );
  }

  if (!consultant) {
    return (
      <main className="mx-auto max-w-4xl px-5 py-16 text-center">
        <h1 className="text-xl font-bold text-[#0a2e24] dark:text-white">Consultant not found</h1>
        <Link href="/consultancy" className="mt-4 inline-block text-sm font-semibold text-[#1d5744] hover:underline">
          Browse available consultants →
        </Link>
      </main>
    );
  }

  const unlocked = Boolean(consultant.isContactUnlocked);
  const openSlots = (consultant.timeSlots || []).filter((s) => !s.isBooked);
  const selectedSlot = openSlots.find((s) => s._id === selectedSlotId) || null;
  const platformLocked =
    selectedSlot && selectedSlot.allowedPlatform && selectedSlot.allowedPlatform !== "both"
      ? selectedSlot.allowedPlatform
      : "";
  const waHref = consultant.whatsapp
    ? `https://wa.me/${String(consultant.whatsapp).replace(/\D/g, "")}`
    : "";
  const minH = Math.max(1, consultant.minHours || 1);

  return (
    <main className="min-h-screen bg-[#faf8f4] dark:bg-[#081511]">
      <section className="mx-auto max-w-6xl px-5 py-8 md:px-8">
        <Link
          href="/consultancy"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-[#0a2e24] dark:text-slate-300"
        >
          <ArrowLeft size={14} /> Back to All Consultants
        </Link>

        <div className="mt-6 grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
          {/* Left: Rich Profile & Credentials (exact investorBuddy layout) */}
          <div className="space-y-6">
            <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-[#0e1f19]">
              <div className="h-1.5 w-full bg-gradient-to-r from-[#0a2e24] via-[#1d5744] to-[#4fa068]" />
              <div className="p-6 sm:p-8">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-[#0a2e24] text-xl font-bold text-[#dce4c9] shadow-md">
                      {consultant.avatarUrl ? (
                        <img src={consultant.avatarUrl} alt={consultant.name} className="h-full w-full object-cover" />
                      ) : (
                        getInitials(consultant.name)
                      )}
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h1 className="text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
                          {consultant.name}
                        </h1>
                        <span className="inline-flex items-center gap-1 rounded-full border border-[#c8d4b4] bg-[#eef1e8] px-2.5 py-0.5 text-[11px] font-bold text-[#0a2e24] dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-[#9ee0b5]">
                          <BadgeCheck size={13} /> Verified Expert
                        </span>
                      </div>
                      <p className="mt-1 text-sm font-semibold text-[#1d5744] dark:text-[#9ee0b5]">
                        {consultant.expertiseField}
                      </p>
                      <div className="mt-1 flex items-center gap-2 text-xs text-slate-500">
                        <span className="inline-flex items-center gap-1 font-semibold text-amber-600">
                          <Star size={12} className="fill-amber-500 text-amber-500" />
                          {consultant.rating} ({consultant.reviewsCount})
                        </span>
                        <span>· {consultant.sessionsCompleted} sessions completed</span>
                      </div>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-slate-200 bg-[#faf8f4] px-4 py-2.5 text-right dark:border-slate-700 dark:bg-slate-900">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Hourly Fee</p>
                    <p className="text-2xl font-extrabold text-[#0a2e24] tabular-nums dark:text-white">
                      {formatINR(consultant.hourlyFeeInr)}
                    </p>
                  </div>
                </div>

                <p className="mt-5 text-base font-medium text-slate-800 dark:text-slate-100">
                  {consultant.headline}
                </p>

                <div className="mt-5 flex flex-wrap gap-2.5 text-xs text-slate-700 dark:text-slate-200">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#faf8f4] px-3 py-1.5 font-semibold dark:bg-slate-900">
                    <Briefcase size={13} className="text-[#1d5744]" /> {consultant.experienceYears}+ Years Experience
                  </span>
                  {consultant.city && (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#faf8f4] px-3 py-1.5 font-semibold dark:bg-slate-900">
                      <MapPin size={13} className="text-[#1d5744]" /> {consultant.city}
                    </span>
                  )}
                  {consultant.languages && consultant.languages.length > 0 && (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#faf8f4] px-3 py-1.5 font-semibold dark:bg-slate-900">
                      <Globe size={13} className="text-[#1d5744]" /> {consultant.languages.join(", ")}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#eef1e8] px-3 py-1.5 font-semibold text-[#0a2e24] dark:bg-emerald-950/60 dark:text-[#9ee0b5]">
                    <Clock size={13} /> Replies {consultant.responseTime.toLowerCase()}
                  </span>
                </div>

                {(consultant.websiteUrl || consultant.portfolioUrl) && (
                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    {consultant.websiteUrl && (
                      <a
                        href={/^https?:\/\//i.test(consultant.websiteUrl) ? consultant.websiteUrl : `https://${consultant.websiteUrl}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#c8d4b4] bg-[#eef1e8] px-3.5 text-xs font-semibold text-[#0a2e24] transition hover:bg-[#dce4c9] dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-[#dce4c9]"
                      >
                        <Globe size={13} /> Website <ExternalLink size={12} />
                      </a>
                    )}
                    {consultant.portfolioUrl && (
                      <a
                        href={/^https?:\/\//i.test(consultant.portfolioUrl) ? consultant.portfolioUrl : `https://${consultant.portfolioUrl}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex h-9 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 text-xs font-semibold text-[#0a2e24] transition hover:border-[#1d5744] hover:bg-[#faf8f4] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                      >
                        <Link2 size={13} /> Portfolio <ExternalLink size={12} />
                      </a>
                    )}
                  </div>
                )}

                {consultant.consultationModes && consultant.consultationModes.length > 0 && (
                  <div className="mt-4 flex flex-wrap items-center gap-2 text-[11px]">
                    <span className="font-bold uppercase tracking-wider text-slate-400">Modes:</span>
                    {consultant.consultationModes.map((mode) => (
                      <span
                        key={mode}
                        className="rounded-full border border-[#c8d4b4] bg-[#eef1e8] px-2.5 py-0.5 font-semibold text-[#0a2e24] dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-[#dce4c9]"
                      >
                        {mode}
                      </span>
                    ))}
                  </div>
                )}

                {consultant.bio && (
                  <div className="mt-6 border-t border-slate-100 pt-5 dark:border-slate-800">
                    <h2 className="text-sm font-bold text-[#0a2e24] dark:text-white">About &amp; Experience</h2>
                    <p className="mt-2 whitespace-pre-line text-sm leading-7 text-slate-600 dark:text-slate-300">
                      {consultant.bio}
                    </p>
                  </div>
                )}

                {consultant.skills?.length > 0 && (
                  <div className="mt-5 border-t border-slate-100 pt-5 dark:border-slate-800">
                    <h2 className="text-sm font-bold text-[#0a2e24] dark:text-white">Areas of Expertise</h2>
                    <div className="mt-2.5 flex flex-wrap gap-2">
                      {consultant.skills.map((skill) => (
                        <span
                          key={skill}
                          className="rounded-full border border-[#c8d4b4] bg-[#eef1e8] px-3 py-1 text-xs font-semibold text-[#0a2e24] dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-[#dce4c9]"
                        >
                          {skill}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {consultant.education && (
                  <div className="mt-5 border-t border-slate-100 pt-5 dark:border-slate-800">
                    <h2 className="flex items-center gap-1.5 text-sm font-bold text-[#0a2e24] dark:text-white">
                      <GraduationCap size={16} className="text-[#1d5744]" /> Education
                    </h2>
                    <div className="mt-2.5 rounded-2xl border border-slate-200 bg-[#faf8f4] p-4 text-sm font-semibold text-slate-800 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200">
                      {consultant.education}
                    </div>
                  </div>
                )}

                {consultant.certifications?.length > 0 && (
                  <div className="mt-5 border-t border-slate-100 pt-5 dark:border-slate-800">
                    <h2 className="flex items-center gap-1.5 text-sm font-bold text-[#0a2e24] dark:text-white">
                      <Award size={16} className="text-[#1d5744]" /> Certifications &amp; Licenses
                    </h2>
                    <div className="mt-3 grid gap-3 sm:grid-cols-2">
                      {consultant.certifications.map((cert, idx) => (
                        <div
                          key={`${cert.title}-${idx}`}
                          className="rounded-2xl border border-[#c8d4b4] bg-[#eef1e8]/60 p-4 dark:border-emerald-800 dark:bg-emerald-950/30"
                        >
                          <p className="text-sm font-bold text-[#0a2e24] dark:text-white">{cert.title}</p>
                          <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                            {[cert.issuer, cert.year].filter(Boolean).join(" · ")}
                          </p>
                          {cert.credentialUrl && (
                            <a
                              href={cert.credentialUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="mt-2 inline-flex items-center gap-1 text-[11px] font-bold text-[#1d5744] hover:underline"
                            >
                              Verify Certificate <ExternalLink size={11} />
                            </a>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Right Sticky Booking / Unlocked Sidebar (exact investorBuddy UX) */}
          <aside className="space-y-5">
            <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm lg:sticky lg:top-24 dark:border-slate-800 dark:bg-[#0e1f19]">
              <div
                className={`h-1.5 w-full ${
                  unlocked
                    ? "bg-gradient-to-r from-[#0a2e24] to-[#4fa068]"
                    : "bg-gradient-to-r from-amber-500 via-[#1d5744] to-[#0a2e24]"
                }`}
              />
              <div className="p-6">
                {unlocked && !showRebookForm ? (
                  <div className="space-y-4">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#eef1e8] text-[#1d5744] dark:bg-emerald-950/60 dark:text-[#9ee0b5]">
                        <CheckCircle2 size={20} />
                      </span>
                      <div>
                        <h2 className="text-base font-bold text-slate-950 dark:text-white">
                          {consultant.isOwner ? "Your Consultant Profile" : "Active Session Booked"}
                        </h2>
                        <p className="text-xs text-[#1d5744] dark:text-[#9ee0b5]">
                          {consultant.isOwner
                            ? "Viewing your live listing"
                            : booking
                              ? `Paid ${booking.hours || 1} hr session · ${formatINR(booking.amountInr)}`
                              : "Full access active"}
                        </p>
                      </div>
                    </div>

                    {booking && (
                      <div className="rounded-2xl border border-[#c8d4b4] bg-[#eef1e8]/70 p-3.5 text-xs dark:border-emerald-800 dark:bg-emerald-950/30">
                        <div className="flex items-center justify-between gap-2">
                          <p className="font-bold text-[#0a2e24] dark:text-white">
                            {booking.platform === "zoom" ? "Zoom" : "Google Meet"} Session
                          </p>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              booking.meetingStatus === "ended"
                                ? "bg-slate-200 text-slate-600"
                                : booking.meetingStatus === "live"
                                  ? "bg-[#1d5744] text-white"
                                  : booking.meetingStatus === "ready"
                                    ? "bg-emerald-100 text-emerald-900"
                                    : "bg-amber-100 text-amber-900"
                            }`}
                          >
                            {booking.meetingStatus === "ended"
                              ? "Ended"
                              : booking.meetingStatus === "live"
                                ? "Live Now"
                                : booking.meetingStatus === "ready"
                                  ? "Ready to Join"
                                  : "Locked (30m before)"}
                          </span>
                        </div>
                        <p className="mt-1 mb-2.5 text-[11px] text-slate-700 dark:text-slate-300">
                          {formatDateIN(booking.scheduledStart)}
                        </p>
                        <MeetingJoinControl booking={booking} onUnlockDue={loadData} />
                        <button
                          type="button"
                          onClick={() => setChatOpen(true)}
                          className="mt-2.5 inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#0a2e24]/30 bg-white px-3 text-[11px] font-bold text-[#0a2e24] hover:bg-[#eef1e8]"
                        >
                          <MessageCircle size={12} /> Open Session Chat
                          {(unreadConsultancyByBooking[booking._id] ?? booking.unreadCount ?? 0) > 0 && (
                            <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-[#0a2e24] px-1 text-[9px] text-[#dce4c9]">
                              {unreadConsultancyByBooking[booking._id] ?? booking.unreadCount}
                            </span>
                          )}
                        </button>
                      </div>
                    )}

                    {!consultant.isOwner && booking && (
                      <button
                        type="button"
                        onClick={() => setShowRebookForm(true)}
                        className="flex h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white text-xs font-bold text-[#0a2e24] transition hover:border-[#1d5744] hover:bg-[#eef1e8] dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                      >
                        Book Another Session (Pay Again) →
                      </button>
                    )}

                    {/* Unlocked Direct Contact Links */}
                    <div className="space-y-2.5 pt-1">
                      {consultant.email && (
                        <a
                          href={`mailto:${consultant.email}`}
                          className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-[#faf8f4] px-3.5 py-3 text-xs font-semibold text-slate-900 transition hover:border-[#1d5744] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                        >
                          <span className="inline-flex min-w-0 items-center gap-2">
                            <Mail size={15} className="shrink-0 text-[#1d5744]" />
                            <span className="truncate">{consultant.email}</span>
                          </span>
                          <ExternalLink size={13} className="shrink-0 text-slate-400" />
                        </a>
                      )}
                      {consultant.phone && (
                        <a
                          href={`tel:${consultant.phone}`}
                          className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-[#faf8f4] px-3.5 py-3 text-xs font-semibold text-slate-900 transition hover:border-[#1d5744] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                        >
                          <span className="inline-flex items-center gap-2">
                            <Phone size={15} className="text-[#1d5744]" />
                            {consultant.phone}
                          </span>
                          <ExternalLink size={13} className="text-slate-400" />
                        </a>
                      )}
                      {waHref && (
                        <a
                          href={waHref}
                          target="_blank"
                          rel="noreferrer"
                          className="flex items-center justify-between gap-2 rounded-xl border border-[#c8d4b4] bg-[#eef1e8] px-3.5 py-3 text-xs font-bold text-[#0a2e24] transition hover:bg-[#dce4c9]"
                        >
                          <span className="inline-flex items-center gap-2">
                            <MessageCircle size={15} />
                            Chat on WhatsApp ({consultant.whatsapp})
                          </span>
                          <ExternalLink size={13} />
                        </a>
                      )}
                      {consultant.linkedinUrl && (
                        <a
                          href={consultant.linkedinUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-[#faf8f4] px-3.5 py-3 text-xs font-semibold text-slate-900 transition hover:border-[#1d5744] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                        >
                          <span className="inline-flex items-center gap-2">
                            <Link2 size={15} className="text-[#1d5744]" />
                            LinkedIn Profile
                          </span>
                          <ExternalLink size={13} className="text-slate-400" />
                        </a>
                      )}
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleUnlockPay} className="space-y-4">
                    {showRebookForm && (
                      <button
                        type="button"
                        onClick={() => setShowRebookForm(false)}
                        className="text-xs font-semibold text-[#1d5744] hover:underline"
                      >
                        ← Back to your active booking
                      </button>
                    )}

                    {pastBookingCount > 0 && !showRebookForm && (
                      <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] font-semibold text-amber-900">
                        Your previous session has ended ({pastBookingCount} completed). One payment covers one session — book again for a new slot.
                      </div>
                    )}

                    <div className="flex items-center gap-2.5">
                      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-950/60">
                        <Lock size={19} />
                      </span>
                      <div>
                        <h2 className="text-base font-bold text-slate-950 dark:text-white">
                          {showRebookForm ? "Book Another Session" : "Contact Details Locked"}
                        </h2>
                        <p className="text-xs text-slate-500">
                          Pay the hourly fee to reveal direct contact &amp; schedule your session.
                        </p>
                      </div>
                    </div>

                    {/* Blurred Contact Preview */}
                    <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-[#faf8f4] p-4 dark:border-slate-700 dark:bg-slate-900">
                      <div className="select-none space-y-2.5 text-xs blur-[5px] opacity-75" aria-hidden="true">
                        <div className="flex items-center gap-2">
                          <Mail size={14} className="text-[#1d5744]" />
                          <span>{consultant.email || "e••••@••••.com"}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <Phone size={14} className="text-[#1d5744]" />
                          <span>{consultant.phone || "+91 ••••• •••00"}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <MessageCircle size={14} className="text-[#1d5744]" />
                          <span>{consultant.whatsapp || "+91 ••••• •••00"}</span>
                        </div>
                      </div>
                      <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/15 px-4 text-center backdrop-blur-[1px]">
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#0a2e24] px-3.5 py-1.5 text-[11px] font-bold text-white shadow-md">
                          <Lock size={12} className="text-amber-300" /> Protected Until Payment
                        </span>
                      </div>
                    </div>

                    {/* Slot Selector OR Empty Warning */}
                    {openSlots.length > 0 ? (
                      <div>
                        <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-200">
                          Pick an Available Time Slot
                        </label>
                        <div className="max-h-44 space-y-1.5 overflow-y-auto pr-1">
                          {openSlots.map((slot) => {
                            const selected = selectedSlotId === slot._id;
                            return (
                              <button
                                key={slot._id}
                                type="button"
                                onClick={() => {
                                  setSelectedSlotId(slot._id);
                                  if (slot.allowedPlatform === "zoom") setPlatform("zoom");
                                  else if (slot.allowedPlatform === "google_meet") setPlatform("google_meet");
                                }}
                                className={`flex w-full items-center justify-between rounded-xl border px-3 py-2.5 text-left text-[11px] font-semibold transition ${
                                  selected
                                    ? "border-[#0a2e24] bg-[#eef1e8] text-[#0a2e24] dark:border-emerald-500 dark:bg-emerald-950/50 dark:text-emerald-200"
                                    : "border-slate-200 bg-[#faf8f4] text-slate-700 hover:border-[#1d5744] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                                }`}
                              >
                                <span>
                                  {slot.date} · {slot.startTime}–{slot.endTime} IST
                                </span>
                                <span className="text-[10px] font-medium text-slate-500">
                                  {slot.allowedPlatform === "both"
                                    ? "Meet / Zoom"
                                    : slot.allowedPlatform === "zoom"
                                      ? "Zoom"
                                      : "Google Meet"}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ) : (
                      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-200">
                        <p className="font-bold">No Time Slots Scheduled Yet</p>
                        <p className="mt-1 text-[11px] leading-5 opacity-90">
                          {consultant.name} hasn&apos;t published any open consultation slots yet, so booking is paused.
                        </p>
                      </div>
                    )}

                    {/* Meeting Platform */}
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-200">
                        Meeting Platform (Auto-generated for both sides)
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        {(
                          [
                            ["google_meet", "Google Meet"],
                            ["zoom", "Zoom"],
                          ] as const
                        ).map(([val, lbl]) => {
                          const lockedOut = Boolean(platformLocked && platformLocked !== val);
                          return (
                            <button
                              key={val}
                              type="button"
                              disabled={lockedOut}
                              onClick={() => setPlatform(val)}
                              className={`inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-40 ${
                                platform === val
                                  ? "border-[#0a2e24] bg-[#0a2e24] text-[#dce4c9]"
                                  : "border-slate-200 bg-[#faf8f4] text-slate-700 hover:border-[#1d5744] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                              }`}
                            >
                              <Video size={13} /> {lbl}
                            </button>
                          );
                        })}
                      </div>
                      {selectedSlot && (
                        <div className="mt-2 rounded-xl border border-amber-200 bg-amber-50/80 px-3 py-2 text-[11px] text-amber-950 dark:border-amber-900/40 dark:bg-amber-950/30 dark:text-amber-200">
                          <p className="font-bold">
                            Scheduled {platform === "zoom" ? "Zoom" : "Google Meet"} Link
                          </p>
                          <p className="mt-0.5 text-[10px] leading-4 opacity-90">
                            {selectedSlot.date} · {selectedSlot.startTime}–{selectedSlot.endTime} IST — Link stays locked until <strong>30 min before start</strong>, then unlocks for <strong>both sides</strong> with email &amp; popup reminders at <strong>30 min &amp; 5 min</strong>.
                          </p>
                        </div>
                      )}
                    </div>

                    {/* Duration Pill Buttons */}
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-200">
                        Consultation Duration (Hours)
                      </label>
                      <div className="flex items-center gap-2">
                        {[1, 2, 3, 5].map((h) => {
                          const disabled = h < minH;
                          return (
                            <button
                              key={h}
                              type="button"
                              disabled={disabled}
                              onClick={() => {
                                setHours(h);
                                setAppliedCoupon("");
                                setDiscountInr(0);
                              }}
                              className={`h-9 flex-1 rounded-xl border text-xs font-bold transition disabled:opacity-40 ${
                                hours === h
                                  ? "border-[#0a2e24] bg-[#0a2e24] text-[#dce4c9]"
                                  : "border-slate-200 bg-[#faf8f4] text-slate-700 hover:border-[#1d5744] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                              }`}
                            >
                              {h} hr{h > 1 ? "s" : ""}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Topic */}
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-200">
                        What do you need help with? <span className="font-normal text-slate-400">(Optional)</span>
                      </label>
                      <textarea
                        rows={2}
                        value={agenda}
                        onChange={(e) => setAgenda(e.target.value)}
                        placeholder="e.g., Growth strategy, fundraising deck review..."
                        className="w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs outline-none focus:border-[#1d5744] dark:border-slate-700 dark:bg-slate-900"
                      />
                    </div>

                    {/* Coupon Code */}
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-200">
                        Coupon Code <span className="font-normal text-slate-400">(Optional)</span>
                      </label>
                      <div className="flex gap-1.5">
                        <div className="relative flex-1">
                          <Tag className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                          <input
                            value={couponInput}
                            onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                            placeholder="Try FREE100"
                            className="h-10 w-full rounded-xl border border-slate-200 pl-8 pr-3 text-xs uppercase outline-none focus:border-[#1d5744] dark:border-slate-700 dark:bg-slate-900"
                          />
                        </div>
                        <button
                          type="button"
                          disabled={checkingCoupon}
                          onClick={applyCoupon}
                          className="h-10 rounded-xl border border-[#0a2e24] px-3.5 text-xs font-semibold text-[#0a2e24] hover:bg-[#eef1e8] disabled:opacity-50 dark:border-emerald-500 dark:text-emerald-300"
                        >
                          {checkingCoupon ? "..." : "Apply"}
                        </button>
                      </div>
                    </div>

                    {/* Price Summary */}
                    <div className="space-y-1 rounded-xl bg-[#faf8f4] px-3.5 py-2.5 text-xs dark:bg-slate-900">
                      <div className="flex items-center justify-between text-slate-600 dark:text-slate-400">
                        <span>
                          {formatINR(consultant.hourlyFeeInr)} × {hours} hr{hours > 1 ? "s" : ""}
                        </span>
                        <span>{formatINR(baseTotal)}</span>
                      </div>
                      {discountInr > 0 && (
                        <div className="flex items-center justify-between font-semibold text-[#1d5744] dark:text-[#9ee0b5]">
                          <span>Discount ({appliedCoupon})</span>
                          <span>-{formatINR(discountInr)}</span>
                        </div>
                      )}
                      <div className="flex items-center justify-between border-t border-slate-200 pt-1.5 dark:border-slate-700">
                        <span className="font-bold text-[#0a2e24] dark:text-white">Total Payable</span>
                        <span className="text-base font-extrabold text-[#0a2e24] tabular-nums dark:text-white">
                          {finalTotal === 0 ? "FREE" : formatINR(finalTotal)}
                        </span>
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={paying || openSlots.length === 0}
                      className="vuronix-gradient-btn flex h-12 w-full items-center justify-center gap-2 rounded-xl text-sm font-semibold text-white transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {paying ? (
                        <ButtonLoader label="Processing checkout..." />
                      ) : openSlots.length === 0 ? (
                        <>
                          <Clock size={14} /> Booking Unavailable
                        </>
                      ) : finalTotal === 0 ? (
                        <>
                          <CheckCircle2 size={15} /> Confirm Free Booking
                        </>
                      ) : (
                        <>
                          <Lock size={14} /> Pay {formatINR(finalTotal)} &amp; Unlock Contact
                        </>
                      )}
                    </button>

                    <p className="flex items-center justify-center gap-1.5 text-[11px] text-slate-500">
                      <ShieldCheck size={13} className="text-[#1d5744]" />
                      Secured by Razorpay · Both parties emailed instantly
                    </p>
                  </form>
                )}
              </div>
            </div>
          </aside>
        </div>
      </section>

      <BookingChatModal
        bookingId={chatOpen && booking ? booking._id : null}
        title={consultant.name}
        subtitle={booking ? formatDateIN(booking.scheduledStart) : ""}
        onClose={() => setChatOpen(false)}
        onRead={loadData}
      />

      <UpcomingMeetingPopup role="client" onRefresh={loadData} />
    </main>
  );
}
