"use client";

import React, { useEffect, useState } from "react";
import { PanelAccessGate, PanelShell } from "@/components/PanelShell";
import { ADMIN_NAV } from "@/lib/panel-nav";
import { apiFetch } from "@/lib/api";
import { formatINR } from "@/lib/format";

interface ConRow {
  _id: string;
  name: string;
  expertiseField: string;
  hourlyFeeInr: number;
  availability: string;
  timeSlots: unknown[];
}

function Inner() {
  const [items, setItems] = useState<ConRow[]>([]);
  useEffect(() => {
    apiFetch<{ items: ConRow[] }>("/admin/consultants").then((d) => setItems(d.items || [])).catch(() => {});
  }, []);

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold text-[#0a2e24] dark:text-slate-50">Manage Consultants</h1>
      <div className="ba-card overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#faf8f4] text-[11px] text-slate-500 dark:bg-slate-900">
            <tr>
              <th className="px-4 py-2.5">Advisor</th>
              <th className="px-4 py-2.5">Expertise</th>
              <th className="px-4 py-2.5">Fee/hr</th>
              <th className="px-4 py-2.5">Availability</th>
              <th className="px-4 py-2.5">Slots</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {items.map((c) => (
              <tr key={c._id}>
                <td className="px-4 py-3 font-semibold">{c.name}</td>
                <td className="px-4 py-3">{c.expertiseField}</td>
                <td className="px-4 py-3 font-bold">{formatINR(c.hourlyFeeInr)}</td>
                <td className="px-4 py-3">{c.availability}</td>
                <td className="px-4 py-3">{c.timeSlots?.length || 0}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function AdminConsultantsPage() {
  return (
    <PanelAccessGate allowedRoles={["admin"]} panelTitle="Admin Console">
      <PanelShell title="Admin Console" subtitle="Advisory network" links={ADMIN_NAV}>
        <Inner />
      </PanelShell>
    </PanelAccessGate>
  );
}
