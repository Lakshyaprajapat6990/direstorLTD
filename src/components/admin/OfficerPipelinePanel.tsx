import { Users, Layers, Cpu, Gauge, ShieldAlert, Radio, UserSearch } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { SectionCard, Panel, StatRow, StatusPill } from "./AdminUi";
import { formatDate } from "@/lib/data/format";
import type { OfficerPipelineStatus } from "@/lib/companies-house/officerStatus";
import { OfficerPipelineActions } from "./OfficerPipelineActions";
import { tx } from "@/lib/text/t";

const n = (v: number | null | undefined) => (v === null || v === undefined ? "—" : v.toLocaleString());

const Row = StatRow;

// Super Admin view of the officer coverage pipeline. Counts and timestamps
// only - no API keys or secrets are ever shown here.
export function OfficerPipelinePanel({ status }: { status: OfficerPipelineStatus }) {
  const { coverage, queue, worker, quota, breakers, requests24h, recentErrors } = status;
  const pct = coverage.total === 0 ? 0 : (coverage.full / coverage.total) * 100;
  const workerTone = worker.status === "success" || worker.status === "running" ? "green" : worker.status === "never" ? "amber" : worker.status === "partial" ? "amber" : "red";
  const breakerTone = (state: string) => (state === "closed" ? "green" : state === "half_open" ? "amber" : "red");

  return (
    <SectionCard
      icon={UserSearch}
      tone="violet"
      title={tx("app.admin.officer-data-pipeline", "Officer data pipeline")}
      description={tx("app.admin.director-coverage-queue-worker-companies-house", "Director coverage, queue, worker, Companies House quota and API health.")}
      action={<StatusPill tone={status.healthy ? "green" : "amber"}>{status.healthy ? tx("app.admin.healthy", "Healthy") : tx("app.admin.needs-attention", "Needs attention")}</StatusPill>}
    >
      <div className="grid gap-4 p-5 md:grid-cols-2 xl:grid-cols-3">
        <Panel icon={Users} tone="violet" title={tx("app.admin.officer-coverage-real-companies", "Officer coverage (real companies)")}>
          <div className="mb-2 h-1.5 overflow-hidden rounded-full bg-violet-100" role="img" aria-label={`${pct.toFixed(1)}% confirmed`}>
            <div className="h-full rounded-full bg-violet-500" style={{ width: `${Math.max(pct, pct > 0 ? 1 : 0)}%` }} />
          </div>
          <Row label={tx("app.admin.confirmed-full", "Confirmed (full)")}>
            {n(coverage.full)} <span className="text-xs font-normal text-slate-400">({pct.toFixed(pct < 1 ? 2 : 1)}%)</span>
          </Row>
          <Row label={tx("app.admin.not-fetched-none", "Not fetched (none)")}>{n(coverage.none)}</Row>
          <Row label={tx("app.admin.unavailable", "Unavailable")}>{n(coverage.unavailable)}</Row>
          <Row label={tx("app.admin.dirty-change-filed", "Dirty (change filed)")}>{n(coverage.dirty)}</Row>
          <Row label={tx("app.admin.dirty-or-stale", "Dirty or stale")}>{n(coverage.staleOrDirty)}</Row>
        </Panel>

        <Panel icon={Layers} tone="blue" title={tx("app.admin.queue", "Queue")}>
          <Row label={tx("app.admin.depth-queued-retry-leased", "Depth (queued + retry + leased)")}>{n(queue.depth)}</Row>
          <Row label={tx("app.admin.queued", "Queued")}>{n(queue.queued)}</Row>
          <Row label={tx("app.admin.retry", "Retry")}>{n(queue.retry)}</Row>
          <Row label={tx("app.admin.leased", "Leased")}>{n(queue.leased)}</Row>
          <Row label={tx("app.admin.parked", "Parked")} tone={queue.parked > 0 ? "red" : undefined}>{n(queue.parked)}</Row>
          {Object.keys(queue.byPriority).length > 0 && (
            <Row label={tx("app.admin.by-priority", "By priority")}>{Object.entries(queue.byPriority).map(([p, c]) => `${p}: ${c.toLocaleString()}`).join(" · ")}</Row>
          )}
        </Panel>

        <Panel icon={Cpu} tone="indigo" title={tx("app.admin.worker", "Worker")}>
          <Row label={tx("app.admin.status", "Status")}>
            <StatusPill tone={workerTone}>{worker.status}</StatusPill>
          </Row>
          <Row label={tx("app.admin.enabled-in-configuration", "Enabled in configuration")}>{worker.enabledByConfig ? (worker.crawlEnabledByConfig ? tx("app.admin.yes-with-background-crawl", "Yes, with background crawl") : tx("app.admin.yes-queue-only", "Yes, queue only")) : tx("app.admin.no", "No")}</Row>
          <Row label={tx("app.admin.running-now", "Running now")} tone={worker.idleWithBacklog ? "amber" : undefined}>{worker.runningNow ? tx("app.admin.yes", "Yes") : tx("app.admin.no", "No")}</Row>
          <Row label={tx("app.admin.last-run", "Last run")}>{worker.lastRunAt ? formatDate(worker.lastRunAt) : tx("app.admin.never", "Never")}</Row>
          <Row label={tx("app.admin.last-successful-run", "Last successful run")}>{worker.lastSuccessAt ? formatDate(worker.lastSuccessAt) : tx("app.admin.never", "Never")}</Row>
          <Row label={tx("app.admin.last-stop-reason", "Last stop reason")}>{worker.lastStopReason ?? "—"}</Row>
          <Row label={tx("app.admin.throughput-last-run", "Throughput (last run)")}>{worker.companiesPerMinute === null ? "—" : `${worker.companiesPerMinute}/min`}</Row>
          <Row label={tx("app.admin.throughput-24h-active-time", "Throughput (24h, active time)")}>{worker.last24hCompaniesPerHour === null ? "—" : `${worker.last24hCompaniesPerHour.toLocaleString()}/hour (${n(worker.last24hProcessed)} companies)`}</Row>
          {worker.idleWithBacklog && <p className="text-xs text-amber-700">{n(queue.depth)} job(s) are waiting but no worker has run for over a day. Start one with OFFICER_WORKER_ENABLED=1 on the scheduler (add OFFICER_CRAWL_ENABLED=1 for the background crawl), or run npm run ch:officer-worker.</p>}
          {!worker.crawlEnabledByConfig && coverage.none > 0 && <p className="text-xs text-slate-500">The background crawl is not enabled, so the {n(coverage.none)} companies with no officer data are fetched only when someone opens them or a report needs them.</p>}
          {worker.lastError && <p className="text-xs text-red-600">{worker.lastError}</p>}
        </Panel>

        <Panel icon={Gauge} tone="amber" title={tx("app.admin.companies-house-quota-shared", "Companies House quota (shared)")}>
          <Row label={tx("app.admin.ceiling-headroom", "Ceiling / headroom")}>
            {quota.limit} per window / {quota.headroom}
          </Row>
          <Row label={tx("app.admin.window-ends", "Window ends")}>{quota.windowEndsAt ? formatDate(quota.windowEndsAt) : "—"}</Row>
          <Row label={tx("app.admin.used-this-window", "Used this window")}>
            {quota.used ? Object.entries(quota.used).map(([c, v]) => `${c} ${v}`).join(" · ") : "—"}
          </Row>
          <Row label={tx("app.admin.reported-remaining", "Reported remaining")}>{n(quota.headerRemaining)}</Row>
          <Row label={tx("app.admin.global-cooldown-429", "Global cooldown (429)")} tone={quota.cooldownUntil ? "amber" : undefined}>{quota.cooldownUntil ? `until ${formatDate(quota.cooldownUntil)}` : tx("app.admin.none", "None")}</Row>
          <Row label={tx("app.admin.background-paused", "Background paused")} tone={quota.backgroundPausedUntil ? "amber" : undefined}>{quota.backgroundPausedUntil ? `until ${formatDate(quota.backgroundPausedUntil)}` : tx("app.admin.no", "No")}</Row>
          <p className="text-xs text-slate-400">
            Reservations (policy): {Object.entries(quota.reserve).map(([c, v]) => `${c} ${v}`).join(" · ")}
          </p>
        </Panel>

        <Panel icon={ShieldAlert} tone="slate" title={tx("app.admin.circuit-breakers", "Circuit breakers")}>
          <Row label={tx("app.admin.auth-401-403", "Auth (401/403)")}>
            <StatusPill tone={breakerTone(breakers.auth.state)}>{breakers.auth.state}</StatusPill>
          </Row>
          {breakers.auth.state !== "closed" && (
            <p className="text-xs text-red-600">
              {breakers.auth.reason ?? tx("app.admin.companies-house-rejected-the-api-key", "Companies House rejected the API key")}
              {breakers.auth.openUntil ? tx("app.admin.next-probe-1", " · next probe {1}").replace("{1}", String(formatDate(breakers.auth.openUntil))) : ""}
            </p>
          )}
          <Row label={tx("app.admin.outage-5xx-network", "Outage (5xx / network)")}>
            <StatusPill tone={breakerTone(breakers.outage.state)}>{breakers.outage.state}</StatusPill>
          </Row>
          {breakers.outage.state !== "closed" && (
            <p className="text-xs text-amber-700">
              {breakers.outage.reason ?? tx("app.admin.companies-house-outage", "Companies House outage")}
              {breakers.outage.openUntil ? tx("app.admin.paused-until-1", " · paused until {1}").replace("{1}", String(formatDate(breakers.outage.openUntil))) : ""}
            </p>
          )}
        </Panel>

        <Panel icon={Radio} tone="emerald" title={tx("app.admin.companies-house-responses-24h", "Companies House responses (24h)")}>
          <Row label={tx("app.admin.requests", "Requests")}>{n(requests24h.requests)}</Row>
          <Row label={tx("app.admin.429-rate-limited", "429 rate limited")} tone={requests24h.status429 ? "amber" : undefined}>{n(requests24h.status429)}</Row>
          <Row label={tx("app.admin.401-403-auth", "401 / 403 auth")} tone={requests24h.statusAuth ? "red" : undefined}>{n(requests24h.statusAuth)}</Row>
          <Row label="5xx" tone={requests24h.status5xx ? "red" : undefined}>{n(requests24h.status5xx)}</Row>
          <Row label={tx("app.admin.network-errors", "Network errors")} tone={requests24h.networkErrors ? "amber" : undefined}>{n(requests24h.networkErrors)}</Row>
          <Row label="404">{n(requests24h.status404)}</Row>
        </Panel>
      </div>

      <div className="border-t border-slate-100 px-5 py-4">
        <p className="mb-2 text-xs font-medium uppercase tracking-wide text-slate-400">{tx("app.admin.recent-officer-errors", "Recent officer errors")}</p>
        {recentErrors.length === 0 ? (
          <p className="text-sm text-slate-500">{tx("app.admin.no-failed-or-parked-companies", "No failed or parked companies.")}</p>
        ) : (
          <div className="divide-y divide-slate-100 text-sm">
            {recentErrors.map((e) => (
              <div key={e.companyId} className="flex flex-wrap items-center justify-between gap-2 py-1.5">
                <span className="font-mono text-xs text-slate-600">{e.companyNumber ?? e.companyId}</span>
                <span className="flex items-center gap-2">
                  <Badge tone={e.status === "parked" ? "red" : "amber"}>{e.status}</Badge>
                  <span className="text-xs text-slate-400">
                    {e.attempts} attempt{e.attempts === 1 ? "" : "s"}
                    {e.lastHttpStatus ? ` · HTTP ${e.lastHttpStatus}` : ""}
                  </span>
                  <span className="max-w-[260px] truncate text-xs text-slate-500" title={e.lastError ?? undefined}>
                    {e.lastError}
                  </span>
                </span>
              </div>
            ))}
          </div>
        )}
        <OfficerPipelineActions parked={queue.parked} authOpen={breakers.auth.state !== "closed"} outageOpen={breakers.outage.state !== "closed"} />
      </div>
    </SectionCard>
  );
}
