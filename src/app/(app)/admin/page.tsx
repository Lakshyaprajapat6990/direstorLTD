import type { Metadata } from "next";
import Link from "next/link";
import { Users, UserCheck, FileSearch, Activity, ShieldCheck, Database, Plug, Workflow, FileText, History } from "lucide-react";
import { cn } from "@/lib/cn";
import { PageHero, HeroChip, MetricTile, SectionCard, Panel, StatRow, StatusPill } from "@/components/admin/AdminUi";
import { db } from "@/lib/db";
import { cached } from "@/lib/data/cached";
import { requireRole } from "@/lib/auth/guard";
import { Badge } from "@/components/ui/Badge";
import { formatDate } from "@/lib/data/format";
import { RUN_KIND_LABELS, RUN_KINDS, loadLatestRuns } from "@/lib/jobs/display";
import { isRestConfigured, isStreamConfigured } from "@/lib/companies-house/client";
import { loadOfficerPipelineStatus } from "@/lib/companies-house/officerStatus";
import { OfficerPipelinePanel } from "@/components/admin/OfficerPipelinePanel";
import { AdminTabs } from "@/components/admin/AdminTabs";
import { describeAction } from "@/lib/staff/actions";
import { tx } from "@/lib/text/t";


export async function generateMetadata(): Promise<Metadata> {
  return { title: tx("app.tab-title.super-admin", "Super Admin") };
}

