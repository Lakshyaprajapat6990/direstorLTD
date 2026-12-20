import { db } from "@/lib/db";
import { logActivity } from "@/lib/activity";
import { billingMutation } from "@/lib/billing/http";
import { planBody } from "@/lib/billing/schemas";
import { permissionsJson } from "@/lib/billing/admin";

// Super Admin only.
export async function POST(request: Request) {
  return billingMutation("admin", request, planBody, async (b, s) => {
    const plan = await db.billingPlan.create({ data: { ...b, permissions: permissionsJson(b.permissions) } });
    await logActivity(s, "billing_plan_saved", { meta: { plan: plan.name, priceMinor: plan.priceMinor } });
  });
}
