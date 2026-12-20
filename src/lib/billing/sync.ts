import type { BillingSettings, Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { countryName } from "@/lib/customer/profile";
import { stripeCall, type StripeInvoice, type StripeList, type StripeRefund, type StripeSession, type StripeSubscription } from "./stripe";
import { getBillingSettings, SETTINGS_ID, stripeKey } from "./settings";
import { resolveTerms } from "./terms";
import { CURRENCY, splitLines, splitVat } from "./money";
import { emailInvoice } from "./email";
import { PAID_STATUSES } from "./entitlement";

// Copies the truth from Stripe into our tables. Both the webhook and the member's return from the payment page end up here, in any
// order and any number of times: everything is read again from Stripe and stored once (unique Stripe ids), so repeats are harmless.

export interface Connection {
  settings: BillingSettings;
  key: string;
  accountRef: string;
}
export async function connection(): Promise<Connection | null> {
  const settings = await getBillingSettings(true);
  const key = stripeKey(settings);
  return settings?.accountRef && key ? { settings, key, accountRef: settings.accountRef } : null;
}

// Runs `work` for one Stripe object at a time, so an older answer can never overwrite a newer one.
export async function locked<T>(name: string, work: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
  return db.$transaction(
    async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`billing:${name}`}, 0))`;
      return work(tx);
    },
    { timeout: 60_000, maxWait: 20_000 }
  );
}

export async function syncSubscription(c: Connection, id: string) {
  return locked(`sub:${id}`, async (tx) => {
    const sub = await stripeCall<StripeSubscription>(c.key, "GET", `/subscriptions/${encodeURIComponent(id)}`);
    // Whose it is comes from our own link to the Stripe customer, not from anything in the subscription.
    const owner = await tx.billingCustomer.findUnique({ where: { accountRef_stripeCustomerId: { accountRef: c.accountRef, stripeCustomerId: sub.customer } } });
    const terms = resolveTerms(sub);
    if (!owner || !terms.planId) return null; // made by hand in Stripe, or another site on the same account
    const data = {
      status: sub.status,
      planId: terms.planId,
      planName: terms.planName,
      grossMinor: terms.grossMinor,
      vatRateBp: terms.vatRateBp,
      interval: sub.items.data[0]?.price.recurring?.interval ?? "month",
      currentPeriodEnd: new Date(sub.current_period_end * 1000),
      cancelAtPeriodEnd: sub.cancel_at_period_end,
      pendingPlanId: terms.pending?.planId ?? null,
      pendingPlanName: terms.pending?.planName ?? null,
    };
    return tx.memberSubscription.upsert({
      where: { stripeSubscriptionId: sub.id },
      create: { ...data, userId: owner.userId, accountRef: c.accountRef, stripeSubscriptionId: sub.id },
      update: data,
    });
  });
}

// Takes the next invoice / credit note number. The settings row is locked by the update, so two payments never share a number and a
// failed transaction gives its number back (no gaps).
async function nextNumber(tx: Prisma.TransactionClient, s: BillingSettings, kind: "invoice" | "credit"): Promise<string> {
  const field = kind === "invoice" ? (s.liveMode ? "invoiceNext" : "testInvoiceNext") : s.liveMode ? "creditNext" : "testCreditNext";
  const row = await tx.billingSettings.update({ where: { id: SETTINGS_ID }, data: { [field]: { increment: 1 } } });
  const n = String((row[field] as number) - 1).padStart(5, "0");
  return `${s.liveMode ? "" : "TEST-"}${kind === "invoice" ? row.invoicePrefix : "CN-"}${n}`;
}

export async function syncInvoice(c: Connection, id: string) {
  const inv = await stripeCall<StripeInvoice>(c.key, "GET", `/invoices/${encodeURIComponent(id)}`);
  if (inv.status !== "paid" || inv.total <= 0 || inv.currency !== CURRENCY || !inv.subscription) return null;
  const sub = await syncSubscription(c, inv.subscription);
  if (!sub) return null;
  const existing = await db.invoice.findUnique({ where: { stripeInvoiceId: inv.id } });
  if (existing) return existing;

  const [user, details] = await Promise.all([db.user.findUnique({ where: { id: sub.userId }, select: { name: true, email: true } }), db.billingDetails.findUnique({ where: { userId: sub.userId } })]);
  const { net, vat, total } = splitVat(inv.total, sub.vatRateBp);
  const gross = inv.lines.data.map((l) => l.amount);
  // Normally the lines add up to the total; if Stripe ever sends only some of them, one line for the whole amount is used.
  const complete = gross.length > 0 && gross.reduce((a, b) => a + b, 0) === inv.total;
  const nets = splitLines(complete ? gross : [inv.total], sub.vatRateBp);
  // Stripe's "(at £24.00 / month)" is the price with VAT; beside amounts without VAT it would only confuse.
  const lines = nets.map((n, i) => ({ text: (complete ? inv.lines.data[i].description?.replace(/\s*\(at [^)]*\)$/, "") : null) || sub.planName, netMinor: n }));

  const created = await locked(`inv:${inv.id}`, async (tx) => {
    if (await tx.invoice.findUnique({ where: { stripeInvoiceId: inv.id }, select: { id: true } })) return null;
    const s = await tx.billingSettings.findUniqueOrThrow({ where: { id: SETTINGS_ID } });
    return tx.invoice.create({
      data: {
        number: await nextNumber(tx, c.settings, "invoice"),
        liveMode: c.settings.liveMode,
        accountRef: c.accountRef,
        userId: sub.userId,
        stripeInvoiceId: inv.id,
        paymentIntentId: inv.payment_intent,
        sellerJson: JSON.stringify({ name: s.businessName, address: s.businessAddress, email: s.businessEmail, companyNumber: s.companyNumber, vatNumber: s.vatNumber, footer: s.invoiceFooter }),
        buyerJson: JSON.stringify(
          details
            ? { name: details.name, company: details.company, email: details.email, vatNumber: details.vatNumber, address: [details.address1, details.address2, details.town, details.county, details.postcode, countryName(details.country)].filter(Boolean).join("\n") }
            : { name: user?.name ?? "", company: "", email: user?.email ?? "", vatNumber: "", address: "" }
        ),
        linesJson: JSON.stringify(lines),
        netMinor: net,
        vatMinor: vat,
        totalMinor: total,
        vatRateBp: sub.vatRateBp,
        issuedAt: new Date((inv.status_transitions.paid_at ?? inv.created) * 1000),
      },
    });
  });
  if (created) await emailInvoice(created.id).catch(() => undefined); // logged there; a mail problem never undoes a payment
  return created ?? db.invoice.findUnique({ where: { stripeInvoiceId: inv.id } });
}

// Every refund of one payment, whether it was made here or in Stripe's own dashboard.
export async function syncRefunds(c: Connection, paymentIntentId: string) {
  return locked(`ref:${paymentIntentId}`, async (tx) => {
    const invoice = await tx.invoice.findFirst({ where: { paymentIntentId, accountRef: c.accountRef } });
    if (!invoice) return;
    const list = await stripeCall<StripeList<StripeRefund>>(c.key, "GET", "/refunds", { payment_intent: paymentIntentId, limit: 100 });
    for (const r of [...list.data].reverse()) {
      const known = await tx.invoiceRefund.findUnique({ where: { stripeRefundId: r.id } });
      if (known) {
        if (known.status !== r.status) await tx.invoiceRefund.update({ where: { id: known.id }, data: { status: r.status } });
      } else if (!["failed", "canceled"].includes(r.status)) {
        await tx.invoiceRefund.create({ data: { invoiceId: invoice.id, number: await nextNumber(tx, c.settings, "credit"), stripeRefundId: r.id, amountMinor: r.amount, status: r.status, createdAt: new Date(r.created * 1000) } });
      }
    }
  });
}

// A finished visit to Stripe's page: either a new subscription, or a card saved for later.
export async function syncSession(c: Connection, id: string, onlyUserId?: string): Promise<"subscription" | "card" | null> {
  const s = await stripeCall<StripeSession>(c.key, "GET", `/checkout/sessions/${encodeURIComponent(id)}`);
  if (s.status !== "complete" || !s.customer) return null;
  const owner = await db.billingCustomer.findUnique({ where: { accountRef_stripeCustomerId: { accountRef: c.accountRef, stripeCustomerId: s.customer } } });
  if (!owner || (onlyUserId && owner.userId !== onlyUserId)) return null;
  if (s.mode === "subscription" && s.subscription) {
    const sub = await stripeCall<StripeSubscription & { latest_invoice: string | null }>(c.key, "GET", `/subscriptions/${encodeURIComponent(s.subscription)}`);
    await syncSubscription(c, s.subscription);
    if (sub.latest_invoice) await syncInvoice(c, sub.latest_invoice);
    return "subscription";
  }
  if (s.mode === "setup" && s.setup_intent) {
    const si = await stripeCall<{ payment_method: string | null }>(c.key, "GET", `/setup_intents/${encodeURIComponent(s.setup_intent)}`);
    if (si.payment_method) await chooseCard(c, owner.userId, s.customer, si.payment_method);
    return "card";
  }
  return null;
}

// Makes one saved card the card that future payments use.
export async function chooseCard(c: Connection, userId: string, customer: string, paymentMethod: string) {
  await stripeCall(c.key, "POST", `/customers/${encodeURIComponent(customer)}`, { invoice_settings: { default_payment_method: paymentMethod } });
  const subs = await db.memberSubscription.findMany({ where: { userId, accountRef: c.accountRef, status: { in: PAID_STATUSES } } });
  for (const s of subs) await stripeCall(c.key, "POST", `/subscriptions/${s.stripeSubscriptionId}`, { default_payment_method: paymentMethod });
}
