import { db } from "@/lib/db";
import { logActivity } from "@/lib/activity";
import { billingMutation } from "@/lib/billing/http";
import { detailsBody } from "@/lib/billing/schemas";

// The signed-in member's own billing details. Used on invoices from now on; invoices already made do not change.
export async function PUT(request: Request) {
  return billingMutation("member", request, detailsBody, async (b, s) => {
    await db.billingDetails.upsert({ where: { userId: s.userId }, create: { ...b, userId: s.userId }, update: b });
    await logActivity(s, "billing_details_saved");
  });
}
