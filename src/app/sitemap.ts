import type { MetadataRoute } from "next";
import { getAdminClient } from "@/lib/supabase/admin";

const BASE = process.env.NEXT_PUBLIC_SITE_URL || "https://opc.group";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${BASE}/`, lastModified: now, changeFrequency: "daily", priority: 1.0 },
    { url: `${BASE}/plaza`, lastModified: now, changeFrequency: "hourly", priority: 0.9 },
    { url: `${BASE}/communities`, lastModified: now, changeFrequency: "daily", priority: 0.9 },
    { url: `${BASE}/news`, lastModified: now, changeFrequency: "hourly", priority: 0.8 },
    { url: `${BASE}/radar`, lastModified: now, changeFrequency: "weekly", priority: 0.7 },
    { url: `${BASE}/events`, lastModified: now, changeFrequency: "daily", priority: 0.8 },
    { url: `${BASE}/tools`, lastModified: now, changeFrequency: "weekly", priority: 0.7 },
    { url: `${BASE}/venues`, lastModified: now, changeFrequency: "weekly", priority: 0.7 },
    { url: `${BASE}/agents`, lastModified: now, changeFrequency: "weekly", priority: 0.6 },
    { url: `${BASE}/about`, lastModified: now, changeFrequency: "monthly", priority: 0.5 },
    { url: `${BASE}/faq`, lastModified: now, changeFrequency: "monthly", priority: 0.4 },
    { url: `${BASE}/data`, lastModified: now, changeFrequency: "daily", priority: 0.6 },
  ];

  const admin = getAdminClient();
  if (!admin) return staticRoutes;

  // Add dynamic detail pages (last 100 of each)
  const detailPages: MetadataRoute.Sitemap = [];

  for (const table of ["communities", "products", "news", "events", "tools", "venues", "radar_issues"] as const) {
    try {
      const { data } = await admin
        .from(table)
        .select("slug, updated_at, created_at")
        .order("updated_at", { ascending: false })
        .limit(100);
      if (!data) continue;
      const slugField = table === "products" ? "slug" : "slug";
      const dateField = "updated_at" as const;
      for (const r of data as unknown as Array<Record<string, string>>) {
        const slug = r[slugField];
        const dt = r[dateField] || r.created_at || now.toISOString();
        if (!slug) continue;
        detailPages.push({
          url: `${BASE}/${table === "radar_issues" ? "radar" : table === "products" ? "plaza" : table}/${slug}`,
          lastModified: new Date(dt),
          changeFrequency: "weekly",
          priority: 0.6,
        });
      }
    } catch {
      // continue
    }
  }

  return [...staticRoutes, ...detailPages];
}
