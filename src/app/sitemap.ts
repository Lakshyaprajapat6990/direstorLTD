import type { MetadataRoute } from "next";
import { PUBLIC_PAGES, siteOrigin } from "@/lib/public-pages";

// /sitemap.xml - the public pages, for Google Search Console and other search engines.
export default function sitemap(): MetadataRoute.Sitemap {
  const origin = siteOrigin();
  return PUBLIC_PAGES.map((path) => ({ url: path === "/" ? `${origin}/` : `${origin}${path}` }));
}
