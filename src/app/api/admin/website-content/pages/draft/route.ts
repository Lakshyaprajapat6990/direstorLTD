import { requireSuperAdminForCms } from "@/lib/site-content/guard";
import { readMutationJson } from "@/lib/site-content/request";
import { savePagesDraft } from "@/lib/site-content/pages-store";
import { handlePagesMutation, pagesDraftBody } from "@/lib/site-content/pages-routes";

// Super Admin only. Saves the page editor's draft of the other pages' text; the public pages do not change until it is published.
export async function PUT(request: Request) {
  const auth = await requireSuperAdminForCms();
  if ("error" in auth) return auth.error;
  const raw = await readMutationJson(request);
  if (!raw.ok) return raw.response;
  return handlePagesMutation(auth, raw.json, pagesDraftBody, (b, actor) => savePagesDraft(actor, b), { action: "cms.pages.draft", publish: false });
}
