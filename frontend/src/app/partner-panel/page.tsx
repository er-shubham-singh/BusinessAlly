"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Briefcase, Building2, Coins, Handshake, MessageSquare, Users } from "lucide-react";
import { PanelAccessGate, PanelShell } from "@/components/PanelShell";
import { WhatsAppIcon } from "@/components/SharedBits";
import { PARTNER_NAV } from "@/lib/panel-nav";
import { DeleteAccountCard } from "@/components/DeleteAccountCard";
import { apiFetch } from "@/lib/api";
import { formatCompactINR } from "@/lib/format";
import { useAuth } from "@/lib/auth-context";

interface PartnerProfileData {
  _id: string;
  name: string;
  headline: string;
  partnerType: "idea_and_capital" | "operator_to_join" | "both";
  investmentBudgetInr: number;
  availability: string;
  city: string;
  whatsappNumber: string;
  industries: string[];
  skills: string[];
  ideaSummary: string;
  isVerified: boolean;
}

const TYPE_LABELS: Record<string, string> = {
  idea_and_capital: "Idea & Capital (Silent Partner)",
  operator_to_join: "Join & Operate a Business",
  both: "Both — Invest & Collaborate",
};

function Inner() {
  const { user } = useAuth();
  const [profile, setProfile] = useState<PartnerProfileData | null>(null);
  const [partnerCount, setPartnerCount] = useState(0);

  useEffect(() => {
    apiFetch<{ profile: PartnerProfileData }>("/partners/me")
      .then((d) => setProfile(d.profile))
      .catch(() => {});
    apiFetch<{ pagination?: { total: number } }>("/partners?limit=1")
      .then((d) => setPartnerCount(d.pagination?.total || 0))
      .catch(() => {});
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#0a2e24] dark:text-slate-50">Business Partner Workspace</h1>
          <p className="text-xs text-slate-500">
            Have an idea &amp; capital and want an operator — or want to join and build with another business? Connect directly here.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/partner-panel/profile"
            className="rounded-lg border border-[#1d5744]/30 bg-[#eef1e8] px-3.5 py-2 text-xs font-semibold text-[#0a2e24] hover:bg-[#dce4c9]"
          >
            Edit Partner Profile
          </Link>
          <Link
            href="/business-partners"
            className="ba-btn-primary inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold"
          >
            <Handshake className="h-4 w-4" /> Browse Partners
          </Link>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div className="ba-card p-4">
          <p className="text-[11px] text-slate-500">Role Mode</p>
          <p className="mt-1 truncate text-sm font-bold text-[#0a2e24] dark:text-slate-50">
            {profile ? TYPE_LABELS[profile.partnerType] || "Partner" : "Not Set"}
          </p>
        </div>
        <div className="ba-card p-4">
          <p className="text-[11px] text-slate-500">Capital Budget</p>
          <p className="mt-1 text-xl font-bold text-[#1d5744] dark:text-emerald-400">
            {profile?.investmentBudgetInr ? formatCompactINR(profile.investmentBudgetInr) : "Flexible"}
          </p>
        </div>
        <div className="ba-card p-4">
          <p className="text-[11px] text-slate-500">Outreach Credits</p>
          <p className="mt-1 text-xl font-bold text-[#0a2e24] dark:text-slate-50">
            {(user?.credits || 0).toLocaleString("en-IN")}
          </p>
        </div>
        <div className="ba-card p-4">
          <p className="text-[11px] text-slate-500">Active Partners</p>
          <p className="mt-1 text-xl font-bold text-[#0a2e24] dark:text-slate-50">{partnerCount}</p>
        </div>
      </div>

      {/* WhatsApp & Profile Status */}
      <div className="ba-card flex flex-wrap items-center justify-between gap-4 p-5">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#25D366]/15 text-[#128C7E] dark:text-[#25D366]">
            <WhatsAppIcon className="h-5 w-5" />
          </span>
          <div>
            <h2 className="text-sm font-bold text-[#0a2e24] dark:text-white">
              Direct WhatsApp &amp; One-Time Credit Unlock
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              {profile?.whatsappNumber || user?.whatsappNumber
                ? `Your WhatsApp number (${profile?.whatsappNumber || user?.whatsappNumber}) is saved. Verified connections can reach you after a one-time credit unlock.`
                : "Add your WhatsApp number in your partner profile so businesses & co-builders can contact you directly."}
            </p>
          </div>
        </div>
        <Link href="/partner-panel/profile" className="text-xs font-semibold text-[#1d5744] hover:underline">
          Manage Number →
        </Link>
      </div>

      {/* Quick Action Cards */}
      <div className="grid gap-4 md:grid-cols-3">
        <Link href="/business-partners" className="ba-card group p-5 transition hover:border-[#1d5744]">
          <Briefcase className="h-6 w-6 text-[#1d5744]" />
          <h3 className="mt-3 text-sm font-bold text-[#0a2e24] group-hover:underline dark:text-white">
            Find Ideas, Capital &amp; Operators
          </h3>
          <p className="mt-1 text-xs text-slate-500">
            Connect with silent partners bringing capital or skilled operators ready to run your idea.
          </p>
        </Link>

        <Link href="/businesses" className="ba-card group p-5 transition hover:border-[#1d5744]">
          <Building2 className="h-6 w-6 text-[#1d5744]" />
          <h3 className="mt-3 text-sm font-bold text-[#0a2e24] group-hover:underline dark:text-white">
            Join an Existing Business
          </h3>
          <p className="mt-1 text-xs text-slate-500">
            Explore verified startups &amp; businesses and reach out directly via WhatsApp, Email, or Live Chat.
          </p>
        </Link>

        <Link href="/partner-panel/credits" className="ba-card group p-5 transition hover:border-[#1d5744]">
          <Coins className="h-6 w-6 text-[#1d5744]" />
          <h3 className="mt-3 text-sm font-bold text-[#0a2e24] group-hover:underline dark:text-white">
            Credits &amp; Partner Plans
          </h3>
          <p className="mt-1 text-xs text-slate-500">
            Top up credits with ₹3k, ₹7k, or ₹10k packs. Unlock once, message forever for free.
          </p>
        </Link>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Link href="/founders" className="ba-card flex items-center gap-3 p-4 transition hover:border-[#1d5744]">
          <Users className="h-5 w-5 text-[#1d5744]" />
          <div>
            <p className="text-sm font-bold text-[#0a2e24] dark:text-white">Explore Founders</p>
            <p className="text-xs text-slate-500">Ask founders directly to collaborate or join their venture.</p>
          </div>
        </Link>
        <Link href="/chat" className="ba-card flex items-center gap-3 p-4 transition hover:border-[#1d5744]">
          <MessageSquare className="h-5 w-5 text-[#1d5744]" />
          <div>
            <p className="text-sm font-bold text-[#0a2e24] dark:text-white">Messages &amp; Negotiations</p>
            <p className="text-xs text-slate-500">Continue real-time discussions with unlocked partners &amp; founders.</p>
          </div>
        </Link>
      </div>
    </div>
  );
}

export default function PartnerPanelPage() {
  return (
    <PanelAccessGate allowedRoles={["partner", "admin"]} panelTitle="Business Partner Panel">
      <PanelShell title="Partner Panel" subtitle="Idea, Capital & Collaboration" links={PARTNER_NAV}>
        <div className="space-y-6">
          <Inner />
          <DeleteAccountCard sourcePanel="partner-panel" />
        </div>
      </PanelShell>
    </PanelAccessGate>
  );
}
