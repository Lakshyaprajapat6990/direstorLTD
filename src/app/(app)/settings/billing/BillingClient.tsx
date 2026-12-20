"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, CreditCard, Loader2, MapPin, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input, Select } from "@/components/ui/Input";
import { SectionCard, StatusPill } from "@/components/admin/AdminUi";
import { sendBilling } from "@/components/billing/send";
import { addVat, formatMoney, formatRate, planChange } from "@/lib/billing/money";
import type { SavedCard } from "@/lib/billing/member";
import { tx } from "@/lib/text/t";

// The member's own plan, cards and billing details. Prices shown here are for reading only: the server works them out again.

export interface PlanOption {
  id: string;
  name: string;
  description: string;
  priceMinor: number;
  interval: string;
  features: string[];
}
export interface CurrentPlan {
  planId: string;
  planName: string;
  grossMinor: number;
  interval: string;
  status: string;
  until: string;
  ending: boolean;
  pendingPlanName: string | null;
}
export interface Details {
  name: string;
  company: string;
  email: string;
  address1: string;
  address2: string;
  town: string;
  county: string;
  postcode: string;
  country: string;
  vatNumber: string;
}

type Note = { ok: boolean; text: string } | null;
const every = (interval: string) => (interval === "year" ? tx("app.billing.a-year", "a year") : tx("app.billing.a-month", "a month"));

function NoteLine({ note }: { note: Note }) {
  return note ? (
    <p role={note.ok ? "status" : "alert"} className={`text-sm ${note.ok ? "text-emerald-700" : "text-red-700"}`}>
      {note.text}
    </p>
  ) : null;
}

