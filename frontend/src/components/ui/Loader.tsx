"use client";

import React from "react";

export function Spinner({
  size = "md",
  tone = "pine",
  className = "",
}: {
  size?: "xs" | "sm" | "md" | "lg" | "xl";
  tone?: "pine" | "white" | "emerald" | "slate";
  className?: string;
}) {
  const sizeClass =
    size === "xs"
      ? "h-3.5 w-3.5 border-2"
      : size === "sm"
        ? "h-4 w-4 border-2"
        : size === "lg"
          ? "h-10 w-10 border-[3px]"
          : size === "xl"
            ? "h-12 w-12 border-[3px]"
            : "h-6 w-6 border-[2.5px]";

  const toneClass =
    tone === "white"
      ? "border-white/30 border-t-white"
      : tone === "emerald"
        ? "border-emerald-200 border-t-emerald-600"
        : tone === "slate"
          ? "border-slate-300 border-t-slate-900 dark:border-slate-700 dark:border-t-slate-100"
          : "border-[#dce4c9] border-t-[#0a2e24] dark:border-slate-700 dark:border-t-[#9ee0b5]";

  return (
    <span
      role="status"
      aria-label="Loading"
      className={`inline-block shrink-0 animate-spin rounded-full ${sizeClass} ${toneClass} ${className}`}
    />
  );
}

export function ButtonLoader({
  label = "Loading...",
  tone = "white",
  size = "sm",
}: {
  label?: string;
  tone?: "pine" | "white" | "emerald" | "slate";
  size?: "xs" | "sm" | "md" | "lg" | "xl";
}) {
  return (
    <span className="inline-flex items-center justify-center gap-2">
      <Spinner size={size} tone={tone} />
      <span>{label}</span>
    </span>
  );
}

export function PageLoader({
  title = "Loading PairWork",
  subtitle = "Please wait a moment...",
  fullScreen = true,
}: {
  title?: string;
  subtitle?: string;
  fullScreen?: boolean;
}) {
  return (
    <div
      className={`flex flex-col items-center justify-center px-5 py-12 ${
        fullScreen ? "min-h-[75vh] w-full bg-[#faf8f4]/70 dark:bg-[#081511]" : "min-h-[260px] w-full"
      }`}
    >
      <div className="vuronix-surface flex w-full max-w-sm flex-col items-center rounded-3xl border border-slate-200/80 bg-white/95 px-8 py-9 text-center shadow-xl shadow-emerald-950/5 backdrop-blur-md dark:border-slate-800 dark:bg-[#0e1f19]/95">
        <div className="relative flex h-20 w-20 items-center justify-center">
          <span className="absolute inset-0 animate-ping rounded-full bg-emerald-500/15" />
          <span className="absolute inset-1 animate-spin rounded-full border-[3px] border-[#dce4c9] border-r-[#1d6f42] border-t-[#0a2e24] dark:border-slate-700 dark:border-r-[#4fa068] dark:border-t-[#9ee0b5]" />
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0a2e24] text-xs font-extrabold tracking-tight text-[#dce4c9] dark:bg-[#1d5744]">
            PW
          </span>
        </div>
        <p className="mt-4 text-sm font-semibold tracking-tight text-[#0a2e24] dark:text-[#dce4c9]">
          PairWork
        </p>
        <p className="mt-1 text-base font-semibold text-slate-950 dark:text-slate-50">{title}</p>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{subtitle}</p>
        <div className="mt-4 flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#0a2e24] [animation-delay:0ms] dark:bg-[#dce4c9]" />
          <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#1d6f42] [animation-delay:150ms] dark:bg-[#9ee0b5]" />
          <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#6d8a64] [animation-delay:300ms]" />
        </div>
      </div>
    </div>
  );
}

export function OverlayLoader({
  title = "Saving changes...",
  subtitle = "Updating your listing securely",
}: {
  title?: string;
  subtitle?: string;
}) {
  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-sm">
      <div className="vuronix-surface flex w-full max-w-xs flex-col items-center rounded-2xl border border-slate-200 bg-white px-7 py-7 text-center shadow-2xl dark:border-slate-700 dark:bg-[#0e1f19]">
        <div className="relative flex h-16 w-16 items-center justify-center">
          <span className="absolute inset-0 animate-spin rounded-full border-[3px] border-[#dce4c9] border-t-[#0a2e24] dark:border-slate-700 dark:border-t-[#9ee0b5]" />
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0a2e24] text-[11px] font-extrabold tracking-tight text-[#dce4c9] dark:bg-[#1d5744]">
            PW
          </span>
        </div>
        <p className="mt-3 text-xs font-semibold tracking-tight text-[#0a2e24] dark:text-[#dce4c9]">
          PairWork
        </p>
        <p className="mt-1 text-sm font-semibold text-slate-950 dark:text-slate-50">{title}</p>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{subtitle}</p>
      </div>
    </div>
  );
}

export function CardSkeletonGrid({ count = 6 }: { count?: number }) {
  return (
    <div className="mx-auto mt-6 grid w-full max-w-full gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="w-full min-w-0 max-w-full animate-pulse overflow-hidden rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5 dark:border-slate-800 dark:bg-[#0e1f19]"
        >
          <div className="h-36 w-full rounded-lg bg-[#f0f3ee] dark:bg-slate-800/80" />
          <div className="mt-4 space-y-2.5">
            <div className="flex items-center justify-between gap-3">
              <div className="h-5 w-2/3 rounded-lg bg-slate-200/80 dark:bg-slate-800" />
              <div className="h-5 w-16 rounded-full bg-[#f0f3ee] dark:bg-emerald-950/60" />
            </div>
            <div className="h-3.5 w-1/2 rounded bg-slate-100 dark:bg-slate-800/60" />
            <div className="h-3.5 w-full rounded bg-slate-100 dark:bg-slate-800/60" />
            <div className="h-3.5 w-5/6 rounded bg-slate-100 dark:bg-slate-800/60" />
            <div className="mt-3 h-10 w-full rounded-lg bg-[#f0f3ee]/80 dark:bg-emerald-950/40" />
          </div>
          <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3.5 dark:border-slate-800">
            <div className="h-4 w-20 rounded bg-slate-100 dark:bg-slate-800/70" />
            <div className="h-8 w-24 rounded-full bg-slate-200/80 dark:bg-slate-800" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function TableSkeleton({ rows = 5, cols = 5 }: { rows?: number; cols?: number }) {
  return (
    <div className="animate-pulse divide-y divide-slate-100 p-4 dark:divide-slate-800">
      {Array.from({ length: rows }).map((_, rIdx) => (
        <div
          key={rIdx}
          className="grid gap-4 py-3.5"
          style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
        >
          {Array.from({ length: cols }).map((__, cIdx) => (
            <div key={cIdx} className="h-4 rounded-lg bg-slate-200/75 dark:bg-slate-800/75" />
          ))}
        </div>
      ))}
    </div>
  );
}
