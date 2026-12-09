import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/guard";
import Link from "next/link";
import { Globe } from "lucide-react";
import { AdminTabs } from "@/components/admin/AdminTabs";
import { PageHero } from "@/components/admin/AdminUi";
import { getState, isMissingTable, type CmsState } from "@/lib/site-content/store";
import { VisualEditor } from "./VisualEditor";
import { tx } from "@/lib/text/t";

export async function generateMetadata(): Promise<Metadata> {
  return { title: tx("app.tab-title.website-content-cms", "Website Content (CMS)") };
}
export const dynamic = "force-dynamic";

// Super Admin only (checked here on the server; the tab being hidden for others is not what protects this page).
export default async function WebsiteContentPage() {
  await requireRole("SUPER_ADMIN");
  let state: CmsState | null = null;
  try {
    state = await getState("home");
  } catch (err) {
    if (!isMissingTable(err)) throw err;
  }
  return (
    <div className="space-y-4">
      <AdminTabs active="content" />
      <PageHero icon={Globe} eyebrow={tx("app.admin.cms.super-admin", "Super Admin")} title={tx("app.admin.cms.website-content-cms", "Website Content (CMS)")} description={tx("app.admin.cms.click-anything-on-your-homepage-to", "Click anything on your homepage to edit it, see the result straight away, and publish when you are happy. Live statistics, the API and ownership statements and sign-in destinations stay controlled in code.")} compact />
      <p className="text-sm">
        <Link href="/admin/website-content/directory" className="font-semibold text-indigo-600 hover:underline">{tx("app.admin.cms.text-directory-find-and-edit-any", "Text directory: find and edit any text on the website →")}</Link>
      </p>
      <p className="text-sm">
        <Link href="/admin/website-content/pages" className="font-semibold text-indigo-600 hover:underline">{tx("app.admin.cms.edit-other-pages-header-footer-corporate", "Edit other pages: header, footer, Corporate structure, About us, Contact, sign-in pages, cookie banner, Google titles, Privacy and Cookie policy →")}</Link>
      </p>
      {state ? (
        <VisualEditor initial={state} />
      ) : (
        <p role="alert" className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          {tx("app.admin.cms.website-content-is-not-set-up-main", "Website Content is not set up in this database yet: the migration that creates its tables has not been applied. The public homepage is unaffected and shows its built-in content.")}
        </p>
      )}
    </div>
  );
}
