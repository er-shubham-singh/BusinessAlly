"use client";

import React, { useEffect, useState } from "react";
import { PanelAccessGate, PanelShell } from "@/components/PanelShell";
import { ADMIN_NAV } from "@/lib/panel-nav";
import { apiFetch } from "@/lib/api";
import { useUI } from "@/lib/ui-context";

function Inner() {
  const { toast } = useUI();
  const [commission, setCommission] = useState("15");

  useEffect(() => {
    apiFetch<{ settings: { platform_commission_pct?: number } }>("/admin/settings")
      .then((d) => setCommission(String(d.settings?.platform_commission_pct ?? 15)))
      .catch(() => {});
  }, []);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch("/admin/settings", { method: "PUT", body: JSON.stringify({ platform_commission_pct: Number(commission) }) });
    toast("Platform settings updated.", "success");
  };

  return (
    <div className="max-w-lg space-y-5">
      <h1 className="text-xl font-bold text-[#0a2e24] dark:text-slate-50">Platform Settings</h1>
      <form onSubmit={save} className="ba-card space-y-4 p-5 text-xs">
        <div>
          <label className="mb-1 block font-semibold">Consultancy Escrow Commission (%)</label>
          <input type="number" min={0} max={50} value={commission} onChange={(e) => setCommission(e.target.value)} className="h-10 w-full rounded-lg border border-slate-200 px-3 dark:border-slate-700 dark:bg-slate-900" />
          <p className="mt-1 text-[11px] text-slate-500">Retained by BusinessAlly on every paid consultation booking before weekly settlements.</p>
        </div>
        <button type="submit" className="ba-btn-primary rounded-lg px-5 py-2 font-semibold">Save Settings</button>
      </form>
    </div>
  );
}

export default function AdminSettingsPage() {
  return (
    <PanelAccessGate allowedRoles={["admin"]} panelTitle="Admin Console">
      <PanelShell title="Admin Console" subtitle="Configuration" links={ADMIN_NAV}>
        <Inner />
      </PanelShell>
    </PanelAccessGate>
  );
}
