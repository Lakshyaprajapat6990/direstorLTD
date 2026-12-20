import { db } from "@/lib/db";
import { isMissingTable } from "@/lib/site-content/store";
import { billingOpenFor, getBillingSettings } from "./settings";

// The Billing page exists for a member when they can buy something, or have ever paid (so invoices never disappear).
export async function hasBillingPage(user: { userId: string; email: string }): Promise<boolean> {
  if (billingOpenFor(await getBillingSettings(), user.email)) return true;
  try {
    const [invoice, sub] = await Promise.all([db.invoice.findFirst({ where: { userId: user.userId }, select: { id: true } }), db.memberSubscription.findFirst({ where: { userId: user.userId }, select: { id: true } })]);
    return !!invoice || !!sub;
  } catch (err) {
    if (isMissingTable(err)) return false;
    throw err;
  }
}
