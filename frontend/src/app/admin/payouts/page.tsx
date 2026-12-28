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
  referenceNote?: string;
  recipientUserId?: {
    name: string;
    email: string;
    role: string;
    payoutDetails?: {
      upiId?: string;
      accountHolder?: string;
      accountNumber?: string;
      ifscCode?: string;
      bankName?: string;
    };
  };
}

function PayoutsInner() {
  const { toast } = useUI();
  const [summary, setSummary] = useState({ grossInr: 0, commissionInr: 0, payableInr: 0 });
  const [payments, setPayments] = useState<PaymentRow[]>([]);
  const [payouts, setPayouts] = useState<PayoutRow[]>([]);
  const [utrMap, setUtrMap] = useState<Record<string, string>>({});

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

  const updateStatus = async (id: string, status: "paid" | "held") => {
    await apiFetch(`/admin/payouts/${id}`, {
      method: "PUT",
      body: JSON.stringify({ status, referenceNote: utrMap[id] || undefined }),
    });
    toast(status === "paid" ? "Payout marked paid & recipient notified." : "Payout put on hold.", "success");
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
          <p className="text-[11px] text-slate-500">PairWork Commission</p>
          <p className="mt-1 text-2xl font-bold text-[#1d5744] dark:text-emerald-400">{formatINR(summary.commissionInr)}</p>
        </div>
        <div className="ba-card p-4">
          <p className="text-[11px] text-slate-500">Net Payable to Advisors</p>
          <p className="mt-1 text-2xl font-bold">{formatINR(summary.payableInr)}</p>
        </div>
      </div>

      <div className="ba-card overflow-x-auto">
        <div className="border-b border-slate-200 px-5 py-3 text-xs font-bold dark:border-slate-800">
          Weekly Withdrawal Requests &amp; Settlements Queue
        </div>
        <table className="w-full text-left text-xs">
          <thead className="bg-[#faf8f4] text-[11px] text-slate-500 dark:bg-slate-900">
            <tr>
              <th className="px-4 py-2.5">Week</th>
              <th className="px-4 py-2.5">Recipient &amp; Bank/UPI</th>
              <th className="px-4 py-2.5">Gross</th>
              <th className="px-4 py-2.5">Commission</th>
              <th className="px-4 py-2.5">Net Payout</th>
              <th className="px-4 py-2.5">Status</th>
              <th className="px-4 py-2.5">Action / UTR</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {payouts.map((p) => {
              const pd = p.recipientUserId?.payoutDetails;
              return (
                <tr key={p._id}>
                  <td className="px-4 py-3 font-semibold">{p.weekLabel}</td>
                  <td className="px-4 py-3">
                    <p className="font-semibold">{p.recipientUserId?.name} ({p.recipientUserId?.role})</p>
                    {pd?.upiId ? (
                      <p className="text-[11px] text-[#1d5744]">UPI: {pd.upiId}</p>
                    ) : pd?.accountNumber ? (
                      <p className="text-[11px] text-slate-500">
                        {pd.bankName} · {pd.accountNumber} ({pd.ifscCode})
                      </p>
                    ) : (
                      <p className="text-[11px] text-amber-700">No bank/UPI saved</p>
                    )}
                  </td>
                  <td className="px-4 py-3">{formatINR(p.grossAmountInr)}</td>
                  <td className="px-4 py-3 text-[#1d5744]">{formatINR(p.commissionInr)}</td>
                  <td className="px-4 py-3 font-bold">{formatINR(p.netAmountInr)}</td>
                  <td className="px-4 py-3 text-[10px] font-bold uppercase">{p.status}</td>
                  <td className="px-4 py-3">
                    {p.status !== "paid" ? (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <input
                          value={utrMap[p._id] || ""}
                          onChange={(e) => setUtrMap({ ...utrMap, [p._id]: e.target.value })}
                          placeholder="UTR / Ref"
                          className="h-7 w-28 rounded border border-slate-200 px-2 text-[10px] dark:bg-slate-900"
                        />
                        <button
                          type="button"
                          onClick={() => updateStatus(p._id, "paid")}
                          className="ba-btn-primary rounded px-2.5 py-1 text-[10px] font-semibold"
                        >
                          Mark Paid
                        </button>
                        <button
                          type="button"
                          onClick={() => updateStatus(p._id, "held")}
                          className="rounded border border-slate-300 px-2 py-1 text-[10px] font-semibold text-slate-600"
                        >
                          Hold
                        </button>
                      </div>
                    ) : (
                      <span className="text-[11px] text-slate-500">{p.referenceNote || "Settled"}</span>
                    )}
                  </td>
                </tr>
              );
            })}
            {payouts.length === 0 && (
              <tr><td colSpan={7} className="px-4 py-6 text-center text-slate-400">No withdrawal requests yet.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="ba-card overflow-x-auto">
        <div className="border-b border-slate-200 px-5 py-3 text-xs font-bold dark:border-slate-800">
          Escrow Payment Transactions
        </div>
        <table className="w-full text-left text-xs">
          <thead className="bg-[#faf8f4] text-[11px] text-slate-500 dark:bg-slate-900">
            <tr>
              <th className="px-4 py-2.5">Date</th>
              <th className="px-4 py-2.5">Payer</th>
              <th className="px-4 py-2.5">Purpose</th>
              <th className="px-4 py-2.5">Amount</th>
              <th className="px-4 py-2.5">Commission</th>
              <th className="px-4 py-2.5">Net Payable</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {payments.map((pay) => (
              <tr key={pay._id}>
                <td className="px-4 py-2.5 text-slate-500">{formatDateIN(pay.createdAt)}</td>
                <td className="px-4 py-2.5">{pay.userId?.name}</td>
                <td className="px-4 py-2.5">{pay.description}</td>
                <td className="px-4 py-2.5 font-semibold">{formatINR(pay.amountInr)}</td>
                <td className="px-4 py-2.5 text-[#1d5744]">{formatINR(pay.commissionInr)}</td>
                <td className="px-4 py-2.5 font-bold">{formatINR(pay.netPayableInr)}</td>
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
