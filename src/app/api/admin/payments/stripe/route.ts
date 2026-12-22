import { withMethodOverride } from "@/lib/http/method-override";
import { billingMutation } from "@/lib/billing/http";
import { connectBody, emptyBody, webhookBody } from "@/lib/billing/schemas";
import { connectStripe, disconnectStripe, saveSettings } from "@/lib/billing/admin";
import { sealSecret } from "@/lib/billing/secret";

// Super Admin only. The key is checked with Stripe, stored encrypted, and never sent back to a browser or written to a log.
async function handlePOST(request: Request) {
  return billingMutation("admin", request, connectBody, (b, s) => connectStripe(s, b.key));
}
export async function PATCH(request: Request) {
  return billingMutation("admin", request, webhookBody, (b) => saveSettings({ webhookSecretEnc: sealSecret(b.secret), webhookEndpointId: null }));
}
async function handleDELETE(request: Request) {
  return billingMutation("admin", request, emptyBody, (_, s) => disconnectStripe(s));
}

// The live host blocks PUT and DELETE, so the browser sends them as POST (see lib/http/method-override.ts).
export const POST = withMethodOverride({ POST: handlePOST, DELETE: handleDELETE });
export const DELETE = handleDELETE;
