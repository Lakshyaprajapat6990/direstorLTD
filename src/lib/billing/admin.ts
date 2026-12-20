import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import type { SessionPayload } from "@/lib/auth/session";
import { appBaseUrl } from "@/lib/mail";
import { logActivity } from "@/lib/activity";
import { withImplied, type PermissionKey } from "@/lib/auth/permissions";
import { BillingError } from "./http";
import { sealSecret } from "./secret";
import { clearBillingCache, getBillingSettings, SETTINGS_ID, setupProblems } from "./settings";
import { stripeCall, type StripeList } from "./stripe";
import { connection, syncRefunds, syncSubscription } from "./sync";
import { LIVE_STATUSES } from "./member";

const EVENTS = ["checkout.session.completed", "customer.subscription.created", "customer.subscription.updated", "customer.subscription.deleted", "invoice.paid", "charge.refunded", "charge.refund.updated"];
const WEBHOOK_PATH = "/api/stripe/webhook";

export async function saveSettings(data: Omit<Prisma.BillingSettingsUncheckedCreateInput, "id">) {
  await db.billingSettings.upsert({ where: { id: SETTINGS_ID }, create: { ...data, id: SETTINGS_ID }, update: data });
  clearBillingCache();
}

// Members paying through the connected LIVE account would be forgotten if another account replaced it.
async function refuseWhileMembersPay() {
  const s = await getBillingSettings(true);
  if (!s?.liveMode || !s.accountRef) return;
  const n = await db.memberSubscription.count({ where: { accountRef: s.accountRef, status: { in: LIVE_STATUSES } } });
  if (n) throw new BillingError(`${n} member${n > 1 ? "s are" : " is"} paying through the connected Stripe account. Cancel those plans first, or paste a key of the same account.`, 409);
}

export async function connectStripe(session: SessionPayload, key: string) {
  if (/^pk_/.test(key)) throw new BillingError("That is the publishable key (pk_). Please paste the SECRET key: it starts with sk_.");
  const m = key.match(/^(?:sk|rk)_(test|live)_[A-Za-z0-9]{10,250}$/);
  if (!m) throw new BillingError("That does not look like a Stripe secret key. It starts with sk_test_ or sk_live_.");
  const liveMode = m[1] === "live";
  const account = await stripeCall<{ id: string; email?: string | null; business_profile?: { name?: string | null } | null; settings?: { dashboard?: { display_name?: string | null } } }>(key, "GET", "/account");
  const accountRef = `${account.id}:${m[1]}`;
  const before = await getBillingSettings(true);
  const same = before?.accountRef === accountRef;
  if (!same) await refuseWhileMembersPay();

  // Stripe tells us about payments, renewals and refunds through a webhook. It needs a public https address, so not on a local computer.
  const base = appBaseUrl();
  let webhook: { id: string; secret: string } | null = null;
  let warning: string | null = null;
  if (base?.startsWith("https://")) {
    try {
      const url = base + WEBHOOK_PATH;
      const old = await stripeCall<StripeList<{ id: string; url: string }>>(key, "GET", "/webhook_endpoints", { limit: 100 });
      webhook = await stripeCall<{ id: string; secret: string }>(key, "POST", "/webhook_endpoints", { url, enabled_events: EVENTS, description: "DIRECTOR.LTD memberships" });
      for (const e of old.data) if (e.url === url) await stripeCall(key, "DELETE", `/webhook_endpoints/${encodeURIComponent(e.id)}`);
    } catch {
      if (!webhook) warning = "Connected, but Stripe did not let us set up its payment messages (webhook). Add it by hand below.";
    }
  } else warning = "Connected. This is a local address, so Stripe cannot send messages here: a purchase shows up when the member returns from the payment page, but renewals do not.";

  await saveSettings({
    accountRef,
    accountName: account.settings?.dashboard?.display_name || account.business_profile?.name || account.email || account.id,
    liveMode,
    secretKeyEnc: sealSecret(key),
    keyLast4: key.slice(-4),
    ...(webhook ? { webhookSecretEnc: sealSecret(webhook.secret), webhookEndpointId: webhook.id } : same ? {} : { webhookSecretEnc: null, webhookEndpointId: null }),
    ...(same ? {} : { enabled: false }), // a different account starts switched off
  });
  await logActivity(session, "billing_stripe_connected", { meta: { live: liveMode } });
  return { warning };
}

