import { withMethodOverride } from "@/lib/http/method-override";
import { NextResponse } from "next/server";
import { z } from "zod";
import { keepMyColumns, resetPreference, savePreference } from "@/lib/columns/store";
import { requireUserApi, respond } from "@/lib/columns/api";
import { tx } from "@/lib/text/t";

const putSchema = z.object({ columns: z.array(z.string()).max(100), baseLayoutId: z.string().max(100).nullish() });

// Save the signed-in user's own default columns.
async function handlePUT(request: Request) {
  const auth = await requireUserApi();
  if ("error" in auth) return auth.error;
  const parsed = putSchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: tx("app.api.invalid-request", "Invalid request.") }, { status: 400 });
  return respond(await savePreference(auth.session.userId, parsed.data.columns, parsed.data.baseLayoutId ?? null));
}

// Reset: remove the user's own list, so they follow the recommended layout again.
async function handleDELETE() {
  const auth = await requireUserApi();
  if ("error" in auth) return auth.error;
  await resetPreference(auth.session.userId);
  return NextResponse.json({ ok: true });
}

// "Keep mine": dismiss the "recommended layout changed" notice without changing the user's columns.
export async function PATCH() {
  const auth = await requireUserApi();
  if ("error" in auth) return auth.error;
  await keepMyColumns(auth.session.userId);
  return NextResponse.json({ ok: true });
}

// The live host blocks PUT and DELETE, so the browser sends them as POST (see lib/http/method-override.ts).
export const POST = withMethodOverride({ PUT: handlePUT, DELETE: handleDELETE });
export const PUT = handlePUT;
export const DELETE = handleDELETE;
