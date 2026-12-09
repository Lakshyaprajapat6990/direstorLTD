import type { IngestionRun } from "@prisma/client";
import { db } from "@/lib/db";
import { RECONCILED_MESSAGE, effectiveStatus } from "./runs";
import { tx } from "@/lib/text/t";

export const RUN_KINDS = ["advanced_search", "bulk_csv", "stream", "officer_backfill", "daily_update", "new_registrations", "daily_digest", "email_digest", "email_followups", "scheduler"] as const;

export const RUN_KIND_LABELS: Record<string, string> = {
  get advanced_search() { return tx("app.admin.jobs.advanced-search-sample-ingest", "Advanced Search sample ingest"); },
  get bulk_csv() { return tx("app.admin.jobs.monthly-bulk-csv-ingest", "Monthly bulk CSV ingest"); },
  get stream() { return tx("app.admin.jobs.filing-stream-ds01-etc", "Filing stream (DS01 etc.)"); },
  get officer_backfill() { return tx("app.admin.jobs.officer-sync-worker", "Officer sync worker"); },
  get daily_update() { return tx("app.admin.jobs.daily-update", "Daily update"); },
  get new_registrations() { return tx("app.admin.jobs.new-registrations-sync", "New registrations sync"); },
  get daily_digest() { return tx("app.admin.jobs.daily-digest-excel-pdf", "Daily digest (Excel + PDF)"); },
  get email_digest() { return tx("app.admin.jobs.daily-report-emails", "Daily report emails"); },
  get email_followups() { return tx("app.admin.jobs.follow-up-reminder-emails", "Follow-up reminder emails"); },
  get scheduler() { return tx("app.admin.jobs.background-scheduler-heartbeat", "Background scheduler (heartbeat)"); },
};

// Approximate size of the Companies House register, used only to express
// coverage honestly ("N of roughly 5.6 million").
export const REGISTER_SIZE_ESTIMATE = 5_600_000;

export function coverageLabel(realCompanies: number): string {
  if (realCompanies === 0) return tx("app.admin.jobs.no-real-companies-house-data-loaded", "No real Companies House data loaded yet");
  const pct = (realCompanies / REGISTER_SIZE_ESTIMATE) * 100;
  const pctText = pct < 0.01 ? "<0.01%" : pct < 1 ? `${pct.toFixed(2)}%` : `${pct.toFixed(1)}%`;
  return tx("app.admin.jobs.1-of-roughly-5-6-million", "{1} of roughly 5.6 million registered companies ({2})").replace("{1}", String(realCompanies.toLocaleString())).replace("{2}", String(pctText));
}

export interface RunView {
  run: IngestionRun | null;
  status: string; // running | success | partial | failed | stalled
  tone: "green" | "blue" | "amber" | "red";
  detail: string;
}

export async function loadLatestRuns(): Promise<RunView[]> {
  const runs = await Promise.all(RUN_KINDS.map((kind) => db.ingestionRun.findFirst({ where: { kind }, orderBy: { startedAt: "desc" } })));
  return runs.map((run) => {
    if (!run) return { run: null, status: "never", tone: "amber", detail: "" };
    const status = effectiveStatus(run);
    const tone = status === "success" ? "green" : status === "running" ? "blue" : status === "partial" ? "amber" : "red";
    const parts: string[] = [];
    if (run.rowsRead > 0) parts.push(`${run.rowsRead.toLocaleString()} read`);
    if (run.kind === "stream" && run.statsJson) {
      try {
        const at = (JSON.parse(run.statsJson) as { lastPublishedAt?: string }).lastPublishedAt;
        if (at) parts.push(tx("app.admin.jobs.events-up-to-1", "events up to {1}").replace("{1}", String(at.slice(0, 16).replace("T", " "))));
      } catch {
        /* unreadable stats: show nothing */
      }
    }
    if (run.rowsFailed + run.rowsSkipped > 0) parts.push(`${(run.rowsFailed + run.rowsSkipped).toLocaleString()} failed/skipped`);
    if (status === "stalled") parts.push("no heartbeat - presumed dead");
    // A run closed by stale-run reconciliation did not throw: its process stopped (terminal closed, machine asleep, killed).
    // Say so, and that the saved position lets the next run resume.
    else if (status === "failed" && run.errorMessage === RECONCILED_MESSAGE) parts.push(run.kind === "stream" ? "stopped without finishing - resumes from its saved position" : "stopped without finishing");
    else if (status === "failed" && run.errorMessage) parts.push(run.errorMessage.slice(0, 120));
    return { run, status, tone, detail: parts.join(" · ") };
  });
}

// How current the scheduled daily update is. It is due once a day (03:00 UTC by default) and is retried for a few hours when it
// fails, so a successful run older than this means the scheduler has missed at least one day and the status must not read as healthy.
export const DAILY_UPDATE_STALE_AFTER_MS = 36 * 3_600_000;

export function dailyUpdateFreshness(finishedAt: Date | null | undefined, now: Date = new Date()): { tone: "green" | "amber"; overdue: boolean } {
  if (!finishedAt || Number.isNaN(finishedAt.getTime())) return { tone: "amber", overdue: false }; // never run: amber, as before
  const overdue = now.getTime() - finishedAt.getTime() > DAILY_UPDATE_STALE_AFTER_MS;
  return { tone: overdue ? "amber" : "green", overdue };
}
