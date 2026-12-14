// Google Analytics for the PUBLIC pages only. It is loaded by src/components/consent/Analytics.tsx after the visitor allows it in the
// cookie banner, and never before. No address here may carry personal or search data:
//   - the pages after sign-in are excluded (their addresses hold company numbers and searches),
//   - /login is excluded (its ?next= holds the address the person was sent from), and so are the password pages.

// The "director.ltd" web stream (not the UK.company one). A measurement ID is public: it is visible in every page that uses it.
export const GA_ID = "G-WSWDRQW2JT";
export const GA_COOKIES = ["_ga", `_ga_${GA_ID.slice(2)}`];
const GA_HOSTS = ["director.ltd", "www.director.ltd"];
const GA_PAGES = ["/", "/about", "/contact", "/register", "/privacy-policy", "/cookie-policy"];

// Only on the real website, so work on a developer's computer or a test server never appears in the figures.
export const isAnalyticsHost = (hostname: string) => GA_HOSTS.includes(hostname);
export const isAnalyticsPage = (pathname: string) => GA_PAGES.includes(pathname.length > 1 ? pathname.replace(/\/$/, "") : pathname);

// What Google is told about where the visitor came from: another website's address, or just our own front address for a page of this
// site (whose full address could be a signed-in page).
export function safeReferrer(referrer: string, origin: string): string {
  try {
    return !referrer || new URL(referrer).origin !== origin ? referrer : `${origin}/`;
  } catch {
    return "";
  }
}

// Of a page's query string, only the standard campaign labels (utm_source, ...) are passed on; anything else is dropped.
export function campaignQuery(search: string): string {
  const keep = new URLSearchParams([...new URLSearchParams(search)].filter(([k]) => /^utm_[a-z_]+$/.test(k))).toString();
  return keep ? `?${keep}` : "";
}
