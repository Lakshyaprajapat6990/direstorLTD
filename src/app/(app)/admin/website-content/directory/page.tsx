import type { Metadata } from "next";
import Link from "next/link";
import { ListTree } from "lucide-react";
import { requireRole } from "@/lib/auth/guard";
import { AdminTabs } from "@/components/admin/AdminTabs";
import { PageHero } from "@/components/admin/AdminUi";
import { getPagesState } from "@/lib/site-content/pages-store";
import { getState, isMissingTable } from "@/lib/site-content/store";
import { TextDirectory } from "./TextDirectory";
import { getTextsState } from "@/lib/text/store";
import { tx } from "@/lib/text/t";

export async function generateMetadata(): Promise<Metadata> {
  return { title: tx("app.tab-title.website-content-text-directory", "Website Content: text directory") };
}
export const dynamic = "force-dynamic";

// Super Admin only (checked here on the server, and again by every save route).
export default async function TextDirectoryPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const q = String((await searchParams).q ?? "").slice(0, 120);
  await requireRole("SUPER_ADMIN");
  let data: { home: Awaited<ReturnType<typeof getState>>; pages: Awaited<ReturnType<typeof getPagesState>>; texts: Awaited<ReturnType<typeof getTextsState>> } | null = null;
  try {
    const [home, pages, texts] = await Promise.all([getState("home"), getPagesState(), getTextsState()]);
    data = { home, pages, texts };
  } catch (err) {
    if (!isMissingTable(err)) throw err;
  }
  return (
    <div className="space-y-4">
      <AdminTabs active="content" />
      <PageHero icon={ListTree} eyebrow={tx("app.admin.cms.super-admin", "Super Admin")} title={tx("app.admin.cms.website-content-text-directory", "Website Content: text directory")} description={tx("app.admin.cms.every-piece-of-wording-on-the", "Every piece of wording on the website in one list, including the pages after login. Search for a word, change the text, and save. Only wording changes here, never the layout.")} compact />
      <p className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
        <Link href="/admin/website-content" className="font-semibold text-indigo-600 hover:underline">{tx("app.admin.cms.home-page-visual-editor", "← Home page visual editor")}</Link>
        <Link href="/admin/website-content/pages" className="font-semibold text-indigo-600 hover:underline">{tx("app.admin.cms.other-pages-editor-photos-lists-sections", "Other pages editor (photos, lists, sections)")}</Link>
      </p>
      {data ? (
        <TextDirectory
          home={{ content: data.home.editing, draftVersion: data.home.draftVersion, publishedVersion: data.home.publishedVersion, hasDraft: data.home.hasDraft }}
          pages={{ content: data.pages.content, version: data.pages.version }}
          texts={{ overrides: data.texts.overrides, version: data.texts.version }}
          initialQuery={q}
        />
      ) : (
        <p role="alert" className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">{tx("app.admin.cms.website-content-is-not-set-up", "Website Content is not set up in this database yet.")}</p>
      )}
    </div>
  );
}
