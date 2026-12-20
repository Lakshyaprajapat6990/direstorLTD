/* eslint-disable @typescript-eslint/no-explicit-any -- a small stand-in for Stripe's JSON */
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { createHmac, randomUUID } from "node:crypto";
import { BASE, STRONG_PASSWORD, db, login, sessionFor, type Session } from "./helpers";

// The whole purchase against the production build, with a local stand-in for Stripe on 127.0.0.1:2528 (STRIPE_API_BASE). It proves our
// side: who may do what, what is sent, what is stored. It cannot prove Stripe's own behaviour.
const KEY = "sk_test_integration0123456789";
const WHSEC = "whsec_integration0123456789";
const S = { customers: {} as any, sessions: {} as any, subs: {} as any, invoices: {} as any, refunds: [] as any[], prices: {} as any, cards: {} as any, idem: new Map<string, any>(), declineNext: false };
let n = 0;
const mk = (p: string) => `${p}_${String(++n).padStart(8, "0")}`;
const DAY = 86_400;
const now = () => Math.floor(Date.now() / 1000);

function nest(form: URLSearchParams): any {
  const out: any = {};
  for (const [k, v] of form) {
    const path = k.split(/[[\]]+/).filter(Boolean);
    let o = out;
    path.forEach((p, i) => (o = i === path.length - 1 ? (o[p] = v) : (o[p] ??= {})));
  }
  return out;
}
const merge = (m: any, add: any) => {
  for (const [k, v] of Object.entries(add ?? {})) if (v === "") delete m[k]; else m[k] = v;
};
function bill(sub: any, lines: any[]) {
  const inv = { id: mk("in"), customer: sub.customer, subscription: sub.id, status: "paid", total: lines.reduce((a, l) => a + l.amount, 0), currency: "gbp", created: now(), payment_intent: mk("pi"), status_transitions: { paid_at: now() }, lines: { data: lines } };
  S.invoices[inv.id] = inv;
  sub.latest_invoice = inv.id;
  return inv;
}
// What happens on Stripe's page when the member pays.
function pay(sessionId: string) {
  const s = S.sessions[sessionId];
  assert.equal(s.status, "open", "an expired page cannot be paid");
  const item = s.body.line_items[0].price_data;
  const card = { id: mk("pm"), customer: s.customer, card: { brand: "visa", last4: "4242", exp_month: 4, exp_year: 2031 } };
  S.cards[card.id] = card;
  const sub: any = { id: mk("sub"), customer: s.customer, status: "active", current_period_start: now(), current_period_end: now() + 30 * DAY, cancel_at_period_end: false, metadata: {}, default_payment_method: card.id, items: { data: [{ id: mk("si"), price: { unit_amount: Number(item.unit_amount), recurring: { interval: item.recurring.interval } } }] } };
  merge(sub.metadata, s.body.subscription_data.metadata);
  S.subs[sub.id] = sub;
  Object.assign(s, { status: "complete", subscription: sub.id });
  bill(sub, [{ description: `1 x ${item.product_data.name}`, amount: Number(item.unit_amount) }]);
  return sub;
}

