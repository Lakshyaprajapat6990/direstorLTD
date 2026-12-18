import { LegalPage } from "@/components/legal/LegalPage";
import { LegalSections } from "@/components/legal/LegalSections";
import { cmsAt } from "@/components/content/cms-at";
import type { PagesContent } from "@/lib/site-content/pages";

// The Privacy policy. Rendered by /privacy-policy with the published text, and by the website editor's preview with the draft and
// `edit` on. The built-in text (src/lib/site-content/pages.ts) was written from what the application's database schema and code
// establish; facts the project does not contain are listed under "Not yet provided".
export function PrivacyView({ pages, edit = false }: { pages: PagesContent; edit?: boolean }) {
  const doc = pages.privacy;
  return (
    <LegalPage title={doc.title} intro={doc.intro} lastUpdated={doc.lastUpdated} cookieText={pages.cookieBanner} footer={pages.footer} company={pages.company} headerLabels={pages.header} preview={edit} attrs={{ title: cmsAt(edit, "privacy.title"), intro: cmsAt(edit, "privacy.intro"), lastUpdated: cmsAt(edit, "privacy.lastUpdated") }}>
      <LegalSections sections={doc.sections} base={edit ? "privacy.sections" : undefined} />
    </LegalPage>
  );
}
