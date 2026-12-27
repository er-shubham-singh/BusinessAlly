"use client";

import React from "react";
import { formatINR } from "@/lib/format";

export interface FieldChange {
  field: string;
  label?: string;
  oldValue: unknown;
  newValue: unknown;
}

const CURRENCY_FIELDS = new Set(["revenueInr", "valuationInr", "askingAmountInr"]);

function renderValue(field: string, value: unknown, isNew: boolean) {
  if (value === undefined || value === null || value === "" || value === "(Empty)" || value === "(None)") {
    return <span className="italic text-slate-400">(Empty)</span>;
  }
  if (field === "coverImage") {
    const str = String(value);
    if (str.startsWith("http") || str.startsWith("data:image/")) {
      return (
        <img
          src={str}
          alt={isNew ? "New thumbnail" : "Previous thumbnail"}
          className="mt-1 h-16 w-24 rounded-lg border border-slate-200 object-cover"
        />
      );
    }
  }
  if (CURRENCY_FIELDS.has(field) && !Number.isNaN(Number(value))) {
    return <span>{formatINR(Number(value))}</span>;
  }
  if (field === "website") {
    const href = /^https?:\/\//i.test(String(value)) ? String(value) : `https://${value}`;
    return (
      <a href={href} target="_blank" rel="noreferrer" className="break-all underline decoration-dotted">
        {String(value)}
      </a>
    );
  }
  return <span className="whitespace-pre-line break-words">{String(value)}</span>;
}

export function BusinessChangesDiff({
  changes = [],
  submittedAt,
}: {
  changes?: FieldChange[];
  submittedAt?: string;
}) {
  if (!Array.isArray(changes) || changes.length === 0) {
    return (
      <div className="rounded-xl border border-indigo-200/70 bg-indigo-50/50 px-3.5 py-2.5 text-xs text-indigo-800">
        Business owner submitted updates for Admin re-approval. Review details before approving.
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-[#c8d4b4] bg-[#f2f5ec]/60">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#d7dec9] bg-[#e9eee0] px-4 py-2">
        <p className="text-xs font-semibold text-[#0a2e24]">
          Updated Fields ({changes.length}) — Before → After
        </p>
        {submittedAt && (
          <span className="text-[11px] font-medium text-[#3f6354]">
            Updated {new Date(submittedAt).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
          </span>
        )}
      </div>

      <div className="divide-y divide-[#d7dec9]/70">
        {changes.map((item, idx) => (
          <div key={`${item.field}-${idx}`} className="grid gap-2 px-4 py-2.5 text-xs sm:grid-cols-[150px_1fr_1fr] sm:items-start">
            <p className="font-semibold text-slate-800">{item.label || item.field}</p>
            <div className="rounded-lg border border-red-200/70 bg-red-50/70 px-2.5 py-1.5 text-red-900/80">
              <span className="mb-0.5 block text-[10px] font-semibold uppercase tracking-wider text-red-600">
                Previous
              </span>
              <div className="line-through decoration-red-400/70">{renderValue(item.field, item.oldValue, false)}</div>
            </div>
            <div className="rounded-lg border border-emerald-200/80 bg-emerald-50/80 px-2.5 py-1.5 text-emerald-950">
              <span className="mb-0.5 block text-[10px] font-semibold uppercase tracking-wider text-emerald-700">
                New Value
              </span>
              <div className="font-medium">{renderValue(item.field, item.newValue, true)}</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