const server = http.createServer(async (req, res) => {
  let raw = "";
  for await (const c of req) raw += c;
  const url = new URL(req.url!, "http://x");
  const b = nest(new URLSearchParams(raw));
  const q = url.searchParams;
  const [, , kind, id, sub] = url.pathname.split("/");
  const send = (json: any, status = 200) => {
    res.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(json));
  };
  if (req.headers.authorization !== `Bearer ${KEY}`) return send({ error: { message: `Invalid API Key provided: ${req.headers.authorization}` } }, 401);
  const idem = req.headers["idempotency-key"] as string | undefined;
  if (idem && S.idem.has(idem)) return send(S.idem.get(idem));
  if (kind === "account") return send({ id: "acct_1", settings: { dashboard: { display_name: "Test Shop" } } });
  if (kind === "customers" && !id) return send((S.customers[(n++, `cus_${n}`)] = { id: `cus_${n}`, ...b }));
  if (kind === "customers" && sub === "payment_methods") return send({ data: Object.values(S.cards).filter((c: any) => c.customer === id) });
  if (kind === "customers") return send(Object.assign(S.customers[id], req.method === "POST" ? b : {}));
  if (kind === "checkout") {
    if (!sub && req.method === "POST" && !url.pathname.split("/")[4]) {
      const s: any = { id: mk("cs_test"), mode: b.mode, status: "open", customer: b.customer, subscription: null, setup_intent: null, body: b };
      s.url = `https://checkout.stripe.test/${s.id}`;
      S.sessions[s.id] = s;
      return send(s);
    }
    const sid = url.pathname.split("/")[4];
    if (!sid) return send({ data: Object.values(S.sessions).filter((s: any) => s.customer === q.get("customer") && s.status === q.get("status")) });
    if (url.pathname.endsWith("/expire")) S.sessions[sid].status = "expired";
    return S.sessions[sid] ? send(S.sessions[sid]) : send({ error: { message: "No such session" } }, 404);
  }
  if (kind === "prices") return send((S.prices[mk("price")] = { id: `price_${String(n).padStart(8, "0")}`, unit_amount: Number(b.unit_amount), recurring: b.recurring }));
  if (kind === "subscriptions" && !id) return send({ data: Object.values(S.subs).filter((s: any) => s.customer === q.get("customer")) });
  if (kind === "subscriptions") {
    const s = S.subs[id];
    if (req.method === "DELETE") s.status = "canceled";
    if (req.method === "POST") {
      const old = s.items.data[0].price.unit_amount;
      const price = b.items ? S.prices[b.items[0].price] : null;
      if (b.proration_behavior === "always_invoice" && S.declineNext) {
        S.declineNext = false;
        return send({ error: { type: "card_error", code: "card_declined", message: "Your card was declined." } }, 402);
      }
      if (price) s.items.data[0].price = price;
      if (b.cancel_at_period_end) s.cancel_at_period_end = b.cancel_at_period_end === "true";
      if (b.default_payment_method) s.default_payment_method = b.default_payment_method;
      merge(s.metadata, b.metadata);
      if (b.proration_behavior === "always_invoice") bill(s, [{ description: "Unused time", amount: -Math.round(old / 2) }, { description: "Remaining time", amount: Math.round(price.unit_amount / 2) }]);
    }
    return send(s);
  }
  if (kind === "invoices") return send(S.invoices[id]);
  if (kind === "payment_methods") {
    S.cards[id].customer = null;
    return send(S.cards[id]);
  }
  if (kind === "refunds" && req.method === "POST") {
    const r = { id: mk("re"), amount: Number(b.amount), status: "succeeded", created: now(), payment_intent: b.payment_intent };
    S.refunds.unshift(r);
    if (idem) S.idem.set(idem, r);
    return send(r);
  }
  if (kind === "refunds") return send({ data: S.refunds.filter((r) => r.payment_intent === q.get("payment_intent")) });
  return send({ error: { message: `not mocked: ${req.method} ${url.pathname}` } }, 400);
});

async function call(s: Session | null, path: string, method = "POST", body: unknown = {}, headers: Record<string, string> = { origin: BASE }) {
  const res = await fetch(`${BASE}${path}`, { method, headers: { "content-type": "application/json", ...headers, ...(s ? { cookie: `director_session=${s.cookie}` } : {}) }, ...(method === "GET" ? {} : { body: JSON.stringify(body) }), redirect: "manual" });
  const bytes = Buffer.from(await res.arrayBuffer());
  let json: any = null;
  try {
    json = JSON.parse(bytes.toString());
  } catch {
    /* a page or a PDF */
  }
  return { status: res.status, json, bytes, text: bytes.toString("latin1"), location: res.headers.get("location") };
}
async function hook(type: string, object: any, secret = WHSEC) {
  const body = JSON.stringify({ id: mk("evt"), type, livemode: false, data: { object } });
  const t = now();
  const res = await fetch(`${BASE}/api/stripe/webhook`, { method: "POST", headers: { "stripe-signature": `t=${t},v1=${createHmac("sha256", secret).update(`${t}.${body}`).digest("hex")}` }, body });
  return res.status;
}
async function member(): Promise<Session> {
  const bcrypt = (await import("bcryptjs")).default;
  const email = `pay.${randomUUID().slice(0, 8)}@test.example`;
  const u = await db.user.create({ data: { email, name: "Pat Payer", passwordHash: await bcrypt.hash(STRONG_PASSWORD, 4), role: "CUSTOMER", permissions: "[]" } });
  return { cookie: (await login(email)).cookie!, userId: u.id, email };
}
const settle = () => new Promise((r) => setTimeout(r, 5_300)); // member access is cached for five seconds in each server process
const DETAILS = { name: "Pat Payer", company: "Payer Ltd", email: "bills@test.example", address1: "1 High Street", address2: "", town: "London", county: "", postcode: "SW1A 1AA", country: "GB", vatNumber: "" };
const canExport = async (s: Session) => (await call(s, "/api/companies/export", "POST", {})).json?.permission !== "reports.exportCsv";

