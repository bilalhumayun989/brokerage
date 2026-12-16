import type { MetadataRoute } from "next";
import { getAppUrl } from "@/lib/site-url";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    {
      url: new URL("/privacy-policy", getAppUrl()).toString(),
      lastModified: new Date("2026-12-16"),
      changeFrequency: "yearly",
      priority: 0.3,
    },
  ];
}
