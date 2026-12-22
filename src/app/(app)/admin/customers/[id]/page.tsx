import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, History, Mail, MessageSquare, Phone, Receipt, UserRound } from "lucide-react";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth/guard";
import { AdminTabs } from "@/components/admin/AdminTabs";
import { PageHero, Panel, StatRow, StatusPill } from "@/components/admin/AdminUi";
import { COUNTRY_CODES, countryName, type ProfileField } from "@/lib/customer/profile";
import { CONSENT_CHANNELS, CONSENT_WORDING, type ConsentChannel } from "@/lib/customer/consent-text";
import { MARKETING_REASON_TEXT, marketingEligibility } from "@/lib/customer/marketing-eligibility";
import { customerDisplayName, formatWhen } from "@/lib/customer/admin-format";
import { appTimezone } from "@/lib/staff/periods";
import { tx } from "@/lib/text/t";

export async function generateMetadata(): Promise<Metadata> {
  return { title: tx("app.tab-title.customer", "Customer") };
}
export const dynamic = "force-dynamic";

const LABEL: Record<ProfileField, string> = { get title() { return tx("app.admin.title", "Title"); }, get firstName() { return tx("app.admin.first-name", "First name"); }, get middleName() { return tx("app.admin.middle-name", "Middle name"); }, get surname() { return tx("app.admin.last-name", "Last name"); }, get businessName() { return tx("app.admin.business-name", "Business name"); }, get phone() { return tx("app.admin.phone-number", "Phone number"); }, get address1() { return tx("app.admin.address-1", "Address 1"); }, get address2() { return tx("app.admin.address-2", "Address 2"); }, get address3() { return tx("app.admin.address-3", "Address 3"); }, get town() { return tx("app.admin.town", "Town"); }, get state() { return tx("app.admin.state-county", "State / county"); }, get country() { return tx("app.admin.country", "Country"); }, postcode: "Postcode" };
const ORDER: ProfileField[] = ["title", "firstName", "middleName", "surname", "businessName", "phone", "address1", "address2", "address3", "town", "state", "country", "postcode"];
const SOURCE_TEXT: Record<string, string> = { get settings() { return tx("app.admin.customer-s-settings-page", "Customer's Settings page"); }, get phone_removed() { return tx("app.admin.phone-number-removed-by-the-customer", "Phone number removed by the customer"); } };
const CHANNEL_ICON = { email: Mail, sms: MessageSquare } as const;

