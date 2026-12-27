"use client";

import React, { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { BrandLoader } from "./SharedBits";

interface CmsItem {
  _id: string;
  title: string;
  subtitle: string;
  body: string;
}

export function CmsSectionPage({
  section,
  title,
  description,
}: {
  section: "service" | "testimonial" | "faq" | "partner" | "career";
  title: string;
  description: string;
}) {
  const [items, setItems] = useState<CmsItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<{ items: CmsItem[] }>(`/cms/content/${section}`)
      .then((d) => setItems(d.items || []))
      .finally(() => setLoading(false));
  }, [section]);

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <h1 className="text-3xl font-bold tracking-tight text-[#0a2e24] dark:text-slate-50">{title}</h1>
      <p className="mt-2 max-w-2xl text-sm text-slate-600 dark:text-slate-400">{description}</p>

      {loading ? (
        <BrandLoader />
      ) : (
        <div className={`mt-8 grid gap-4 ${section === "faq" ? "grid-cols-1" : "sm:grid-cols-2"}`}>
          {items.map((item) => (
            <div key={item._id} className="ba-card p-5">
              {item.subtitle && (
                <span className="rounded bg-[#eef3e8] px-2 py-0.5 text-[10px] font-semibold text-[#0a2e24] dark:bg-emerald-950 dark:text-emerald-300">
                  {item.subtitle}
                </span>
              )}
              <h2 className="mt-2 text-base font-bold text-[#0a2e24] dark:text-slate-50">{item.title}</h2>
              {item.body && (
                <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">{item.body}</p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
