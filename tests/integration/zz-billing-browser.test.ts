import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import { randomUUID } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import bcrypt from "bcryptjs";
import { BASE, STRONG_PASSWORD, db, login, sessionFor } from "./helpers";
import { findChrome } from "../support/browser";

// Real browser against the production build: the Super Admin Payments screens and the member Billing page, at desktop and 390px.
// Stripe itself is not involved (tests/integration/billing.test.ts covers that). Skipped when Chrome is not installed.
const chrome = findChrome();
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const SHOTS = process.env.SHOTS_DIR;
let proc: ChildProcess | undefined;
let ws: WebSocket;
let nextId = 0;
const pending = new Map<number, (m: { result?: any; error?: any }) => void>(); // eslint-disable-line @typescript-eslint/no-explicit-any
const problems: string[] = [];

const send = (method: string, params: object = {}) =>
  new Promise<any>((resolve, reject) => { // eslint-disable-line @typescript-eslint/no-explicit-any
    const id = ++nextId;
    pending.set(id, (m) => (m.error ? reject(new Error(`${method}: ${m.error.message}`)) : resolve(m.result)));
    ws.send(JSON.stringify({ id, method, params }));
  });
const ev = async <T = unknown>(expression: string): Promise<T> => {
  const r = await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw new Error(`eval failed: ${expression.slice(0, 90)} -> ${r.exceptionDetails.text} ${r.exceptionDetails.exception?.description ?? ""}`);
  return r.result.value as T;
};
const until = async (expression: string, ms = 15_000) => {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (await ev<boolean>(`!!(${expression})`).catch(() => false)) return;
    await sleep(150);
  }
  throw new Error(`timed out waiting for: ${expression}`);
};
const goto = async (p: string) => {
  await send("Page.navigate", { url: `${BASE}${p}` });
  await sleep(300);
  await until(`document.readyState === "complete"`);
  await sleep(700); // hydration
};
const viewport = (width: number, height: number, mobile = false) => send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile });
const signIn = async (cookie: string) => {
  await send("Network.clearBrowserCookies");
  await send("Network.setCookie", { name: "director_session", value: cookie, url: BASE, httpOnly: true });
};
const shot = async (name: string) => {
  if (!SHOTS) return;
  fs.mkdirSync(SHOTS, { recursive: true });
  const r = await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: true });
  fs.writeFileSync(path.join(SHOTS, `${name}.png`), Buffer.from(r.data, "base64"));
};
const noScroll = () => ev<boolean>(`document.documentElement.scrollWidth <= window.innerWidth`);
const clickBtn = (text: string) => ev(`(() => { const b = [...document.querySelectorAll('button')].find(x => x.textContent.trim() === ${JSON.stringify(text)}); if (!b) throw new Error('no button ${text}'); b.click(); })()`);
const setInput = (id: string, value: string) => ev(`(() => { const el = document.getElementById(${JSON.stringify(id)}); const proto = el.tagName === 'SELECT' ? HTMLSelectElement.prototype : el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype; Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, ${JSON.stringify(value)}); el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true })); })()`);
async function newCustomer(name = "Casey Rivers") {
  const email = `cb.${randomUUID().slice(0, 10)}@test.example`;
  const u = await db.user.create({ data: { email, name, passwordHash: await bcrypt.hash(STRONG_PASSWORD, 4), role: "CUSTOMER", permissions: "[]" } });
  const l = await login(email);
  assert.ok(l.cookie);
  return { id: u.id, email, cookie: l.cookie! };
}

before(async () => {
  if (!chrome) return;
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), "dl-bill-"));
  proc = spawn(chrome, ["--headless=new", "--disable-gpu", "--no-first-run", "--remote-debugging-port=9361", `--user-data-dir=${profile}`, "--window-size=1440,900", "about:blank"], { stdio: "ignore" });
  let target: string | undefined;
  for (let i = 0; i < 60 && !target; i++) {
    await sleep(250);
    try {
      const tabs = (await (await fetch("http://127.0.0.1:9361/json")).json()) as { type: string; webSocketDebuggerUrl: string }[];
      target = tabs.find((t) => t.type === "page")?.webSocketDebuggerUrl;
    } catch { /* starting */ }
  }
  assert.ok(target, "Chrome did not start");
  ws = new WebSocket(target);
  await new Promise<void>((r) => (ws.onopen = () => r()));
  ws.onmessage = (m) => {
    const d = JSON.parse(String(m.data));
    if (d.id && pending.has(d.id)) { pending.get(d.id)!(d); pending.delete(d.id); return; }
    if (d.method === "Runtime.exceptionThrown") problems.push("exception: " + (d.params.exceptionDetails?.exception?.description ?? d.params.exceptionDetails?.text));
    if (d.method === "Runtime.consoleAPICalled" && d.params.type === "error") problems.push("console.error: " + d.params.args.map((a: { value?: string; description?: string }) => a.value ?? a.description).join(" "));
  };
  for (const m of ["Page.enable", "Runtime.enable", "Network.enable"]) await send(m);
});
after(async () => {
  try { ws?.close(); } catch { /* ignore */ }
  proc?.kill();
  await db.$disconnect();
});

