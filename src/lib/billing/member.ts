import type { BillingPlan } from "@prisma/client";
import { db } from "@/lib/db";
import type { SessionPayload } from "@/lib/auth/session";
import { appBaseUrl } from "@/lib/mail";
import { logActivity } from "@/lib/activity";
import { tx } from "@/lib/text/t";
import { BillingError } from "./http";
import { addVat, CURRENCY, planChange } from "./money";
import { billingOpenFor } from "./settings";
import { stripeCall, type StripeCard, type StripeList, type StripeSession, type StripeSubscription } from "./stripe";
import { connection, locked, syncInvoice, syncSubscription, chooseCard, type Connection } from "./sync";
import { termsMetadata } from "./terms";

const enc = encodeURIComponent;
// "unpaid" and "paused" give no access but still exist in Stripe, so a second subscription must not be started beside them.
export const LIVE_STATUSES = ["active", "trialing", "past_due", "unpaid", "paused"];

function publicBase(): string {
  const base = appBaseUrl();
  if (!base) throw new BillingError("The website address (APP_URL) is not set on this server.", 503);
  return base;
}

// Managing what they already have (cancel, cards) keeps working when the Super Admin has closed new purchases.
async function anyConnection(): Promise<Connection> {
  const c = await connection();
  if (!c) throw new BillingError(tx("app.billing.closed", "Online payment is not available right now."), 403);
  return c;
}
async function openConnection(session: SessionPayload): Promise<Connection> {
  const c = await anyConnection();
  if (!billingOpenFor(c.settings, session.email)) throw new BillingError(tx("app.billing.closed", "Online payment is not available right now."), 403);
  return c;
}

export const currentSubscription = (userId: string, accountRef: string) => db.memberSubscription.findFirst({ where: { userId, accountRef, status: { in: LIVE_STATUSES } }, orderBy: { createdAt: "desc" } });

async function stripeCustomer(c: Connection, session: SessionPayload): Promise<string> {
  return locked(`cust:${c.accountRef}:${session.userId}`, async (t) => {
    const known = await t.billingCustomer.findUnique({ where: { userId_accountRef: { userId: session.userId, accountRef: c.accountRef } } });
    const d = await t.billingDetails.findUnique({ where: { userId: session.userId } });
    const body = {
      name: d?.company || d?.name || session.name,
      email: d?.email ?? session.email,
      ...(d ? { address: { line1: d.address1, line2: d.address2, city: d.town, state: d.county, postal_code: d.postcode, country: d.country } } : {}),
      metadata: { userId: session.userId },
    };
    if (known) {
      await stripeCall(c.key, "POST", `/customers/${enc(known.stripeCustomerId)}`, body);
      return known.stripeCustomerId;
    }
    const made = await stripeCall<{ id: string }>(c.key, "POST", "/customers", body);
    await t.billingCustomer.create({ data: { userId: session.userId, accountRef: c.accountRef, stripeCustomerId: made.id } });
    return made.id;
  });
}

async function planToBuy(c: Connection, planId: string | undefined, accepted: boolean | undefined): Promise<BillingPlan> {
  const plan = planId ? await db.billingPlan.findUnique({ where: { id: planId } }) : null;
  if (!plan?.active) throw new BillingError(tx("app.billing.plan-gone", "That plan is no longer available. Reload the page."), 404);
  if (c.settings.terms.trim() && !accepted) throw new BillingError(tx("app.billing.accept-terms", "Please agree to the terms first."));
  return plan;
}