export async function disconnectStripe(session: SessionPayload) {
  await refuseWhileMembersPay();
  const c = await connection();
  if (c?.settings.webhookEndpointId) await stripeCall(c.key, "DELETE", `/webhook_endpoints/${encodeURIComponent(c.settings.webhookEndpointId)}`).catch(() => undefined);
  await saveSettings({ enabled: false, accountRef: null, accountName: null, liveMode: false, secretKeyEnc: null, keyLast4: null, webhookSecretEnc: null, webhookEndpointId: null });
  await logActivity(session, "billing_stripe_disconnected");
}

export async function setEnabled(session: SessionPayload, enabled: boolean) {
  if (enabled) {
    const problems = setupProblems(await getBillingSettings(true), await db.billingPlan.count({ where: { active: true } }));
    if (problems.length) throw new BillingError(problems.join(" "), 409);
  }
  await saveSettings({ enabled });
  await logActivity(session, enabled ? "billing_switched_on" : "billing_switched_off");
}

export const permissionsJson = (keys: string[]) => JSON.stringify(withImplied(keys as PermissionKey[]));

export async function removePlan(session: SessionPayload, id: string) {
  const used = await db.memberSubscription.count({ where: { OR: [{ planId: id }, { pendingPlanId: id }], status: { in: LIVE_STATUSES } } });
  if (used) throw new BillingError("Members are on this plan. Switch it off instead: nobody new can buy it, and they keep what they pay for.", 409);
  const plan = await db.billingPlan.delete({ where: { id } });
  await logActivity(session, "billing_plan_deleted", { meta: { plan: plan.name } });
}

export async function refundInvoice(session: SessionPayload, id: string, amountMinor: number) {
  const inv = await db.invoice.findUniqueOrThrow({ where: { id }, include: { refunds: true } });
  const c = await connection();
  if (!c || c.accountRef !== inv.accountRef) throw new BillingError("This invoice was paid through another Stripe account. Refund it there.", 409);
  if (!inv.paymentIntentId) throw new BillingError("This invoice has no card payment to refund.", 409);
  const already = inv.refunds.filter((r) => !["failed", "canceled"].includes(r.status)).reduce((a, r) => a + r.amountMinor, 0);
  if (amountMinor > inv.totalMinor - already) throw new BillingError("That is more than what is left to refund.");
  // The key makes a double click (or a retry after a lost answer) one refund, not two.
  await stripeCall(c.key, "POST", "/refunds", { payment_intent: inv.paymentIntentId, amount: amountMinor, reason: "requested_by_customer" }, `refund-${inv.id}-${inv.refunds.length}-${amountMinor}`);
  await syncRefunds(c, inv.paymentIntentId);
  await logActivity(session, "billing_refunded", { meta: { invoice: inv.number, amountMinor } });
}

export async function adminCancel(session: SessionPayload, id: string, when: "period_end" | "now") {
  const sub = await db.memberSubscription.findUniqueOrThrow({ where: { id } });
  const c = await connection();
  if (!c || c.accountRef !== sub.accountRef) throw new BillingError("This plan belongs to another Stripe account. Cancel it there.", 409);
  const path = `/subscriptions/${encodeURIComponent(sub.stripeSubscriptionId)}`;
  if (when === "now") await stripeCall(c.key, "DELETE", path);
  else await stripeCall(c.key, "POST", path, { cancel_at_period_end: true });
  await syncSubscription(c, sub.stripeSubscriptionId);
  await logActivity(session, "billing_cancelled", { meta: { plan: sub.planName, targetId: sub.userId, when } });
}
