import { test } from "node:test";
import assert from "node:assert/strict";
import { flattenText, setAtPath, entryKey } from "../../src/lib/site-content/directory";
import { DEFAULT_PAGES, parsePagesContent } from "../../src/lib/site-content/pages";
import { DEFAULT_SITE_CONTENT } from "../../src/lib/site-content/defaults";
import { toEditable } from "../../src/lib/site-content/schema";

test("the text directory lists the wording of every page, and nothing that is a setting", () => {
  const all = [...flattenText(DEFAULT_PAGES, "pages"), ...flattenText(toEditable(DEFAULT_SITE_CONTENT), "home")];
  assert.ok(all.length > 150, `expected the whole site's wording, got ${all.length}`);
  const keys = new Set(all.map((e) => String(e.path[e.path.length - 1])));
  for (const setting of ["href", "mediaId", "anchor", "kind", "id", "type", "fit"]) assert.ok(!keys.has(setting), `${setting} must not be listed`);
  assert.ok(!all.some((e) => e.path[0] === "styles" || e.path[0] === "order"));
  const groups = new Set(all.map((e) => e.group));
  for (const g of ["About us page", "Contact page", "Privacy policy page", "Cookie banner", "Google titles and descriptions", "Company details (address, phone, email)", "Home page: FAQ"]) assert.ok(groups.has(g), g);
  assert.equal(new Set(all.map(entryKey)).size, all.length, "every line has its own key");
});

test("editing one line through the directory changes only that line and keeps the content valid", () => {
  const line = flattenText(DEFAULT_PAGES, "pages").find((e) => e.group === "About us page" && e.label === "Heading lead")!;
  assert.ok(line);
  const next = setAtPath(DEFAULT_PAGES, line.path, "New heading,");
  assert.equal(next.about.headingLead, "New heading,");
  assert.equal(DEFAULT_PAGES.about.headingLead, "UK company data,", "the original is not changed");
  assert.deepEqual({ ...next, about: { ...next.about, headingLead: DEFAULT_PAGES.about.headingLead } }, DEFAULT_PAGES);
  assert.ok(parsePagesContent(next).ok);
});

test("company details may be empty, but an email must look like one", () => {
  const withCompany = (company: Partial<typeof DEFAULT_PAGES.company>) => parsePagesContent({ ...DEFAULT_PAGES, company: { ...DEFAULT_PAGES.company, ...company } }).ok;
  assert.equal(withCompany({ address: "", phone: "", email: "" }), true);
  assert.equal(withCompany({ address: "27 Old Gloucester Street, London, WC1N 3AX", phone: "0333-444-2222", email: "info@uk.company" }), true);
  assert.equal(withCompany({ email: "not an email" }), false);
  assert.equal(withCompany({ address: "<b>x</b>" }), false);
});
