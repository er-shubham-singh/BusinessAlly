"use client";

import React, { useEffect } from "react";
import { SlidersHorizontal, X } from "lucide-react";

export function FilterTriggerButton({
  activeCount,
  onClick,
}: {
  activeCount: number;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex h-10 shrink-0 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-semibold text-[#0a2e24] transition hover:border-[#1d5744] hover:bg-[#eef3e8] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:border-emerald-500"
    >
      <SlidersHorizontal className="h-3.5 w-3.5" />
      <span>Filters</span>
      {activeCount > 0 && (
        <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[#0a2e24] px-1.5 text-[10px] font-bold text-[#dce4c9] dark:bg-emerald-500 dark:text-slate-950">
          {activeCount}
        </span>
      )}
    </button>
  );
}

export function ActiveFilterChips({
  chips,
  onClearAll,
}: {
  chips: { label: string; onRemove: () => void }[];
  onClearAll?: () => void;
}) {
  if (!chips.length) return null;
  return (
    <div className="mt-3 flex flex-wrap items-center gap-2">
      {chips.map((chip) => (
        <button
          key={chip.label}
          type="button"
          onClick={chip.onRemove}
          className="inline-flex items-center gap-1.5 rounded-full bg-[#eef3e8] px-3 py-1 text-xs font-medium text-[#0a2e24] transition hover:bg-[#dce4c9] dark:bg-emerald-950/60 dark:text-emerald-200"
        >
          <span>{chip.label}</span>
          <X className="h-3 w-3 opacity-75" />
        </button>
      ))}
      {onClearAll && (
        <button
          type="button"
          onClick={onClearAll}
          className="text-xs font-semibold text-[#1d5744] hover:underline dark:text-emerald-400"
        >
          Clear all
        </button>
      )}
    </div>
  );
}

export function FilterDrawer({
  open,
  title = "Filters",
  onClose,
  onReset,
  onApply,
  children,
}: {
  open: boolean;
  title?: string;
  onClose: () => void;
  onReset: () => void;
  onApply: () => void;
  children: React.ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[95] flex items-end justify-center md:items-stretch md:justify-end">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-950/50 backdrop-blur-[2px]"
        onClick={onClose}
      />

      {/* Mobile bottom sheet (`rounded-t-3xl max-h-[86dvh]`) / Desktop right drawer (`h-dvh max-w-sm border-l rounded-none`) */}
      <div className="animate-slide-up md:animate-slide-right relative z-10 flex max-h-[86dvh] w-full flex-col rounded-t-3xl border-t border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-950 md:h-dvh md:max-h-dvh md:max-w-sm md:rounded-none md:border-l md:border-t-0">
        {/* Mobile drag handle pill */}
        <div className="flex justify-center pt-2.5 md:hidden">
          <span className="h-1.5 w-10 rounded-full bg-slate-300 dark:bg-slate-700" />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
          <h2 className="text-sm font-bold text-[#0a2e24] dark:text-slate-50">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close filters"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-[#eef3e8] dark:border-slate-700 dark:text-slate-300"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">{children}</div>

        {/* Sticky Footer */}
        <div className="grid shrink-0 grid-cols-2 gap-3 border-t border-slate-200 bg-[#faf8f4] px-5 py-3.5 dark:border-slate-800 dark:bg-slate-900">
          <button
            type="button"
            onClick={onReset}
            className="h-10 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
          >
            Reset All
          </button>
          <button
            type="button"
            onClick={onApply}
            className="ba-btn-primary h-10 rounded-xl text-xs font-semibold"
          >
            Apply Filters
          </button>
        </div>
      </div>
    </div>
  );
}
