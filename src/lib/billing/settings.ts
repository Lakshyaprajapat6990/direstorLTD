import type { BillingSettings } from "@prisma/client";
import { db } from "@/lib/db";
import { isMissingTable } from "@/lib/site-content/store";
import { CUSTOMER_PERMISSIONS, parsePermissions, withImplied, type PermissionKey } from "@/lib/auth/permissions";
import { openSecret } from "./secret";

export const SETTINGS_ID = "default";

// Read on every request of a signed-in member, so it is kept for a few seconds. A save clears it in this process.
const TTL_MS = 5_000;
let cache: { row: BillingSettings | null; at: number } | null = null;
export const clearBillingCache = () => {
  cache = null;
};

// null = nothing has been set up yet (or the tables are not in this database yet): the site behaves as it did without payments.
export async function getBillingSettings(fresh = false): Promise<BillingSettings | null> {
  if (!fresh && cache && Date.now() - cache.at < TTL_MS) return cache.row;
  let row: BillingSettings | null = null;
  try {
    row = await db.billingSettings.findUnique({ where: { id: SETTINGS_ID } });
  } catch (err) {
    if (!isMissingTable(err)) throw err;
  }
  cache = { row, at: Date.now() };
  return row;
}

export const testEmailsOf = (s: Pick<BillingSettings, "testEmails">): string[] => {
  try {
    const v = JSON.parse(s.testEmails);
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
};

// Are payments switched on for THIS member? With a test key only the listed test members see them: anyone else could otherwise
// unlock a plan with one of Stripe's public test card numbers.
export function billingOpenFor(s: BillingSettings | null, email: string): s is BillingSettings {
  return !!s && s.enabled && !!s.accountRef && (s.liveMode || testEmailsOf(s).includes(email.toLowerCase()));
}

// Permission keys a plan or the free account may hold: only what a customer account could ever do. Viewing companies is always in.
export function memberPermissions(json: string | null): PermissionKey[] {
  if (json === null) return [...CUSTOMER_PERMISSIONS];
  const allowed = (parsePermissions(json) ?? []).filter((k) => CUSTOMER_PERMISSIONS.includes(k));
  return withImplied(["companies.view", ...allowed]).filter((k) => CUSTOMER_PERMISSIONS.includes(k));
}

export function stripeKey(s: BillingSettings | null): string | null {
  return openSecret(s?.secretKeyEnc);
}

// What is still missing before payments can be switched on (empty = ready).
export function setupProblems(s: BillingSettings | null, activePlans: number): string[] {
  const out: string[] = [];
  if (!s?.accountRef) out.push("Connect Stripe.");
  else if (!stripeKey(s)) out.push("The saved Stripe key cannot be read any more. Paste it again.");
  if (activePlans === 0) out.push("Add at least one plan.");
  if (!s?.businessName.trim() || !s.businessAddress.trim()) out.push("Fill in the business name and address for invoices.");
  if (!s?.terms.trim()) out.push("Write the terms members agree to before they pay (cancelling and refunds).");
  if (s?.liveMode && !s.webhookSecretEnc) out.push("Stripe's payment messages (webhook) are not connected yet.");
  return out;
}
