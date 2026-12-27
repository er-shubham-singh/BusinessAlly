"use client";

import React, { useEffect, useState } from "react";
import { PanelAccessGate, PanelShell } from "@/components/PanelShell";
import { ADMIN_NAV } from "@/lib/panel-nav";
import { AUDIENCE_OPTIONS, BLOG_CATEGORIES } from "@/lib/constants";
import { apiFetch, ApiError } from "@/lib/api";
import { formatDateIN } from "@/lib/format";
import { useUI } from "@/lib/ui-context";

interface Post {
  _id: string;
  title: string;
  slug: string;
  category: string;
  status: string;
  publishAt: string;
  coverImage: string;
}

function BlogsInner() {
  const { toast } = useUI();
  const [posts, setPosts] = useState<Post[]>([]);
  const [form, setForm] = useState({
    title: "",
    excerpt: "",
    content: "",
    category: "Fundraising",
    coverImage: "",
    status: "published",
    publishAt: "",
    audienceTargets: ["all"],
  });

  const load = () => {
    apiFetch<{ items: Post[] }>("/blogs/admin/all")
      .then((d) => setPosts(d.items || []))
      .catch(() => {});
  };

  useEffect(() => {
    load();
  }, []);

  const toggleAudience = (id: string) => {
    setForm((prev) => {
      if (id === "none") return { ...prev, audienceTargets: ["none"] };
      const cleaned = prev.audienceTargets.filter((a) => a !== "none");
      return {
        ...prev,
        audienceTargets: cleaned.includes(id) ? cleaned.filter((a) => a !== id) : [...cleaned, id],
      };
    });
  };

  const createPost = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch("/blogs", {
        method: "POST",
        body: JSON.stringify({
          ...form,
          publishAt: form.status === "scheduled" && form.publishAt ? new Date(form.publishAt).toISOString() : new Date().toISOString(),
        }),
      });
      toast("Blog post saved!", "success");
      setForm({ title: "", excerpt: "", content: "", category: "Fundraising", coverImage: "", status: "published", publishAt: "", audienceTargets: ["all"] });
      load();
    } catch (err) {
      toast((err as ApiError).message || "Could not create article.", "error");
    }
  };

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-bold text-[#0a2e24] dark:text-slate-50">Scheduled SEO Blog</h1>
      <form onSubmit={createPost} className="ba-card space-y-3 p-5 text-xs">
        <div className="grid gap-3 sm:grid-cols-2">
          <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Article Title" className="h-10 rounded-lg border border-slate-200 px-3 dark:border-slate-700 dark:bg-slate-900" />
          <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="h-10 rounded-lg border border-slate-200 bg-white px-3 dark:border-slate-700 dark:bg-slate-900">
            {BLOG_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
        <input value={form.coverImage} onChange={(e) => setForm({ ...form, coverImage: e.target.value })} placeholder="Unique Cover Image URL (409 duplicate guard active)" className="h-10 w-full rounded-lg border border-slate-200 px-3 dark:border-slate-700 dark:bg-slate-900" />
        <input required value={form.excerpt} onChange={(e) => setForm({ ...form, excerpt: e.target.value })} placeholder="SEO Excerpt / Meta Description" className="h-10 w-full rounded-lg border border-slate-200 px-3 dark:border-slate-700 dark:bg-slate-900" />
        <textarea required rows={4} value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })} placeholder="Full article content..." className="w-full rounded-lg border border-slate-200 p-3 dark:border-slate-700 dark:bg-slate-900" />

        <div className="grid gap-3 sm:grid-cols-2">
          <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="h-10 rounded-lg border border-slate-200 bg-white px-3 dark:border-slate-700 dark:bg-slate-900">
            <option value="published">Publish Now</option>
            <option value="scheduled">Schedule Date &amp; Time</option>
            <option value="draft">Save as Draft</option>
          </select>
          {form.status === "scheduled" && (
            <input type="datetime-local" required value={form.publishAt} onChange={(e) => setForm({ ...form, publishAt: e.target.value })} className="h-10 rounded-lg border border-slate-200 px-3 dark:border-slate-700 dark:bg-slate-900" />
          )}
        </div>

        <div>
          <p className="mb-1.5 font-semibold">Selective Audience Broadcast:</p>
          <div className="flex flex-wrap gap-2">
            {AUDIENCE_OPTIONS.map((a) => (
              <button
                key={a.id}
                type="button"
                onClick={() => toggleAudience(a.id)}
                className={`rounded-full px-3 py-1 text-[11px] font-semibold ${
                  form.audienceTargets.includes(a.id) ? "bg-[#0a2e24] text-[#dce4c9]" : "border border-slate-200 dark:border-slate-700"
                }`}
              >
                {a.label}
              </button>
            ))}
          </div>
        </div>
        <button type="submit" className="ba-btn-primary rounded-lg px-5 py-2 font-semibold">Save Article</button>
      </form>

      <div className="ba-card overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#faf8f4] text-[11px] text-slate-500 dark:bg-slate-900">
            <tr>
              <th className="px-4 py-2.5">Title</th>
              <th className="px-4 py-2.5">Category</th>
              <th className="px-4 py-2.5">Status</th>
              <th className="px-4 py-2.5">Publish At</th>
              <th className="px-4 py-2.5">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {posts.map((p) => (
              <tr key={p._id}>
                <td className="px-4 py-3 font-semibold">{p.title}</td>
                <td className="px-4 py-3">{p.category}</td>
                <td className="px-4 py-3 uppercase text-[10px] font-bold">{p.status}</td>
                <td className="px-4 py-3 text-slate-500">{formatDateIN(p.publishAt)}</td>
                <td className="px-4 py-3">
                  <button type="button" onClick={async () => { await apiFetch(`/blogs/${p._id}`, { method: "DELETE" }); load(); }} className="text-red-600 hover:underline">Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function AdminBlogsPage() {
  return (
    <PanelAccessGate allowedRoles={["admin"]} panelTitle="Admin Console">
      <PanelShell title="Admin Console" subtitle="Scheduled SEO blog" links={ADMIN_NAV}>
        <BlogsInner />
      </PanelShell>
    </PanelAccessGate>
  );
}
