import Link from "next/link";
import { Mail } from "lucide-react";
import { AuthShell } from "@/components/auth/AuthShell";
import { CompanyDetailsBlock } from "@/components/content/CompanyDetails";
import { HeaderContact } from "@/components/marketing/HeaderContact";
import { cmsAt } from "@/components/content/cms-at";
import type { PagesContent } from "@/lib/site-content/pages";
import { ContactForm } from "./ContactForm";

// The Contact page. Rendered by /contact with the published text, and by the website editor's preview with the draft and `edit` on.
export function ContactView({ pages, mailOn, edit = false }: { pages: PagesContent; mailOn: boolean; edit?: boolean }) {
  const c = pages.contact;
  const at = (path: string) => cmsAt(edit, `contact.${path}`);
  return (
    <AuthShell
      headline={<span {...at("headline")}>{c.headline}</span>}
      mobileHeadline={c.headline}
      intro={c.intro}
      introAttrs={at("intro")}
      points={[{ icon: Mail, text: c.point }]}
      pointAttrs={[at("point")]}
      contact={pages.header}
    >
      <h1 className="text-2xl font-bold tracking-tight text-slate-900" {...at("heading")}>{c.heading}</h1>
      <div className="mt-6">{mailOn ? <ContactForm /> : <p className="text-sm text-slate-700" {...at("unavailable")}>{c.unavailable}</p>}</div>
      <HeaderContact labels={pages.header} className="mt-6 border-t border-slate-200 pt-5 text-sm" />
      <CompanyDetailsBlock company={pages.company} className="mt-6" />
      <p className="mt-6 text-center text-xs text-slate-500">
        <Link href="/" className="font-medium text-indigo-600 hover:text-indigo-700" {...at("back")}>{c.back}</Link>
      </p>
    </AuthShell>
  );
}