export function BillingClient({ open, plans, current, cards, cardsFailed, details, detailsSaved, countries, vatRateBp, terms, returned }: { open: boolean; plans: PlanOption[]; current: CurrentPlan | null; cards: SavedCard[]; cardsFailed: boolean; details: Details; detailsSaved: boolean; countries: { code: string; name: string }[]; vatRateBp: number; terms: string; returned: string | null }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<Note>(null);
  const [agreed, setAgreed] = useState(false);
  const finished = useRef(false);

  // Back from Stripe's page: ask the server to fetch the result, then show the page without the long address.
  useEffect(() => {
    if (!returned || finished.current) return;
    finished.current = true;
    void sendBilling<{ result: "subscription" | "card" | null }>("/api/billing/sync", "POST", { sessionId: returned }).then((r) => {
      setNote(
        r.ok && r.data.result
          ? { ok: true, text: r.data.result === "card" ? tx("app.billing.card-saved", "Your card is saved.") : tx("app.billing.thanks", "Thank you. Your plan is active and your invoice is below.") }
          : { ok: false, text: tx("app.billing.still-checking", "We are still waiting for the payment to be confirmed. Please reload this page in a minute. You do not need to pay again.") }
      );
      router.replace("/settings/billing", { scroll: false });
      router.refresh();
    });
  }, [returned, router]);

  async function act(url: string, method: string, body: unknown, okText: string) {
    setBusy(true);
    setNote(null);
    const r = await sendBilling<{ url?: string | null }>(url, method, body);
    if (r.ok && r.data.url) {
      window.location.assign(r.data.url); // Stripe's payment page; stays busy until it opens
      return;
    }
    setBusy(false);
    setNote(r.ok ? { ok: true, text: okText } : { ok: false, text: r.error });
    if (r.ok) router.refresh();
  }
  const change = (action: string, okText: string) => act("/api/billing/subscription", "POST", { action }, okText);

  function choose(p: PlanOption) {
    const total = addVat(p.priceMinor, vatRateBp).total;
    if (!current) return void act("/api/billing/checkout", "POST", { planId: p.id, acceptTerms: agreed }, "");
    const how = planChange({ interval: current.interval, gross: current.grossMinor }, { interval: p.interval, gross: total });
    const question =
      how === "now"
        ? tx("app.billing.confirm-now", "Change to {1} now? What is left of your current plan is taken off, and the difference is charged to your card today.").replace("{1}", p.name)
        : tx("app.billing.confirm-renewal", "Change to {1}? You keep your current plan until {2}, and pay the new price from then.").replace("{1}", p.name).replace("{2}", current.until);
    if (how === "refused") return setNote({ ok: false, text: tx("app.billing.yearly-first", "Your yearly plan is already paid. Cancel it, and choose the new plan when the year ends.") });
    if (window.confirm(question)) void act("/api/billing/subscription", "POST", { action: "change", planId: p.id, acceptTerms: agreed }, tx("app.billing.changed", "Your plan change is saved."));
  }

  const mayBuy = open && (current !== null || detailsSaved) && (!terms || agreed);
  return (
    <div className="space-y-5">
      <NoteLine note={note} />
      <SectionCard icon={Sparkles} tone="indigo" title={tx("app.billing.your-plan", "Your plan")} action={current && <StatusPill tone={current.ending ? "amber" : current.status === "active" || current.status === "trialing" ? "green" : "red"}>{current.ending ? tx("app.billing.ending", "Ending") : current.status === "active" || current.status === "trialing" ? tx("app.billing.active", "Active") : tx("app.billing.payment-problem", "Payment problem")}</StatusPill>}>
        <div className="space-y-3 p-5 text-sm text-slate-700">
          {current ? (
            <>
              <p>
                <strong className="text-base text-slate-900">{current.planName}</strong> · {formatMoney(current.grossMinor)} {every(current.interval)}
              </p>
              <p>{(current.ending ? tx("app.billing.ends-on", "Your plan ends on {1}. Nothing more will be charged.") : tx("app.billing.renews-on", "Renews by itself on {1}.")).replace("{1}", current.until)}</p>
              {current.pendingPlanName && <p>{tx("app.billing.changes-to", "Changes to {1} on {2}.").replace("{1}", current.pendingPlanName).replace("{2}", current.until)}</p>}
              {!["active", "trialing"].includes(current.status) && <p className="text-red-700">{tx("app.billing.fix-card", "Your last payment did not go through. Add a new card below to keep your plan.")}</p>}
              <div className="flex flex-wrap gap-2">
                {current.pendingPlanName && (
                  <Button type="button" variant="outline" disabled={busy} onClick={() => void change("keep", tx("app.billing.kept", "You keep your current plan."))}>
                    {tx("app.billing.keep-plan", "Keep my current plan")}
                  </Button>
                )}
                {current.ending ? (
                  <Button type="button" disabled={busy} onClick={() => void change("resume", tx("app.billing.resumed", "Your plan continues."))}>
                    {tx("app.billing.resume", "Continue my plan")}
                  </Button>
                ) : (
                  <Button type="button" variant="outline" disabled={busy} onClick={() => window.confirm(tx("app.billing.confirm-cancel", "Cancel your plan? You can use it until {1}.").replace("{1}", current.until)) && void change("cancel", tx("app.billing.cancelled", "Your plan is cancelled. You will not be charged again."))}>
                    {tx("app.billing.cancel", "Cancel my plan")}
                  </Button>
                )}
              </div>
            </>
          ) : (
            <p>{tx("app.billing.free-now", "You have a free account.")}</p>
          )}
        </div>
      </SectionCard>

      <BillingDetailsForm initial={details} saved={detailsSaved} countries={countries} />

      {open && plans.length > 0 && (
        <SectionCard icon={Sparkles} tone="violet" title={current ? tx("app.billing.change-plan", "Change plan") : tx("app.billing.choose-plan", "Choose a plan")}>
          <div className="space-y-4 p-5">
            <ul className="grid gap-4 sm:grid-cols-2">
              {plans.map((p) => {
                const t = addVat(p.priceMinor, vatRateBp);
                const mine = current?.planId === p.id;
                return (
                  <li key={p.id} className={`flex flex-col rounded-xl border p-4 ${mine ? "border-indigo-400 bg-indigo-50/50" : "border-slate-200"}`}>
                    <p className="font-semibold text-slate-900">{p.name}</p>
                    <p className="mt-1 text-2xl font-bold text-slate-900">
                      {formatMoney(t.total)} <span className="text-sm font-normal text-slate-500">{every(p.interval)}</span>
                    </p>
                    {vatRateBp > 0 && <p className="text-xs text-slate-500">{tx("app.billing.with-vat", "{1} + {2} VAT ({3})").replace("{1}", formatMoney(t.net)).replace("{2}", formatMoney(t.vat)).replace("{3}", formatRate(vatRateBp))}</p>}
                    {p.description && <p className="mt-2 whitespace-pre-line text-sm text-slate-600">{p.description}</p>}
                    <ul className="mb-4 mt-3 space-y-1 text-sm text-slate-700">
                      {p.features.map((f) => (
                        <li key={f} className="flex gap-2">
                          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden /> {f}
                        </li>
                      ))}
                    </ul>
                    <Button type="button" className="mt-auto" variant={mine ? "outline" : "primary"} disabled={busy || mine || !mayBuy || !!current?.pendingPlanName} onClick={() => choose(p)}>
                      {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
                      {mine ? tx("app.billing.this-is-yours", "Your plan") : current ? tx("app.billing.switch", "Change to this plan") : tx("app.billing.buy", "Pay by card")}
                    </Button>
                  </li>
                );
              })}
            </ul>
            {terms && (
              <div className="rounded-lg border border-slate-200 p-3 text-sm">
                <details>
                  <summary className="cursor-pointer font-semibold text-slate-800">{tx("app.billing.read-terms", "Read the terms")}</summary>
                  <p className="mt-2 whitespace-pre-line text-slate-600">{terms}</p>
                </details>
                <label className="mt-3 flex items-start gap-2 text-slate-800">
                  <input type="checkbox" className="mt-0.5 h-4 w-4 accent-indigo-600" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} /> {tx("app.billing.i-agree", "I agree to these terms, and that my plan renews by itself until I cancel it.")}
                </label>
              </div>
            )}
            {!current && !detailsSaved && <p className="text-sm text-amber-800">{tx("app.billing.details-first", "Save your billing details first.")}</p>}
            <p className="text-xs text-slate-500">{tx("app.billing.secure", "You pay on Stripe's secure page. DIRECTOR.LTD never sees or stores your card number.")}</p>
          </div>
        </SectionCard>
      )}

      {(open || current || cards.length > 0) && (
        <SectionCard icon={CreditCard} tone="blue" title={tx("app.billing.cards", "Saved cards")} action={<Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => void act("/api/billing/cards", "POST", {}, "")}>{tx("app.billing.add-card", "Add a card")}</Button>}>
          <div className="p-5">
            {cardsFailed ? (
              <p className="text-sm text-red-700">{tx("app.billing.cards-failed", "Your cards could not be loaded. Please reload the page.")}</p>
            ) : cards.length === 0 ? (
              <p className="text-sm text-slate-600">{tx("app.billing.no-cards", "No saved card.")}</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {cards.map((c) => (
                  <li key={c.id} className="flex flex-wrap items-center gap-3 py-2.5 text-sm">
                    <span className="flex-1 text-slate-800">
                      <span className="font-semibold capitalize">{c.brand}</span> •••• {c.last4} <span className="text-slate-500">{c.expires}</span>
                    </span>
                    {c.isDefault ? (
                      <StatusPill tone="green">{tx("app.billing.used", "Used for payments")}</StatusPill>
                    ) : (
                      <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => void act("/api/billing/cards", "PATCH", { action: "default", cardId: c.id }, tx("app.billing.card-chosen", "This card is now used for payments."))}>
                        {tx("app.billing.use-card", "Use this card")}
                      </Button>
                    )}
                    <Button type="button" size="sm" variant="ghost" disabled={busy} onClick={() => window.confirm(tx("app.billing.confirm-remove", "Remove this card?")) && void act("/api/billing/cards", "PATCH", { action: "remove", cardId: c.id }, tx("app.billing.card-removed", "The card is removed."))}>
                      {tx("app.billing.remove", "Remove")}
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </SectionCard>
      )}
    </div>
  );
}

function BillingDetailsForm({ initial, saved, countries }: { initial: Details; saved: boolean; countries: { code: string; name: string }[] }) {
  const router = useRouter();
  const [v, setV] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<Note>(null);
  const [bad, setBad] = useState<string | null>(null);
  async function save(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    const r = await sendBilling("/api/billing/details", "PUT", v);
    setBusy(false);
    setBad(r.ok ? null : (r.field ?? null));
    setNote(r.ok ? { ok: true, text: tx("app.billing.details-saved", "Saved. Your next invoices use these details.") } : { ok: false, text: r.error });
    if (r.ok) router.refresh();
  }
  const field = (f: Exclude<keyof Details, "country">, text: string, autoComplete?: string) => (
    <div>
      <label htmlFor={`bill-${f}`} className="mb-1 block text-xs font-semibold text-slate-700">
        {text}
      </label>
      <Input id={`bill-${f}`} autoComplete={autoComplete} value={v[f]} aria-invalid={bad === f} className={bad === f ? "border-red-400" : undefined} onChange={(e) => setV({ ...v, [f]: e.target.value })} />
    </div>
  );
  return (
    <SectionCard icon={MapPin} tone="emerald" title={tx("app.billing.details", "Billing details")} description={tx("app.billing.details-help", "Printed on your invoices. Invoices are sent to this email address.")} action={<StatusPill tone={saved ? "green" : "amber"}>{saved ? tx("app.billing.saved", "Saved") : tx("app.billing.needed", "Needed before you pay")}</StatusPill>}>
      <form onSubmit={save} className="space-y-4 p-5" noValidate>
        <div className="grid gap-4 sm:grid-cols-2">
          {field("name", tx("app.billing.name", "Full name"), "name")}
          {field("company", tx("app.billing.company", "Company (optional)"), "organization")}
          {field("email", tx("app.billing.email", "Email for invoices"), "email")}
          {field("vatNumber", tx("app.billing.vat-number", "Your VAT number (optional)"))}
          {field("address1", tx("app.billing.address-1", "Address"), "address-line1")}
          {field("address2", tx("app.billing.address-2", "Address line 2 (optional)"), "address-line2")}
          {field("town", tx("app.billing.town", "Town or city"), "address-level2")}
          {field("county", tx("app.billing.county", "County (optional)"), "address-level1")}
          {field("postcode", tx("app.billing.postcode", "Postcode"), "postal-code")}
          <div>
            <label htmlFor="bill-country" className="mb-1 block text-xs font-semibold text-slate-700">
              {tx("app.billing.country", "Country")}
            </label>
            <Select id="bill-country" autoComplete="country" value={v.country} onChange={(e) => setV({ ...v, country: e.target.value })}>
              {countries.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.name}
                </option>
              ))}
            </Select>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <Button type="submit" disabled={busy}>
            {tx("app.billing.save", "Save details")}
          </Button>
          <NoteLine note={note} />
        </div>
      </form>
    </SectionCard>
  );
}
