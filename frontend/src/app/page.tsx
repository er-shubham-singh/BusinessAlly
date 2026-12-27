"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  Award,
  Briefcase,
  Clock,
  Globe2,
  GraduationCap,
  Layers,
  Plus,
  Rocket,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import { formatINR } from "@/lib/format";
import { useUI } from "@/lib/ui-context";
import { FloatingHero } from "@/components/FloatingHero";
import { ProjectCard, type ProjectCardData } from "@/components/ProjectCard";
import { TiltCard3D } from "@/components/TiltCard3D";

interface CourseItem {
  _id: string;
  title: string;
  slug: string;
  category: string;
  level: string;
  instructorName: string;
  priceInr: number;
  thumbnailUrl: string;
}

interface EventItem {
  _id: string;
  title: string;
  slug: string;
  eventType: string;
  mode: string;
  startDate: string;
  venue: string;
  coverImage: string;
  rsvpCount: number;
}

const marqueeItems = [
  { label: "Admin-Verified Businesses", icon: ShieldCheck },
  { label: "1:1 Specialist Consultancy", icon: Briefcase },
  { label: "Verified Founder Network", icon: Rocket },
  { label: "Executive Co-Founder Matching", icon: Users },
  { label: "Courses & Free Syllabus PDF", icon: GraduationCap },
  { label: "Live Meet & Zoom Sessions", icon: Clock },
  { label: "Networking Events & Clinics", icon: Award },
  { label: "Real-Time Chat & Email Mirror", icon: Sparkles },
];

