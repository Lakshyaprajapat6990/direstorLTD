import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { appBaseUrl, isMailConfigured, sendMail } from "@/lib/mail";
import { adminRecipients } from "@/lib/mail/notify";
import { contactEmail, contactThanksEmail } from "@/lib/mail/templates";
import { CAPTCHA_MESSAGES, verifyChallenge } from "@/lib/auth/captcha";
import { clientIp } from "@/lib/auth/login-throttle";
import { isJsonContentType, isSameOrigin, readBoundedBytes } from "@/lib/site-content/request";
import { makeLogger } from "@/lib/log";
import { tx } from "@/lib/text/t";

const log = makeLogger("contact");
const schema = z.object({ name: z.string().trim().min(1).max(100), email: z.string().trim().max(254).email(), message: z.string().trim().min(10).max(5000) });
const WINDOW_MS = 15 * 60_000;
const MAX_TOTAL = 30;
const MAX_PER_IP = 5;
const fail = (status: number, error: string, extra: Record<string, unknown> = {}) => NextResponse.json({ error, ...extra }, { status });

// Same DB-backed counter table as sign-in and registration. The per-IP limit applies only when the IP can be trusted.
async function blocked(ip: string): Promise<boolean> {
  const checks = [{ key: "contact:all", max: MAX_TOTAL }, ...(process.env.TRUST_PROXY === "1" ? [{ key: `contact:ip:${ip}`, max: MAX_PER_IP }] : [])];
  await db.loginAttempt.createMany({ data: checks.map((c) => ({ key: c.key })) });
  const createdAt = { gt: new Date(Date.now() - WINDOW_MS) };
  const counts = await Promise.all(checks.map((c) => db.loginAttempt.count({ where: { key: c.key, createdAt } })));
  return checks.some((c, i) => counts[i] > c.max);
}

// The message is stored nowhere, so success is only reported once the mail server has accepted it.
export async function POST(request: Request) {
  if (!isSameOrigin(request)) return fail(403, tx("app.api.request-not-allowed", "Request not allowed."));
  if (!isJsonContentType(request)) return fail(415, tx("app.api.send-the-form-as-json", "Send the form as JSON."));
  const raw = await readBoundedBytes(request, 32 * 1024);
  if (!raw.ok) return raw.response;
  let body: Record<string, unknown>;
  try {
    body = JSON.parse(raw.bytes.toString("utf8")) as Record<string, unknown>;
  } catch {
    return fail(400, tx("app.api.check-the-form-and-try-again", "Check the form and try again."));
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) return fail(400, tx("app.api.enter-your-name-a-valid-email", "Enter your name, a valid email address and a message of at least 10 characters."));
  if (!isMailConfigured()) return fail(503, tx("app.api.the-contact-form-is-not-available", "The contact form is not available right now."));
  if (await blocked(clientIp(request))) return fail(429, tx("app.api.too-many-messages-please-wait-a", "Too many messages. Please wait a few minutes and try again."));
  const human = await verifyChallenge(body.captchaToken, body.captchaAnswer);
  if (!human.ok) return fail(400, CAPTCHA_MESSAGES[human.reason], { captcha: human.reason });

  let accepted = 0;
  for (const to of await adminRecipients()) {
    try {
      await sendMail({ to, replyTo: parsed.data.email, ...contactEmail(parsed.data) });
      accepted++;
    } catch (err) {
      log.error("contact.mail_failed", { code: (err as { code?: string }).code ?? "ERROR" });
    }
  }
  if (!accepted) return fail(502, tx("app.api.your-message-could-not-be-sent", "Your message could not be sent. Please try again later."));
  // The visitor's copy is a courtesy: if it fails, the message itself has still reached us.
  const base = appBaseUrl();
  if (base) {
    try {
      await sendMail({ to: parsed.data.email, ...contactThanksEmail(base) });
    } catch (err) {
      log.error("contact.thanks_failed", { code: (err as { code?: string }).code ?? "ERROR" });
    }
  }
  return accepted ? NextResponse.json({ ok: true }) : fail(502, tx("app.api.your-message-could-not-be-sent", "Your message could not be sent. Please try again later."));
}
