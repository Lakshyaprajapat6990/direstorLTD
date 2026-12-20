import type { Metadata } from "next";
import Link from "next/link";
import { CreditCard } from "lucide-react";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth/guard";
import { CUSTOMER_PERMISSIONS, PERMISSIONS } from "@/lib/auth/permissions";
import { AdminTabs } from "@/components/admin/AdminTabs";
import { EmptyPanel, PageHero, StatusPill } from "@/components/admin/AdminUi";
import { appBaseUrl } from "@/lib/mail";
import { formatWhen } from "@/lib/customer/admin-format";
import { isMissingTable } from "@/lib/site-content/store";
import { formatMoney } from "@/lib/billing/money";
import { getBillingSettings, memberPermissions, setupProblems, testEmailsOf } from "@/lib/billing/settings";
import { LIVE_STATUSES } from "@/lib/billing/member";
import { CancelPlanButtons, InvoiceButtons, PlansTab, SetupTab } from "./PaymentsClient";
import { tx } from "@/lib/text/t";

export async function generateMetadata(): Promise<Metadata> {
  return { title: tx("app.tab-title.payments", "Payments") };
}
export const dynamic = "force-dynamic";

const TABS = [["setup", "Set up"], ["plans", "Plans"], ["members", "Members' plans"], ["invoices", "Invoices"]] as const;
type Tab = (typeof TABS)[number][0];
const PAGE_SIZE = 50;
const GOOD = ["active", "trialing"];

// Super Admin only (checked here on the server). Keys are never read into this page: only their last four characters.
export default async function PaymentsPage({ searchParams }: { searchParams: Promise<{ tab?: string; page?: string }> }) {
  await requireRole("SUPER_ADMIN");
  const sp = await searchParams;
  const tab: Tab = TABS.find(([k]) => k === sp.tab)?.[0] ?? "setup";
  const page = Math.max(1, Number.parseInt(sp.page ?? "1", 10) || 1);
  let body: React.ReactNode;
  try {
    body = await content(tab, page);
  } catch (err) {
    if (!isMissingTable(err)) throw err;
    body = <EmptyPanel icon={CreditCard} title="Payments are not set up in this database yet" description="The update that adds the payment tables has not been run. The rest of the website is not affected." />;
  }
  return (
    <div className="space-y-5">
      <AdminTabs active="payments" />
      <PageHero icon={CreditCard} eyebrow={tx("app.admin.payments-eyebrow", "Super Admin")} title={tx("app.admin.payments", "Payments")} description={tx("app.admin.payments-description", "Connect Stripe, choose what members can buy, and see every plan, invoice and refund.")} compact />
      <nav aria-label="Payment sections" className="flex gap-1 overflow-x-auto border-b border-slate-200">
        {TABS.map(([k, text]) => (
          <Link key={k} href={`/admin/payments?tab=${k}`} aria-current={k === tab ? "page" : undefined} className={`shrink-0 border-b-2 px-3 py-2 text-sm font-medium focus-ring ${k === tab ? "border-indigo-600 text-indigo-700" : "border-transparent text-slate-600 hover:text-slate-900"}`}>
            {text}
          </Link>
        ))}
      </nav>
      {body}
    </div>
  );
}

const features = () => PERMISSIONS.filter((p) => CUSTOMER_PERMISSIONS.includes(p.key)).map((p) => ({ key: p.key as string, label: p.label }));

