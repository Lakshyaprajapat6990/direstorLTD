import { billingMutation } from "@/lib/billing/http";
import { cardBody, emptyBody } from "@/lib/billing/schemas";
import { changeCard, startCardSetup } from "@/lib/billing/member";

// POST = open Stripe's page to save a card, PATCH = use or remove a saved card. Card numbers never reach this server.
export async function POST(request: Request) {
  return billingMutation("member", request, emptyBody, (_, s) => startCardSetup(s));
}
export async function PATCH(request: Request) {
  return billingMutation("member", request, cardBody, (b, s) => changeCard(s, b));
}
