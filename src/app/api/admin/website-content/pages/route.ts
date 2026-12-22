import { METHOD_OVERRIDE_HEADER } from "@/lib/http/method-override";
import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { logActivity } from "@/lib/activity";
import { requireSuperAdminForCms } from "@/lib/site-content/guard";
import { readMutationJson } from "@/lib/site-content/request";
import { getPagesState, savePages } from "@/lib/site-content/pages-store";
import { PUBLIC_CMS_PATHS } from "@/lib/site-content/pages-routes";

// Super Admin only. The other pages' text and its version (used by the home page editor's locked-text panel).
export async function GET() {
  const auth = await requireSuperAdminForCms();
  if ("error" in auth) return auth.error;
  const s = await getPagesState();
  return NextResponse.json({ content: s.content, version: s.version }, { headers: { "Cache-Control": "no-store" } });
}

const body = z.object({ content: z.unknown(), expectedVersion: z.number().int().min(0).max(1_000_000_000) }).strict();

// Super Admin only. Saves and publishes the text of the other pages (header, footer, Corporate structure, About, Contact, policies).
export async function PUT(request: Request) {
  const auth = await requireSuperAdminForCms();
  if ("error" in auth) return auth.error;
  const raw = await readMutationJson(request);
  if (!raw.ok) return raw.response;
  const parsed = body.safeParse(raw.json);
  if (!parsed.success) return NextResponse.json({ error: "The request body is not valid.", code: "bad_request" }, { status: 400 });

  const result = await savePages(parsed.data.content, parsed.data.expectedVersion, { userId: auth.session.userId, name: auth.session.name });
  if (!result.ok) return NextResponse.json({ error: result.error, ...(result.issues ? { issues: result.issues } : {}) }, { status: result.status });

  for (const path of PUBLIC_CMS_PATHS) {
    try {
      revalidatePath(path);
    } catch {
      /* the pages refresh on their own schedule */
    }
  }
  await logActivity({ userId: auth.session.userId, sid: auth.session.sid }, "cms.pages.publish", { meta: { version: result.version } });
  return NextResponse.json({ ok: true, version: result.version }, { headers: { "Cache-Control": "no-store" } });
}


// The live host blocks PUT, so the browser sends it as POST with the real method in a header (see lib/http/method-override.ts).
export async function POST(request: Request) {
  const auth = await requireSuperAdminForCms();
  if ("error" in auth) return auth.error;
  if (request.headers.get(METHOD_OVERRIDE_HEADER)?.trim().toUpperCase() === "PUT") return PUT(request);
  return NextResponse.json({ error: "Method Not Allowed" }, { status: 405 });
}