let admin: Session, pat: Session, eve: Session;
let small: any, big: any;
before(async () => {
  await new Promise<void>((r) => server.listen(2528, "127.0.0.1", r));
  [admin, pat, eve] = [await sessionFor("SUPER_ADMIN", "pay"), await member(), await member()];
});
after(async () => {
  await db.billingSettings.deleteMany();
  server.close();
  server.closeAllConnections();
  await db.$disconnect();
});

test("only a Super Admin can open or change the payment setup", async () => {
  const boss = await sessionFor("ADMIN", "pay");
  for (const s of [null, pat, boss]) {
    for (const [p, m] of [["stripe", "POST"], ["stripe", "PATCH"], ["stripe", "DELETE"], ["settings", "PUT"], ["settings", "PATCH"], ["settings", "POST"], ["plans", "POST"], ["plans/x", "PUT"], ["plans/x", "DELETE"], ["invoices/x/refund", "POST"], ["invoices/x/email", "POST"], ["subscriptions/x/cancel", "POST"]]) {
      assert.equal((await call(s, `/api/admin/payments/${p}`, m)).status, s ? 403 : 401, `${m} ${p}`);
    }
  }
  assert.equal((await call(admin, "/api/admin/payments/settings", "POST", { enabled: false }, { origin: "https://evil.example" })).status, 403);
  assert.equal((await call(pat, "/admin/payments", "GET")).status, 307);
});

test("connect Stripe: wrong keys are explained, the right one is stored encrypted and never shown", async () => {
  assert.match((await call(admin, "/api/admin/payments/stripe", "POST", { key: "pk_test_abcdefghijkl" })).json.error, /SECRET key/);
  const refused = await call(admin, "/api/admin/payments/stripe", "POST", { key: "sk_test_wrongwrongwrong" });
  assert.equal(refused.status, 502);
  assert.ok(!refused.text.includes("wrongwrong"));
  assert.equal((await call(admin, "/api/admin/payments/stripe", "POST", { key: KEY })).status, 200);
  assert.equal((await call(admin, "/api/admin/payments/stripe", "PATCH", { secret: WHSEC })).status, 200);
  const row = await db.billingSettings.findUniqueOrThrow({ where: { id: "default" } });
  assert.ok(!JSON.stringify(row).includes(KEY) && !JSON.stringify(row).includes(WHSEC));
  assert.equal(row.enabled, false);
  const page = await call(admin, "/admin/payments", "GET");
  assert.ok(page.text.includes("Test Shop") && !page.text.includes(KEY));
});

test("payments cannot be switched on until everything needed is there; then free and paid features split", async () => {
  assert.equal((await call(admin, "/api/admin/payments/settings", "POST", { enabled: true })).status, 409);
  const plan = { name: "Starter", description: "", priceMinor: 1000, interval: "month", permissions: ["reports.create"], active: true, sortOrder: 0 };
  assert.equal((await call(admin, "/api/admin/payments/plans", "POST", plan)).status, 200);
  assert.equal((await call(admin, "/api/admin/payments/plans", "POST", { ...plan, name: "Pro", priceMinor: 2000, permissions: ["reports.exportCsv", "companies.directors"], sortOrder: 1 })).status, 200);
  [small, big] = [await db.billingPlan.findFirstOrThrow({ where: { name: "Starter" } }), await db.billingPlan.findFirstOrThrow({ where: { name: "Pro" } })];
  const invoice = { businessName: "UK Company Ltd", businessAddress: "2 Low Street\nLondon", businessEmail: "", companyNumber: "", vatNumber: "GB123456789", vatRateBp: 2000, invoicePrefix: "INV-", invoiceFooter: "", showLogo: true, terms: "Renews by itself." };
  assert.equal((await call(admin, "/api/admin/payments/settings", "PUT", invoice)).status, 200);
  assert.equal((await call(admin, "/api/admin/payments/settings", "PATCH", { freePermissions: ["companies.view"], testEmails: [pat.email] })).status, 200);
  assert.ok(await canExport(pat), "before payments are on, members keep everything");
  assert.equal((await call(admin, "/api/admin/payments/settings", "POST", { enabled: true })).status, 200);
  await settle();
  assert.equal(await canExport(pat), false);
  assert.ok(await canExport(eve), "with a test key, other members are not affected");
  assert.equal((await call(eve, "/settings/billing", "GET")).status, 307);
  assert.equal((await call(eve, "/api/billing/checkout", "POST", { planId: small.id, acceptTerms: true })).status, 403);
});