export default function HomePage() {
  const { counts } = useUI();
  const [businesses, setBusinesses] = useState<ProjectCardData[]>([]);
  const [courses, setCourses] = useState<CourseItem[]>([]);
  const [events, setEvents] = useState<EventItem[]>([]);

  useEffect(() => {
    apiFetch<{ items: ProjectCardData[] }>("/businesses?limit=6")
      .then((d) => setBusinesses(d.items || []))
      .catch(() => {});
    apiFetch<{ items: CourseItem[] }>("/courses?limit=3")
      .then((d) => setCourses(d.items || []))
      .catch(() => {});
    apiFetch<{ items: EventItem[] }>("/events?limit=3&schedule=upcoming")
      .then((d) => setEvents(d.items || []))
      .catch(() => {});
  }, []);

  const metrics = [
    { label: "Verified Businesses", value: `${counts.businesses}`, icon: Sparkles },
    { label: "Founders Network", value: `${counts.founders}`, icon: Rocket },
    { label: "Specialist Advisors", value: `${counts.consultants}`, icon: Briefcase },
    { label: "Executive Courses", value: `${counts.courses}`, icon: GraduationCap },
  ];

  const lifecycleCards = [
    {
      title: "Business & Product Discovery",
      short: "Directory",
      desc: "Explore work-email-verified businesses along with their full products & services catalogs in ₹ INR.",
      icon: Rocket,
      href: "/businesses",
    },
    {
      title: "Business Owner Networking",
      short: "Networking",
      desc: "Connect directly with founders, CXOs, agency owners, and executive co-founders through live chat & email.",
      icon: Users,
      href: "/co-founders",
    },
    {
      title: "1:1 Specialist Consulting",
      short: "Consulting",
      desc: "Book privacy-protected sessions with vetted advisors over auto-scheduled Google Meet & Zoom calls.",
      icon: Briefcase,
      href: "/consultancy",
    },
  ];

  return (
    <main>
      <FloatingHero totalLive={counts.businesses} />

      <section className="overflow-hidden border-y border-slate-800 bg-slate-950 py-3.5 text-white">
        <div className="marquee-mask mx-auto max-w-7xl overflow-hidden">
          <div className="marquee-track-ltr items-center gap-4">
            {[...marqueeItems, ...marqueeItems].map((item, idx) => {
              const Icon = item.icon;
              return (
                <span
                  key={`${item.label}-${idx}`}
                  className="inline-flex shrink-0 items-center gap-2 rounded-full border border-white/15 bg-white/[.06] px-4 py-1.5 text-xs font-semibold text-slate-100"
                >
                  <Icon size={14} className="text-[#dce4c9]" />
                  {item.label}
                </span>
              );
            })}
          </div>
        </div>
      </section>

      <section className="section-white border-b border-slate-200 py-6 md:py-8">
        <div className="mx-auto grid max-w-7xl gap-3 px-4 sm:px-5 md:grid-cols-4 md:gap-4 md:px-8">
          {metrics.map((m) => {
            const Icon = m.icon;
            return (
              <TiltCard3D key={m.label}>
                <div className="card-3d-shell rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-2xl font-semibold text-slate-950 md:text-3xl">{m.value}</p>
                      <p className="mt-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500">{m.label}</p>
                    </div>
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#d7dfd0] bg-[#f3f5ef] text-[#0a2e24]">
                      <Icon size={18} />
                    </span>
                  </div>
                </div>
              </TiltCard3D>
            );
          })}
        </div>
      </section>

      <section className="section-emerald border-b border-emerald-100/90 py-10 md:py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-5 md:px-8">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div>
              <p className="text-sm font-semibold text-[#124034]">Core platform pillars</p>
              <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-950 md:text-4xl">
                From Discovery to Growth:{" "}
                <span className="text-[#1d5744] dark:text-[#9ee0b5]">
                  The Complete Business Ecosystem
                </span>
              </h2>
            </div>
            <Link href="/businesses" className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-800 hover:text-[#0a2e24]">
              Browse all stages <ArrowRight size={16} />
            </Link>
          </div>

          <div className="mt-9 grid gap-6 md:grid-cols-3">
            {lifecycleCards.map((stage) => {
              const Icon = stage.icon;
              return (
                <TiltCard3D key={stage.title}>
                  <Link
                    href={stage.href}
                    className="group flex h-full flex-col justify-between rounded-3xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-[#1d5744] hover:shadow-xl"
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[#d7dfd0] bg-[#f3f5ef] text-[#0a2e24]">
                          <Icon size={21} />
                        </span>
                        <span className="rounded-full border border-[#c8d4b4] bg-[#e9eee0] px-3 py-1 text-xs font-semibold text-[#0a2e24]">
                          {stage.short}
                        </span>
                      </div>
                      <h3 className="mt-5 text-xl font-semibold text-slate-950 group-hover:text-[#0a2e24]">
                        {stage.title}
                      </h3>
                      <p className="mt-2 text-sm leading-6 text-slate-600">{stage.desc}</p>
                    </div>
                    <div className="mt-5 flex items-center gap-1.5 text-sm font-semibold text-[#124034]">
                      Explore {stage.short} <ArrowUpRight size={15} />
                    </div>
                  </Link>
                </TiltCard3D>
              );
            })}
          </div>
        </div>
      </section>

      <section className="section-white border-b border-slate-200 py-10 md:py-14">
        <div className="mx-auto grid max-w-7xl gap-5 px-4 sm:px-5 md:grid-cols-2 md:gap-6 md:px-8">
          <TiltCard3D>
            <div className="overflow-hidden rounded-3xl border border-[#0a2e24] bg-slate-950 p-8 text-white shadow-xl">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#dce4c9]/30 bg-white/10 px-3 py-1 text-xs font-semibold text-[#dce4c9]">
                  <Briefcase size={13} /> For Consultants &amp; Advisors
                </span>
                <Sparkles size={20} className="text-[#dce4c9]" />
              </div>
              <h3 className="mt-5 text-2xl font-semibold md:text-3xl">Share Expertise &amp; Host 1:1 Calls</h3>
              <p className="mt-3 text-sm leading-6 text-slate-300">
                Publish time slots for Google Meet or Zoom, protect your contact info until paid, and receive weekly escrow payouts in ₹ INR.
              </p>
              <div className="mt-7">
                <Link href="/consultancy" className="vuronix-gradient-btn inline-flex h-11 items-center gap-2 rounded-full px-5 text-sm font-semibold text-white">
                  Explore Consultants <ArrowRight size={16} />
                </Link>
              </div>
            </div>
          </TiltCard3D>

          <TiltCard3D>
            <div className="overflow-hidden rounded-3xl border border-slate-200 bg-[#f0f3ee] p-8 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-[#0a2e24]">
                  <Rocket size={13} /> For Business Owners
                </span>
                <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-[#0a2e24]">
                  <Plus size={18} />
                </span>
              </div>
              <h3 className="mt-5 text-2xl font-semibold text-slate-950 md:text-3xl">
                List &amp; Showcase Your Business
              </h3>
              <p className="mt-3 text-sm leading-6 text-slate-600">
                Add your business with cover art, live website URL, work-email verification, and leadership highlights to connect with peers and advisors.
              </p>
              <div className="mt-7 flex flex-col gap-3 sm:flex-row">
                <Link href="/submit-startup" className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-slate-950 px-5 text-sm font-semibold text-white hover:bg-[#124034]">
                  Add Your Project <ArrowRight size={16} />
                </Link>
                <Link href="/business-panel" className="inline-flex h-11 items-center justify-center rounded-full border border-slate-300 bg-white px-5 text-sm font-semibold text-slate-800">
                  My Projects
                </Link>
              </div>
            </div>
          </TiltCard3D>
        </div>
      </section>

      <section className="section-slate border-b border-slate-200 py-10 md:py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-5 md:px-8">
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="text-sm font-semibold text-[#124034]">Curated business showcase</p>
              <h2 className="mt-2 text-3xl font-semibold text-slate-950 md:text-4xl">Featured businesses</h2>
            </div>
            <Link href="/businesses" className="inline-flex shrink-0 items-center gap-1.5 text-sm font-semibold text-slate-700 hover:text-[#0a2e24]">
              View all <ArrowRight size={16} />
            </Link>
          </div>

          <div className="mt-9 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {businesses.map((project) => (
              <ProjectCard key={project._id} project={project} />
            ))}
          </div>

          <div className="mt-10 flex justify-center">
            <Link href="/businesses" className="vuronix-gradient-btn inline-flex h-11 items-center gap-2 rounded-full px-7 text-sm font-semibold text-white shadow-sm">
              Explore More Businesses <ArrowRight size={16} />
            </Link>
          </div>
        </div>
      </section>

      {courses.length > 0 && (
        <section className="section-white border-b border-slate-200 py-10 md:py-16">
          <div className="mx-auto max-w-7xl px-4 sm:px-5 md:px-8">
            <div className="flex items-end justify-between gap-4">
              <div>
                <p className="text-sm font-semibold text-[#1d5744]">PairWork Academy</p>
                <h2 className="mt-2 text-3xl font-semibold text-slate-950 md:text-4xl">Featured courses</h2>
              </div>
              <Link href="/courses" className="inline-flex shrink-0 items-center gap-1.5 text-sm font-semibold text-slate-700 hover:text-[#0a2e24]">
                View all <ArrowRight size={16} />
              </Link>
            </div>
            <div className="mt-9 grid gap-6 md:grid-cols-3">
              {courses.map((course) => (
                <Link key={course._id} href={`/courses/${course.slug}`} className="group flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:border-[#1d5744] hover:shadow-lg">
                  <div className="relative aspect-video w-full overflow-hidden rounded-none bg-[#0a2e24]">
                    {course.thumbnailUrl && <img src={course.thumbnailUrl} alt={course.title} className="h-full w-full rounded-none object-cover transition duration-500 group-hover:scale-105" />}
                  </div>
                  <div className="flex flex-1 flex-col p-5">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-[#1d5744]">{course.category} · {course.level}</p>
                    <h3 className="mt-1.5 line-clamp-2 text-base font-bold text-slate-950">{course.title}</h3>
                    <p className="mt-1 text-xs text-slate-500">{course.instructorName}</p>
                    <div className="mt-auto flex items-center justify-between border-t border-slate-100 pt-3 mt-4 text-xs">
                      <span className="text-base font-extrabold text-slate-950">{formatINR(course.priceInr)}</span>
                      <span className="font-semibold text-[#1d5744]">Syllabus PDF →</span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
            <div className="mt-10 flex justify-center">
              <Link href="/courses" className="inline-flex h-11 items-center gap-2 rounded-full border border-[#0a2e24] bg-white px-7 text-sm font-semibold text-[#0a2e24] transition hover:bg-[#0a2e24] hover:text-white">
                Explore More Courses <ArrowRight size={16} />
              </Link>
            </div>
          </div>
        </section>
      )}

      {events.length > 0 && (
        <section className="section-emerald border-b border-emerald-100/90 py-10 md:py-16">
          <div className="mx-auto max-w-7xl px-4 sm:px-5 md:px-8">
            <div className="flex items-end justify-between gap-4">
              <div>
                <p className="text-sm font-semibold text-[#1d5744]">Workshops, meetups &amp; masterclasses</p>
                <h2 className="mt-2 text-3xl font-semibold text-slate-950 md:text-4xl">Upcoming events</h2>
              </div>
              <Link href="/events" className="inline-flex shrink-0 items-center gap-1.5 text-sm font-semibold text-slate-700 hover:text-[#0a2e24]">
                View all <ArrowRight size={16} />
              </Link>
            </div>
            <div className="mt-9 grid gap-6 md:grid-cols-3">
              {events.map((ev) => (
                <Link key={ev._id} href={`/events/${ev.slug}`} className="group flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:border-[#1d5744] hover:shadow-lg">
                  <div className="relative aspect-video w-full overflow-hidden rounded-none bg-[#0a2e24]">
                    {ev.coverImage && <img src={ev.coverImage} alt={ev.title} className="h-full w-full rounded-none object-cover transition duration-500 group-hover:scale-105" />}
                    <span className="absolute left-3 top-3 rounded bg-white/95 px-2.5 py-1 text-[11px] font-bold text-[#0a2e24] shadow">
                      {new Date(ev.startDate).toLocaleDateString("en-IN", { day: "2-digit", month: "short" })}
                    </span>
                  </div>
                  <div className="flex flex-1 flex-col p-5">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-[#1d5744]">{ev.eventType} · {ev.mode}</p>
                    <h3 className="mt-1.5 line-clamp-2 text-base font-bold text-slate-950">{ev.title}</h3>
                    <p className="mt-1 truncate text-xs text-slate-500">{ev.venue}</p>
                    <div className="mt-auto flex items-center justify-between border-t border-slate-100 pt-3 mt-4 text-xs">
                      <span className="text-slate-600">{ev.rsvpCount} attending</span>
                      <span className="font-semibold text-[#1d5744]">Attend Free →</span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
            <div className="mt-10 flex justify-center">
              <Link href="/events" className="vuronix-gradient-btn inline-flex h-11 items-center gap-2 rounded-full px-7 text-sm font-semibold text-white shadow-sm">
                Explore More Events <ArrowRight size={16} />
              </Link>
            </div>
          </div>
        </section>
      )}

      <section className="relative overflow-hidden bg-slate-950 py-12 text-white md:py-16">
        <div className="mx-auto max-w-7xl px-5 md:px-8">
          <div className="grid items-center gap-12 lg:grid-cols-2">
            <div>
              <p className="inline-flex items-center gap-2 text-sm font-semibold text-[#dce4c9]">
                <Globe2 size={16} /> Built for ambitious operators
              </p>
              <h2 className="mt-3 max-w-xl text-4xl font-semibold leading-tight">
                One workspace for Founders, Co-Founders, Advisors &amp; Business Teams.
              </h2>
              <p className="mt-4 max-w-lg text-sm leading-7 text-slate-300">
                Connect with verified business leaders, book 1:1 expert consultations, enroll in operator-led courses, and attend curated events across India.
              </p>
              <div className="mt-7 flex flex-wrap gap-3">
                <Link href="/founders" className="vuronix-gradient-btn inline-flex h-11 items-center gap-2 rounded-full px-6 text-sm font-semibold text-white">
                  Explore Founders <ArrowRight size={16} />
                </Link>
                <Link href="/co-founders" className="inline-flex h-11 items-center rounded-full border border-white/20 px-6 text-sm font-semibold text-white hover:bg-white/10">
                  Find My Co-Founder
                </Link>
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              {[
                { title: "Verified Business Directory", icon: Layers, sub: "Work-email verified profiles & listings" },
                { title: "Real-Time Scheduling", icon: Clock, sub: "Auto-unlocked Meet & Zoom session links" },
                { title: "Pan-India Reach", icon: Globe2, sub: "Bengaluru, Mumbai, Delhi NCR, Pune & more" },
                { title: "Co-Founder & Talent Match", icon: Users, sub: "Connect CTOs, CFOs, CXOs & leaders" },
              ].map((card) => {
                const Icon = card.icon;
                return (
                  <div key={card.title} className="rounded-2xl border border-white/10 bg-white/[.05] p-5 backdrop-blur-md">
                    <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-[#dce4c9]">
                      <Icon size={20} />
                    </span>
                    <p className="mt-4 font-semibold text-white">{card.title}</p>
                    <p className="mt-1 text-xs text-slate-400">{card.sub}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
