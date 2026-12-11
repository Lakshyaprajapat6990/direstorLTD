import type { Metadata } from "next";
import { LegalPage } from "@/components/legal/LegalPage";
import { LegalSections } from "@/components/legal/LegalSections";
import { getPagesContent } from "@/lib/site-content/pages-store";

export async function generateMetadata(): Promise<Metadata> {
  const { seo } = await getPagesContent();
  return { title: { absolute: seo.privacy.title }, description: seo.privacy.description };
}
export const revalidate = 60;

// The text is edited in Admin > Website content > Other pages. The built-in text (src/lib/site-content/pages.ts) was written from what
// the application's database schema and code establish; facts the project does not contain are listed under "Not yet provided".
export default async function PrivacyPolicyPage() {
  const pages = await getPagesContent();
  const doc = pages.privacy;
  return (
    <LegalPage title={doc.title} intro={doc.intro} lastUpdated={doc.lastUpdated} cookieText={pages.cookieBanner} footer={pages.footer} company={pages.company} headerLabels={pages.header}>
      <LegalSections sections={doc.sections} />
    </LegalPage>
  );
}