async function content(tab: Tab, page: number) {
  const s = await getBillingSettings(true);
  if (tab === "setup") {
    const activePlans = await db.billingPlan.count({ where: { active: true } });
    return (
      <SetupTab
        features={features()}
        setup={{
          enabled: s?.enabled ?? false,
          connected: !!s?.accountRef,
          accountName: s?.accountName ?? "",
          liveMode: s?.liveMode ?? false,
          keyLast4: s?.keyLast4 ?? "",
          webhook: !!s?.webhookSecretEnc,
          webhookUrl: `${appBaseUrl() ?? ""}/api/stripe/webhook`,
          testEmails: s ? testEmailsOf(s) : [],
          freePermissions: memberPermissions(s?.freePermissions ?? null),
          problems: setupProblems(s, activePlans),
          invoice: {
            businessName: s?.businessName ?? "",
            businessAddress: s?.businessAddress ?? "",
            businessEmail: s?.businessEmail ?? "",
            companyNumber: s?.companyNumber ?? "",
            vatNumber: s?.vatNumber ?? "",
            vatRateBp: s?.vatRateBp ?? 0,
            invoicePrefix: s?.invoicePrefix ?? "INV-",
            invoiceFooter: s?.invoiceFooter ?? "",
            showLogo: s?.showLogo ?? true,
            terms: s?.terms ?? "",
          },
        }}
      />
    );
  }
  if (tab === "plans") {
    const [plans, counts] = await Promise.all([db.billingPlan.findMany({ orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] }), db.memberSubscription.groupBy({ by: ["planId"], where: { status: { in: LIVE_STATUSES } }, _count: { _all: true } })]);
    return (
      <PlansTab
        features={features()}
        vatRateBp={s?.vatRateBp ?? 0}
        plans={plans.map((p) => ({ id: p.id, name: p.name, description: p.description, priceMinor: p.priceMinor, interval: p.interval, permissions: memberPermissions(p.permissions), active: p.active, sortOrder: p.sortOrder, members: counts.find((c) => c.planId === p.id)?._count._all ?? 0 }))}
      />
    );
  }
  const skip = (page - 1) * PAGE_SIZE;
  const cell = "px-4 py-3 align-top";
  const head = (names: string[]) => (
    <thead className="border-b border-slate-200 text-left text-xs uppercase tracking-wide text-slate-500">
      <tr>
        {names.map((n) => (
          <th key={n} scope="col" className="px-4 py-2">
            {n}
          </th>
        ))}
      </tr>
    </thead>
  );
  const pager = (total: number) =>
    total > PAGE_SIZE && (
      <div className="flex items-center gap-4 px-4 py-3 text-sm">
        {page > 1 && <Link className="font-semibold text-indigo-700 hover:underline" href={`/admin/payments?tab=${tab}&page=${page - 1}`}>Newer</Link>}
        <span className="text-slate-500">Page {page} of {Math.ceil(total / PAGE_SIZE)}</span>
        {skip + PAGE_SIZE < total && <Link className="font-semibold text-indigo-700 hover:underline" href={`/admin/payments?tab=${tab}&page=${page + 1}`}>Older</Link>}
      </div>
    );

  if (tab === "members") {
    const [total, subs] = await Promise.all([db.memberSubscription.count(), db.memberSubscription.findMany({ orderBy: { createdAt: "desc" }, skip, take: PAGE_SIZE, include: { user: { select: { id: true, name: true, email: true } } } })]);
    if (!total) return <EmptyPanel icon={CreditCard} title="No plans bought yet" description="Members who buy a plan appear here." />;
    return (
      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full min-w-[760px] text-sm">
          {head(["Member", "Plan", "Price", "Status", "Paid until", ""])}
          <tbody className="divide-y divide-slate-100">
            {subs.map((x) => (
              <tr key={x.id}>
                <td className={cell}>
                  <Link href={`/admin/customers/${x.user.id}`} className="font-semibold text-indigo-700 hover:underline">{x.user.name}</Link>
                  <span className="block text-xs text-slate-500">{x.user.email}</span>
                </td>
                <td className={cell}>
                  {x.planName}
                  {x.pendingPlanName && <span className="block text-xs text-slate-500">then {x.pendingPlanName}</span>}
                  {x.accountRef.endsWith(":test") && <span className="block text-xs font-semibold text-amber-700">Test</span>}
                </td>
                <td className={cell}>{formatMoney(x.grossMinor)} a {x.interval}</td>
                <td className={cell}><StatusPill tone={GOOD.includes(x.status) ? (x.cancelAtPeriodEnd ? "amber" : "green") : x.status === "canceled" ? "slate" : "red"}>{x.cancelAtPeriodEnd && GOOD.includes(x.status) ? "Ending" : x.status === "past_due" ? "Payment late" : x.status === "canceled" ? "Ended" : x.status.replace("_", " ")}</StatusPill></td>
                <td className={cell}>{x.status === "canceled" ? "—" : formatWhen(x.currentPeriodEnd)}</td>
                <td className={cell}>{LIVE_STATUSES.includes(x.status) && x.accountRef === s?.accountRef && <CancelPlanButtons id={x.id} ending={x.cancelAtPeriodEnd} />}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {pager(total)}
      </div>
    );
  }

  const [total, invoices] = await Promise.all([db.invoice.count(), db.invoice.findMany({ orderBy: [{ issuedAt: "desc" }, { number: "desc" }], skip, take: PAGE_SIZE, include: { refunds: { orderBy: { createdAt: "asc" } } } })]);
  if (!total) return <EmptyPanel icon={CreditCard} title="No invoices yet" description="An invoice is made by itself for every payment." />;
  return (
    <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
      <table className="w-full min-w-[820px] text-sm">
        {head(["Invoice", "Member", "Total", "VAT", "Refunds", ""])}
        <tbody className="divide-y divide-slate-100">
          {invoices.map((i) => {
            const buyer = JSON.parse(i.buyerJson) as { name: string; company: string; email: string };
            const counted = i.refunds.filter((r) => !["failed", "canceled"].includes(r.status));
            const left = i.totalMinor - counted.reduce((a, r) => a + r.amountMinor, 0);
            return (
              <tr key={i.id}>
                <td className={cell}>
                  <span className="font-semibold text-slate-900">{i.number}</span>
                  <span className="block text-xs text-slate-500">{formatWhen(i.issuedAt)}</span>
                  <span className="block text-xs text-slate-500">{i.emailedAt ? "Emailed" : "Not emailed"}</span>
                </td>
                <td className={cell}>
                  {buyer.company || buyer.name}
                  <span className="block text-xs text-slate-500">{buyer.email}</span>
                </td>
                <td className={cell}>{formatMoney(i.totalMinor)}</td>
                <td className={cell}>{formatMoney(i.vatMinor)}</td>
                <td className={cell}>
                  {i.refunds.length === 0 ? "—" : i.refunds.map((r) => (
                    <a key={r.id} href={`/api/billing/invoices/${i.id}/pdf?credit=${r.id}`} className="block text-indigo-700 hover:underline">{r.number}: {formatMoney(r.amountMinor)}{r.status === "succeeded" ? "" : ` (${r.status})`}</a>
                  ))}
                </td>
                <td className={cell}><InvoiceButtons id={i.id} number={i.number} leftMinor={i.accountRef === s?.accountRef && i.paymentIntentId ? left : 0} /></td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {pager(total)}
    </div>
  );
}
