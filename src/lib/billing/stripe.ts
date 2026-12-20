import { createHmac, timingSafeEqual } from "node:crypto";

// The few Stripe calls this site makes, over plain HTTPS (no extra package to install on the server). The API version is pinned, so
// the answers keep the same shape whatever version the Stripe account itself is set to.
const VERSION = "2024-06-20";

export class StripeError extends Error {
  constructor(message: string, readonly status: number, readonly code: string | null, readonly type: string | null) {
    super(message);
  }
}

type Param = string | number | boolean | null | undefined | Param[] | { [k: string]: Param };

// Stripe's form encoding: a[b][0][c]=value. undefined / null are left out; "" clears a value.
export function encodeForm(params: { [k: string]: Param }): string {
  const out = new URLSearchParams();
  const walk = (name: string, v: Param) => {
    if (v === undefined || v === null) return;
    if (Array.isArray(v)) v.forEach((x, i) => walk(`${name}[${i}]`, x));
    else if (typeof v === "object") for (const [k, x] of Object.entries(v)) walk(name ? `${name}[${k}]` : k, x);
    else out.append(name, String(v));
  };
  walk("", params);
  return out.toString();
}

// STRIPE_API_BASE points at the mock server in the integration tests; it is ignored for a live key.
const apiBase = (key: string) => (process.env.STRIPE_API_BASE && key.includes("_test_") ? process.env.STRIPE_API_BASE : "https://api.stripe.com");

export async function stripeCall<T>(key: string, method: "GET" | "POST" | "DELETE", path: string, params: { [k: string]: Param } = {}, idempotencyKey?: string): Promise<T> {
  const form = encodeForm(params);
  let res: Response;
  try {
    res = await fetch(`${apiBase(key)}/v1${path}${method === "GET" && form ? `?${form}` : ""}`, {
      method,
      headers: {
        Authorization: `Bearer ${key}`,
        "Stripe-Version": VERSION,
        ...(method === "POST" ? { "Content-Type": "application/x-www-form-urlencoded" } : {}),
        ...(idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {}),
      },
      body: method === "POST" ? form : undefined,
      signal: AbortSignal.timeout(20_000),
      cache: "no-store",
    });
  } catch {
    throw new StripeError("Stripe could not be reached. Please try again.", 502, "unreachable", null);
  }
  const json = (await res.json().catch(() => ({}))) as { error?: { message?: string; code?: string; type?: string } };
  if (!res.ok) throw new StripeError((json.error?.message ?? "Stripe refused the request.").replace(/\b(sk|rk|whsec)_\S+/g, "$1_***").slice(0, 300), res.status, json.error?.code ?? null, json.error?.type ?? null);
  return json as T;
}

// Checks the Stripe-Signature header over the exact bytes received. Older than five minutes = refused (replay).
export function verifyWebhook(body: string, header: string | null, secret: string, now = Date.now()): boolean {
  if (!header) return false;
  const parts = header.split(",").map((p) => p.trim().split("=", 2) as [string, string]);
  const t = Number(parts.find(([k]) => k === "t")?.[1]);
  if (!Number.isFinite(t) || Math.abs(now / 1000 - t) > 300) return false;
  const expected = Buffer.from(createHmac("sha256", secret).update(`${t}.${body}`).digest("hex"));
  return parts.some(([k, v]) => {
    if (k !== "v1" || !v) return false;
    const got = Buffer.from(v);
    return got.length === expected.length && timingSafeEqual(got, expected);
  });
}

export interface StripeSubscription {
  id: string;
  customer: string;
  status: string;
  current_period_start: number;
  current_period_end: number;
  cancel_at_period_end: boolean;
  metadata: Record<string, string>;
  items: { data: { id: string; price: { unit_amount: number; recurring: { interval: string } | null } }[] };
}
export interface StripeInvoice {
  id: string;
  customer: string;
  subscription: string | null;
  status: string;
  total: number;
  currency: string;
  created: number;
  payment_intent: string | null;
  status_transitions: { paid_at: number | null };
  lines: { data: { description: string | null; amount: number }[] };
}
export interface StripeSession {
  id: string;
  mode: string;
  status: string;
  url: string | null;
  customer: string | null;
  subscription: string | null;
  setup_intent: string | null;
}
export interface StripeRefund {
  id: string;
  amount: number;
  status: string;
  created: number;
}
export interface StripeCard {
  id: string;
  customer: string | null;
  card?: { brand: string; last4: string; exp_month: number; exp_year: number };
}
export interface StripeList<T> {
  data: T[];
}