// Super Admin only, read-only. Everything is read from the database for the id in the address; a non-customer id is "not found".
export default async function CustomerDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requireRole("SUPER_ADMIN");
  const { id } = await params;
  if (!/^[a-z0-9]{10,40}$/i.test(id)) notFound();
  const user = await db.user.findFirst({
    where: { id, role: "CUSTOMER" },
    select: { id: true, email: true, name: true, active: true, createdAt: true, lastLoginAt: true, customerProfile: true },
  });
  if (!user) notFound();

  const [history, eligibility, billing] = await Promise.all([
    db.consentRecord.findMany({ where: { userId: id }, orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 500 }),
    Promise.all(CONSENT_CHANNELS.map((c) => marketingEligibility(id, c))),
    // The address the customer gave for invoices (Settings > Billing). Separate from the profile above; absent until they save it.
    db.billingDetails.findUnique({ where: { userId: id } }).catch(() => null),
  ]);
  const billingRows: [string, string][] = billing
    ? [
        [tx("app.admin.billing-name", "Name on invoices"), billing.name],
        [tx("app.admin.billing-company", "Company"), billing.company],
        [tx("app.admin.billing-email", "Email for invoices"), billing.email],
        [tx("app.admin.billing-vat", "VAT number"), billing.vatNumber],
        [tx("app.admin.address-1", "Address 1"), billing.address1],
        [tx("app.admin.address-2", "Address 2"), billing.address2],
        [tx("app.admin.town", "Town"), billing.town],
        [tx("app.admin.billing-county", "County"), billing.county],
        [tx("app.admin.postcode", "Postcode"), billing.postcode],
        [tx("app.admin.country", "Country"), (COUNTRY_CODES as string[]).includes(billing.country) ? countryName(billing.country) : billing.country],
      ]
    : [];
  const profile = user.customerProfile;
  // Same mapping the customer's own Settings page uses: the third address line is stored in the address4 column.
  const value = (f: ProfileField): string => {
    const raw = ((profile as Record<string, unknown> | null)?.[f === "address3" ? "address4" : f] as string | null | undefined) ?? "";
    return f === "country" && raw && (COUNTRY_CODES as string[]).includes(raw) ? countryName(raw) : raw;
  };
  const name = customerDisplayName(user.name, profile);
  const phone = profile?.phone ?? null;
  const newest = (c: ConsentChannel) => history.find((h) => h.channel === c) ?? null;

  return (
    <div className="space-y-6">
      <AdminTabs active="customers" />
      <Link href="/admin/customers" className="inline-flex items-center gap-1 text-sm font-medium text-indigo-700 hover:underline focus-ring">
        <ChevronLeft className="h-4 w-4" aria-hidden /> {tx("app.admin.all-customers", "All customers")}
      </Link>
      <PageHero icon={UserRound} eyebrow={tx("app.admin.customer", "Customer")} title={name} description={user.email} compact>
        <span className="inline-flex items-center rounded-md bg-white/10 px-3 py-1.5 text-indigo-100 ring-1 ring-white/10">{user.active ? tx("app.admin.active-account", "Active account") : tx("app.admin.deactivated-account", "Deactivated account")}</span>
      </PageHero>

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel icon={UserRound} tone="indigo" title={tx("app.admin.account", "Account")}>
          <StatRow label={tx("app.admin.account-name", "Account name")}>{user.name || "—"}</StatRow>
          <StatRow label={tx("app.admin.email-address", "Email address")}>
            <span className="break-all">{user.email}</span>
          </StatRow>
          <StatRow label={tx("app.admin.registered", "Registered")}>{formatWhen(user.createdAt)}</StatRow>
          <StatRow label={tx("app.admin.last-sign-in", "Last sign-in")}>{formatWhen(user.lastLoginAt)}</StatRow>
          <StatRow label={tx("app.admin.status", "Status")} tone={user.active ? "green" : "red"}>
            {user.active ? tx("app.admin.active", "Active") : tx("app.admin.deactivated", "Deactivated")}
          </StatRow>
        </Panel>

        <Panel icon={Phone} tone="blue" title={tx("app.admin.contact-details", "Contact details")}>
          <dl className="grid grid-cols-1 gap-x-6 sm:grid-cols-2">
            {ORDER.map((f) => (
              <div key={f} data-field={f} className="border-b border-slate-200/70 py-1.5 text-sm">
                <dt className="text-xs text-slate-500">{LABEL[f]}</dt>
                <dd className={value(f) ? "break-words font-medium text-slate-900" : "text-slate-400"}>{value(f) || tx("app.admin.not-provided", "Not provided")}</dd>
              </div>
            ))}
          </dl>
          {phone && (
            <p className="mt-3 text-sm">
              <a href={`tel:${phone}`} className="inline-flex items-center gap-1.5 font-semibold text-indigo-700 hover:underline focus-ring" data-testid="manual-call">
                <Phone className="h-4 w-4" aria-hidden /> Call {phone}
              </a>
              <span className="mt-1 block text-xs text-slate-500">{tx("app.admin.a-plain-telephone-link-it-opens", "A plain telephone link: it opens your phone or calling app so you can dial manually. DIRECTOR.LTD does not place, record or log calls.")}</span>
            </p>
          )}
        </Panel>
      </div>

      <Panel icon={Receipt} tone="indigo" title={tx("app.admin.billing-details", "Billing details")} right={<span className="text-xs text-slate-500">{tx("app.admin.billing-details-source", "Printed on this customer's invoices")}</span>}>
        {billing ? (
          <dl className="grid grid-cols-1 gap-x-6 sm:grid-cols-2" data-testid="billing-details">
            {billingRows.map(([label, v]) => (
              <div key={label} className="border-b border-slate-200/70 py-1.5 text-sm">
                <dt className="text-xs text-slate-500">{label}</dt>
                <dd className={v ? "break-words font-medium text-slate-900" : "text-slate-400"}>{v || tx("app.admin.not-provided", "Not provided")}</dd>
              </div>
            ))}
          </dl>
        ) : (
          <p className="text-sm text-slate-500">{tx("app.admin.no-billing-details", "This customer has not saved billing details yet.")}</p>
        )}
      </Panel>

      <Panel icon={Mail} tone="emerald" title={tx("app.admin.marketing-permissions", "Marketing permissions")} right={<span className="text-xs text-slate-500">Times shown in {appTimezone()}</span>}>
        <div className="grid gap-4 md:grid-cols-2">
          {CONSENT_CHANNELS.map((c, i) => {
            const n = newest(c);
            const e = eligibility[i];
            const Icon = CHANNEL_ICON[c];
            return (
              <div key={c} data-channel={c} className="rounded-xl border border-slate-200 bg-white p-4">
                <div className="flex items-center justify-between gap-3">
                  <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                    <Icon className="h-4 w-4 text-slate-500" aria-hidden /> {CONSENT_WORDING[c].label}
                  </h3>
                  <StatusPill tone={!n ? "slate" : n.granted ? "green" : "amber"}>{!n ? tx("app.admin.never-allowed", "Never allowed") : n.granted ? tx("app.admin.allowed", "Allowed") : tx("app.admin.withdrawn", "Withdrawn")}</StatusPill>
                </div>
                <dl className="mt-3 space-y-1.5 text-sm">
                  <div className="flex justify-between gap-3">
                    <dt className="text-slate-500">{n ? (n.granted ? tx("app.admin.allowed-on", "Allowed on") : tx("app.admin.withdrawn-on", "Withdrawn on")) : tx("app.admin.last-change", "Last change")}</dt>
                    <dd className="font-medium text-slate-900">{n ? formatWhen(n.createdAt) : "—"}</dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-slate-500">{tx("app.admin.wording-version", "Wording version")}</dt>
                    <dd className="font-medium text-slate-900">{n?.version ?? "—"}</dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-slate-500">{tx("app.admin.destination", "Destination")}</dt>
                    <dd className="break-all text-right font-medium text-slate-900">{c === "email" ? user.email : (phone ?? <span className="font-normal text-slate-400">{tx("app.admin.no-phone-saved", "No phone saved")}</span>)}</dd>
                  </div>
                </dl>
                <p className={e.eligible ? "mt-3 rounded-lg bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800" : "mt-3 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600"} data-eligible={e.eligible ? "yes" : "no"}>
                  {e.eligible ? tx("app.admin.may-be-contacted-for-marketing-on", "May be contacted for marketing on this channel.") : tx("app.admin.must-not-be-sent-marketing-on", "Must not be sent marketing on this channel. {1}").replace("{1}", String(MARKETING_REASON_TEXT[e.reason]))}
                </p>
              </div>
            );
          })}
        </div>
        <p className="mt-4 text-xs leading-relaxed text-slate-500">
          This is the customer&rsquo;s current choice, taken from their newest saved record for each channel. DIRECTOR.LTD has no marketing email or SMS sender connected, so nothing can be sent from here and there is no message history to show. Marketing calls are governed separately (for example TPS screening); this screen does not check that.
        </p>
      </Panel>

      <Panel icon={History} tone="slate" title={tx("app.admin.consent-history-1", "Consent history ({1})").replace("{1}", String(history.length))}>
        {history.length === 0 ? (
          <p className="text-sm text-slate-500">{tx("app.admin.this-customer-has-never-made-a", "This customer has never made a marketing choice. No permission has been recorded for either channel.")}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[620px] text-left text-sm">
              <caption className="sr-only">{tx("app.admin.every-recorded-marketing-choice-newest-first", "Every recorded marketing choice, newest first")}</caption>
              <thead className="text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th scope="col" className="py-2 pr-4">{tx("app.admin.when", "When")}</th>
                  <th scope="col" className="py-2 pr-4">{tx("app.admin.channel", "Channel")}</th>
                  <th scope="col" className="py-2 pr-4">{tx("app.admin.choice", "Choice")}</th>
                  <th scope="col" className="py-2 pr-4">{tx("app.admin.wording-version", "Wording version")}</th>
                  <th scope="col" className="py-2">{tx("app.admin.recorded-from", "Recorded from")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {history.map((h) => (
                  <tr key={h.id} data-testid="consent-row">
                    <td className="py-2 pr-4 text-slate-700">{formatWhen(h.createdAt)}</td>
                    <td className="py-2 pr-4 text-slate-700">{CONSENT_WORDING[h.channel as ConsentChannel]?.label ?? h.channel}</td>
                    <td className="py-2 pr-4">
                      <StatusPill tone={h.granted ? "green" : "amber"}>{h.granted ? tx("app.admin.allowed", "Allowed") : tx("app.admin.withdrawn", "Withdrawn")}</StatusPill>
                    </td>
                    <td className="py-2 pr-4 text-slate-700">{h.version}</td>
                    <td className="py-2 text-slate-600">{SOURCE_TEXT[h.source] ?? h.source}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </div>
  );
}

