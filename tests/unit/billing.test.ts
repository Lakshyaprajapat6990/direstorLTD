import { test } from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";

process.env.AUTH_SECRET ??= "unit-billing-0123456789-0123456789-abcdef";

import { addVat, parsePounds, planChange, splitLines, splitVat } from "@/lib/billing/money";
import { encodeForm, verifyWebhook } from "@/lib/billing/stripe";
import { openSecret, sealSecret } from "@/lib/billing/secret";
import { resolveTerms, termsMetadata } from "@/lib/billing/terms";
import { billingOpenFor, memberPermissions } from "@/lib/billing/settings";
import { invoiceSettingsBody, planBody } from "@/lib/billing/schemas";
import { CUSTOMER_PERMISSIONS } from "@/lib/auth/permissions";

test("VAT is added and taken out to the penny, and invoice lines always add up", () => {
  assert.deepEqual(addVat(1999, 2000), { net: 1999, vat: 400, total: 2399 });
  for (const rate of [0, 500, 1750, 2000]) for (let net = 100; net < 3000; net += 7) assert.equal(splitVat(addVat(net, rate).total, rate).net, net, `${net} at ${rate}`);
  const lines = splitLines([-833, 3599, 11], 2000);
  assert.equal(lines.reduce((a, b) => a + b, 0), splitVat(2777, 2000).net);
});

test("typed prices are read exactly, and nonsense is refused", () => {
  assert.equal(parsePounds("19.99"), 1999);
  assert.equal(parsePounds("£1,200.5"), 120050);
  for (const bad of ["", "-5", "1.999", "abc", "1e3"]) assert.equal(parsePounds(bad), null, bad);
});

test("dearer plans start now, cheaper ones at the renewal, and a paid year is never cut short", () => {
  assert.equal(planChange({ interval: "month", gross: 1000 }, { interval: "month", gross: 2000 }), "now");
  assert.equal(planChange({ interval: "month", gross: 2000 }, { interval: "month", gross: 1000 }), "renewal");
  assert.equal(planChange({ interval: "month", gross: 1000 }, { interval: "year", gross: 9000 }), "now");
  assert.equal(planChange({ interval: "year", gross: 9000 }, { interval: "month", gross: 1000 }), "refused");
});

test("a waiting downgrade counts only from the next paid period", () => {
  const metadata = Object.fromEntries(Object.entries(termsMetadata({ planId: "big", planName: "Big", vatRateBp: 2000, gross: 2400 }, { planId: "small", planName: "Small", vatRateBp: 0, at: 500 })).map(([k, v]) => [k, String(v)]));
  const items = { data: [{ id: "si", price: { unit_amount: 1000, recurring: { interval: "month" } } }] };
  const before = resolveTerms({ metadata, items, current_period_start: 400 });
  assert.deepEqual([before.planId, before.grossMinor, before.vatRateBp, before.pending?.planId], ["big", 2400, 2000, "small"]);
  const after = resolveTerms({ metadata, items, current_period_start: 500 });
  assert.deepEqual([after.planId, after.grossMinor, after.vatRateBp, after.pending], ["small", 1000, 0, null]);
});

test("a webhook is accepted only with the right signature, for the exact body, and only for five minutes", () => {
  const now = 1_800_000_000_000;
  const sign = (body: string, secret: string, t = now / 1000) => `t=${t},v1=${createHmac("sha256", secret).update(`${t}.${body}`).digest("hex")}`;
  assert.ok(verifyWebhook("{}", sign("{}", "whsec_a"), "whsec_a", now));
  assert.ok(!verifyWebhook("{} ", sign("{}", "whsec_a"), "whsec_a", now));
  assert.ok(!verifyWebhook("{}", sign("{}", "whsec_b"), "whsec_a", now));
  assert.ok(!verifyWebhook("{}", sign("{}", "whsec_a", now / 1000 - 301), "whsec_a", now));
  for (const bad of [null, "", "t=1", "v1=abc", "t=x,v1=y"]) assert.ok(!verifyWebhook("{}", bad, "whsec_a", now));
});

test("stored keys are encrypted, differ every time, and cannot be altered", () => {
  const a = sealSecret("sk_test_secret");
  assert.ok(!a.includes("sk_test") && a !== sealSecret("sk_test_secret"));
  assert.equal(openSecret(a), "sk_test_secret");
  assert.equal(openSecret(a.slice(0, -6) + "AAAA=="), null);
  assert.equal(openSecret("rubbish"), null);
});

test("Stripe's form encoding", () => {
  assert.equal(decodeURIComponent(encodeForm({ a: { b: [{ c: 1 }] }, d: undefined, e: "", f: false })), "a[b][0][c]=1&e=&f=false");
});

test("with a test key only the listed members see payments; plans can never unlock staff features", () => {
  const s = { enabled: true, accountRef: "acct:test", liveMode: false, testEmails: '["a@b.co"]' } as NonNullable<Parameters<typeof billingOpenFor>[0]>;
  const open = (over: object, email: string): boolean => billingOpenFor({ ...s, ...over }, email);
  assert.equal(open({}, "A@b.co"), true);
  assert.equal(open({}, "x@b.co"), false);
  assert.equal(open({ liveMode: true }, "x@b.co"), true);
  assert.equal(open({ enabled: false }, "a@b.co"), false);
  assert.deepEqual(memberPermissions(null), CUSTOMER_PERMISSIONS);
  assert.deepEqual(memberPermissions('["staff.manage","reports.viewOthers"]'), ["companies.view"]);
  const plan = { name: "P", description: "", priceMinor: 100, interval: "month", active: true, sortOrder: 0 };
  assert.ok(planBody.safeParse({ ...plan, permissions: ["reports.exportCsv"] }).success);
  assert.ok(!planBody.safeParse({ ...plan, permissions: ["staff.manage"] }).success);
});

test("VAT cannot be charged without a VAT number", () => {
  const v = { businessName: "", businessAddress: "", businessEmail: "", companyNumber: "", vatNumber: "", vatRateBp: 2000, invoicePrefix: "INV-", invoiceFooter: "", showLogo: true, terms: "" };
  assert.ok(!invoiceSettingsBody.safeParse(v).success);
  assert.ok(invoiceSettingsBody.safeParse({ ...v, vatNumber: "GB123456789" }).success);
});
