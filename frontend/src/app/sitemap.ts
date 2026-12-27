import type { MetadataRoute } from "next";

const SITE = process.env.NEXT_PUBLIC_SITE_URL || "https://www.businessally.in";
const API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticPaths = [
    "",
    "/businesses",
    "/investors",
    "/consultancy",
    "/founders",
    "/co-founders",
    "/courses",
    "/events",
    "/blog",
    "/services",
    "/about",
    "/careers",
    "/partners",
    "/testimonials",
    "/faqs",
    "/contact",
  ];

  const entries: MetadataRoute.Sitemap = staticPaths.map((p) => ({
    url: `${SITE}${p}`,
    lastModified: new Date(),
    changeFrequency: p === "" ? "daily" : "weekly",
    priority: p === "" ? 1 : 0.8,
  }));

  try {
    const res = await fetch(`${API}/api/v1/blogs/sitemap-entries`, {
      next: { revalidate: 300 },
    });
    if (res.ok) {
      const data = await res.json();
      for (const post of data.posts || []) {
        entries.push({
          url: `${SITE}/blog/${post.slug}`,
          lastModified: new Date(post.updatedAt || post.publishAt),
          changeFrequency: "weekly",
          priority: 0.7,
        });
      }
    }
  } catch {
    // ignore during static build
  }

  return entries;
}
