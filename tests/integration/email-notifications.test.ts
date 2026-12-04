import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { BASE, BASE_PROD, STRONG_PASSWORD, api, captchaFields, createUser, db, sessionFor } from "./helpers";
import { SmtpSink, type SunkMail } from "../support/smtp-sink";
import { sendDigestEmails, sendFollowUpEmails } from "../../src/lib/mail/scheduled";
import { previousUtcDay } from "../../src/lib/digest/dailyDigest";

// Every notification email, over a real SMTP conversation with a local listener (not a real mailbox).
const sink = new SmtpSink(2526);
const ENV = { SMTP_HOST: "127.0.0.1", SMTP_PORT: "2526", SMTP_SECURE: "false", SMTP_REQUIRE_TLS: "false", SMTP_USER: "", SMTP_PASS: "", MAIL_FROM: "DIRECTOR.LTD <no-reply@test.example>", APP_BASE_URL: BASE, RESEND_API_KEY: "" };
before(async () => {
  Object.assign(process.env, ENV);
  await sink.start();
});
after(async () => {
  await sink.stop();
  await db.$disconnect();
});

const newEmail = () => `mail.${randomUUID().slice(0, 10)}@test.example`;
const ip = () => `10.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}`;
const post = (path: string, body: unknown, base = BASE, origin = base) =>
  fetch(`${base}${path}`, { method: "POST", headers: { "content-type": "application/json", origin, "x-forwarded-for": ip() }, body: JSON.stringify(body) });
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));
const inbox = (to: string, subject: string) => sink.messages.filter((m) => m.to.includes(to) && m.raw.includes(`Subject: ${subject}`));
async function arrives(to: string, subject: string): Promise<SunkMail> {
  for (let i = 0; i < 80; i++) {
    const m = inbox(to, subject)[0];
    if (m) return m;
    await pause(100);
  }
  throw new Error(`no "${subject}" email`);
}

test("sign up: the customer is welcomed and Super Admins are told; a repeat sign up sends nothing more", async () => {
  const boss = await createUser("SUPER_ADMIN", "mail");
  const email = newEmail();
  const form = () => ({ name: "Evil O'Name", email, password: STRONG_PASSWORD, confirmPassword: STRONG_PASSWORD, ...captchaFields() });
  assert.equal((await post("/api/auth/register", form())).status, 200);
  const welcome = await arrives(email, "Welcome to DIRECTOR.LTD");
  assert.ok(!welcome.text.includes("Evil") && !welcome.text.includes(STRONG_PASSWORD));
  const alert = await arrives(boss.email, "New user registered");
  assert.ok(alert.text.includes(email) && alert.text.includes("&#39;"), "escaped in HTML");
  assert.equal((await post("/api/auth/register", form())).status, 200);
  await pause(1500);
  assert.equal(inbox(email, "Welcome to DIRECTOR.LTD").length, 1);
});

test("an administrator-created user is invited, without the password", async () => {
  const s = await sessionFor("SUPER_ADMIN", "mail");
  const email = newEmail();
  const r = await api(s, "/api/users", { method: "POST", body: { name: "Invited Person", email, password: STRONG_PASSWORD } });
  assert.equal(r.status, 200);
  assert.ok(!(await arrives(email, "Your DIRECTOR.LTD account")).text.includes(STRONG_PASSWORD));
});

test("changing a password through a reset link emails the owner", async () => {
  const u = await createUser("USER", "mail");
  assert.equal((await post("/api/auth/forgot-password", { email: u.email })).status, 200);
  const mail = await arrives(u.email, "Reset your DIRECTOR.LTD password");
  const token = /#token=([A-Za-z0-9_-]{43})/.exec(mail.text)![1];
  const password = "Violet-Kettle-Orbit-8821!";
  assert.equal((await post("/api/auth/reset-password", { token, password, confirmPassword: password })).status, 200);
  assert.ok(!(await arrives(u.email, "Your password was changed")).text.includes(password));
});

