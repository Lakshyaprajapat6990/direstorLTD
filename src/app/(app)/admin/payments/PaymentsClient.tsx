"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Download, FileText, KeyRound, Layers, Loader2, Mail, Power, Unlock, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input, Select } from "@/components/ui/Input";
import { SectionCard, StatusPill } from "@/components/admin/AdminUi";
import { addVat, formatMoney, formatRate, parsePounds } from "@/lib/billing/money";
import { sendBilling } from "@/components/billing/send";

// The Super Admin's payment screens. Every rule (who may do it, what is valid, what Stripe accepts) is checked again on the server.

const area = "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus-ring focus:border-indigo-400";
const label = "mb-1 block text-xs font-semibold text-slate-700";

export interface Feature {
  key: string;
  label: string;
}
export interface PlanView {
  id: string;
  name: string;
  description: string;
  priceMinor: number;
  interval: string;
  permissions: string[];
  active: boolean;
  sortOrder: number;
  members: number;
}
export interface SetupView {
  enabled: boolean;
  connected: boolean;
  accountName: string;
  liveMode: boolean;
  keyLast4: string;
  webhook: boolean;
  webhookUrl: string;
  testEmails: string[];
  freePermissions: string[];
  problems: string[];
  invoice: InvoiceSettings;
}
interface InvoiceSettings {
  businessName: string;
  businessAddress: string;
  businessEmail: string;
  companyNumber: string;
  vatNumber: string;
  vatRateBp: number;
  invoicePrefix: string;
  invoiceFooter: string;
  showLogo: boolean;
  terms: string;
}

type Note = { ok: boolean; text: string } | null;

function useAction() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<Note>(null);
  async function run(url: string, method: string, body: unknown, okText: string): Promise<boolean> {
    setBusy(true);
    setNote(null);
    const r = await sendBilling<{ warning?: string | null }>(url, method, body);
    setBusy(false);
    setNote(r.ok ? { ok: true, text: r.data.warning || okText } : { ok: false, text: r.error });
    if (r.ok) router.refresh();
    return r.ok;
  }
  return { busy, note, setNote, run };
}

function NoteLine({ note }: { note: Note }) {
  return note ? (
    <p role={note.ok ? "status" : "alert"} className={`text-sm ${note.ok ? "text-emerald-700" : "text-red-700"}`}>
      {note.text}
    </p>
  ) : null;
}

function Features({ all, value, onChange }: { all: Feature[]; value: string[]; onChange: (v: string[]) => void }) {
  return (
    <div className="grid gap-x-6 gap-y-1.5 sm:grid-cols-2">
      {all.map((f) => (
        <label key={f.key} className="flex items-start gap-2 text-sm text-slate-700">
          <input type="checkbox" className="mt-0.5 h-4 w-4 accent-indigo-600" checked={f.key === "companies.view" || value.includes(f.key)} disabled={f.key === "companies.view"} onChange={(e) => onChange(e.target.checked ? [...value, f.key] : value.filter((k) => k !== f.key))} />
          {f.label}
        </label>
      ))}
    </div>
  );
}

export function SetupTab({ setup, features }: { setup: SetupView; features: Feature[] }) {
  return (
    <div className="space-y-5">
      <SwitchCard setup={setup} />
      <StripeCard setup={setup} />
      <AccessCard setup={setup} features={features} />
      <InvoiceCard initial={setup.invoice} />
    </div>
  );
}

