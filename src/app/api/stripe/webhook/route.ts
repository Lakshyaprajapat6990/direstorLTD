import { NextResponse } from "next/server";
import { makeLogger } from "@/lib/log";
import { readBoundedBytes } from "@/lib/site-content/request";
import { openSecret } from "@/lib/billing/secret";
import { verifyWebhook } from "@/lib/billing/stripe";
import { connection, syncInvoice, syncRefunds, syncSession, syncSubscription } from "@/lib/billing/sync";

const log = makeLogger("billing");

// Stripe's messages. No session: the signature proves who sent it. The message is only a hint about WHAT changed; the facts are then read
// from Stripe itself. Anything but a 2xx makes Stripe try again later.
export async function POST(request: Request) {
  const body = await readBoundedBytes(request, 1024 * 1024);
  if (!body.ok) return body.response;
  const text = body.bytes.toString("utf8");
  try {
    const c = await connection();
    const secret = openSecret(c?.settings.webhookSecretEnc);
    if (!c || !secret || !verifyWebhook(text, request.headers.get("stripe-signature"), secret)) return NextResponse.json({ error: "Not accepted" }, { status: 400 });
    const event = JSON.parse(text) as { type: string; livemode: boolean; data: { object: { id: string; payment_intent?: string | null } } };
    const o = event.data.object;
    if (event.livemode === c.settings.liveMode) {
      if (event.type === "checkout.session.completed") await syncSession(c, o.id);
      else if (event.type.startsWith("customer.subscription.")) await syncSubscription(c, o.id);
      else if (event.type === "invoice.paid") await syncInvoice(c, o.id);
      else if (event.type.startsWith("charge.refund") && o.payment_intent) await syncRefunds(c, o.payment_intent);
    }
    return NextResponse.json({ received: true });
  } catch (err) {
    log.error("webhook.failed", { err: err instanceof Error ? err.message.slice(0, 300) : String(err) });
    return NextResponse.json({ error: "Try again" }, { status: 500 });
  }
}
