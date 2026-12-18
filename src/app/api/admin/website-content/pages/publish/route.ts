import { requireSuperAdminForCms } from "@/lib/site-content/guard";
import { readMutationJson } from "@/lib/site-content/request";
import { publishPagesDraft } from "@/lib/site-content/pages-store";
import { handlePagesMutation, pagesPublishBody } from "@/lib/site-content/pages-routes";

// Super Admin only. Publishes the saved draft of the other pages' text as a new version.
export async function POST(request: Request) {
  const auth = await requireSuperAdminForCms();
  if ("error" in auth) return auth.error;
  const raw = await readMutationJson(request);
  if (!raw.ok) return raw.response;
  return handlePagesMutation(auth, raw.json, pagesPublishBody, (b, actor) => publishPagesDraft(actor, b), { action: "cms.pages.publish", publish: true });
}
