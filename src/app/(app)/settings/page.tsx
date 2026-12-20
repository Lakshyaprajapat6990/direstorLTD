import type { Metadata } from "next";
import { Suspense } from "react";
import { requireSession } from "@/lib/auth/guard";
import { db } from "@/lib/db";
import { cached } from "@/lib/data/cached";
import { Badge } from "@/components/ui/Badge";
import { CreditCard, Settings as SettingsIcon, Database, Plug, Users, Workflow, User as UserIcon, Mail, ShieldCheck, CalendarDays, Megaphone } from "lucide-react";
import { cn } from "@/lib/cn";
import { PageHero, SectionCard, Panel, StatRow, StatusPill } from "@/components/admin/AdminUi";
import { formatDate } from "@/lib/data/format";
import { RUN_KIND_LABELS, RUN_KINDS, coverageLabel, loadLatestRuns } from "@/lib/jobs/display";
import { isRestConfigured, isStreamConfigured } from "@/lib/companies-house/client";
import { isGoogleCalendarConfigured } from "@/lib/calendar/providers/google";
import { seedDataVisible } from "@/lib/data/scope";
import { CalendarSettingsClient } from "./CalendarSettingsClient";
import { ColumnPicker } from "@/components/columns/ColumnPicker";
import { MonitoringNotice } from "@/components/staff/MonitoringNotice";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { avatarUrl, findAvatar } from "@/lib/avatar";
import { Avatar } from "@/components/profile/Avatar";
import { ProfilePictureEditor } from "@/components/profile/ProfilePictureEditor";
import { loadConsent, loadProfile } from "@/lib/customer/profile-store";
import { CustomerDetailsClient } from "./CustomerDetailsClient";
import { COUNTRY_CODES, countryName } from "@/lib/customer/profile";
import { MarketingPreferencesClient } from "./MarketingPreferencesClient";
import { LinkButton } from "@/components/ui/Button";
import { hasBillingPage } from "@/lib/billing/visible";
import { tx } from "@/lib/text/t";

// Customer cards: a hairline border with a soft, layered shadow so the sections lift off the page without looking heavy.
const CARD = "border-slate-200/80 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_8px_24px_-12px_rgba(15,23,42,0.12)]";

export async function generateMetadata(): Promise<Metadata> {
  return { title: tx("app.tab-title.settings", "Settings") };
}


