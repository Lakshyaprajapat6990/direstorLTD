import { billingMutation } from "@/lib/billing/http";
import { checkoutBody } from "@/lib/billing/schemas";
import { startCheckout } from "@/lib/billing/member";

export async function POST(request: Request) {
  return billingMutation("member", request, checkoutBody, (b, s) => startCheckout(s, b.planId, b.acceptTerms));
}
