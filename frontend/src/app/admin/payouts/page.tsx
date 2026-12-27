"use client";

import React, { useEffect, useState } from "react";
import { PanelAccessGate, PanelShell } from "@/components/PanelShell";
import { ADMIN_NAV } from "@/lib/panel-nav";
import { apiFetch } from "@/lib/api";
import { formatDateIN, formatINR } from "@/lib/format";
import { useUI } from "@/lib/ui-context";

interface PaymentRow {
  _id: string;
  purpose: string;
  description: string;
  amountInr: number;
  commissionInr: number;
  netPayableInr: number;
  status: string;
  createdAt: string;
  userId?: { name: string; role: string };
}

interface PayoutRow {
  _id: string;
  weekLabel: string;
  grossAmountInr: number;
  commissionInr: number;
  netAmountInr: number;
  status: string;
  recipientUserId?: { name: string; email: string; role: string };
}

function PayoutsInner() {
  const { toast } = useUI();
  const [summary, setSummary] = useState({ grossInr: 0, commissionInr: 0, payableInr: 0 });
  const [payments, setPayments] = useState<PaymentRow[]>([]);
  const [payouts, setPayouts] = useState<PayoutRow[]>([]);

  const load = () => {
    apiFetch<{ summary: typeof summary; payments: PaymentRow[]; payouts: PayoutRow[] }>("/admin/payouts")
      .then((d) => {
        setSummary(d.summary);
        setPayments(d.payments || []);
        setPayouts(d.payouts || []);
      })
      .catch(() => {});
  };

  useEffect(() => {
    load();
  }, []);

  const markPaid = async (id: string) => {
    await apiFetch(`/admin/payouts/${id}`, { method: "PUT", body: JSON.stringify({ status: "paid" }) });
    toast("Payout marked as settled.", "success");
    load();
  };

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-bold text-[#0a2e24] dark:text-slate-50">Weekly Payouts &amp; Escrow Ledger</h1>
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="ba-card p-4">
          <p className="text-[11px] text-slate-500">Gross Escrow Collected</p>
          <p className="mt-1 text-2xl font-bold">{formatINR(summary.grossInr)}</p>
        </div>
        <div className="ba-card p-4">
          <p className="text-[11px] text-slate-500">BusinessAlly Commission</p>
          <p className="mt-1 text-2xl font-bold text-[#1d5744] dark:text-emerald-400">{formatINR(summary.commissionInr)}</p>
        </div>
        <div className="ba-card p-4">
          <p className="text-[11px] text-slate-500">Net Payable to Advisors</p>
          <p className="mt-1 text-2xl font-bold">{formatINR(summary.payableInr)}</p>
        </div>
      </div>

      <div className="ba-card overflow-x-auto">
        <div className="border-b border-slate-200 px-5 py-3 text-xs font-bold dark:border-slate-800">Weekly Settlements Queue</div>
        <table className="w-full text-left text-xs">
          <thead className="bg-[#faf8f4] text-[11px] text-slate-500 dark:bg-slate-900">
            <tr>
              <th className="px-4 py-2.5">Week</th>
              <th className="px-4 py-2.5">Recipient</th>
              <th className="px-4 py-2.5">Gross</th>
              <th className="px-4 py-2.5">Commission</th>
              <th className="px-4 py-2.5">Net Payout</th>
              <th className="px-4 py-2.5">Status</th>
              <th className="px-4 py-2.5">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {payouts.map((p) => (
              <tr key={p._id}>
                <td className="px-4 py-3 font-semibold">{p.weekLabel}</td>
                <td className="px-4 py-3">{p.recipientUserId?.name} ({p.recipientUserId?.role})</td>
                <td className="px-4 py-3">{formatINR(p.grossAmountInr)}</td>
                <td className="px-4 py-3 text-[#1d5744]">{formatINR(p.commissionInr)}</td>
                <td className="px-4 py-3 font-bold">{formatINR(p.netAmountInr)}</td>
                <td className="px-4 py-3 uppercase text-[10px] font-bold">{p.status}</td>
                <td className="px-4 py-3">
                  {p.status !== "paid" && (
                    <button type="button" onClick={() => markPaid(p._id)} className="ba-btn-primary rounded px-2.5 py-1 text-[10px] font-semibold">
                      Mark Paid
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="ba-card overflow-x-auto">
        <div className="border-b border-slate-200 px-5 py-3 text-xs font-bold dark:border-slate-800">Escrow Payment Ledger</div>
        <table className="w-full text-left text-xs">
          <thead className="bg-[#faf8f4] text-[11px] text-slate-500 dark:bg-slate-900">
            <tr>
              <th className="px-4 py-2.5">Date</th>
              <th className="px-4 py-2.5">Payer</th>
              <th className="px-4 py-2.5">Source</th>
              <th className="px-4 py-2.5">Amount</th>
              <th className="px-4 py-2.5">Commission</th>
              <th className="px-4 py-2.5">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {payments.map((p) => (
              <tr key={p._id}>
                <td className="px-4 py-2.5 text-slate-500">{formatDateIN(p.createdAt)}</td>
                <td className="px-4 py-2.5">{p.userId?.name}</td>
                <td className="px-4 py-2.5">{p.description || p.purpose}</td>
                <td className="px-4 py-2.5 font-bold">{formatINR(p.amountInr)}</td>
                <td className="px-4 py-2.5 text-[#1d5744]">{formatINR(p.commissionInr)}</td>
                <td className="px-4 py-2.5 uppercase text-[10px] font-bold">{p.status}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function AdminPayoutsPage() {
  return (
    <PanelAccessGate allowedRoles={["admin"]} panelTitle="Admin Console">
      <PanelShell title="Admin Console" subtitle="Escrow & settlements" links={ADMIN_NAV}>
        <PayoutsInner />
      </PanelShell>
    </PanelAccessGate>
  );
}
