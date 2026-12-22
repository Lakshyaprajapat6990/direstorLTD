import { withMethodOverride } from "@/lib/http/method-override";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/auth/session";
import { denyUnless } from "@/lib/auth/require";
import { CRM_ACTIONS } from "@/lib/data/company-activity";
import { tx } from "@/lib/text/t";

// Removes ONE of the signed-in user's own activity entries for this company. Only the log row is deleted.
async function handleDELETE(_request: Request, { params }: { params: Promise<{ id: string; entryId: string }> }) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: tx("app.api.unauthorized", "Unauthorized") }, { status: 401 });
  const denied = denyUnless(session, "crm.notes");
  if (denied) return denied;

  const { id, entryId } = await params;
  const { count } = await db.activityLog.deleteMany({ where: { id: entryId, userId: session.userId, companyId: id, action: { in: [...CRM_ACTIONS] } } });
  if (count === 0) return NextResponse.json({ error: tx("app.api.not-found", "Not found") }, { status: 404 });
  return NextResponse.json({ ok: true, deleted: count });
}

// The live host blocks PUT and DELETE, so the browser sends them as POST (see lib/http/method-override.ts).
export const POST = withMethodOverride({ DELETE: handleDELETE });
export const DELETE = handleDELETE;
