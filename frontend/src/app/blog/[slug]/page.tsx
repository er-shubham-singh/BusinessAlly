import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Clock } from "lucide-react";
import { formatDateIN, SITE_URL } from "@/lib/format";

const API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";

async function fetchPost(slug: string) {
  try {
    const res = await fetch(`${API}/api/v1/blogs/${slug}`, { cache: "no-store" });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const data = await fetchPost(slug);
  if (!data?.post) return { title: "Article Not Found" };
  const p = data.post;
  return {
    title: p.seoTitle || p.title,
    description: p.seoDescription || p.excerpt,
    alternates: { canonical: `${SITE_URL}/blog/${p.slug}` },
    openGraph: {
      title: p.seoTitle || p.title,
      description: p.seoDescription || p.excerpt,
      url: `${SITE_URL}/blog/${p.slug}`,
      type: "article",
      publishedTime: p.publishAt,
      images: p.coverImage ? [{ url: p.coverImage }] : [],
    },
  };
}

export default async function BlogDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const data = await fetchPost(slug);
  if (!data?.post) notFound();
  const post = data.post;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: post.title,
    description: post.excerpt,
    image: post.coverImage || undefined,
    datePublished: post.publishAt,
    dateModified: post.updatedAt || post.publishAt,
    author: { "@type": "Person", name: post.authorName },
    publisher: { "@type": "Organization", name: "BusinessAlly", url: SITE_URL },
    mainEntityOfPage: `${SITE_URL}/blog/${post.slug}`,
  };

  return (
    <article className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <Link href="/blog" className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1d5744] hover:underline">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to Blog &amp; Insights
      </Link>

      <header className="mt-4">
        <span className="rounded bg-[#eef3e8] px-2.5 py-0.5 text-[11px] font-semibold text-[#0a2e24]">
          {post.category}
        </span>
        <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-[#0a2e24] dark:text-slate-50">
          {post.title}
        </h1>
        <p className="mt-3 text-base text-slate-600 dark:text-slate-300">{post.excerpt}</p>
        <div className="mt-4 flex flex-wrap items-center gap-4 border-b border-slate-200 pb-4 text-xs text-slate-500 dark:border-slate-800">
          <span>By <strong className="text-[#0a2e24] dark:text-slate-100">{post.authorName}</strong></span>
          <span>{formatDateIN(post.publishAt)}</span>
          <span className="inline-flex items-center gap-1"><Clock className="h-3.5 w-3.5" /> {post.readTimeMinutes} min read</span>
        </div>
      </header>

      {post.coverImage && (
        <div className="mt-6 aspect-[16/9] w-full overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800">
          <img src={post.coverImage} alt={post.title} className="h-full w-full object-cover" />
        </div>
      )}

      <div className="prose prose-slate mt-8 max-w-none whitespace-pre-line text-sm leading-7 text-slate-800 dark:prose-invert dark:text-slate-200">
        {post.content}
      </div>

      <div className="mt-10 rounded-xl border border-[#d7dec9] bg-[#f0f3ee] p-5 dark:border-slate-800 dark:bg-slate-900">
        <p className="text-sm font-bold text-[#0a2e24] dark:text-slate-50">Ready to put this into action?</p>
        <div className="mt-3 flex flex-wrap gap-2 text-xs font-semibold">
          <Link href="/businesses" className="ba-btn-primary rounded-lg px-4 py-2">Explore Businesses</Link>
          <Link href="/consultancy" className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-[#0a2e24] dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100">Book an Advisor</Link>
          <Link href="/courses" className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-[#0a2e24] dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100">Browse Courses</Link>
        </div>
      </div>
    </article>
  );
}
