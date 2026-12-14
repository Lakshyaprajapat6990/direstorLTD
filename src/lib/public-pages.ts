import { appBaseUrl } from "@/lib/mail";

// What search engines are told about: used by src/app/sitemap.ts and src/app/robots.ts.
const LIVE_SITE = "https://director.ltd";

// The public address of the site. These files are built once, so a missing or local (http) setting must never put a
// localhost address in front of Google: the real address is used instead.
export function siteOrigin(): string {
  const base = appBaseUrl();
  return base?.startsWith("https://") ? base : LIVE_SITE;
}

// Every page a visitor can open without signing in and that is worth finding in a search. Add a new public page here.
export const PUBLIC_PAGES = ["/", "/about", "/contact", "/register", "/login", "/privacy-policy", "/cookie-policy"] as const;

// Signed-in areas and technical addresses: nothing for a search engine to show. (Access itself is enforced by the sign-in
// checks, never by robots.txt.)
export const PRIVATE_PATHS = [
  "/api/", "/admin", "/calendar", "/companies", "/dashboard", "/find-companies", "/red-flags", "/reports", "/reset-password", "/saved",
  "/settings", "/timesheets", "/trash", "/users", "/watches", "/website-preview", "/work",
];
