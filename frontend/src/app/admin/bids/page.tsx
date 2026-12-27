"use client";

import React, { useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { PanelAccessGate, PanelShell } from "@/components/PanelShell";
import { ADMIN_NAV } from "@/lib/panel-nav";
import { apiFetch, ApiError } from "@/lib/api";
import { BID_TYPES, INVESTOR_TYPE_GROUPS } from "@/lib/constants";
import { formatCompactINR, formatINR, normalizeBidStatus } from "@/lib/format";
import { useUI } from "@/lib/ui-context";

interface BizOption {
  _id: string;
  name: string;
  lifecycleStage: string;
  bidStatus?: string;
  bidType?: string;
  minBidAmountInr?: number;
  askingAmountInr?: number;
  fundingRaisedInr?: number;
  bidCount?: number;
  totalBidAmountInr?: number;
  adminBidAdjustCount?: number;
  adminBidAdjustAmountInr?: number;
}

interface BidItem {
  _id: string;
  investorName?: string;
  investorEmail?: string;
  investorType?: string;
  organization?: string;
  amountInr: number;
  equityPct?: number;
  bidType?: string;
  status: string;
  source?: string;
  createdAt?: string;
}

function Inner() {
  const { toast } = useUI();
  const [businesses, setBusinesses] = useState<BizOption[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [bids, setBids] = useState<BidItem[]>([]);
  const [summary, setSummary] = useState<Record<string, unknown> | null>(null);
  const [settings, setSettings] = useState({
    bidStatus: "open",
    bidType: "Equity",
    minBidAmountInr: "10000",
    askingAmountInr: "0",
    fundingRaisedInr: "0",
    adminBidAdjustCount: "0",
    adminBidAdjustAmountInr: "0",
  });
  const [savingSettings, setSavingSettings] = useState(false);
  const [addingBid, setAddingBid] = useState(false);
  const [newBid, setNewBid] = useState({
    investorName: "",
    investorEmail: "",
    investorType: "Angel Investor",
    organization: "",
    amountInr: "500000",
    equityPct: "",
    bidType: "Equity",
    status: "pending",
    message: "Added by Admin",
  });

  useEffect(() => {
    apiFetch<{ items: BizOption[] }>("/admin/businesses")
      .then((d) => {
        const list = d.items || [];
        setBusinesses(list);
        if (list[0]) setSelectedId(list[0]._id);
      })
      .catch(() => {});
  }, []);

  const loadBidsFor = (bizId: string) => {
    if (!bizId) return;
    apiFetch<{ bids: BidItem[]; summary: Record<string, unknown> }>(`/admin/businesses/${bizId}/bids`)
      .then((d) => {
        setBids(d.bids || []);
        setSummary(d.summary || null);
        const s = d.summary || {};
        const biz = businesses.find((b) => b._id === bizId);
        setSettings({
          bidStatus: String(s.bidStatus || biz?.bidStatus || "open"),
          bidType: String(s.bidType || biz?.bidType || "Equity"),
          minBidAmountInr: String(s.minBidAmountInr ?? biz?.minBidAmountInr ?? 10000),
          askingAmountInr: String(biz?.askingAmountInr ?? 0),
          fundingRaisedInr: String(biz?.fundingRaisedInr ?? 0),
          adminBidAdjustCount: String(s.adminBidAdjustCount ?? 0),
          adminBidAdjustAmountInr: String(s.adminBidAdjustAmountInr ?? 0),
        });
      })
      .catch(() => {});
  };

  useEffect(() => {
    if (selectedId) loadBidsFor(selectedId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId]);

  const saveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedId) return;
    setSavingSettings(true);
    try {
      await apiFetch(`/admin/businesses/${selectedId}/bid-settings`, {
        method: "PATCH",
        body: JSON.stringify({
          bidStatus: settings.bidStatus,
          bidType: settings.bidType,
          minBidAmountInr: Number(settings.minBidAmountInr || 0),
          askingAmountInr: Number(settings.askingAmountInr || 0),
          fundingRaisedInr: Number(settings.fundingRaisedInr || 0),
          adminBidAdjustCount: Number(settings.adminBidAdjustCount || 0),
          adminBidAdjustAmountInr: Number(settings.adminBidAdjustAmountInr || 0),
        }),
      });
      toast("Bid settings updated & stats synced.", "success");
      loadBidsFor(selectedId);
    } catch (err) {
      toast((err as ApiError).message || "Failed to save bid settings.", "error");
    } finally {
      setSavingSettings(false);
    }
  };

  const addAdminBid = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedId) return;
    setAddingBid(true);
    try {
      await apiFetch(`/admin/businesses/${selectedId}/bids`, {
        method: "POST",
        body: JSON.stringify({
          ...newBid,
          amountInr: Number(newBid.amountInr || 0),
          equityPct: Number(newBid.equityPct || 0),
        }),
      });
      toast("Admin bid record added & competing bidders notified.", "success");
      setNewBid((p) => ({ ...p, investorName: "", investorEmail: "", organization: "", equityPct: "" }));
      loadBidsFor(selectedId);
    } catch (err) {
      toast((err as ApiError).message || "Unable to add bid.", "error");
    } finally {
      setAddingBid(false);
    }
  };

  const deleteBid = async (id: string) => {
    try {
      await apiFetch(`/admin/bids/${id}`, { method: "DELETE" });
      toast("Bid deleted & stats recalculated.", "success");
      loadBidsFor(selectedId);
    } catch {
      toast("Unable to delete bid.", "error");
    }
  };

  const updateBidStatus = async (id: string, status: string) => {
    try {
      await apiFetch(`/bids/${id}/status`, { method: "PATCH", body: JSON.stringify({ status }) });
      toast(`Bid status updated to ${status}.`, "success");
      loadBidsFor(selectedId);
    } catch {
      toast("Unable to update bid status.", "error");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#0a2e24] dark:text-slate-50">Bid Control Desk</h1>
          <p className="text-xs text-slate-500">
            Configure bidding status, instrument, base adjustments, and manage investor bids per business.
          </p>
        </div>
        <select
          value={selectedId}
          onChange={(e) => setSelectedId(e.target.value)}
          className="h-10 min-w-[260px] rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold"
        >
          {businesses.map((b) => (
            <option key={b._id} value={b._id}>
              {b.name} ({b.lifecycleStage})
            </option>
          ))}
        </select>
      </div>

      {summary && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="ba-card p-4">
            <p className="text-[11px] text-slate-500">Total Bid Count</p>
            <p className="mt-1 text-2xl font-bold text-[#0a2e24]">{Number(summary.bidCount || 0)}</p>
          </div>
          <div className="ba-card p-4">
            <p className="text-[11px] text-slate-500">Total Bid Volume</p>
            <p className="mt-1 text-2xl font-bold text-[#1d5744]">{formatCompactINR(Number(summary.totalBidAmountInr || 0))}</p>
          </div>
          <div className="ba-card p-4">
            <p className="text-[11px] text-slate-500">Live Platform Bids</p>
            <p className="mt-1 text-2xl font-bold text-slate-900">{Number(summary.liveBidCount || 0)}</p>
          </div>
          <div className="ba-card p-4">
            <p className="text-[11px] text-slate-500">Base Adjust Count</p>
            <p className="mt-1 text-2xl font-bold text-slate-900">{Number(summary.adminBidAdjustCount || 0)}</p>
          </div>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <form onSubmit={saveSettings} className="ba-card space-y-3.5 p-5 text-xs">
          <h2 className="text-sm font-bold text-[#0a2e24]">Round &amp; Bid Settings</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="font-semibold text-slate-700">
              Bid Status
              <select value={settings.bidStatus} onChange={(e) => setSettings((s) => ({ ...s, bidStatus: e.target.value }))} className="mt-1 h-9 w-full rounded-lg border border-slate-200 px-2.5">
                <option value="open">Bidding Open</option>
                <option value="closing_soon">Closing Soon</option>
                <option value="closed">Bidding Closed</option>
              </select>
            </label>
            <label className="font-semibold text-slate-700">
              Default Bid Type
              <select value={settings.bidType} onChange={(e) => setSettings((s) => ({ ...s, bidType: e.target.value }))} className="mt-1 h-9 w-full rounded-lg border border-slate-200 px-2.5">
                {BID_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </label>
            <label className="font-semibold text-slate-700">
              Min Suggested Bid (₹)
              <input type="number" min={0} value={settings.minBidAmountInr} onChange={(e) => setSettings((s) => ({ ...s, minBidAmountInr: e.target.value }))} className="mt-1 h-9 w-full rounded-lg border border-slate-200 px-2.5" />
            </label>
            <label className="font-semibold text-slate-700">
              Funding Ask (₹)
              <input type="number" min={0} value={settings.askingAmountInr} onChange={(e) => setSettings((s) => ({ ...s, askingAmountInr: e.target.value }))} className="mt-1 h-9 w-full rounded-lg border border-slate-200 px-2.5" />
            </label>
            <label className="font-semibold text-slate-700">
              Funding Raised (₹)
              <input type="number" min={0} value={settings.fundingRaisedInr} onChange={(e) => setSettings((s) => ({ ...s, fundingRaisedInr: e.target.value }))} className="mt-1 h-9 w-full rounded-lg border border-slate-200 px-2.5" />
            </label>
            <label className="font-semibold text-slate-700">
              External Bid Count Adjust
              <input type="number" min={0} value={settings.adminBidAdjustCount} onChange={(e) => setSettings((s) => ({ ...s, adminBidAdjustCount: e.target.value }))} className="mt-1 h-9 w-full rounded-lg border border-slate-200 px-2.5" />
            </label>
            <label className="font-semibold text-slate-700 sm:col-span-2">
              External Bid Amount Adjust (₹)
              <input type="number" min={0} value={settings.adminBidAdjustAmountInr} onChange={(e) => setSettings((s) => ({ ...s, adminBidAdjustAmountInr: e.target.value }))} className="mt-1 h-9 w-full rounded-lg border border-slate-200 px-2.5" />
            </label>
          </div>
          <button disabled={savingSettings} className="ba-btn-primary h-9 rounded-lg px-5 font-semibold disabled:opacity-60">
            {savingSettings ? "Saving..." : "Save Bid Settings"}
          </button>
        </form>

        <form onSubmit={addAdminBid} className="ba-card space-y-3.5 p-5 text-xs">
          <h2 className="text-sm font-bold text-[#0a2e24]">Add Offline / Admin Bid Record</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <input required placeholder="Investor Name *" value={newBid.investorName} onChange={(e) => setNewBid((p) => ({ ...p, investorName: e.target.value }))} className="h-9 rounded-lg border border-slate-200 px-2.5" />
            <input placeholder="Email (optional)" value={newBid.investorEmail} onChange={(e) => setNewBid((p) => ({ ...p, investorEmail: e.target.value }))} className="h-9 rounded-lg border border-slate-200 px-2.5" />
            <select value={newBid.investorType} onChange={(e) => setNewBid((p) => ({ ...p, investorType: e.target.value }))} className="h-9 rounded-lg border border-slate-200 px-2.5">
              {INVESTOR_TYPE_GROUPS.map((g) => (
                <optgroup key={g.group} label={g.group}>
                  {g.types.map((t) => <option key={t} value={t}>{t}</option>)}
                </optgroup>
              ))}
            </select>
            <input placeholder="Firm / Org" value={newBid.organization} onChange={(e) => setNewBid((p) => ({ ...p, organization: e.target.value }))} className="h-9 rounded-lg border border-slate-200 px-2.5" />
            <input required type="number" min={1} placeholder="Amount (₹) *" value={newBid.amountInr} onChange={(e) => setNewBid((p) => ({ ...p, amountInr: e.target.value }))} className="h-9 rounded-lg border border-slate-200 px-2.5" />
            <input type="number" step="0.1" min={0} placeholder="Equity %" value={newBid.equityPct} onChange={(e) => setNewBid((p) => ({ ...p, equityPct: e.target.value }))} className="h-9 rounded-lg border border-slate-200 px-2.5" />
            <select value={newBid.bidType} onChange={(e) => setNewBid((p) => ({ ...p, bidType: e.target.value }))} className="h-9 rounded-lg border border-slate-200 px-2.5">
              {BID_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
            <select value={newBid.status} onChange={(e) => setNewBid((p) => ({ ...p, status: e.target.value }))} className="h-9 rounded-lg border border-slate-200 px-2.5">
              <option value="pending">Pending</option>
              <option value="reviewed">Reviewed</option>
              <option value="connected">Connected</option>
              <option value="invested">Invested</option>
              <option value="declined">Declined</option>
            </select>
          </div>
          <button disabled={addingBid} className="vuronix-gradient-btn inline-flex h-9 items-center gap-1.5 rounded-lg px-5 font-semibold text-white disabled:opacity-60">
            <Plus size={14} /> {addingBid ? "Adding..." : "Add Bid Record"}
          </button>
        </form>
      </div>

      <div className="ba-card overflow-x-auto">
        <table className="w-full min-w-[720px] text-left text-xs">
          <thead className="bg-[#faf8f4] text-[11px] uppercase text-slate-500">
            <tr>
              <th className="px-5 py-3">Investor</th>
              <th className="px-5 py-3">Type</th>
              <th className="px-5 py-3 text-right">Amount</th>
              <th className="px-5 py-3 text-center">Equity</th>
              <th className="px-5 py-3">Source</th>
              <th className="px-5 py-3">Status</th>
              <th className="px-5 py-3 text-right">Delete</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {bids.length === 0 ? (
              <tr><td colSpan={7} className="px-5 py-10 text-center text-slate-500">No bids on this business yet.</td></tr>
            ) : (
              bids.map((b) => (
                <tr key={b._id} className="hover:bg-[#faf8f4]/60">
                  <td className="px-5 py-3.5">
                    <p className="font-semibold text-slate-950">{b.investorName}</p>
                    <p className="text-[10px] text-slate-500">{b.investorEmail}</p>
                  </td>
                  <td className="px-5 py-3.5">{b.investorType} · {b.bidType}</td>
                  <td className="px-5 py-3.5 text-right font-bold tabular-nums">{formatINR(b.amountInr)}</td>
                  <td className="px-5 py-3.5 text-center">{b.equityPct ? `${b.equityPct}%` : "—"}</td>
                  <td className="px-5 py-3.5 uppercase text-[10px] font-bold text-slate-500">{b.source || "investor"}</td>
                  <td className="px-5 py-3.5">
                    <select
                      value={normalizeBidStatus(b.status)}
                      onChange={(e) => updateBidStatus(b._id, e.target.value)}
                      className="h-7 rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-semibold"
                    >
                      <option value="pending">Pending</option>
                      <option value="reviewed">Reviewed</option>
                      <option value="connected">Connected</option>
                      <option value="invested">Invested</option>
                      <option value="declined">Declined</option>
                    </select>
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <button type="button" onClick={() => deleteBid(b._id)} className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-red-200 bg-red-50 text-red-600 hover:bg-red-100">
                      <Trash2 size={12} />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function AdminBidsPage() {
  return (
    <PanelAccessGate allowedRoles={["admin"]} panelTitle="Admin Console">
      <PanelShell title="Admin Console" subtitle="Bid control desk" links={ADMIN_NAV}>
        <Inner />
      </PanelShell>
    </PanelAccessGate>
  );
}
