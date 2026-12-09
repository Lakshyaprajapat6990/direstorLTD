import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import { denyUnless } from "@/lib/auth/require";
import { logActivity } from "@/lib/activity";
import { csvLine } from "@/lib/data/csv";
import { resolvePeriod } from "@/lib/staff/periods";
import { MAX_PEOPLE, loadStaffReport } from "@/lib/staff/report";
import { formatDuration } from "@/lib/staff/sessions";
import { presenceLabel } from "@/lib/staff/stats";
import { tx } from "@/lib/text/t";

// CSV of the Activity & reports table for a period. Same loader and scope as the page; needs staff.activity.
export async function GET(request: Request) {
  const session = await getSession();
  const denied = denyUnless(session, "staff.activity");
  if (denied || !session) return denied ?? NextResponse.json({ error: tx("app.api.unauthorized", "Unauthorized") }, { status: 401 });

  const sp = new URL(request.url).searchParams;
  const r = resolvePeriod({ kind: sp.get("period") ?? "week", anchor: sp.get("anchor") || undefined, from: sp.get("from") ?? undefined, to: sp.get("to") ?? undefined });
  if (!r.ok) return NextResponse.json({ error: r.error }, { status: 400 });
  const role = sp.get("role");
  const report = await loadStaffReport(session, r.period, {
    staffId: sp.get("staff") || undefined,
    role: role === "USER" || role === "ADMIN" || role === "SUPER_ADMIN" ? role : undefined,
    teamId: sp.get("team") || undefined,
  });
  // A CSV must be the whole list or nothing: never a silently shortened file.
  if (report.truncated) {
    return NextResponse.json({ error: tx("app.api.this-report-covers-more-than-1", "This report covers more than {1} people. Narrow it by team or role and download again.").replace("{1}", String(MAX_PEOPLE.toLocaleString())) }, { status: 413 });
  }

  const lines = [
    csvLine([tx("app.api.staff-member", "Staff member"), tx("app.api.email", "Email"), tx("app.api.role", "Role"), tx("app.api.account", "Account"), tx("app.api.session-state-now", "Session state now"), tx("app.api.sessions", "Sessions"), tx("app.api.recorded-session-time", "Recorded session time"), tx("app.api.recorded-actions", "Recorded actions"), tx("app.api.searches", "Searches"), tx("app.api.companies-worked", "Companies worked"), tx("app.api.contacts-logged", "Contacts logged"), tx("app.api.contacts-that-reached-a-person", "Contacts that reached a person"), tx("app.api.follow-ups-created", "Follow-ups created"), tx("app.api.follow-ups-completed", "Follow-ups completed"), tx("app.api.reports-created", "Reports created"), tx("app.api.exports", "Exports"), tx("app.api.assigned-work-completed", "Assigned work completed"), tx("app.api.failed-sign-ins", "Failed sign-ins"), tx("app.api.period", "Period"), tx("app.api.timezone", "Timezone")]),
    ...report.rows.map((x) =>
      csvLine([
        x.user.name, x.user.email, x.user.role, x.user.active ? tx("app.api.active", "Active") : tx("app.api.inactive", "Inactive"),
        presenceLabel(x.presence.status),
        x.stats.sessions, formatDuration(x.stats.sessionMs), x.stats.meaningfulActions, x.stats.searches, x.stats.companiesWorked, x.stats.contactsLogged, x.stats.contactsReached,
        x.stats.followUpsCreated, x.stats.followUpsDone, x.stats.reportsCreated, x.stats.exports, x.stats.assignmentsCompleted, x.stats.failedLogins, r.period.label, r.period.tz,
      ])
    ),
  ];
  await logActivity(session, "staff_report_exported", { meta: { period: r.period.kind, from: r.period.fromDay, to: r.period.toDay, rows: report.rows.length } });
  return new Response(lines.join("\r\n") + "\r\n", {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="staff-activity-${r.period.fromDay}_${r.period.toDay}.csv"`, "Cache-Control": "no-store" },
  });
}
