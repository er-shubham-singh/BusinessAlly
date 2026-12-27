"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Award, Calendar, Clock, Lock, Mail, Phone, Star, Video, AlertTriangle } from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";
import { formatINR, getInitials } from "@/lib/format";
import { useAuth } from "@/lib/auth-context";
import { useUI } from "@/lib/ui-context";
import { BrandLoader } from "@/components/SharedBits";

interface Slot {
  _id: string;
  date: string;
  startTime: string;
  endTime: string;
  allowedPlatform: "google_meet" | "zoom" | "both";
  isBooked: boolean;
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
  responseTime: string;
  rating: number;
  reviewsCount: number;
  sessionsCompleted: number;
  city: string;
  email: string;
  phone: string;
  whatsapp: string;
  linkedinUrl: string;
  isContactUnlocked: boolean;
  hasOpenSlots: boolean;
  timeSlots: Slot[];
}

export default function ConsultantDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const { toast } = useUI();

  const [consultant, setConsultant] = useState<ConsultantDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedSlot, setSelectedSlot] = useState<Slot | null>(null);
  const [platform, setPlatform] = useState<"google_meet" | "zoom">("google_meet");
  const [agenda, setAgenda] = useState("");
  const [coupon, setCoupon] = useState("");
  const [booking, setBooking] = useState(false);

  const load = () => {
    apiFetch<{ consultant: ConsultantDetail }>(`/consultants/${slug}`)
      .then((d) => setConsultant(d.consultant))
      .catch(() => setConsultant(null))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, [slug]);

  const handleBook = async () => {
    if (!consultant) return;
    if (!user) {
      router.push("/auth/login");
      return;
    }
    if (!selectedSlot) {
      toast("Please choose an open time slot.", "error");
      return;
    }
    setBooking(true);
    try {
      await apiFetch(`/consultants/${consultant._id}/book`, {
        method: "POST",
        body: JSON.stringify({
          slotId: selectedSlot._id,
          platform,
          agenda,
          couponCode: coupon,
        }),
      });
      toast("Consultation booked! Direct contacts are now unlocked.", "success");
      setSelectedSlot(null);
      load();
    } catch (err) {
      toast((err as ApiError).message || "Booking failed.", "error");
    } finally {
      setBooking(false);
    }
  };

  if (loading) return <BrandLoader />;
  if (!consultant) return <div className="py-20 text-center text-sm">Consultant not found.</div>;

  const openSlots = (consultant.timeSlots || []).filter((s) => !s.isBooked);

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6">
      <Link href="/consultancy" className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1d5744] hover:underline dark:text-emerald-400">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to Consultants
      </Link>

      <div className="mt-4 grid gap-6 lg:grid-cols-3">
        {/* Profile */}
        <div className="space-y-5 lg:col-span-2">
          <div className="ba-card p-6">
            <div className="flex items-start gap-4">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg bg-[#0a2e24] text-lg font-bold text-[#dce4c9]">
                {getInitials(consultant.name)}
              </div>
              <div>
                <h1 className="text-xl font-bold text-[#0a2e24] dark:text-slate-50">{consultant.name}</h1>
                <p className="text-sm text-slate-600 dark:text-slate-300">{consultant.headline}</p>
                <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                  <span className="inline-flex items-center gap-1 font-semibold text-amber-600">
                    <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500" /> {consultant.rating} ({consultant.reviewsCount})
                  </span>
                  <span>{consultant.experienceYears} yrs exp</span>
                  <span>{consultant.sessionsCompleted} sessions</span>
                  <span>{consultant.city}</span>
                </div>
              </div>
            </div>

            <div className="mt-5 border-t border-slate-100 pt-4 dark:border-slate-800">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">About</h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-700 dark:text-slate-300">{consultant.bio}</p>
            </div>

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">Education</h3>
                <p className="mt-1 text-xs text-slate-700 dark:text-slate-300">{consultant.education || "Verified Specialist"}</p>
              </div>
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">Skills</h3>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {consultant.skills?.map((s) => (
                    <span key={s} className="rounded bg-[#eef3e8] px-2 py-0.5 text-[11px] font-medium text-[#0a2e24] dark:bg-slate-800 dark:text-slate-200">
                      {s}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            {consultant.certifications?.length > 0 && (
              <div className="mt-5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">Certifications</h3>
                <div className="mt-2 space-y-2">
                  {consultant.certifications.map((cert) => (
                    <div key={cert.title} className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-xs dark:border-slate-800">
                      <span className="flex items-center gap-2 font-medium">
                        <Award className="h-4 w-4 text-[#1d5744]" /> {cert.title} · {cert.issuer} ({cert.year})
                      </span>
                      {cert.credentialUrl && (
                        <a href={cert.credentialUrl} target="_blank" rel="noreferrer" className="font-semibold text-[#1d5744] hover:underline">
                          Verify
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Privacy-Locked Contact Card */}
          <div className="ba-card p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-[#0a2e24] dark:text-slate-50">Direct Contact Details</h2>
              {!consultant.isContactUnlocked && (
                <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                  <Lock className="h-3 w-3" /> Unlocks After Payment
                </span>
              )}
            </div>
            <div className={`mt-3 grid gap-2 text-xs sm:grid-cols-2 ${!consultant.isContactUnlocked ? "select-none blur-[4px]" : ""}`}>
              <p className="flex items-center gap-2 rounded-lg bg-[#faf8f4] px-3 py-2 dark:bg-slate-900">
                <Mail className="h-3.5 w-3.5 text-[#1d5744]" /> {consultant.email}
              </p>
              <p className="flex items-center gap-2 rounded-lg bg-[#faf8f4] px-3 py-2 dark:bg-slate-900">
                <Phone className="h-3.5 w-3.5 text-[#1d5744]" /> {consultant.phone}
              </p>
            </div>
          </div>
        </div>

        {/* Booking Sidebar */}
        <div className="ba-card h-fit p-5">
          <div className="flex items-baseline justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
            <div>
              <span className="text-2xl font-bold text-[#0a2e24] dark:text-slate-50">
                {formatINR(consultant.hourlyFeeInr)}
              </span>
              <span className="text-xs text-slate-500"> / session (1 hr)</span>
            </div>
            <span className="text-[11px] font-medium text-[#1d5744] dark:text-emerald-400">
              {consultant.responseTime}
            </span>
          </div>

          {!consultant.hasOpenSlots || openSlots.length === 0 ? (
            <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-center dark:border-amber-900/50 dark:bg-amber-950/40">
              <AlertTriangle className="mx-auto h-6 w-6 text-amber-700 dark:text-amber-400" />
              <p className="mt-2 text-xs font-bold text-amber-900 dark:text-amber-200">
                No Time Slots Scheduled Yet
              </p>
              <p className="mt-1 text-[11px] text-amber-800/80 dark:text-amber-300/80">
                Booking is paused until {consultant.name} publishes available date/time slots.
              </p>
              <button
                type="button"
                disabled
                className="mt-3 w-full cursor-not-allowed rounded-lg bg-slate-200 py-2 text-xs font-semibold text-slate-500 dark:bg-slate-800"
              >
                Booking Unavailable
              </button>
            </div>
          ) : (
            <div className="mt-4 space-y-4">
              <div>
                <p className="mb-2 text-xs font-semibold text-[#0a2e24] dark:text-slate-200">Select an Open Time Slot</p>
                <div className="space-y-2">
                  {openSlots.map((slot) => {
                    const active = selectedSlot?._id === slot._id;
                    return (
                      <button
                        key={slot._id}
                        type="button"
                        onClick={() => {
                          setSelectedSlot(slot);
                          if (slot.allowedPlatform !== "both") setPlatform(slot.allowedPlatform);
                        }}
                        className={`flex w-full items-center justify-between rounded-lg border px-3 py-2.5 text-left text-xs transition ${
                          active
                            ? "border-[#0a2e24] bg-[#eef3e8] font-semibold text-[#0a2e24] dark:border-emerald-500 dark:bg-emerald-950/50 dark:text-emerald-200"
                            : "border-slate-200 hover:border-[#1d5744] dark:border-slate-700"
                        }`}
                      >
                        <span className="flex items-center gap-1.5">
                          <Calendar className="h-3.5 w-3.5" /> {slot.date}
                        </span>
                        <span className="flex items-center gap-1">
                          <Clock className="h-3 w-3" /> {slot.startTime}–{slot.endTime}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {selectedSlot?.allowedPlatform === "both" && (
                <div>
                  <p className="mb-1.5 text-xs font-semibold">Meeting Platform</p>
                  <div className="grid grid-cols-2 gap-2">
                    {(["google_meet", "zoom"] as const).map((plat) => (
                      <button
                        key={plat}
                        type="button"
                        onClick={() => setPlatform(plat)}
                        className={`flex items-center justify-center gap-1.5 rounded-lg border py-2 text-xs font-semibold ${
                          platform === plat ? "border-[#0a2e24] bg-[#0a2e24] text-[#dce4c9]" : "border-slate-200 dark:border-slate-700"
                        }`}
                      >
                        <Video className="h-3.5 w-3.5" /> {plat === "zoom" ? "Zoom" : "Google Meet"}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <textarea
                rows={2}
                value={agenda}
                onChange={(e) => setAgenda(e.target.value)}
                placeholder="Brief agenda or question for the advisor..."
                className="w-full rounded-lg border border-slate-200 p-2.5 text-xs dark:border-slate-700 dark:bg-slate-900"
              />
              <input
                value={coupon}
                onChange={(e) => setCoupon(e.target.value)}
                placeholder="Coupon code (try ALLY100)"
                className="h-9 w-full rounded-lg border border-slate-200 px-3 text-xs uppercase dark:border-slate-700 dark:bg-slate-900"
              />
              <button
                type="button"
                disabled={booking || !selectedSlot}
                onClick={handleBook}
                className="ba-btn-primary w-full rounded-lg py-2.5 text-xs font-semibold disabled:opacity-50"
              >
                {booking ? "Confirming..." : `Book & Pay ${formatINR(consultant.hourlyFeeInr)}`}
              </button>
              <p className="text-center text-[10px] text-slate-500">
                1 payment = 1 session. Join link unlocks automatically 5 minutes before start.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