export default async function SettingsPage() {
  const session = await requireSession();
  // A customer sees their own account, details and column choices. The pipeline status, API-key state
  // and the staff permission list below are internal configuration and are never read or rendered for them.
  if (session.role === "CUSTOMER") {
    const found = await findAvatar(session.userId);
    const picture = found ? avatarUrl(session.userId, found.mtimeMs) : null;
    const initials = session.name.slice(0, 2).toUpperCase();
    const [{ values: details }, consent, billing] = await Promise.all([loadProfile(session.userId), loadConsent(session.userId), hasBillingPage(session)]);
    return (
      <div className="mx-auto w-full max-w-[900px] space-y-5">
        <PageHero icon={SettingsIcon} eyebrow={tx("app.settings.account", "Account")} title={tx("app.settings.settings", "Settings")} description={tx("app.settings.your-director-ltd-account", "Your DIRECTOR.LTD account.")} />
        <SectionCard className={CARD} icon={UserIcon} tone="indigo" title={tx("app.settings.your-account", "Your account")} description={tx("app.settings.the-details-you-registered-with", "The details you registered with.")}>
          <dl className="grid gap-4 p-5 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">{tx("app.settings.name", "Name")}</dt>
              <dd className="mt-1 text-slate-900">{session.name}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">{tx("app.settings.email", "Email")}</dt>
              <dd className="mt-1 break-all text-slate-900">{session.email}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">{tx("app.settings.account-type", "Account type")}</dt>
              <dd className="mt-1 text-slate-900">{tx("app.settings.customer", "Customer")}</dd>
            </div>
          </dl>
        </SectionCard>
        {billing && (
          <SectionCard className={CARD} icon={CreditCard} tone="violet" title={tx("app.settings.billing", "Plan and billing")} description={tx("app.settings.billing-help", "Your plan, cards, billing details and invoices.")} action={<LinkButton href="/settings/billing" size="sm">{tx("app.settings.open-billing", "Open billing")}</LinkButton>}>
            {null}
          </SectionCard>
        )}
        <section id="profile-picture" className="scroll-mt-24">
          <SectionCard className={CARD} icon={UserIcon} tone="indigo" title={tx("app.settings.profile-picture", "Profile picture")} description={tx("app.settings.shown-in-the-header-next-to", "Shown in the header next to your name. Only you can change it.")}>
            <ProfilePictureEditor currentSrc={picture} initials={initials} />
          </SectionCard>
        </section>
        <section id="your-details" className="scroll-mt-24">
          <SectionCard className={CARD} icon={UserIcon} tone="indigo" title={tx("app.settings.your-details", "Your details")} description={tx("app.settings.optional-contact-details-only-you-can", "Optional contact details. Only you can see and change them here.")}>
            <CustomerDetailsClient initial={details} countries={[...COUNTRY_CODES].map((c) => ({ code: c, name: countryName(c) })).sort((a, b) => a.name.localeCompare(b.name, "en-GB"))} />
          </SectionCard>
        </section>
        <section id="marketing" className="scroll-mt-24">
          <SectionCard className={CARD} icon={Megaphone} tone="emerald" title={tx("app.settings.marketing-preferences", "Marketing preferences")} description={tx("app.settings.optional-off-unless-you-turn-it", "Optional. Off unless you turn it on, and you can withdraw at any time.")}>
            <MarketingPreferencesClient initial={consent.state} history={consent.history} hasPhone={!!details.phone} />
          </SectionCard>
        </section>
        <ColumnPicker variant="card" />
      </div>
    );
  }
  const restConfigured = isRestConfigured();
  const streamConfigured = isStreamConfigured();
  const googleConfigured = isGoogleCalendarConfigured();

  const [sourceBreakdown, officerStats, latestRuns, calendarConnections] = await Promise.all([
    cached("companies-by-source", 10 * 60_000, () => db.company.groupBy({ by: ["source"], _count: { _all: true } })),
    cached("companies-real-count", 10 * 60_000, () => db.company.aggregate({ _count: { _all: true }, where: { source: { not: "seed" } } })),
    loadLatestRuns(),
    db.calendarConnection.findMany({ where: { userId: session.userId } }),
  ]);

  const officersFull = await db.company.count({ where: { source: { not: "seed" }, officersCoverage: "full" } });
  const officersUnavailable = await db.company.count({ where: { source: { not: "seed" }, officersCoverage: "unavailable" } });
  const realCompanies = officerStats._count._all;
  const officerCoveragePct = realCompanies === 0 ? null : Math.round((officersFull / realCompanies) * 100);

  const totalCompanies = sourceBreakdown.reduce((sum, row) => sum + row._count._all, 0);

  const initials = session.name.slice(0, 2).toUpperCase();
  const found = await findAvatar(session.userId);
  const picture = found ? avatarUrl(session.userId, found.mtimeMs) : null;
  const failedRuns = latestRuns.filter((v) => v.tone === "red").length;
  const codeCls = "rounded bg-slate-100 px-1 py-0.5 font-mono text-[11px]";

  return (
    <div className="space-y-6">
      <PageHero
        icon={SettingsIcon}
        eyebrow={tx("app.settings.account-configuration", "Account & configuration")}
        title={tx("app.settings.settings", "Settings")}
        description={tx("app.settings.your-profile-the-companies-house-data", "Your profile, the Companies House data pipeline and calendar connections.")}
        aside={
          <div className="flex items-center gap-3 rounded-2xl bg-white/10 px-4 py-3 ring-1 ring-white/15">
            <Avatar src={picture} initials={initials} className="flex h-12 w-12 items-center justify-center rounded-full bg-white text-base font-bold text-indigo-700" />
            <div className="leading-tight">
              <p className="text-sm font-semibold">{session.name}</p>
              <p className="mt-0.5 text-[11px] font-semibold uppercase tracking-wide text-indigo-200">{session.role.replace("_", " ")}</p>
            </div>
          </div>
        }
      />

      <MonitoringNotice />

      <section id="profile-picture" className="scroll-mt-24">
        <SectionCard icon={UserIcon} tone="indigo" title={tx("app.settings.profile-picture", "Profile picture")} description={tx("app.settings.shown-in-the-header-next-to", "Shown in the header next to your name. Only you can change it.")}>
          <ProfilePictureEditor currentSrc={picture} initials={initials} />
        </SectionCard>
      </section>

      <SectionCard icon={ShieldCheck} tone="violet" title={tx("app.settings.what-you-can-do", "What you can do")} description={session.role === "SUPER_ADMIN" ? tx("app.settings.a-super-admin-has-every-permission", "A Super Admin has every permission.") : tx("app.settings.set-by-a-super-admin-ask", "Set by a Super Admin. Ask them if you need more.")}>
        <ul className="grid gap-x-6 gap-y-1.5 p-5 text-sm sm:grid-cols-2">
          {PERMISSIONS.filter((p) => p.group !== "Administration" || session.permissions.includes(p.key)).map((p) => {
            const on = session.role === "SUPER_ADMIN" || session.permissions.includes(p.key);
            return (
              <li key={p.key} className={on ? "text-slate-800" : "text-slate-400 line-through decoration-slate-300"}>
                <span aria-hidden className={on ? "mr-1.5 text-emerald-600" : "mr-1.5"}>{on ? "✓" : "–"}</span>
                {p.label}
                <span className="sr-only">{on ? " (allowed)" : " (not allowed)"}</span>
              </li>
            );
          })}
        </ul>
      </SectionCard>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
        <div className="space-y-6">
          <SectionCard
            icon={Database}
            tone="blue"
            title={tx("app.settings.companies-house-data-pipeline", "Companies House data pipeline")}
            description={tx("app.settings.real-connection-and-ingestion-status-not", "Real connection and ingestion status — not a hardcoded claim.")}
            action={failedRuns > 0 ? <StatusPill tone="red">{failedRuns} failed</StatusPill> : undefined}
          >
            <div className="space-y-4 p-5">
              <div className="grid gap-3 sm:grid-cols-2">
                {[
                  ["REST API", restConfigured],
                  [tx("app.settings.filing-stream", "Filing stream"), streamConfigured],
                ].map(([label, ok]) => (
                  <div key={String(label)} className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
                    <span className="flex items-center gap-2 text-sm font-semibold text-slate-800">
                      <Plug className="h-4 w-4 text-slate-400" /> {label}
                    </span>
                    <StatusPill tone={ok ? "green" : "amber"}>{ok ? tx("app.settings.configured", "Configured") : tx("app.settings.not-configured", "Not configured")}</StatusPill>
                  </div>
                ))}
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <Panel icon={Database} tone="blue" title={tx("app.settings.companies-stored-1-total", "Companies stored ({1} total)").replace("{1}", String(totalCompanies.toLocaleString()))}>
                  <p className="mb-1 text-sm text-slate-700">Real data coverage: {coverageLabel(realCompanies)}</p>
                  <p className="mb-2 text-xs text-slate-500">
                    {seedDataVisible()
                      ? tx("app.settings.development-synthetic-data-is-currently-visible", "Development (synthetic) data is currently visible in search and reports.")
                      : tx("app.settings.development-synthetic-data-is-hidden-from", "Development (synthetic) data is hidden from search, reports and exports.")}
                  </p>
                  {sourceBreakdown.map((row) => (
                    <StatRow key={row.source} label={row.source === "seed" ? tx("app.settings.development-synthetic-data-not-companies-house", "Development (synthetic) data - not Companies House") : row.source}>
                      {row._count._all.toLocaleString()}
                    </StatRow>
                  ))}
                </Panel>

                <Panel icon={Users} tone="violet" title={tx("app.settings.director-data-coverage-real-companies-only", "Director data coverage (real companies only)")}>
                  {officerCoveragePct !== null && (
                    <div className="mb-2 h-1.5 overflow-hidden rounded-full bg-violet-100" role="img" aria-label={`${officerCoveragePct}% confirmed`}>
                      <div className="h-full rounded-full bg-violet-500" style={{ width: `${Math.max(officerCoveragePct, officersFull > 0 ? 1 : 0)}%` }} />
                    </div>
                  )}
                  <p className="text-sm text-slate-700">
                    {officerCoveragePct === null
                      ? tx("app.settings.no-real-companies-ingested-yet", "No real companies ingested yet")
                      : `${officersFull.toLocaleString()} of ${realCompanies.toLocaleString()} (${officerCoveragePct}%) have confirmed officer data${officersUnavailable ? ` · ${officersUnavailable.toLocaleString()} unavailable from Companies House` : ""}`}
                  </p>
                </Panel>
              </div>

              <Panel icon={Workflow} tone="indigo" title={tx("app.settings.pipeline-runs", "Pipeline runs")}>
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
                        <span className="text-xs text-slate-400">{tx("app.settings.never-run", "Never run")}</span>
                      )}
                    </div>
                  ))}
                </div>
              </Panel>

              <p className="text-xs leading-relaxed text-slate-500">
                Run <code className={codeCls}>{tx("app.settings.npm-run-ch-bulk-ingest", "npm run ch:bulk-ingest")}</code>, <code className={codeCls}>{tx("app.settings.npm-run-ch-stream", "npm run ch:stream")}</code>,{" "}
                <code className={codeCls}>{tx("app.settings.npm-run-ch-daily-update", "npm run ch:daily-update")}</code> or <code className={codeCls}>{tx("app.settings.npm-run-ch-officer-worker", "npm run ch:officer-worker")}</code> to run the pipeline locally. Officer queue, quota
                and circuit-breaker health is on the Super Admin page.
              </p>
            </div>
          </SectionCard>
        </div>

        <div className="space-y-6">
          <SectionCard icon={UserIcon} tone="indigo" title={tx("app.settings.your-profile", "Your profile")} description={tx("app.settings.account-details-for-this-session", "Account details for this session.")}>
            <dl className="space-y-4 p-5">
              <div>
                <dt className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-400">
                  <UserIcon className="h-3.5 w-3.5" /> {tx("app.settings.name", "Name")}
                </dt>
                <dd className="mt-1 text-sm font-medium text-slate-900">{session.name}</dd>
              </div>
              <div>
                <dt className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-400">
                  <Mail className="h-3.5 w-3.5" /> {tx("app.settings.email", "Email")}
                </dt>
                <dd className="mt-1 break-all text-sm font-medium text-slate-900">{session.email}</dd>
              </div>
              <div>
                <dt className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-400">
                  <ShieldCheck className="h-3.5 w-3.5" /> {tx("app.settings.role", "Role")}
                </dt>
                <dd className="mt-1">
                  <Badge tone="indigo">{session.role.replace("_", " ")}</Badge>
                </dd>
              </div>
            </dl>
          </SectionCard>

          <SectionCard icon={CalendarDays} tone="emerald" title={tx("app.settings.calendar", "Calendar")} description={tx("app.settings.not-locked-to-one-provider-connect", "Not locked to one provider — connect or disconnect at any time.")}>
            <Suspense>
              <CalendarSettingsClient
                googleConfigured={googleConfigured}
                initialConnections={calendarConnections.map((c) => ({
                  provider: c.provider,
                  status: c.status,
                  accountEmail: c.accountEmail,
                  lastSyncAt: c.lastSyncAt ? c.lastSyncAt.toISOString() : null,
                  lastSyncError: c.lastSyncError,
                }))}
              />
            </Suspense>
          </SectionCard>
        </div>
      </div>

      <ColumnPicker variant="card" />
    </div>
  );
}
