import { requireSuperAdminForCms } from "@/lib/site-content/guard";
import { readMutationJson } from "@/lib/site-content/request";
import { rollbackPages } from "@/lib/site-content/pages-store";
import { handlePagesMutation, pagesRollbackBody } from "@/lib/site-content/pages-routes";

// Super Admin only. Publishes an earlier version of the other pages' text again, as a new version.
export async function POST(request: Request) {
  const auth = await requireSuperAdminForCms();
  if ("error" in auth) return auth.error;
  const raw = await readMutationJson(request);
  if (!raw.ok) return raw.response;
  return handlePagesMutation(auth, raw.json, pagesRollbackBody, (b, actor) => rollbackPages(actor, b), { action: "cms.pages.rollback", publish: true });
}
