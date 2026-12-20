import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import type { z } from "zod";
import { db } from "@/lib/db";
import { getSession, type SessionPayload } from "@/lib/auth/session";
import { readMutationJson } from "@/lib/site-content/request";
import { isMissingTable } from "@/lib/site-content/store";
import { makeLogger } from "@/lib/log";
import { tx } from "@/lib/text/t";
import { StripeError } from "./stripe";

const log = makeLogger("billing");

// A problem the person can act on; its text is shown to them.
export class BillingError extends Error {
  constructor(message: string, readonly status = 400) {
    super(message);
  }
}

const WINDOW_MS = 15 * 60_000;
const MAX_MEMBER_CHANGES = 40;

// Every billing change goes through here: who is asking (from the session, never the request), same-origin JSON, the shape of the body,
// then the work. "admin" = Super Admin only; "member" = the signed-in customer, acting on their own account only.
export async function billingMutation<S extends z.ZodTypeAny>(who: "admin" | "member", request: Request, schema: S, work: (body: z.infer<S>, session: SessionPayload) => Promise<unknown>): Promise<NextResponse> {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (session.role !== (who === "admin" ? "SUPER_ADMIN" : "CUSTOMER")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const raw = await readMutationJson(request);
  if (!raw.ok) return raw.response;
  const parsed = schema.safeParse(raw.json);
  if (!parsed.success) {
    const i = parsed.error.issues[0];
    return NextResponse.json({ error: i?.message ?? "Check the form and try again.", field: i?.path.join(".") }, { status: 400 });
  }
  try {
    if (who === "member") {
      const key = `billing:${session.userId}`;
      await db.loginAttempt.create({ data: { key } });
      if ((await db.loginAttempt.count({ where: { key, createdAt: { gt: new Date(Date.now() - WINDOW_MS) } } })) > MAX_MEMBER_CHANGES) throw new BillingError(tx("app.billing.too-many", "Too many tries. Please wait a few minutes."), 429);
    }
    return NextResponse.json({ ok: true, ...((await work(parsed.data, session)) as object | undefined) }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    return billingFailure(err, who);
  }
}

export function billingFailure(err: unknown, who: "admin" | "member"): NextResponse {
  if (err instanceof BillingError) return NextResponse.json({ error: err.message }, { status: err.status });
  if (err instanceof StripeError) {
    log.error("stripe.refused", { status: err.status, code: err.code });
    // Members only see card problems in Stripe's words; the rest is about our setup.
    const text = who === "admin" || err.type === "card_error" ? err.message : tx("app.billing.stripe-problem", "The payment service did not accept this. Nothing was changed. Please try again later.");
    return NextResponse.json({ error: text }, { status: 502 });
  }
  if (isMissingTable(err)) return NextResponse.json({ error: "Payments are not set up in this database yet." }, { status: 503 });
  if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2025") return NextResponse.json({ error: "Not found." }, { status: 404 });
  log.error("request.failed", { err: err instanceof Error ? err.message.slice(0, 300) : String(err) });
  return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
}
