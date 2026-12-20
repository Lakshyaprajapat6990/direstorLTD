import type { StripeSubscription } from "./stripe";

// Which plan a subscription is on is written in its metadata by this site (members cannot change it). A cheaper plan chosen during a paid
// period waits in pending*, and counts from the first period that starts at or after pendingAt.
export interface SubscriptionTerms {
  planId: string;
  planName: string;
  vatRateBp: number;
  grossMinor: number;
  pending: { planId: string; planName: string } | null;
}

const int = (v: string | undefined, fallback: number) => (v && /^\d+$/.test(v) ? Number(v) : fallback);

export function termsMetadata(now: { planId: string; planName: string; vatRateBp: number; gross: number }, pending?: { planId: string; planName: string; vatRateBp: number; at: number }) {
  return {
    planId: now.planId,
    planName: now.planName,
    vatBp: now.vatRateBp,
    gross: now.gross,
    // "" removes the key in Stripe
    pendingPlanId: pending?.planId ?? "",
    pendingPlanName: pending?.planName ?? "",
    pendingVatBp: pending?.vatRateBp ?? "",
    pendingAt: pending?.at ?? "",
  };
}

export function resolveTerms(sub: Pick<StripeSubscription, "metadata" | "current_period_start" | "items">): SubscriptionTerms {
  const m = sub.metadata ?? {};
  const price = sub.items.data[0]?.price.unit_amount ?? 0;
  if (m.pendingPlanId && sub.current_period_start >= int(m.pendingAt, Number.MAX_SAFE_INTEGER)) {
    return { planId: m.pendingPlanId, planName: m.pendingPlanName ?? "", vatRateBp: int(m.pendingVatBp, 0), grossMinor: price, pending: null };
  }
  return {
    planId: m.planId ?? "",
    planName: m.planName ?? "",
    vatRateBp: int(m.vatBp, 0),
    grossMinor: m.pendingPlanId ? int(m.gross, price) : price,
    pending: m.pendingPlanId ? { planId: m.pendingPlanId, planName: m.pendingPlanName ?? "" } : null,
  };
}
