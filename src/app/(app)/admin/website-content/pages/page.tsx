import type { Metadata } from "next";
import Link from "next/link";
import { FileText } from "lucide-react";
import { requireRole } from "@/lib/auth/guard";
import { AdminTabs } from "@/components/admin/AdminTabs";
import { PageHero } from "@/components/admin/AdminUi";
import { getPagesState } from "@/lib/site-content/pages-store";
import { isMissingTable } from "@/lib/site-content/store";
import { PagesEditor } from "./PagesEditor";
import { tx } from "@/lib/text/t";

export async function generateMetadata(): Promise<Metadata> {
  return { title: tx("app.tab-title.website-content-other-pages", "Website Content: other pages") };
}
export const dynamic = "force-dynamic";

// Super Admin only (checked here on the server).
export default async function OtherPagesContentPage() {
  await requireRole("SUPER_ADMIN");
  let state: Awaited<ReturnType<typeof getPagesState>> | null = null;
  try {
    state = await getPagesState();
  } catch (err) {
    if (!isMissingTable(err)) throw err;
  }
  return (
    <div className="space-y-4">
      <AdminTabs active="content" />
      <PageHero icon={FileText} eyebrow={tx("app.admin.cms.super-admin", "Super Admin")} title={tx("app.admin.cms.website-content-other-pages", "Website Content: other pages")} description={tx("app.admin.cms.edit-the-header-buttons-the-footer", "Edit the header buttons, the footer's bottom line, the Corporate structure section, and the About us, Contact, Privacy policy and Cookie policy pages.")} compact />
      <p className="text-sm">
        <Link href="/admin/website-content" className="font-semibold text-indigo-600 hover:underline">{tx("app.admin.cms.back-to-the-home-page-editor", "← Back to the home page editor")}</Link>
      </p>
      {state ? (
        <PagesEditor initial={state.content} initialVersion={state.version} />
      ) : (
        <p role="alert" className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">{tx("app.admin.cms.website-content-is-not-set-up", "Website Content is not set up in this database yet.")}</p>
      )}
    </div>
  );
}
