import type { MetadataRoute } from "next";
import { site } from "@/lib/site";

/** robots.txt. Поки SITE_INDEXING ≠ "true" (до запуску) — сайт повністю закритий від пошуковиків. */
export default function robots(): MetadataRoute.Robots {
  if (!site.indexing) return { rules: { userAgent: "*", disallow: "/" } };
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/admin",
        "/api/",
        "/koshyk",
        "/oformlennia",
        "/kabinet",
        "/zamovlennia",
        "/ru/koshyk",
        "/ru/oformlennia",
        "/ru/kabinet",
        "/ru/zamovlennia",
      ],
    },
    sitemap: new URL("/sitemap.xml", site.url).toString(),
    host: site.url,
  };
}
