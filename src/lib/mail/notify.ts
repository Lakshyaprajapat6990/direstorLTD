import { db } from "@/lib/db";
import { makeLogger } from "@/lib/log";
import { appBaseUrl, isMailConfigured, sendMail, type MailMessage } from "./index";

const log = makeLogger("mail");

// Who receives administrator mail: ADMIN_NOTIFY_EMAIL (comma separated) when set, otherwise every active Super Admin.
export async function adminRecipients(): Promise<string[]> {
  const fixed = (process.env.ADMIN_NOTIFY_EMAIL ?? "").split(",").map((s) => s.trim()).filter((s) => /^[^\s@]+@[^\s@]+$/.test(s));
  if (fixed.length) return [...new Set(fixed)];
  return (await db.user.findMany({ where: { role: "SUPER_ADMIN", active: true }, select: { email: true } })).map((u) => u.email);
}

// A notification never fails the action that caused it: problems are logged (no address, no content) and swallowed. Call it inside
// after(), so it never delays a response either. Silent when mail is not configured.
export async function notify(kind: string, to: string | (() => Promise<string[]>), content: (base: string) => Omit<MailMessage, "to">): Promise<void> {
  const base = appBaseUrl();
  if (!isMailConfigured() || !base) return;
  try {
    for (const address of typeof to === "string" ? [to] : await to()) {
      try {
        await sendMail({ to: address, ...content(base) });
      } catch (err) {
        log.error("notify.failed", { kind, code: (err as { code?: string }).code ?? "ERROR" });
      }
    }
  } catch {
    log.error("notify.failed", { kind, code: "RECIPIENTS" });
  }
}