export default async function SuperAdminPage() {
  await requireRole("SUPER_ADMIN");
  const officerStatus = await loadOfficerPipelineStatus();

  const [
    userCount,
    activeUserCount,
    reportCount,
    allReports,
    recentActivity,
    sourceBreakdown,
    latestRuns,
    calendarConnections,
  ] = await Promise.all([
    db.user.count(),
    db.user.count({ where: { active: true } }),
    db.report.count(),
    db.report.findMany({
      orderBy: { createdAt: "desc" },
      take: 20,
      include: { owner: { select: { name: true, email: true } } },
    }),
    db.activityLog.findMany({
      orderBy: { createdAt: "desc" },
      take: 25,
      include: { user: { select: { name: true } } },
    }),
    cached("companies-by-source", 10 * 60_000, () => db.company.groupBy({ by: ["source"], _count: { _all: true } })),
    loadLatestRuns(),
    db.calendarConnection.findMany({ where: { provider: { not: "INTERNAL" } } }),
  ]);

  const companiesCount = sourceBreakdown.reduce((s, r) => s + r._count._all, 0);
  const realCompanies = sourceBreakdown.filter((r) => r.source !== "seed").reduce((s, r) => s + r._count._all, 0);
  const connectedCalendars = calendarConnections.filter((c) => c.status === "CONNECTED").length;
  const erroredCalendars = calendarConnections.filter((c) => c.status === "ERROR").length;

  const restOk = isRestConfigured();
  const streamOk = isStreamConfigured();
  const failedRuns = latestRuns.filter((v) => v.tone === "red");

  return (
    <div className="space-y-6">
      <AdminTabs active="overview" />
      <PageHero icon={ShieldCheck} eyebrow={tx("app.admin.super-admin", "Super Admin")} title={tx("app.admin.system-wide-oversight", "System-wide oversight")} description={tx("app.admin.every-user-s-searches-reports-exports", "Every user's searches, reports, exports and CRM activity, in one place.")}>
        <HeroChip label={tx("app.admin.pipeline", "Pipeline")} value={failedRuns.length === 0 ? tx("app.admin.no-failed-jobs", "No failed jobs") : tx("app.admin.1-failed-job-2", "{1} failed job{2}").replace("{1}", String(failedRuns.length)).replace("{2}", String(failedRuns.length === 1 ? "" : "s"))} dot={failedRuns.length === 0 ? "green" : "red"} />
        <HeroChip label={tx("app.admin.officer-data", "Officer data")} value={officerStatus.healthy ? tx("app.admin.healthy", "Healthy") : tx("app.admin.needs-attention", "Needs attention")} dot={officerStatus.healthy ? "green" : "amber"} />
        <HeroChip label={tx("app.admin.companies-house", "Companies House")} value={restOk && streamOk ? tx("app.admin.configured", "Configured") : tx("app.admin.not-fully-configured", "Not fully configured")} dot={restOk && streamOk ? "green" : "amber"} />
      </PageHero>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricTile label={tx("app.admin.total-users", "Total users")} value={userCount.toLocaleString()} icon={Users} tone="blue" />
        <MetricTile label={tx("app.admin.active-users", "Active users")} value={activeUserCount.toLocaleString()} icon={UserCheck} tone="emerald" />
        <MetricTile label={tx("app.admin.reports-created", "Reports created")} value={reportCount.toLocaleString()} icon={FileSearch} tone="amber" />
        <MetricTile label={tx("app.admin.companies-stored", "Companies stored")} value={companiesCount.toLocaleString()} icon={Database} tone="violet" />
      </div>

      <SectionCard
        icon={Activity}
        tone="blue"
        title={tx("app.admin.companies-house-pipeline-health", "Companies House pipeline health")}
        description={tx("app.admin.connection-status-and-the-latest-run", "Connection status and the latest run of each ingestion job.")}
        action={failedRuns.length > 0 ? <StatusPill tone="red">{failedRuns.length} failed</StatusPill> : <StatusPill tone="green">{tx("app.admin.all-jobs-ok", "All jobs OK")}</StatusPill>}
      >
        <div className="grid gap-5 p-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
          <Panel icon={Plug} tone="blue" title={tx("app.admin.connections", "Connections")}>
            <StatRow label={tx("app.admin.rest-api", "REST API")}>
              <StatusPill tone={restOk ? "green" : "amber"}>{restOk ? tx("app.admin.configured", "Configured") : tx("app.admin.not-configured", "Not configured")}</StatusPill>
            </StatRow>
            <StatRow label={tx("app.admin.filing-stream", "Filing stream")}>
              <StatusPill tone={streamOk ? "green" : "amber"}>{streamOk ? tx("app.admin.configured", "Configured") : tx("app.admin.not-configured", "Not configured")}</StatusPill>
            </StatRow>
            <StatRow label={tx("app.admin.real-companies-house-companies", "Real Companies House companies")}>{realCompanies.toLocaleString()}</StatRow>
            <StatRow label={tx("app.admin.calendars-connected", "Calendars connected")}>
              {connectedCalendars}
              {erroredCalendars > 0 && <span className="ml-1 text-red-600">({erroredCalendars} in error)</span>}
            </StatRow>
          </Panel>
          <Panel icon={Workflow} tone="indigo" title={tx("app.admin.latest-job-runs", "Latest job runs")}>
            <div className="space-y-1.5">
              {latestRuns.map((v, i) => (
                <div
                  key={RUN_KINDS[i]}
                  className={cn(
                    "flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-lg border px-3 py-2 text-sm",
                    v.tone === "red" ? "border-red-200 bg-red-50/70" : "border-slate-200 bg-white"
                  )}
                >
                  <span className="font-medium text-slate-700">{RUN_KIND_LABELS[RUN_KINDS[i]]}</span>
                  {v.run ? (
                    <span className="flex flex-wrap items-center gap-2">
                      <StatusPill tone={v.tone}>{v.status}</StatusPill>
                      {v.detail && <span className="text-xs text-slate-500">{v.detail}</span>}
                      <span className="text-xs text-slate-400">{formatDate(v.run.finishedAt ?? v.run.startedAt)}</span>
                    </span>
                  ) : (
                    <span className="text-xs text-slate-400">{tx("app.admin.never-run", "Never run")}</span>
                  )}
                </div>
              ))}
            </div>
          </Panel>
        </div>
      </SectionCard>

      <OfficerPipelinePanel status={officerStatus} />

      <div className="grid gap-6 lg:grid-cols-2">
        <SectionCard icon={FileText} tone="amber" title={tx("app.admin.all-saved-reports", "All saved reports")} description={tx("app.admin.most-recent-20-across-all-users", "Most recent 20 across all users.")}>
          <ul className="max-h-[420px] divide-y divide-slate-100 overflow-y-auto">
            {allReports.map((r) => (
              <li key={r.id} className="px-5 py-3 transition-colors hover:bg-indigo-50/40">
                <div className="flex items-center justify-between">
                  <Link href={`/reports/${r.id}`} className="text-sm font-medium text-slate-900 hover:text-indigo-600">
                    {r.name}
                  </Link>
                  <Badge tone="slate">{r.resultCount} results</Badge>
                </div>
                <p className="mt-0.5 text-xs text-slate-500">
                  {r.owner.name} ({r.owner.email}) · {formatDate(r.createdAt)}
                </p>
              </li>
            ))}
            {allReports.length === 0 && <li className="px-5 py-4 text-sm text-slate-400">{tx("app.admin.no-reports-yet", "No reports yet.")}</li>}
          </ul>
        </SectionCard>

        <SectionCard icon={History} tone="slate" title={tx("app.admin.activity-across-all-users", "Activity across all users")} description={tx("app.admin.latest-25-events", "Latest 25 events.")}>
          <ul className="max-h-[420px] divide-y divide-slate-100 overflow-y-auto">
            {recentActivity.map((entry) => (
              <li key={entry.id} className="flex items-center justify-between gap-3 px-5 py-3 text-sm transition-colors hover:bg-slate-50">
                <span className="text-slate-700">
                  <span className="font-medium">{entry.user.name}</span> — {describeAction(entry.action, entry.meta)}
                </span>
                <span className="text-xs text-slate-400">{formatDate(entry.createdAt)}</span>
              </li>
            ))}
            {recentActivity.length === 0 && <li className="px-5 py-4 text-sm text-slate-400">{tx("app.admin.no-activity-yet", "No activity yet.")}</li>}
          </ul>
        </SectionCard>
      </div>
    </div>
  );
}
