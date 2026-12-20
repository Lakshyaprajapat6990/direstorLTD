import { billingMutation } from "@/lib/billing/http";
import { changeBody } from "@/lib/billing/schemas";
import { changeSubscription } from "@/lib/billing/member";

export async function POST(request: Request) {
  return billingMutation("member", request, changeBody, (b, s) => changeSubscription(s, b));
}
