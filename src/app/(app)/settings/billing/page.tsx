import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronLeft, CreditCard, Download, ReceiptText } from "lucide-react";
import { db } from "@/lib/db";
import { requireSession } from "@/lib/auth/guard";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { PageHero, SectionCard } from "@/components/admin/AdminUi";
import { COUNTRY_CODES, countryName, DEFAULT_COUNTRY } from "@/lib/customer/profile";
import { loadProfile } from "@/lib/customer/profile-store";
import { appTimezone } from "@/lib/staff/periods";
import { makeLogger } from "@/lib/log";
import { formatMoney } from "@/lib/billing/money";
import { billingOpenFor, getBillingSettings, memberPermissions } from "@/lib/billing/settings";
import { currentSubscription, listCards, type SavedCard } from "@/lib/billing/member";
import { hasBillingPage } from "@/lib/billing/visible";
import { BillingClient } from "./BillingClient";
import { tx } from "@/lib/text/t";

export async function generateMetadata(): Promise<Metadata> {
  return { title: tx("app.tab-title.billing", "Billing") };
}
export const dynamic = "force-dynamic";

const log = makeLogger("billing");

// A member's own plan, cards, billing details, invoices and refunds. Everything is read for the signed-in account only.
export default async function BillingPage({ searchParams }: { searchParams: Promise<{ paid?: string; card?: string }> }) {
  const session = await requireSession();
  if (session.role !== "CUSTOMER" || !(await hasBillingPage(session))) redirect("/settings");
  const sp = await searchParams;
  const back = sp.paid ?? sp.card;
  const s = await getBillingSettings(true);
  const open = billingOpenFor(s, session.email);

  const [plans, sub, details, invoices, profile, cards] = await Promise.all([
    open ? db.billingPlan.findMany({ where: { active: true }, orderBy: [{ sortOrder: "asc" }, { priceMinor: "asc" }] }) : [],
    s?.accountRef ? currentSubscription(session.userId, s.accountRef) : null,
    db.billingDetails.findUnique({ where: { userId: session.userId } }),
    db.invoice.findMany({ where: { userId: session.userId }, orderBy: [{ issuedAt: "desc" }, { number: "desc" }], take: 500, include: { refunds: { orderBy: { createdAt: "asc" } } } }),
    loadProfile(session.userId),
    listCards(session.userId).catch((err): SavedCard[] | null => {
      log.error("cards.failed", { err: err instanceof Error ? err.message.slice(0, 200) : String(err) });
      return null;
    }),
  ]);
  const p = profile.values;
  const day = (d: Date | null) => (d ? d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: appTimezone() }) : "—");
  const free = memberPermissions(s?.freePermissions ?? null);

  return (
    <div className="mx-auto w-full max-w-[900px] space-y-5">
      <Link href="/settings" className="inline-flex items-center gap-1 text-sm font-medium text-indigo-700 hover:underline focus-ring">
        <ChevronLeft className="h-4 w-4" aria-hidden /> {tx("app.billing.back", "Settings")}
      </Link>
      <PageHero icon={CreditCard} eyebrow={tx("app.billing.account", "Account")} title={tx("app.billing.title", "Billing")} description={tx("app.billing.description", "Your plan, cards, billing details and invoices.")} compact />
      <BillingClient
        open={open}
        returned={back && /^cs_[A-Za-z0-9_]{5,200}$/.test(back) ? back : null}
        vatRateBp={s?.vatRateBp ?? 0}
        terms={s?.terms ?? ""}
        cards={cards ?? []}
        cardsFailed={cards === null}
        plans={plans.map((x) => ({ id: x.id, name: x.name, description: x.description, priceMinor: x.priceMinor, interval: x.interval, features: PERMISSIONS.filter((f) => memberPermissions(x.permissions).includes(f.key) && !free.includes(f.key)).map((f) => f.label.replace(/\btheir\b/g, "your")) }))}
        current={sub && { planId: sub.planId, planName: sub.planName, grossMinor: sub.grossMinor, interval: sub.interval, status: sub.status, until: day(sub.currentPeriodEnd), ending: sub.cancelAtPeriodEnd, pendingPlanName: sub.pendingPlanName }}
        detailsSaved={!!details}
        details={
          details
            ? { name: details.name, company: details.company, email: details.email, address1: details.address1, address2: details.address2, town: details.town, county: details.county, postcode: details.postcode, country: details.country, vatNumber: details.vatNumber }
            : { name: [p.firstName, p.surname].filter(Boolean).join(" ") || session.name, company: p.businessName, email: session.email, address1: p.address1, address2: p.address2, town: p.town, county: p.state, postcode: p.postcode, country: p.country || DEFAULT_COUNTRY, vatNumber: "" }
        }
        countries={[...COUNTRY_CODES].map((c) => ({ code: c, name: countryName(c) })).sort((a, b) => a.name.localeCompare(b.name, "en-GB"))}
      />
      <SectionCard icon={ReceiptText} tone="slate" title={tx("app.billing.invoices", "Invoices and payments")}>
        {invoices.length === 0 ? (
          <p className="p-5 text-sm text-slate-600">{tx("app.billing.no-invoices", "No payments yet.")}</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {invoices.map((i) => (
              <li key={i.id} className="px-5 py-3 text-sm" data-testid="invoice-row">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="font-semibold text-slate-900">{i.number}</span>
                  <span className="flex-1 text-slate-500">{day(i.issuedAt)}</span>
                  <span className="font-semibold text-slate-900">{formatMoney(i.totalMinor)}</span>
                  <a href={`/api/billing/invoices/${i.id}/pdf`} className="inline-flex items-center gap-1 font-medium text-indigo-700 hover:underline focus-ring">
                    <Download className="h-4 w-4" aria-hidden /> PDF
                  </a>
                </div>
                {i.refunds.filter((r) => !["failed", "canceled"].includes(r.status)).map((r) => (
                  <div key={r.id} className="mt-1 flex flex-wrap items-center gap-3 pl-4 text-slate-600">
                    <span>{tx("app.billing.refund", "Refund")} {r.number}</span>
                    <span className="flex-1 text-slate-500">{day(r.createdAt)}</span>
                    <span>-{formatMoney(r.amountMinor)}</span>
                    <a href={`/api/billing/invoices/${i.id}/pdf?credit=${r.id}`} className="inline-flex items-center gap-1 font-medium text-indigo-700 hover:underline focus-ring">
                      <Download className="h-4 w-4" aria-hidden /> PDF
                    </a>
                  </div>
                ))}
              </li>
            ))}
          </ul>
        )}
      </SectionCard>
    </div>
  );
}
