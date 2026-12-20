import { billingMutation } from "@/lib/billing/http";
import { connectBody, emptyBody, webhookBody } from "@/lib/billing/schemas";
import { connectStripe, disconnectStripe, saveSettings } from "@/lib/billing/admin";
import { sealSecret } from "@/lib/billing/secret";

// Super Admin only. The key is checked with Stripe, stored encrypted, and never sent back to a browser or written to a log.
export async function POST(request: Request) {
  return billingMutation("admin", request, connectBody, (b, s) => connectStripe(s, b.key));
}
export async function PATCH(request: Request) {
  return billingMutation("admin", request, webhookBody, (b) => saveSettings({ webhookSecretEnc: sealSecret(b.secret), webhookEndpointId: null }));
}
export async function DELETE(request: Request) {
  return billingMutation("admin", request, emptyBody, (_, s) => disconnectStripe(s));
}
