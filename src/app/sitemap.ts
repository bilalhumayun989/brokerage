import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  const siteUrl = process.env.APP_URL || "http://localhost:3000";
  return [
    {
      url: new URL("/privacy-policy", siteUrl).toString(),
      lastModified: new Date("2026-12-16"),
      changeFrequency: "yearly",
      priority: 0.3,
    },
  ];
}