// Starts a purchase. The price is read from our own plan here; the browser only says which plan.
export async function startCheckout(session: SessionPayload, planId: string, accepted: boolean) {
  const c = await openConnection(session);
  const plan = await planToBuy(c, planId, accepted);
  const base = publicBase();
  const already = () => new BillingError(tx("app.billing.already", "You already have a plan. Change it instead of buying a second one."), 409);
  if (!(await db.billingDetails.findUnique({ where: { userId: session.userId } }))) throw new BillingError(tx("app.billing.details-first", "Save your billing details first."));
  if (await currentSubscription(session.userId, c.accountRef)) throw already();
  const customer = await stripeCustomer(c, session);
  // A payment page left open in another tab must not turn into a second subscription...
  const open = await stripeCall<StripeList<StripeSession>>(c.key, "GET", "/checkout/sessions", { customer, status: "open", limit: 20 });
  for (const s of open.data) await stripeCall(c.key, "POST", `/checkout/sessions/${enc(s.id)}/expire`);
  // ...and neither must one that was paid a moment ago and has not reached us yet.
  const subs = await stripeCall<StripeList<StripeSubscription>>(c.key, "GET", "/subscriptions", { customer, limit: 20 });
  for (const s of subs.data) if (LIVE_STATUSES.includes(s.status) && (await syncSubscription(c, s.id))) throw already();

  const vatRateBp = c.settings.vatRateBp;
  const gross = addVat(plan.priceMinor, vatRateBp).total;
  const page = await stripeCall<StripeSession>(c.key, "POST", "/checkout/sessions", {
    mode: "subscription",
    customer,
    client_reference_id: session.userId,
    payment_method_types: ["card"], // includes Apple Pay and Google Pay
    line_items: [{ quantity: 1, price_data: { currency: CURRENCY, unit_amount: gross, recurring: { interval: plan.interval }, product_data: { name: plan.name } } }],
    subscription_data: { metadata: termsMetadata({ planId: plan.id, planName: plan.name, vatRateBp, gross }) },
    success_url: `${base}/settings/billing?paid={CHECKOUT_SESSION_ID}`,
    cancel_url: `${base}/settings/billing`,
    expires_at: Math.floor(Date.now() / 1000) + 35 * 60,
  });
  await logActivity(session, "billing_checkout_started", { meta: { plan: plan.name, gross, termsAccepted: accepted } });
  return { url: page.url };
}

export async function startCardSetup(session: SessionPayload) {
  const c = await anyConnection();
  const base = publicBase();
  // A member without a plan needs payments to be open for them; one with a plan must always be able to replace a failing card.
  if (!(await currentSubscription(session.userId, c.accountRef))) await openConnection(session);
  const customer = await stripeCustomer(c, session);
  const page = await stripeCall<StripeSession>(c.key, "POST", "/checkout/sessions", { mode: "setup", customer, payment_method_types: ["card"], success_url: `${base}/settings/billing?card={CHECKOUT_SESSION_ID}`, cancel_url: `${base}/settings/billing` });
  return { url: page.url };
}

export async function changeSubscription(session: SessionPayload, body: { action: "change" | "cancel" | "resume" | "keep"; planId?: string; acceptTerms?: boolean }) {
  const c = body.action === "change" ? await openConnection(session) : await anyConnection();
  const sub = await currentSubscription(session.userId, c.accountRef);
  if (!sub) throw new BillingError(tx("app.billing.no-plan", "You have no plan to change."), 404);
  const path = `/subscriptions/${enc(sub.stripeSubscriptionId)}`;
  const done = async (action: string, meta: Record<string, unknown> = {}) => {
    await syncSubscription(c, sub.stripeSubscriptionId);
    await logActivity(session, action, { meta: { plan: sub.planName, ...meta } });
  };

  if (body.action === "cancel" || body.action === "resume") {
    await stripeCall(c.key, "POST", path, { cancel_at_period_end: body.action === "cancel" });
    return done(body.action === "cancel" ? "billing_cancelled" : "billing_resumed");
  }

  const live = await stripeCall<StripeSubscription>(c.key, "GET", path);
  const itemId = live.items.data[0].id;
  const price = async (name: string, gross: number, interval: string) => (await stripeCall<{ id: string }>(c.key, "POST", "/prices", { currency: CURRENCY, unit_amount: gross, recurring: { interval }, product_data: { name } })).id;
  const now = { planId: sub.planId, planName: sub.planName, vatRateBp: sub.vatRateBp, gross: sub.grossMinor };

  if (body.action === "keep") {
    if (!sub.pendingPlanId) return;
    await stripeCall(c.key, "POST", path, { items: [{ id: itemId, price: await price(sub.planName, sub.grossMinor, sub.interval) }], proration_behavior: "none", metadata: termsMetadata(now) });
    return done("billing_plan_kept");
  }

  const plan = await planToBuy(c, body.planId, body.acceptTerms);
  if (sub.status !== "active") throw new BillingError(tx("app.billing.pay-first", "Your last payment did not go through. Please fix your card first."), 409);
  if (sub.pendingPlanId) throw new BillingError(tx("app.billing.pending-first", "A plan change is already waiting. Keep your current plan first, then choose again."), 409);
  if (plan.id === sub.planId) throw new BillingError(tx("app.billing.same-plan", "You are already on this plan."));
  const vatRateBp = c.settings.vatRateBp;
  const gross = addVat(plan.priceMinor, vatRateBp).total;
  const how = planChange({ interval: sub.interval, gross: sub.grossMinor }, { interval: plan.interval, gross });
  if (how === "refused") throw new BillingError(tx("app.billing.yearly-first", "Your yearly plan is already paid. Cancel it, and choose the new plan when the year ends."), 409);
  const items = [{ id: itemId, price: await price(plan.name, gross, plan.interval) }];

  // The date of the next payment would move if a cancelled plan were changed silently, so "cancel" is undone first, as its own step.
  if (sub.cancelAtPeriodEnd) await stripeCall(c.key, "POST", path, { cancel_at_period_end: false });
  if (how === "renewal") {
    await stripeCall(c.key, "POST", path, { items, proration_behavior: "none", metadata: termsMetadata(now, { planId: plan.id, planName: plan.name, vatRateBp, at: live.current_period_end }) });
    return done("billing_plan_changed", { to: plan.name });
  }
  // The difference is charged at once; if the card is refused Stripe changes nothing.
  const updated = await stripeCall<StripeSubscription & { latest_invoice: string | null }>(c.key, "POST", path, {
    items,
    proration_behavior: "always_invoice",
    payment_behavior: "error_if_incomplete",
    metadata: termsMetadata({ planId: plan.id, planName: plan.name, vatRateBp, gross }),
  });
  await done("billing_plan_changed", { to: plan.name });
  if (updated.latest_invoice) await syncInvoice(c, updated.latest_invoice);
}

