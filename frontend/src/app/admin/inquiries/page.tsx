"use client";

import React, { useEffect, useState } from "react";
import { PanelAccessGate, PanelShell } from "@/components/PanelShell";
import { ADMIN_NAV } from "@/lib/panel-nav";
import { apiFetch } from "@/lib/api";
import { formatDateIN } from "@/lib/format";

interface InquiryRow {
  _id: string;
  name: string;
  email: string;
  type: string;
  subject: string;
  message: string;
  status: string;
  createdAt: string;
}

function Inner() {
  const [items, setItems] = useState<InquiryRow[]>([]);
  useEffect(() => {
    apiFetch<{ items: InquiryRow[] }>("/admin/inquiries").then((d) => setItems(d.items || [])).catch(() => {});
  }, []);

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold text-[#0a2e24] dark:text-slate-50">Inquiries</h1>
      <div className="space-y-3">
        {items.map((q) => (
          <div key={q._id} className="ba-card p-4 text-xs">
            <div className="flex justify-between">
              <p className="font-bold">{q.name} ({q.email})</p>
              <span className="text-slate-500">{formatDateIN(q.createdAt)}</span>
            </div>
            <p className="mt-1 text-slate-600 dark:text-slate-300">{q.message}</p>
          </div>
        ))}
        {items.length === 0 && <div className="ba-card p-8 text-center text-xs text-slate-400">No inquiries yet.</div>}
      </div>
    </div>
  );
}

export default function AdminInquiriesPage() {
  return (
    <PanelAccessGate allowedRoles={["admin"]} panelTitle="Admin Console">
      <PanelShell title="Admin Console" subtitle="Contact & leads" links={ADMIN_NAV}>
        <Inner />
      </PanelShell>
    </PanelAccessGate>
  );
}
