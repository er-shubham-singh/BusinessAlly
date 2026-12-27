"use client";

import React, { useEffect, useState } from "react";
import { Pause, Play, Sparkles, Tag, Trash2 } from "lucide-react";
import { PanelAccessGate, PanelShell } from "@/components/PanelShell";
import { ADMIN_NAV } from "@/lib/panel-nav";
import { apiFetch, ApiError } from "@/lib/api";
import { useUI } from "@/lib/ui-context";

interface CouponRow {
  _id: string;
  code: string;
  discountType: string;
  value: number;
  appliesTo: string;
  usedCount: number;
  maxUses: number;
  isActive: boolean;
  expiresAt?: string | null;
  description?: string;
}

const SCOPE_LABELS: Record<string, string> = {
  all: "All Payments",
  business_plan: "Business Listing Fee",
  credit_pack: "Credit Packs",
  course_enrollment: "Courses",
  consultancy_booking: "Consultations",
};

function Inner() {
  const { toast } = useUI();
  const [items, setItems] = useState<CouponRow[]>([]);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    code: "",
    discountType: "percent",
    value: "100",
    appliesTo: "all",
    maxUses: "1000",
    expiresAt: "",
    description: "",
  });

  const load = () => {
    apiFetch<{ items: CouponRow[] }>("/admin/coupons")
      .then((d) => setItems(d.items || []))
      .catch(() => {});
  };
  useEffect(() => {
    load();
  }, []);

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiFetch("/admin/coupons", {
        method: "POST",
        body: JSON.stringify({
          code: form.code.toUpperCase().trim(),
          discountType: form.discountType,
          value: Number(form.value),
          appliesTo: form.appliesTo,
          maxUses: Number(form.maxUses) || 100,
          expiresAt: form.expiresAt || null,
          description: form.description.trim(),
        }),
      });
      toast(`Coupon ${form.code.toUpperCase()} created!`, "success");
      setForm({ code: "", discountType: "percent", value: "100", appliesTo: "all", maxUses: "1000", expiresAt: "", description: "" });
      load();
    } catch (err) {
      toast((err as ApiError).message, "error");
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (c: CouponRow) => {
    try {
      await apiFetch(`/admin/coupons/${c._id}`, {
        method: "PATCH",
        body: JSON.stringify({ isActive: !c.isActive }),
      });
      toast(`${c.code} ${c.isActive ? "paused" : "activated"}.`, "info");
      load();
    } catch (err) {
      toast((err as ApiError).message, "error");
    }
  };

  const remove = async (c: CouponRow) => {
    try {
      await apiFetch(`/admin/coupons/${c._id}`, { method: "DELETE" });
      toast(`Deleted ${c.code}.`, "info");
      load();
    } catch (err) {
      toast((err as ApiError).message, "error");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#0a2e24] dark:text-slate-50">Manage Coupons</h1>
          <p className="text-xs text-slate-500">
            Create 100% free unlock coupons (like <strong>FREE100</strong>) or percentage/flat discounts for business listings &amp; plans.
          </p>
        </div>
        <button
          type="button"
          onClick={() =>
            setForm({
              code: "FREE100",
              discountType: "percent",
              value: "100",
              appliesTo: "business_plan",
              maxUses: "10000",
              expiresAt: "",
              description: "100% Free Business Listing Unlock (goes straight to Admin Approval)",
            })
          }
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#c8d4b4] bg-[#eef1e8] px-3 text-xs font-semibold text-[#0a2e24] hover:bg-[#dce4c9]"
        >
          <Sparkles size={13} /> Fill FREE100 Preset
        </button>
      </div>

      <form onSubmit={create} className="ba-card space-y-3 p-5 text-xs">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <input
            required
            value={form.code}
            onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
            placeholder="CODE (e.g. FREE100)"
            className="h-10 rounded-lg border border-slate-200 bg-white px-3 uppercase dark:border-slate-700 dark:bg-slate-900"
          />
          <select
            value={form.discountType}
            onChange={(e) => setForm({ ...form, discountType: e.target.value })}
            className="h-10 rounded-lg border border-slate-200 bg-white px-3 dark:border-slate-700 dark:bg-slate-900"
          >
            <option value="percent">% Off</option>
            <option value="flat">Flat ₹ Off</option>
          </select>
          <input
            required
            type="number"
            min={0}
            value={form.value}
            onChange={(e) => setForm({ ...form, value: e.target.value })}
            placeholder="Value (e.g. 100)"
            className="h-10 rounded-lg border border-slate-200 bg-white px-3 dark:border-slate-700 dark:bg-slate-900"
          />
          <select
            value={form.appliesTo}
            onChange={(e) => setForm({ ...form, appliesTo: e.target.value })}
            className="h-10 rounded-lg border border-slate-200 bg-white px-3 dark:border-slate-700 dark:bg-slate-900"
          >
            {Object.entries(SCOPE_LABELS).map(([k, v]) => (
              <option key={k} value={k}>{v}</option>
            ))}
          </select>
        </div>

        <div className="grid gap-3 sm:grid-cols-[1fr_140px_170px_auto]">
          <input
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            placeholder="Description (e.g., Launch waiver for verified businesses)"
            className="h-10 rounded-lg border border-slate-200 bg-white px-3 dark:border-slate-700 dark:bg-slate-900"
          />
          <input
            type="number"
            min={1}
            value={form.maxUses}
            onChange={(e) => setForm({ ...form, maxUses: e.target.value })}
            placeholder="Max uses"
            className="h-10 rounded-lg border border-slate-200 bg-white px-3 dark:border-slate-700 dark:bg-slate-900"
          />
          <input
            type="date"
            value={form.expiresAt}
            onChange={(e) => setForm({ ...form, expiresAt: e.target.value })}
            className="h-10 rounded-lg border border-slate-200 bg-white px-3 dark:border-slate-700 dark:bg-slate-900"
          />
          <button
            type="submit"
            disabled={saving}
            className="ba-btn-primary h-10 rounded-lg px-5 font-semibold disabled:opacity-60"
          >
            {saving ? "Creating..." : "Create Coupon"}
          </button>
        </div>
      </form>

      <div className="ba-card overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#faf8f4] text-[11px] text-slate-500 dark:bg-slate-900">
            <tr>
              <th className="px-4 py-2.5">Code</th>
              <th className="px-4 py-2.5">Discount</th>
              <th className="px-4 py-2.5">Applies To</th>
              <th className="px-4 py-2.5">Usage</th>
              <th className="px-4 py-2.5">Status</th>
              <th className="px-4 py-2.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {items.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                  No coupons yet. Click &ldquo;Fill FREE100 Preset&rdquo; above to create one.
                </td>
              </tr>
            ) : (
              items.map((c) => {
                const isFree100 = c.discountType === "percent" && c.value >= 100;
                return (
                  <tr key={c._id}>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <Tag size={13} className="text-[#1d5744]" />
                        <div>
                          <p className="font-bold text-[#0a2e24] dark:text-emerald-300">{c.code}</p>
                          {c.description && <p className="text-[10px] text-slate-500">{c.description}</p>}
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          isFree100
                            ? "border border-[#c8d4b4] bg-[#eef1e8] text-[#0a2e24]"
                            : "bg-slate-100 text-slate-700"
                        }`}
                      >
                        {c.discountType === "percent" ? `${c.value}% Off` : `₹${c.value} Off`}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                      {SCOPE_LABELS[c.appliesTo] || c.appliesTo}
                    </td>
                    <td className="px-4 py-3 font-medium tabular-nums">
                      {c.usedCount} / {c.maxUses}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                          c.isActive ? "bg-emerald-50 text-[#124034]" : "bg-slate-100 text-slate-500"
                        }`}
                      >
                        {c.isActive ? "Active" : "Paused"}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => toggleActive(c)}
                          className="inline-flex h-7 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                        >
                          {c.isActive ? <><Pause size={11} /> Pause</> : <><Play size={11} /> Activate</>}
                        </button>
                        <button
                          type="button"
                          onClick={() => remove(c)}
                          aria-label={`Delete ${c.code}`}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function AdminCouponsPage() {
  return (
    <PanelAccessGate allowedRoles={["admin"]} panelTitle="Admin Console">
      <PanelShell title="Admin Console" subtitle="Discount & free unlock coupons" links={ADMIN_NAV}>
        <Inner />
      </PanelShell>
    </PanelAccessGate>
  );
}