function SwitchCard({ setup }: { setup: SetupView }) {
  const { busy, note, run } = useAction();
  return (
    <SectionCard icon={Power} tone={setup.enabled ? "emerald" : "slate"} title="Payments" description="Members can only see plans and pay while this is on." action={<StatusPill tone={setup.enabled ? (setup.liveMode ? "green" : "amber") : "slate"}>{setup.enabled ? (setup.liveMode ? "On" : "On, test only") : "Off"}</StatusPill>}>
      <div className="space-y-3 p-5">
        {!setup.enabled && setup.problems.length > 0 && (
          <div className="text-sm text-slate-700">
            <p className="font-semibold">Still to do before you can switch on:</p>
            <ul className="mt-1 list-disc space-y-0.5 pl-5">
              {setup.problems.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          </div>
        )}
        {setup.connected && !setup.liveMode && <p className="text-sm text-amber-800">A test key is connected: no real money moves, and only the test members listed below see the plans.</p>}
        {setup.enabled && <p className="text-sm text-slate-600">Switching off stops new purchases and gives every member all features again. Members who already pay are still charged until their plan is cancelled.</p>}
        <div className="flex flex-wrap items-center gap-3">
          <Button type="button" variant={setup.enabled ? "outline" : "primary"} disabled={busy || (!setup.enabled && setup.problems.length > 0)} onClick={() => (!setup.enabled || window.confirm("Switch payments off?")) && void run("/api/admin/payments/settings", "POST", { enabled: !setup.enabled }, setup.enabled ? "Payments are off." : "Payments are on.")}>
            {busy && <Loader2 className="h-4 w-4 animate-spin" />} {setup.enabled ? "Switch payments off" : "Switch payments on"}
          </Button>
          <NoteLine note={note} />
        </div>
      </div>
    </SectionCard>
  );
}

function StripeCard({ setup }: { setup: SetupView }) {
  const { busy, note, run } = useAction();
  const [key, setKey] = useState("");
  const [hook, setHook] = useState("");
  async function connect(e: FormEvent) {
    e.preventDefault();
    if (await run("/api/admin/payments/stripe", "POST", { key }, "Stripe is connected.")) setKey("");
  }
  async function saveHook(e: FormEvent) {
    e.preventDefault();
    if (await run("/api/admin/payments/stripe", "PATCH", { secret: hook }, "Webhook saved.")) setHook("");
  }
  return (
    <SectionCard icon={KeyRound} tone="indigo" title="Stripe" description="Stripe takes the card payments and pays the money to your bank account." action={setup.connected ? <StatusPill tone={setup.liveMode ? "green" : "amber"}>{setup.liveMode ? "Live" : "Test"}</StatusPill> : <StatusPill tone="slate">Not connected</StatusPill>}>
      <div className="space-y-4 p-5">
        {setup.connected ? (
          <p className="text-sm text-slate-700">
            Connected to <strong>{setup.accountName}</strong>. Key ending <code className="rounded bg-slate-100 px-1">{setup.keyLast4}</code>. Payment messages (webhook): {setup.webhook ? "connected" : "not connected"}.
          </p>
        ) : (
          <ol className="list-decimal space-y-1 pl-5 text-sm text-slate-700">
            <li>
              Sign in at{" "}
              <a className="font-semibold text-indigo-700 hover:underline" href="https://dashboard.stripe.com/apikeys" target="_blank" rel="noopener noreferrer">
                dashboard.stripe.com/apikeys
              </a>
              .
            </li>
            <li>Copy the Secret key. Use the test key (sk_test_) first, and the live key (sk_live_) when everything works.</li>
            <li>Paste it here and click Connect.</li>
          </ol>
        )}
        <form onSubmit={connect} className="flex flex-wrap items-end gap-3">
          <div className="min-w-64 flex-1">
            <label className={label} htmlFor="stripe-key">
              {setup.connected ? "Use another secret key" : "Secret key"}
            </label>
            <Input id="stripe-key" type="password" autoComplete="off" spellCheck={false} placeholder="sk_test_… or sk_live_…" value={key} onChange={(e) => setKey(e.target.value)} />
          </div>
          <Button type="submit" disabled={busy || !key.trim()}>
            {busy && <Loader2 className="h-4 w-4 animate-spin" />} Connect
          </Button>
          {setup.connected && (
            <Button type="button" variant="outline" disabled={busy} onClick={() => window.confirm("Disconnect Stripe? Payments are switched off.") && void run("/api/admin/payments/stripe", "DELETE", {}, "Stripe is disconnected.")}>
              Disconnect
            </Button>
          )}
        </form>
        <p className="text-xs text-slate-500">The key is stored encrypted and is never shown again. Never send it by email or chat.</p>
        <NoteLine note={note} />
        {setup.connected && !setup.webhook && (
          <details className="rounded-lg border border-slate-200 p-3 text-sm">
            <summary className="cursor-pointer font-semibold text-slate-800">Add the webhook by hand</summary>
            <p className="mt-2 text-slate-600">
              In Stripe, open Developers, Webhooks, and add an endpoint with this address: <code className="break-all rounded bg-slate-100 px-1">{setup.webhookUrl}</code>. Choose the events checkout.session.completed, customer.subscription.created, customer.subscription.updated, customer.subscription.deleted, invoice.paid, charge.refunded and charge.refund.updated. Then paste its signing secret:
            </p>
            <form onSubmit={saveHook} className="mt-2 flex flex-wrap gap-3">
              <Input className="max-w-sm" type="password" autoComplete="off" aria-label="Webhook signing secret" placeholder="whsec_…" value={hook} onChange={(e) => setHook(e.target.value)} />
              <Button type="submit" variant="outline" disabled={busy || !hook.trim()}>
                Save
              </Button>
            </form>
          </details>
        )}
      </div>
    </SectionCard>
  );
}

function AccessCard({ setup, features }: { setup: SetupView; features: Feature[] }) {
  const { busy, note, run } = useAction();
  const [free, setFree] = useState(setup.freePermissions);
  const [emails, setEmails] = useState(setup.testEmails.join("\n"));
  const everything = features.every((f) => f.key === "companies.view" || free.includes(f.key));
  return (
    <SectionCard icon={Unlock} tone="blue" title="What free members can use" description="Counts only while payments are on. Everything you untick needs a plan.">
      <div className="space-y-4 p-5">
        <Features all={features} value={free} onChange={setFree} />
        {everything && <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">Free members can use everything, so a plan gives them nothing extra. Untick what people should pay for.</p>}
        <div>
          <label className={label} htmlFor="test-members">
            Test members (one email address per line)
          </label>
          <textarea id="test-members" className={area} rows={2} value={emails} onChange={(e) => setEmails(e.target.value)} />
          <p className="mt-1 text-xs text-slate-500">While a test key is connected, only these member accounts see the plans. They pay with Stripe&apos;s test card 4242 4242 4242 4242.</p>
        </div>
        <div className="flex items-center gap-3">
          <Button type="button" disabled={busy} onClick={() => void run("/api/admin/payments/settings", "PATCH", { freePermissions: free, testEmails: emails.split(/[\s,;]+/).filter(Boolean) }, "Saved.")}>
            Save
          </Button>
          <NoteLine note={note} />
        </div>
      </div>
    </SectionCard>
  );
}

function InvoiceCard({ initial }: { initial: InvoiceSettings }) {
  const { busy, note, setNote, run } = useAction();
  const [v, setV] = useState(initial);
  const [rate, setRate] = useState(String(initial.vatRateBp / 100));
  const field = (name: "businessName" | "businessEmail" | "companyNumber" | "vatNumber" | "invoicePrefix", text: string) => (
    <div>
      <label className={label} htmlFor={`inv-${name}`}>
        {text}
      </label>
      <Input id={`inv-${name}`} value={v[name]} onChange={(e) => setV({ ...v, [name]: e.target.value })} />
    </div>
  );
  function save() {
    const bp = Math.round(Number(rate.replace("%", "").trim() || "0") * 100);
    if (!Number.isFinite(bp) || bp < 0) return setNote({ ok: false, text: "Enter the VAT rate as a number, for example 20." });
    void run("/api/admin/payments/settings", "PUT", { ...v, vatRateBp: bp }, "Saved. It is used on new invoices.");
  }
  return (
    <SectionCard icon={FileText} tone="violet" title="Invoices, VAT and terms" description="Printed on every new invoice. Invoices already made do not change.">
      <div className="space-y-4 p-5">
        <div className="grid gap-4 sm:grid-cols-2">
          {field("businessName", "Business name")}
          {field("businessEmail", "Business email")}
          <div className="sm:col-span-2">
            <label className={label} htmlFor="inv-address">
              Business address
            </label>
            <textarea id="inv-address" className={area} rows={3} value={v.businessAddress} onChange={(e) => setV({ ...v, businessAddress: e.target.value })} />
          </div>
          {field("companyNumber", "Company number")}
          {field("vatNumber", "VAT number (empty if not registered)")}
          <div>
            <label className={label} htmlFor="inv-rate">
              VAT rate in %
            </label>
            <Input id="inv-rate" inputMode="decimal" value={rate} onChange={(e) => setRate(e.target.value)} />
            <p className="mt-1 text-xs text-slate-500">Added to the plan price for every member, in every country. Members already on a plan keep their price and rate. Ask your accountant if unsure.</p>
          </div>
          {field("invoicePrefix", "Invoice number starts with")}
        </div>
        <label className="flex items-center gap-2 text-sm text-slate-700">
          <input type="checkbox" className="h-4 w-4 accent-indigo-600" checked={v.showLogo} onChange={(e) => setV({ ...v, showLogo: e.target.checked })} /> Show the DIRECTOR.LTD logo on invoices
        </label>
        <div>
          <label className={label} htmlFor="inv-footer">
            Text at the bottom of invoices
          </label>
          <textarea id="inv-footer" className={area} rows={2} value={v.invoiceFooter} onChange={(e) => setV({ ...v, invoiceFooter: e.target.value })} />
        </div>
        <div>
          <label className={label} htmlFor="inv-terms">
            Terms members must agree to before they pay
          </label>
          <textarea id="inv-terms" className={area} rows={6} value={v.terms} onChange={(e) => setV({ ...v, terms: e.target.value })} placeholder="How long the plan runs, that it renews by itself, how to cancel, and your refund rules." />
        </div>
        <div className="flex items-center gap-3">
          <Button type="button" disabled={busy} onClick={save}>
            Save
          </Button>
          <NoteLine note={note} />
        </div>
      </div>
    </SectionCard>
  );
}

// ---- plans --------------------------------------------------------------------------------------------------------------------

const NEW_PLAN: PlanView = { id: "", name: "", description: "", priceMinor: 0, interval: "month", permissions: [], active: true, sortOrder: 0, members: 0 };

export function PlansTab({ plans, features, vatRateBp }: { plans: PlanView[]; features: Feature[]; vatRateBp: number }) {
  const [editing, setEditing] = useState<PlanView | null>(null);
  const { busy, note, run } = useAction();
  return (
    <SectionCard icon={Layers} tone="indigo" title="Plans" description="What members can buy." action={<Button type="button" size="sm" onClick={() => setEditing({ ...NEW_PLAN, permissions: features.map((f) => f.key), sortOrder: plans.length })}>Add a plan</Button>}>
      <div className="space-y-4 p-5">
        {editing && <PlanForm key={editing.id || "new"} plan={editing} features={features} vatRateBp={vatRateBp} close={() => setEditing(null)} />}
        <NoteLine note={note} />
        {plans.length === 0 && !editing && <p className="text-sm text-slate-600">No plans yet.</p>}
        <ul className="divide-y divide-slate-100">
          {plans.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center gap-3 py-3">
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-slate-900">{p.name}</p>
                <p className="text-sm text-slate-600">
                  {formatMoney(p.priceMinor)} a {p.interval}
                  {vatRateBp > 0 && ` + VAT = ${formatMoney(addVat(p.priceMinor, vatRateBp).total)}`} · {p.members} member{p.members === 1 ? "" : "s"}
                </p>
              </div>
              <StatusPill tone={p.active ? "green" : "slate"}>{p.active ? "On sale" : "Hidden"}</StatusPill>
              <Button type="button" size="sm" variant="outline" onClick={() => setEditing(p)}>
                Edit
              </Button>
              <Button type="button" size="sm" variant="ghost" disabled={busy} onClick={() => window.confirm(`Delete the plan "${p.name}"?`) && void run(`/api/admin/payments/plans/${p.id}`, "DELETE", {}, "Deleted.")}>
                Delete
              </Button>
            </li>
          ))}
        </ul>
      </div>
    </SectionCard>
  );
}