const T = { skip: chrome ? false : "Chrome is not installed", timeout: 180_000 };


test("the Super Admin sets up a plan and invoices on screen, and the member sees it, saves details and reads the terms", T, async () => {
  const admin = await sessionFor("SUPER_ADMIN", "billui");
  await signIn(admin.cookie);
  await viewport(1280, 900);
  await goto("/admin/payments");
  assert.ok(await ev<boolean>(`document.body.innerText.includes("Still to do before you can switch on")`));
  await setInput("inv-businessName", "Example Company Ltd");
  await setInput("inv-address", "2 Low Street, London");
  await setInput("inv-vatNumber", "GB123456789");
  await setInput("inv-rate", "20");
  await setInput("inv-terms", "The plan renews by itself.");
  await ev(`[...document.querySelectorAll("button")].filter((b) => b.textContent.trim() === "Save").at(-1).click()`);
  await until(`document.body.innerText.includes("Saved. It is used on new invoices.")`);
  await shot("admin-setup");

  await goto("/admin/payments?tab=plans");
  await clickBtn("Add a plan");
  await until(`document.getElementById("plan-name")`);
  await setInput("plan-name", "Professional");
  await setInput("plan-price", "20");
  await until(`document.body.innerText.includes("Members pay £24.00 including 20% VAT")`);
  await shot("admin-plan-form");
  await clickBtn("Save plan");
  await until(`!document.getElementById("plan-name") && document.body.innerText.includes("Professional")`);
  const plan = await db.billingPlan.findFirstOrThrow({ where: { name: "Professional" } });
  assert.equal(plan.priceMinor, 2000);

  const c = await newCustomer();
  await db.billingSettings.update({ where: { id: "default" }, data: { enabled: true, liveMode: true, accountRef: "acct_ui:live", freePermissions: '["companies.view"]' } });
  const inv = await db.invoice.create({ data: { number: "UI-00001", liveMode: true, accountRef: "acct_ui:live", userId: c.id, stripeInvoiceId: "in_ui", paymentIntentId: "pi_ui", sellerJson: "{}", buyerJson: JSON.stringify({ name: "Casey Rivers", company: "", email: c.email }), linesJson: "[]", netMinor: 2000, vatMinor: 400, totalMinor: 2400, vatRateBp: 2000, issuedAt: new Date() } });
  await db.invoiceRefund.create({ data: { invoiceId: inv.id, number: "UI-CN-1", stripeRefundId: "re_ui", amountMinor: 1200, status: "succeeded", createdAt: new Date() } });
  await signIn(c.cookie);
  await goto("/settings");
  await until(`[...document.querySelectorAll("a")].some((a) => a.getAttribute("href") === "/settings/billing")`);
  await goto("/settings/billing");
  const payDisabled = () => ev<boolean>(`[...document.querySelectorAll("button")].find((b) => b.textContent.trim() === "Pay by card").disabled`);
  assert.ok(await ev<boolean>(`document.body.innerText.includes("£24.00") && document.body.innerText.includes("UI-00001") && document.body.innerText.includes("UI-CN-1")`));
  assert.equal(await payDisabled(), true);
  for (const [id, v] of [["bill-address1", "1 High Street"], ["bill-town", "London"], ["bill-postcode", "SW1A 1AA"]]) await setInput(id, v);
  await clickBtn("Save details");
  await until(`document.body.innerText.includes("Your next invoices use these details.")`);
  assert.equal(await payDisabled(), true, "the terms still have to be accepted");
  await ev(`document.querySelector('input[type="checkbox"]').click()`);
  await until(`![...document.querySelectorAll("button")].find((b) => b.textContent.trim() === "Pay by card").disabled`);
  await shot("member-billing");
  await viewport(390, 844, true);
  await goto("/settings/billing");
  assert.ok(await noScroll(), "no sideways scrolling on a phone");
  await shot("member-billing-phone");
  await signIn(admin.cookie);
  for (const tab of ["setup", "plans", "members", "invoices"]) {
    await goto(`/admin/payments?tab=${tab}`);
    assert.ok(await noScroll(), `${tab} on a phone`);
  }
  await viewport(1280, 900);
  await goto("/admin/payments?tab=invoices");
  await shot("admin-invoices");
  await db.billingSettings.deleteMany();
  assert.deepEqual(problems, []);
});
