import { withMethodOverride } from "@/lib/http/method-override";
import { db } from "@/lib/db";
import { logActivity } from "@/lib/activity";
import { billingMutation } from "@/lib/billing/http";
import { emptyBody, planBody } from "@/lib/billing/schemas";
import { permissionsJson, removePlan } from "@/lib/billing/admin";

type Params = { params: Promise<{ id: string }> };

// Super Admin only. A new price counts for new purchases; members already on the plan keep the price they agreed to.
async function handlePUT(request: Request, { params }: Params) {
  const { id } = await params;
  return billingMutation("admin", request, planBody, async (b, s) => {
    const plan = await db.billingPlan.update({ where: { id }, data: { ...b, permissions: permissionsJson(b.permissions) } });
    await logActivity(s, "billing_plan_saved", { meta: { plan: plan.name, priceMinor: plan.priceMinor } });
  });
}
async function handleDELETE(request: Request, { params }: Params) {
  const { id } = await params;
  return billingMutation("admin", request, emptyBody, (_, s) => removePlan(s, id));
}

// The live host blocks PUT and DELETE, so the browser sends them as POST (see lib/http/method-override.ts).
export const POST = withMethodOverride({ PUT: handlePUT, DELETE: handleDELETE });
export const PUT = handlePUT;
export const DELETE = handleDELETE;