function PlanForm({ plan, features, vatRateBp, close }: { plan: PlanView; features: Feature[]; vatRateBp: number; close: () => void }) {
  const { busy, note, setNote, run } = useAction();
  const [v, setV] = useState(plan);
  const [price, setPrice] = useState(plan.priceMinor ? (plan.priceMinor / 100).toFixed(2) : "");
  const minor = parsePounds(price);
  async function save(e: FormEvent) {
    e.preventDefault();
    if (minor === null) return setNote({ ok: false, text: "Enter the price in pounds, for example 19.99." });
    const body = { name: v.name, description: v.description, priceMinor: minor, interval: v.interval, permissions: v.permissions, active: v.active, sortOrder: v.sortOrder };
    if (await run(plan.id ? `/api/admin/payments/plans/${plan.id}` : "/api/admin/payments/plans", plan.id ? "PUT" : "POST", body, "Saved.")) close();
  }
  return (
    <form onSubmit={save} className="space-y-4 rounded-xl border border-indigo-200 bg-indigo-50/40 p-4">
      <p className="text-sm font-semibold text-slate-900">{plan.id ? "Edit plan" : "New plan"}</p>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className={label} htmlFor="plan-name">
            Name
          </label>
          <Input id="plan-name" value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={label} htmlFor="plan-price">
              Price in £, without VAT
            </label>
            <Input id="plan-price" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} />
          </div>
          <div>
            <label className={label} htmlFor="plan-interval">
              Paid every
            </label>
            <Select id="plan-interval" value={v.interval} disabled={plan.members > 0} onChange={(e) => setV({ ...v, interval: e.target.value })}>
              <option value="month">Month</option>
              <option value="year">Year</option>
            </Select>
          </div>
        </div>
      </div>
      {minor !== null && vatRateBp > 0 && <p className="text-sm text-slate-600">Members pay {formatMoney(addVat(minor, vatRateBp).total)} including {formatRate(vatRateBp)} VAT.</p>}
      <div>
        <label className={label} htmlFor="plan-text">
          Description
        </label>
        <textarea id="plan-text" className={area} rows={2} value={v.description} onChange={(e) => setV({ ...v, description: e.target.value })} />
      </div>
      <div>
        <p className={label}>What this plan unlocks</p>
        <Features all={features} value={v.permissions} onChange={(permissions) => setV({ ...v, permissions })} />
      </div>
      <div className="flex flex-wrap items-center gap-5">
        <label className="flex items-center gap-2 text-sm text-slate-700">
          <input type="checkbox" className="h-4 w-4 accent-indigo-600" checked={v.active} onChange={(e) => setV({ ...v, active: e.target.checked })} /> On sale
        </label>
        <label className="flex items-center gap-2 text-sm text-slate-700">
          Position
          <Input className="w-20" type="number" min={0} max={999} value={v.sortOrder} onChange={(e) => setV({ ...v, sortOrder: Math.max(0, Math.min(999, Number.parseInt(e.target.value, 10) || 0)) })} />
        </label>
      </div>
      {plan.members > 0 && <p className="text-sm text-slate-600">Members already on this plan keep their old price. Changes to what it unlocks count for them at once.</p>}
      <div className="flex items-center gap-3">
        <Button type="submit" disabled={busy}>
          Save plan
        </Button>
        <Button type="button" variant="ghost" onClick={close}>
          Close
        </Button>
        <NoteLine note={note} />
      </div>
    </form>
  );
}

