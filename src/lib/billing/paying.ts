import { db } from "@/lib/db";
import { isMissingTable } from "@/lib/site-content/store";

// Is a real card still going to be charged for this account? (A plan already set to end is not charged again.)
export async function hasPayingPlan(userId: string): Promise<boolean> {
  try {
    return (await db.memberSubscription.count({ where: { userId, accountRef: { endsWith: ":live" }, status: { in: ["active", "trialing", "past_due", "unpaid", "paused"] }, cancelAtPeriodEnd: false } })) > 0;
  } catch (err) {
    if (isMissingTable(err)) return false;
    throw err;
  }
}
