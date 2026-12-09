import { test } from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_PAGES, parsePagesContent } from "../../src/lib/site-content/pages";

test("the built-in text of the other pages is valid content", () => {
  const r = parsePagesContent(DEFAULT_PAGES);
  assert.ok(r.ok, JSON.stringify(!r.ok && r.issues));
});

test("other-pages content refuses markup, empty text, unknown fields and too many items", () => {
  const bad = (change: (c: typeof DEFAULT_PAGES) => unknown) => {
    const c = structuredClone(DEFAULT_PAGES);
    return parsePagesContent(change(c) ?? c).ok;
  };
  assert.equal(bad((c) => void (c.header.signIn = "<script>")), false);
  assert.equal(bad((c) => void (c.about.headingLead = "   ")), false);
  assert.equal(bad((c) => ({ ...c, extra: 1 })), false);
  assert.equal(bad((c) => void (c.about.features = Array.from({ length: 10 }, () => ({ title: "t", text: "x" })))), false);
  assert.equal(bad((c) => void (c.cookie.sections[0].anchor = "elsewhere" as never)), false);
  assert.equal(bad((c) => void (c.footer.copyright = "Changed text")), true);
});

test("content saved before the sign-in, cookie banner and SEO text existed still loads, with the built-in text for those parts", () => {
  const old = structuredClone(DEFAULT_PAGES) as unknown as Record<string, unknown>;
  delete old.auth;
  delete old.cookieBanner;
  delete old.seo;
  delete old.company;
  (old.about as { eyebrow: string }).eyebrow = "Kept";
  const r = parsePagesContent(old);
  assert.ok(r.ok, JSON.stringify(!r.ok && r.issues));
  assert.equal(r.content.about.eyebrow, "Kept");
  assert.deepEqual(r.content.auth, DEFAULT_PAGES.auth);
  assert.deepEqual(r.content.cookieBanner, DEFAULT_PAGES.cookieBanner);
  assert.deepEqual(r.content.seo, DEFAULT_PAGES.seo);
});

test("sign-in, cookie banner and SEO text are checked like the rest", () => {
  const ok = (change: (c: typeof DEFAULT_PAGES) => void) => {
    const c = structuredClone(DEFAULT_PAGES);
    change(c);
    return parsePagesContent(c).ok;
  };
  assert.equal(ok((c) => void (c.auth.login.heading = "Hello again")), true);
  assert.equal(ok((c) => void (c.auth.login.points = ["only one"])), false); // each point has its own icon
  assert.equal(ok((c) => void (c.cookieBanner.accept = "<b>")), false);
  assert.equal(ok((c) => void (c.seo.home.title = "x".repeat(71))), false);
  assert.equal(ok((c) => void (c.seo.about.description = "")), false);
});