// ---- members and invoices -------------------------------------------------------------------------------------------------------

export function CancelPlanButtons({ id, ending }: { id: string; ending: boolean }) {
  const { busy, note, run } = useAction();
  const url = `/api/admin/payments/subscriptions/${id}/cancel`;
  return (
    <div className="flex flex-wrap items-center justify-end gap-2">
      <NoteLine note={note} />
      {!ending && (
        <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => window.confirm("Cancel at the end of the time already paid for?") && void run(url, "POST", { when: "period_end" }, "Cancelled.")}>
          Cancel at period end
        </Button>
      )}
      <Button type="button" size="sm" variant="ghost" disabled={busy} onClick={() => window.confirm("End this plan now? The member loses access at once. Nothing is refunded by itself.") && void run(url, "POST", { when: "now" }, "Ended.")}>
        End now
      </Button>
    </div>
  );
}

export function InvoiceButtons({ id, number, leftMinor }: { id: string; number: string; leftMinor: number }) {
  const { busy, note, setNote, run } = useAction();
  function refund() {
    const typed = window.prompt(`Refund how much of ${number}, in pounds? At most ${formatMoney(leftMinor)}. The money goes back to the member's card. The plan itself is not cancelled.`, (leftMinor / 100).toFixed(2));
    if (typed === null) return;
    const amountMinor = parsePounds(typed);
    if (!amountMinor) return setNote({ ok: false, text: "Enter an amount, for example 10.00." });
    void run(`/api/admin/payments/invoices/${id}/refund`, "POST", { amountMinor }, `Refunded ${formatMoney(amountMinor)}.`);
  }
  return (
    <div className="flex flex-wrap items-center justify-end gap-2">
      <NoteLine note={note} />
      <a href={`/api/billing/invoices/${id}/pdf`} className="inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-xs font-medium text-indigo-700 hover:bg-indigo-50 focus-ring">
        <Download className="h-3.5 w-3.5" aria-hidden /> PDF
      </a>
      <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => void run(`/api/admin/payments/invoices/${id}/email`, "POST", {}, "Email sent.")}>
        <Mail className="h-3.5 w-3.5" aria-hidden /> Email
      </Button>
      {leftMinor > 0 && (
        <Button type="button" size="sm" variant="ghost" disabled={busy} onClick={refund}>
          <Undo2 className="h-3.5 w-3.5" aria-hidden /> Refund
        </Button>
      )}
    </div>
  );
}
