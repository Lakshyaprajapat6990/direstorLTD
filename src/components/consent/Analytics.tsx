"use client";

import { usePathname } from "next/navigation";
import { useEffect, useSyncExternalStore } from "react";
import { CONSENT_MAX_AGE_SECONDS } from "@/lib/consent";
import { campaignQuery, GA_COOKIES, GA_ID, isAnalyticsHost, isAnalyticsPage, safeReferrer } from "@/lib/analytics";
import { getConsentSnapshot, getServerConsentSnapshot, readConsent, subscribeConsent } from "./store";

// Loads Google Analytics after the visitor allowed it, on the real website and its public pages only (see src/lib/analytics.ts).
// Nothing is requested from Google before that. Mounted once, in the root layout.
type GaWindow = Window & { dataLayer?: unknown[] } & Record<`ga-disable-${string}`, boolean | undefined>;

let started = false;
let allowed = false;
let lastPage = "";

// Google's script only understands the real `arguments` object in its queue, not an array.
const send: (...args: unknown[]) => void = function () {
  const w = window as unknown as GaWindow;
  // eslint-disable-next-line prefer-rest-params
  (w.dataLayer = w.dataLayer ?? []).push(arguments);
};

// Counts one view of the public page now on screen. The address is sent without its query string. Sent from here for every page, so
// "Page changes based on browser history events" must stay OFF in the Analytics stream settings (it would count pages twice).
function countPage(pathname: string) {
  if (pathname === lastPage) return;
  const origin = window.location.origin;
  send("event", "page_view", {
    page_location: origin + pathname + (lastPage ? "" : campaignQuery(window.location.search)),
    page_title: document.title,
    page_referrer: lastPage ? origin + lastPage : safeReferrer(document.referrer, origin),
  });
  lastPage = pathname;
}

// Google's own off switch: while it is true the script sends nothing and sets no cookie.
function updateSwitch(pathname: string) {
  (window as unknown as GaWindow)[`ga-disable-${GA_ID}`] = !(allowed && isAnalyticsPage(pathname));
}

// The script records every in-page navigation by itself. These run BEFORE its own hooks (they are installed before it loads), so the
// switch is already off when someone moves from a public page to a signed-in one.
function watchNavigation() {
  for (const name of ["pushState", "replaceState"] as const) {
    const original = window.history[name].bind(window.history);
    window.history[name] = (data: unknown, unused: string, url?: string | URL | null) => {
      if (url != null) updateSwitch(new URL(url, window.location.href).pathname);
      original(data, unused, url);
    };
  }
  window.addEventListener("popstate", () => updateSwitch(window.location.pathname));
}

function start() {
  started = true;
  watchNavigation();
  send("consent", "default", { analytics_storage: "granted", ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied" });
  // These must come BEFORE "js": Google's script starts at that step, configures this stream
  // by itself and ignores options given later or only in a "config" call.
  send("set", {
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
    cookie_expires: CONSENT_MAX_AGE_SECONDS,
    send_page_view: false,
    page_location: window.location.origin + window.location.pathname,
    page_referrer: safeReferrer(document.referrer, window.location.origin),
  });
  send("js", new Date());
  send("config", GA_ID);
  const s = document.createElement("script");
  s.async = true;
  s.src = `https://www.googletagmanager.com/gtag/js?id=${GA_ID}`;
  document.head.appendChild(s);
}

// Google sets its cookies on the whole domain, so they are removed there as well as on this exact host.
function removeAnalyticsCookies() {
  for (const name of GA_COOKIES) {
    if (!document.cookie.split("; ").some((c) => c.startsWith(`${name}=`))) continue;
    for (const domain of ["", `; Domain=${window.location.hostname.replace(/^www\./, "")}`]) document.cookie = `${name}=; Max-Age=0; Path=/${domain}`;
  }
}

export function Analytics() {
  const pathname = usePathname();
  const raw = useSyncExternalStore(subscribeConsent, getConsentSnapshot, getServerConsentSnapshot);
  const known = raw !== null;
  const granted = readConsent(raw)?.analytics === true;
  useEffect(() => {
    if (!known || !isAnalyticsHost(window.location.hostname)) return;
    allowed = granted;
    updateSwitch(window.location.pathname);
    if (!granted) return removeAnalyticsCookies();
    // Opened on another page (e.g. sign-in): it starts when the visitor moves to a public page.
    if (!isAnalyticsPage(pathname)) return;
    if (!started) start();
    const timer = setTimeout(() => countPage(pathname), 300); // the new page's title is in place by then
    return () => clearTimeout(timer);
  }, [known, granted, pathname]);
  return null;
}
