import { db } from "@/lib/db";
import { CUSTOMER_PERMISSIONS, withImplied, type PermissionKey } from "@/lib/auth/permissions";
import { billingOpenFor, getBillingSettings, memberPermissions } from "./settings";

// A late payment (past_due) keeps access while Stripe retries the card; Stripe ends the subscription if that fails.
export const PAID_STATUSES = ["active", "trialing", "past_due"];

// What a customer account may do right now. Payments off = everything, exactly as before payments existed. Payments on = what the Super
// Admin left free, plus what the member's plan unlocks.
export async function customerPermissions(user: { id: string; email: string }): Promise<PermissionKey[]> {
  const s = await getBillingSettings();
  if (!billingOpenFor(s, user.email)) return [...CUSTOMER_PERMISSIONS];
  const keys = new Set(memberPermissions(s.freePermissions));
  if (keys.size < CUSTOMER_PERMISSIONS.length) {
    const subs = await db.memberSubscription.findMany({ where: { userId: user.id, accountRef: s.accountRef!, status: { in: PAID_STATUSES } }, select: { planId: true } });
    const plans = subs.length ? await db.billingPlan.findMany({ where: { id: { in: subs.map((x) => x.planId) } }, select: { permissions: true } }) : [];
    for (const p of plans) for (const k of memberPermissions(p.permissions)) keys.add(k);
  }
  return withImplied(keys);
}
