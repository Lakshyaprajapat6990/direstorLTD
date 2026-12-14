import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { campaignQuery, GA_ID, isAnalyticsHost, isAnalyticsPage, safeReferrer } from "../../src/lib/analytics";
import { PRIVATE_PATHS } from "../../src/lib/public-pages";
import { DEFAULT_PAGES, parsePagesContent } from "../../src/lib/site-content/pages";

test("analytics runs only on the real website and its public pages, never after sign-in or where an address can hold private data", () => {
  assert.equal(GA_ID, "G-WSWDRQW2JT", "the director.ltd stream, not the UK.company one");
  for (const h of ["director.ltd", "www.director.ltd"]) assert.ok(isAnalyticsHost(h));
  for (const h of ["localhost", "127.0.0.1", "director.ltd.example.com"]) assert.ok(!isAnalyticsHost(h), h);
  for (const p of ["/", "/about", "/about/", "/contact", "/register"]) assert.ok(isAnalyticsPage(p), p);
  for (const p of [...PRIVATE_PATHS, "/login", "/forgot-password", "/companies/123", "/aboutx"]) assert.ok(!isAnalyticsPage(p), p);
});

test("the address of a page on this site is never sent as the referrer", () => {
  const o = "https://director.ltd";
  assert.equal(safeReferrer(`${o}/companies?name=secret`, o), `${o}/`);
  assert.equal(safeReferrer("https://www.google.com/", o), "https://www.google.com/");
  assert.equal(safeReferrer("", o), "");
  assert.equal(campaignQuery("?utm_source=news&email=a@b.c"), "?utm_source=news");
  assert.equal(campaignQuery("?next=/companies"), "");
});

test("the script is started only after consent was read as granted, with advertising features off", () => {
  const src = fs.readFileSync(path.join(__dirname, "../../src/components/consent/Analytics.tsx"), "utf8");
  assert.ok(src.indexOf("if (!granted) return removeAnalyticsCookies();") < src.indexOf("if (!started) start();"));
  assert.match(src, /ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied"/);
  assert.match(src, /allow_google_signals: false/);
  assert.ok(src.indexOf('send("set"') > 0 && src.indexOf('send("set"') < src.indexOf('send("js"'), "Google ignores privacy options given after the js step");
});

test("saved pages that still hold the old 'no analytics' sentences are corrected; a person's own wording is kept", () => {
  const old = structuredClone(DEFAULT_PAGES);
  old.cookieBanner.text = "We use strictly necessary cookies to keep you signed in and the site secure. YouTube or Vimeo videos only load if you allow them. We do not use advertising or analytics cookies.";
  old.cookieBanner.title = "My own title";
  old.seo.home.title = "DIRECTOR.LTD — Companies House Intelligence Platform";
  const r = parsePagesContent(old);
  assert.ok(r.ok);
  assert.equal(r.content.cookieBanner.text, DEFAULT_PAGES.cookieBanner.text);
  assert.equal(r.content.cookieBanner.title, "My own title");
  assert.equal(r.content.seo.home.title, "Director.Ltd UK Company Data Information and Solutions, Updated Daily");
  assert.ok(!/do not use (advertising or )?analytics|does not load analytics/i.test(JSON.stringify(DEFAULT_PAGES)));
});
