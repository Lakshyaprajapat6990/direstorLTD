import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import sitemap from "../../src/app/sitemap";
import robots from "../../src/app/robots";
import { PRIVATE_PATHS, PUBLIC_PAGES } from "../../src/lib/public-pages";

const KEYS = ["APP_URL", "APP_BASE_URL", "NEXTAUTH_URL"];
function withBase<T>(value: string | undefined, run: () => T): T {
  const before = KEYS.map((k) => process.env[k]);
  KEYS.forEach((k) => delete process.env[k]);
  if (value) process.env.APP_BASE_URL = value;
  try {
    return run();
  } finally {
    KEYS.forEach((k, i) => (before[i] === undefined ? delete process.env[k] : (process.env[k] = before[i])));
  }
}

test("the sitemap lists existing public pages at the real address, and never localhost", () => {
  const urls = withBase("https://director.ltd", () => sitemap().map((e) => e.url));
  assert.equal(urls[0], "https://director.ltd/");
  assert.ok(urls.includes("https://director.ltd/about"));
  assert.equal(new Set(urls).size, PUBLIC_PAGES.length);
  for (const base of [undefined, "http://localhost:3000"]) assert.deepEqual(withBase(base, () => sitemap().map((e) => e.url)), urls);
  for (const p of PUBLIC_PAGES) assert.ok(fs.existsSync(path.join(__dirname, "../../src/app", p, "page.tsx")), p);
});

test("robots.txt announces the sitemap and blocks every signed-in area but no public page", () => {
  const r = withBase("https://director.ltd", () => robots());
  assert.equal(r.sitemap, "https://director.ltd/sitemap.xml");
  for (const d of fs.readdirSync(path.join(__dirname, "../../src/app/(app)"), { withFileTypes: true })) if (d.isDirectory()) assert.ok(PRIVATE_PATHS.includes(`/${d.name}`), d.name);
  for (const p of PUBLIC_PAGES) assert.ok(!PRIVATE_PATHS.some((x) => p.startsWith(x)), p);
});