test("contact form: reaches Super Admins with the visitor as Reply-To; bad, cross-site and captcha-less posts are refused", async () => {
  const boss = await createUser("SUPER_ADMIN", "mail");
  const from = newEmail();
  const msg = { name: "Visitor", email: from, message: "Hello, I have a question." };
  assert.equal((await post("/api/contact", msg)).status, 400, "no captcha");
  assert.equal((await post("/api/contact", { ...msg, ...captchaFields() }, BASE, "https://evil.example")).status, 403);
  assert.equal((await post("/api/contact", { ...msg, email: "a@b.co\r\nBcc: x@y.co", ...captchaFields() })).status, 400);
  assert.equal((await post("/api/contact", { ...msg, ...captchaFields() }, BASE_PROD)).status, 503, "no mail configured");
  assert.equal(inbox(boss.email, "Website contact form message").length, 0);
  assert.equal((await post("/api/contact", { ...msg, ...captchaFields() })).status, 200);
  assert.match((await arrives(boss.email, "Website contact form message")).raw, new RegExp(`Reply-To: ${from}`));
  const thanks = await arrives(from, "We received your message");
  assert.ok(!thanks.text.includes("I have a question") && !thanks.text.includes("Visitor"), "the visitor's copy carries nothing they typed");
  assert.equal(inbox(from, "We received your message").length, 1);
  assert.match(await fetch(`${BASE}/contact`).then((r) => r.text()), /contact-message/);
});

test("daily report: off by default; when on, Super Admins get it once with both files", async () => {
  const boss = await createUser("SUPER_ADMIN", "mail");
  const now = new Date();
  const day = previousUtcDay(now);
  const files = { xlsx: Buffer.from("xlsx"), xlsxBytes: 4, pdf: Buffer.from("%PDF"), pdfBytes: 4 };
  await db.ingestionRun.deleteMany({ where: { kind: "email_digest" } });
  await db.dailyDigest.upsert({ where: { day }, create: { day, newCompanies: 7, ...files }, update: { newCompanies: 7, ...files } });
  const subject = `Daily report ${day.toISOString().slice(0, 10)}`;
  delete process.env.DIGEST_EMAIL_ENABLED;
  assert.equal(await sendDigestEmails(now), 0);
  process.env.DIGEST_EMAIL_ENABLED = "1";
  await sendDigestEmails(now);
  const m = await arrives(boss.email, subject);
  assert.match(m.raw, /digest-[\d-]+\.xlsx/);
  assert.match(m.raw, /digest-[\d-]+\.pdf/);
  assert.equal(await sendDigestEmails(now), 0);
  assert.equal(inbox(boss.email, subject).length, 1);
});

test("follow-up reminders: only open, due work of active users, once a day, and a retry skips who already got one", async () => {
  const noon = new Date(`${new Date().toISOString().slice(0, 10)}T12:00:00.000Z`);
  const today = new Date(`${noon.toISOString().slice(0, 10)}T00:00:00.000Z`);
  const add = async (offset: number, done = false, active = true) => {
    const u = await createUser("USER", "mail");
    if (!active) await db.user.update({ where: { id: u.id }, data: { active } });
    const company = await db.company.create({ data: { companyNumber: `M${randomUUID().slice(0, 7).toUpperCase()}`, name: "Reminder Test Ltd", status: "active", type: "ltd", incorporationDate: today, registeredAddress1: "1 Test St", registeredCity: "London", registeredPostcode: "N1 1AA" } as never });
    const state = await db.userCompanyState.create({ data: { userId: u.id, companyId: company.id } });
    await db.followUp.create({ data: { userId: u.id, userCompanyStateId: state.id, dueDate: new Date(today.getTime() + offset * 86_400_000), done } });
    return u.email;
  };
  const due = await add(0);
  const overdue = await add(-2);
  const none = [await add(1), await add(-10), await add(0, true), await add(0, false, false)];
  await db.ingestionRun.deleteMany({ where: { kind: "email_followups" } });
  const subject = "Reminder: 1 follow-up is due";
  delete process.env.FOLLOWUP_EMAIL_ENABLED;
  assert.equal(await sendFollowUpEmails(noon), 0);
  process.env.FOLLOWUP_EMAIL_ENABLED = "1";
  assert.equal(await sendFollowUpEmails(new Date(today.getTime() + 3_600_000)), 0, "before the hour");
  assert.ok((await sendFollowUpEmails(noon)) >= 2);
  for (const e of [due, overdue]) assert.equal(inbox(e, subject).length, 1);
  for (const e of none) assert.equal(inbox(e, subject).length, 0);
  assert.equal(await sendFollowUpEmails(noon), 0);
  // A half-failed run from an hour ago is retried without emailing the people it already reached.
  await db.ingestionRun.updateMany({ where: { kind: "email_followups" }, data: { status: "failed", startedAt: new Date(Date.now() - 3_600_000) } });
  assert.equal(await sendFollowUpEmails(noon), 0);
  assert.equal(inbox(due, subject).length, 1);
});
