import { billingMutation } from "@/lib/billing/http";
import { syncBody } from "@/lib/billing/schemas";
import { connection, syncSession } from "@/lib/billing/sync";

// Called when the member comes back from Stripe, so the plan is there at once even if Stripe's own message is still on its way.
export async function POST(request: Request) {
  return billingMutation("member", request, syncBody, async (b, s) => {
    const c = await connection();
    return { result: c ? await syncSession(c, b.sessionId, s.userId) : null };
  });
}
