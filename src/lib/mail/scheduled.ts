import { db } from "@/lib/db";
import { JobAlreadyRunningError, finishRun, startRun, touchRun } from "@/lib/jobs/runs";
import { digestFileName, previousUtcDay } from "@/lib/digest/dailyDigest";
import { appBaseUrl, isMailConfigured, sendMail, type MailMessage } from "./index";
import { adminRecipients } from "./notify";
import { digestEmail, followUpEmail } from "./templates";

// Scheduled emails, both OFF unless enabled: DIGEST_EMAIL_ENABLED=1 (daily report to administrators) and
// FOLLOWUP_EMAIL_ENABLED=1 (reminders to the owner, from FOLLOWUP_EMAIL_UTC_HOUR, default 7).
// Who already received a given day's mail is kept in the IngestionRun rows, so a restart or retry never emails them twice.
const MAX_ATTACHMENT_BYTES = 8 * 1024 * 1024;
const MAX_ATTEMPTS = 5;
const RETRY_MS = 30 * 60_000;
const REMIND_DAYS = 3; // due today, or up to two days overdue (a sleeping site must not lose a reminder)
type Log = (m: string) => void;
type Outgoing = { key: string; message: MailMessage };

export const digestMailEnabled = () => process.env.DIGEST_EMAIL_ENABLED === "1" && isMailConfigured() && appBaseUrl() !== null;
export const followUpMailEnabled = () => process.env.FOLLOWUP_EMAIL_ENABLED === "1" && isMailConfigured() && appBaseUrl() !== null;

async function sendOnce(kind: "email_digest" | "email_followups", day: string, load: () => Promise<Outgoing[]>, log: Log): Promise<number> {
  const runs = await db.ingestionRun.findMany({ where: { kind, inputName: day }, select: { status: true, startedAt: true } });
  if (runs.some((r) => r.status === "success") || runs.filter((r) => r.status === "failed").length >= MAX_ATTEMPTS) return 0;
  if (runs.some((r) => Date.now() - r.startedAt.getTime() < RETRY_MS)) return 0;
  const run = await startRun(kind, { inputName: day });
  // Read again now that we hold the single-flight slot: another process may have finished in between.
  const previous = await db.ingestionRun.findMany({ where: { kind, inputName: day, id: { not: run.id } }, select: { statsJson: true } });
  const done = new Set<string>();
  for (const r of previous) {
    try {
      for (const k of (JSON.parse(r.statsJson ?? "{}") as { sent?: string[] }).sent ?? []) done.add(k);
    } catch {
      /* unreadable: ignore */
    }
  }
  const sent: string[] = [];
  let failed = 0;
  try {
    for (const { key, message } of await load()) {
      if (done.has(key)) continue;
      try {
        await sendMail(message);
      } catch (err) {
        failed++;
        log(`${kind}: one email failed (${(err as { code?: string }).code ?? "ERROR"})`);
        continue;
      }
      sent.push(key);
      await touchRun(run.id, { statsJson: JSON.stringify({ sent }) });
    }
    const stats = { rowsRead: sent.length + failed, rowsProcessed: sent.length, statsJson: JSON.stringify({ sent }) };
    await finishRun(run.id, failed ? "failed" : "success", failed ? { ...stats, errorMessage: `${failed} email(s) could not be sent` } : stats);
  } catch (err) {
    await finishRun(run.id, "failed", { errorMessage: (err instanceof Error ? err.message : String(err)).slice(0, 500) }).catch(() => {});
    throw err;
  }
  log(`${kind} ${day}: ${sent.length} sent, ${failed} failed`);
  return sent.length;
}

export async function sendDigestEmails(now: Date, log: Log = () => {}): Promise<number> {
  const base = appBaseUrl();
  if (!digestMailEnabled() || !base) return 0;
  const day = previousUtcDay(now);
  const label = day.toISOString().slice(0, 10);
  const d = await db.dailyDigest.findUnique({ where: { day }, select: { newCompanies: true, dissolved: true, officerCompanies: true, directorRows: true, xlsxBytes: true, pdfBytes: true } });
  if (!d) return 0; // not built yet
  return sendOnce("email_digest", label, async () => {
    const attached = d.xlsxBytes + d.pdfBytes <= MAX_ATTACHMENT_BYTES;
    const files = attached ? await db.dailyDigest.findUniqueOrThrow({ where: { day }, select: { xlsx: true, pdf: true } }) : null;
    const attachments = files
      ? [
          { filename: digestFileName(day, "xlsx"), content: Buffer.from(files.xlsx), contentType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" },
          { filename: digestFileName(day, "pdf"), content: Buffer.from(files.pdf), contentType: "application/pdf" },
        ]
      : undefined;
    return (await adminRecipients()).map((to) => ({ key: to, message: { to, ...digestEmail(base, { day: label, ...d, attached }), attachments } }));
  }, log);
}

export async function sendFollowUpEmails(now: Date, log: Log = () => {}): Promise<number> {
  const base = appBaseUrl();
  const hour = Number(process.env.FOLLOWUP_EMAIL_UTC_HOUR?.trim() || 7);
  if (!followUpMailEnabled() || !base || now.getUTCHours() < hour) return 0;
  const today = new Date(`${now.toISOString().slice(0, 10)}T00:00:00.000Z`);
  return sendOnce("email_followups", today.toISOString().slice(0, 10), async () => {
    const rows = await db.followUp.findMany({
      where: { done: false, dueDate: { lte: today, gt: new Date(today.getTime() - REMIND_DAYS * 86_400_000) }, user: { active: true } },
      orderBy: { dueDate: "asc" },
      select: { userId: true, dueDate: true, note: true, user: { select: { email: true } }, userCompanyState: { select: { company: { select: { name: true } } } } },
    });
    const byUser = new Map<string, typeof rows>();
    for (const r of rows) byUser.set(r.userId, [...(byUser.get(r.userId) ?? []), r]);
    return [...byUser].map(([key, list]) => ({
      key,
      message: { to: list[0].user.email, ...followUpEmail(base, list.map((f) => ({ company: f.userCompanyState.company.name, due: f.dueDate.toISOString().slice(0, 10), note: f.note }))) },
    }));
  }, log);
}

export async function runScheduledEmails(now: Date, log: Log): Promise<void> {
  for (const job of [sendDigestEmails, sendFollowUpEmails]) {
    try {
      await job(now, log);
    } catch (err) {
      log(err instanceof JobAlreadyRunningError ? `Scheduled email skipped: ${err.message}` : `Scheduled email failed: ${err instanceof Error ? err.message : String(err)}`);
    }
  }
}
