import type { MetadataRoute } from "next";
import { PRIVATE_PATHS, siteOrigin } from "@/lib/public-pages";

// /robots.txt - public pages may be read, signed-in areas are skipped, and the sitemap is announced.
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/", disallow: PRIVATE_PATHS }, sitemap: `${siteOrigin()}/sitemap.xml` };
}