export interface SavedCard {
  id: string;
  brand: string;
  last4: string;
  expires: string;
  isDefault: boolean;
}
export async function listCards(userId: string): Promise<SavedCard[]> {
  const c = await connection();
  const owner = c && (await db.billingCustomer.findUnique({ where: { userId_accountRef: { userId, accountRef: c.accountRef } } }));
  if (!c || !owner) return [];
  const sub = await currentSubscription(userId, c.accountRef);
  const [cards, customer, live] = await Promise.all([
    stripeCall<StripeList<StripeCard>>(c.key, "GET", `/customers/${enc(owner.stripeCustomerId)}/payment_methods`, { type: "card", limit: 20 }),
    stripeCall<{ invoice_settings?: { default_payment_method: string | null } }>(c.key, "GET", `/customers/${enc(owner.stripeCustomerId)}`),
    sub ? stripeCall<{ default_payment_method: string | null }>(c.key, "GET", `/subscriptions/${enc(sub.stripeSubscriptionId)}`) : null,
  ]);
  const chosen = live?.default_payment_method ?? customer.invoice_settings?.default_payment_method ?? null;
  return cards.data.flatMap((p) => (p.card ? [{ id: p.id, brand: p.card.brand, last4: p.card.last4, expires: `${String(p.card.exp_month).padStart(2, "0")}/${String(p.card.exp_year).slice(-2)}`, isDefault: p.id === chosen }] : []));
}

export async function changeCard(session: SessionPayload, body: { action: "default" | "remove"; cardId: string }) {
  const c = await anyConnection();
  const owner = await db.billingCustomer.findUnique({ where: { userId_accountRef: { userId: session.userId, accountRef: c.accountRef } } });
  // Only a card in this member's own list can be touched, whatever id the request names.
  const card = owner && (await listCards(session.userId)).find((x) => x.id === body.cardId);
  if (!owner || !card) throw new BillingError(tx("app.billing.card-gone", "That card is not on your account."), 404);
  if (body.action === "default") return chooseCard(c, session.userId, owner.stripeCustomerId, card.id);
  const sub = await currentSubscription(session.userId, c.accountRef);
  if (card.isDefault && sub && !sub.cancelAtPeriodEnd) throw new BillingError(tx("app.billing.card-in-use", "This card pays for your plan. Add another card, or cancel the plan, before you remove it."), 409);
  await stripeCall(c.key, "POST", `/payment_methods/${enc(card.id)}/detach`);
}