let sub: any;
test("buying: details and terms first, our price (with VAT) is charged, and the plan unlocks", async () => {
  assert.equal((await call(pat, "/api/billing/checkout", "POST", { planId: big.id, acceptTerms: true })).status, 400);
  assert.equal((await call(pat, "/api/billing/details", "PUT", { ...DETAILS, postcode: "" })).status, 400);
  assert.equal((await call(pat, "/api/billing/details", "PUT", DETAILS)).status, 200);
  assert.equal((await call(pat, "/api/billing/checkout", "POST", { planId: big.id, acceptTerms: false })).status, 400);
  assert.equal((await call(pat, "/api/billing/checkout", "POST", { planId: big.id, acceptTerms: true, priceMinor: 1 })).status, 400);
  const first = await call(pat, "/api/billing/checkout", "POST", { planId: big.id, acceptTerms: true });
  assert.equal(first.status, 200, first.text);
  const second = await call(pat, "/api/billing/checkout", "POST", { planId: big.id, acceptTerms: true });
  const [old, cur] = [first, second].map((r) => r.json.url.split("/").pop());
  assert.equal(S.sessions[old].status, "expired", "the first open payment page is closed");
  assert.equal(S.sessions[cur].body.line_items[0].price_data.unit_amount, "2400");
  assert.equal((await call(pat, "/api/billing/sync", "POST", { sessionId: cur })).json.result, null, "nothing is unlocked before it is paid");
  sub = pay(cur);
  assert.equal((await call(eve, "/api/billing/sync", "POST", { sessionId: cur })).json.result, null, "another member cannot claim it");
  // The member's return and Stripe's messages arrive together, some twice.
  const inv = { id: sub.latest_invoice };
  const all = await Promise.all([call(pat, "/api/billing/sync", "POST", { sessionId: cur }), hook("invoice.paid", inv), hook("invoice.paid", inv), hook("customer.subscription.created", { id: sub.id }), hook("checkout.session.completed", { id: cur })]);
  assert.equal((all[0] as any).json.result, "subscription");
  assert.deepEqual(all.slice(1), [200, 200, 200, 200]);
  const invoices = await db.invoice.findMany({ where: { userId: pat.userId } });
  assert.equal(invoices.length, 1);
  assert.deepEqual([invoices[0].number, invoices[0].netMinor, invoices[0].vatMinor, invoices[0].totalMinor], ["TEST-INV-00001", 2000, 400, 2400]);
  assert.equal(await db.memberSubscription.count({ where: { userId: pat.userId } }), 1);
  assert.ok(await canExport(pat));
  assert.equal((await call(pat, "/api/billing/checkout", "POST", { planId: small.id, acceptTerms: true })).status, 409);
  const page = await call(pat, "/settings/billing", "GET");
  assert.ok(page.status === 200 && page.text.includes("TEST-INV-00001") && page.text.includes("4242"));
});

test("a forged message from 'Stripe' changes nothing", async () => {
  assert.equal(await hook("customer.subscription.deleted", { id: sub.id }, "whsec_forged0123456789"), 400);
  assert.equal((await call(null, "/api/stripe/webhook", "POST", { type: "invoice.paid" })).status, 400);
});

test("invoice PDFs: the owner and the Super Admin only", async () => {
  const { id } = await db.invoice.findFirstOrThrow({ where: { userId: pat.userId } });
  const path = `/api/billing/invoices/${id}/pdf`;
  for (const s of [pat, admin]) assert.ok((await call(s, path, "GET")).text.startsWith("%PDF"));
  assert.equal((await call(eve, path, "GET")).status, 404);
  assert.equal((await call(null, path, "GET")).status, 401);
});

test("cheaper plan waits for the renewal, can be undone, and an upgrade is charged now", async () => {
  const change = (b: any) => call(pat, "/api/billing/subscription", "POST", b);
  const row = () => db.memberSubscription.findFirstOrThrow({ where: { userId: pat.userId } });
  assert.equal((await change({ action: "change", planId: small.id, acceptTerms: true })).status, 200);
  assert.deepEqual([(await row()).planId, (await row()).pendingPlanId, (await row()).grossMinor], [big.id, small.id, 2400]);
  assert.equal((await change({ action: "keep" })).status, 200);
  assert.deepEqual([(await row()).pendingPlanId, sub.items.data[0].price.unit_amount], [null, 2400]);
  assert.equal((await change({ action: "change", planId: small.id, acceptTerms: true })).status, 200);
  // the month ends and Stripe renews at the new price
  sub.current_period_start = sub.current_period_end;
  sub.current_period_end += 30 * DAY;
  const inv = bill(sub, [{ description: "1 x Starter", amount: 1200 }]);
  assert.equal(await hook("invoice.paid", { id: inv.id }), 200);
  assert.deepEqual([(await row()).planId, (await row()).pendingPlanId, (await row()).grossMinor], [small.id, null, 1200]);
  assert.equal((await db.invoice.findUniqueOrThrow({ where: { stripeInvoiceId: inv.id } })).vatMinor, 200);
  assert.equal(await canExport(pat), false);
  // a refused card changes nothing
  S.declineNext = true;
  const declined = await change({ action: "change", planId: big.id, acceptTerms: true });
  assert.deepEqual([declined.status, declined.json.error, (await row()).planId], [502, "Your card was declined.", small.id]);
  assert.equal((await change({ action: "change", planId: big.id, acceptTerms: true })).status, 200);
  assert.equal((await row()).planId, big.id);
  const last = await db.invoice.findFirstOrThrow({ where: { userId: pat.userId }, orderBy: { number: "desc" } });
  assert.deepEqual([last.number, last.totalMinor, last.netMinor + last.vatMinor], ["TEST-INV-00003", 600, 600]);
  assert.ok(await canExport(pat));
});

