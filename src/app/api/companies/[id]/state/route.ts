import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/auth/session";
import { denyUnless } from "@/lib/auth/require";
import { logActivity } from "@/lib/activity";
import { resolveStatePatch, statePatchSchema } from "@/lib/data/company-state";
import { queueTrackedCompanies } from "@/lib/companies-house/officerTriggers";
import { tx } from "@/lib/text/t";

// Follow/Trash exclusivity lives in resolveStatePatch; Saved and Red Flag are independent.
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: tx("app.api.unauthorized", "Unauthorized") }, { status: 401 });
  const denied = denyUnless(session, "crm.manage");
  if (denied) return denied;

  const { id } = await params;
  const parsed = statePatchSchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: tx("app.api.invalid-request-2", "Invalid request") }, { status: 400 });

  const company = await db.company.findUnique({ where: { id }, select: { id: true, name: true } });
  if (!company) return NextResponse.json({ error: tx("app.api.company-not-found-2", "Company not found") }, { status: 404 });

  const next = resolveStatePatch(parsed.data);

  const state = await db.userCompanyState.upsert({
    where: { userId_companyId: { userId: session.userId, companyId: id } },
    create: { userId: session.userId, companyId: id, ...next },
    update: next,
  });

  // Following / saving / red-flagging a company queues its officer data (best effort, budgeted; never fails this request).
  await queueTrackedCompanies(session, [id], next);

  await logActivity(
    session,
    parsed.data.followed !== undefined ? "company_follow_toggle" : parsed.data.trashed !== undefined ? "company_trash_toggle" : "company_state_change",
    { meta: { companyName: company.name, ...parsed.data }, companyId: id }
  );

  return NextResponse.json({ state });
}
