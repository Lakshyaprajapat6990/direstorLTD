import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { logActivity } from "@/lib/activity";
import { noteSchema } from "./store";
import { getPagesEditorState, type PagesStoreResult } from "./pages-store";

// Shared by the page editor's draft / publish / rollback routes (Super Admin only, same-origin JSON, versions checked).
export const PUBLIC_CMS_PATHS = ["/", "/about", "/contact", "/privacy-policy", "/cookie-policy", "/login", "/register", "/forgot-password", "/reset-password"];
const version = z.number().int().min(0).max(1_000_000_000);
export const pagesDraftBody = z.object({ content: z.unknown(), expectedDraftVersion: version, rebase: z.boolean().optional() }).strict();
export const pagesPublishBody = z.object({ expectedDraftVersion: version, expectedPublishedVersion: version, note: noteSchema }).strict();
export const pagesRollbackBody = z.object({ toVersion: version.min(1), expectedPublishedVersion: version, note: noteSchema }).strict();

// The route itself must call the guard and readMutationJson first (tests/unit/site-content-routes.test.ts checks every route).
export async function handlePagesMutation<S extends z.ZodTypeAny, T>(auth: { session: { userId: string; name: string; sid?: string } }, json: unknown, schema: S, run: (body: z.infer<S>, actor: { userId: string; name: string }) => Promise<PagesStoreResult<T>>, after: { action: string; publish: boolean }) {
  const parsed = schema.safeParse(json);
  if (!parsed.success) return NextResponse.json({ error: "The request body is not valid.", code: "bad_request" }, { status: 400 });
  const result = await run(parsed.data, { userId: auth.session.userId, name: auth.session.name });
  if (!result.ok) return NextResponse.json({ error: result.error, code: result.code, ...(result.issues ? { issues: result.issues } : {}) }, { status: result.status });
  if (after.publish) {
    for (const path of PUBLIC_CMS_PATHS) {
      try {
        revalidatePath(path);
      } catch {
        /* the pages refresh on their own schedule */
      }
    }
  }
  await logActivity({ userId: auth.session.userId, sid: auth.session.sid }, after.action, { meta: result.value as Record<string, unknown> });
  return NextResponse.json({ ok: true, ...result.value, state: await getPagesEditorState() }, { headers: { "Cache-Control": "no-store" } });
}