test("cards: only the member's own, and not the one that pays for the plan", async () => {
  const card = sub.default_payment_method;
  assert.equal((await call(eve, "/api/billing/cards", "PATCH", { action: "remove", cardId: card })).status, 404);
  assert.equal((await call(pat, "/api/billing/cards", "PATCH", { action: "remove", cardId: card })).status, 409);
  const extra = mk("pm");
  S.cards[extra] = { id: extra, customer: sub.customer, card: { brand: "mastercard", last4: "4444", exp_month: 1, exp_year: 2032 } };
  assert.equal((await call(pat, "/api/billing/cards", "PATCH", { action: "default", cardId: extra })).status, 200);
  assert.equal(sub.default_payment_method, extra);
  assert.equal((await call(pat, "/api/billing/cards", "PATCH", { action: "remove", cardId: card })).status, 200);
});

test("refunds: never more than was paid, a credit note each, and those made in Stripe are picked up", async () => {
  const inv = await db.invoice.findFirstOrThrow({ where: { number: "TEST-INV-00001" } });
  const refund = (amountMinor: number) => call(admin, `/api/admin/payments/invoices/${inv.id}/refund`, "POST", { amountMinor });
  assert.equal((await refund(2401)).status, 400);
  assert.equal((await refund(1200)).status, 200);
  assert.equal((await refund(1201)).status, 400);
  S.refunds.unshift({ id: mk("re"), amount: 1200, status: "succeeded", created: now(), payment_intent: inv.paymentIntentId });
  assert.equal(await hook("charge.refunded", { id: "ch_1", payment_intent: inv.paymentIntentId }), 200);
  const rows = await db.invoiceRefund.findMany({ where: { invoiceId: inv.id }, orderBy: { number: "asc" } });
  assert.deepEqual(rows.map((r) => [r.number, r.amountMinor]), [["TEST-CN-00001", 1200], ["TEST-CN-00002", 1200]]);
  assert.equal((await refund(1)).status, 400);
  assert.ok((await call(pat, `/api/billing/invoices/${inv.id}/pdf?credit=${rows[0].id}`, "GET")).text.startsWith("%PDF"));
});

test("cancel keeps access to the end; the Super Admin can end it now; invoices stay", async () => {
  assert.equal((await call(pat, "/api/billing/subscription", "POST", { action: "cancel" })).status, 200);
  assert.ok(sub.cancel_at_period_end && (await canExport(pat)));
  assert.equal((await call(pat, "/api/billing/subscription", "POST", { action: "resume" })).status, 200);
  assert.equal(sub.cancel_at_period_end, false);
  assert.equal((await call(admin, `/api/admin/payments/plans/${big.id}`, "DELETE")).status, 409, "a plan in use cannot be deleted");
  const row = await db.memberSubscription.findFirstOrThrow({ where: { userId: pat.userId } });
  for (const tab of ["setup", "plans", "members", "invoices"]) assert.equal((await call(admin, `/admin/payments?tab=${tab}`, "GET")).status, 200, tab);
  assert.equal((await call(admin, `/api/admin/payments/subscriptions/${row.id}/cancel`, "POST", { when: "now" })).status, 200);
  assert.equal(await canExport(pat), false);
  assert.equal((await call(admin, "/api/admin/payments/stripe", "DELETE")).status, 200);
  await settle();
  assert.ok(await canExport(pat), "without payments everything is free again");
  assert.ok((await call(pat, "/settings/billing", "GET")).text.includes("TEST-INV-00001"));
  await db.user.delete({ where: { id: pat.userId } });
  assert.equal(await db.invoice.count({ where: { number: { startsWith: "TEST-INV-" } } }), 3);
});
