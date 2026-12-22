import { withMethodOverride } from "@/lib/http/method-override";
import { NextResponse } from "next/server";
import { z } from "zod";
import { setFieldSwitches } from "@/lib/columns/store";
import { requireSuperAdminApi, respond } from "@/lib/columns/api";
import { tx } from "@/lib/text/t";

const schema = z.object({ updates: z.array(z.object({ key: z.string().max(100), enabled: z.boolean() })).min(1).max(200) });

// Super Admin: switch fields on or off for users. Users' saved lists are never rewritten by this.
async function handlePUT(request: Request) {
  const auth = await requireSuperAdminApi();
  if ("error" in auth) return auth.error;
  const parsed = schema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: tx("app.api.invalid-request", "Invalid request.") }, { status: 400 });
  return respond(await setFieldSwitches(auth.session.userId, parsed.data.updates));
}

// The live host blocks PUT and DELETE, so the browser sends them as POST (see lib/http/method-override.ts).
export const POST = withMethodOverride({ PUT: handlePUT });
export const PUT = handlePUT;
