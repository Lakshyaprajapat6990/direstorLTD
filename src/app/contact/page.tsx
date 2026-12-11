import type { Metadata } from "next";
import Link from "next/link";
import { Mail } from "lucide-react";
import { AuthShell } from "@/components/auth/AuthShell";
import { isMailConfigured } from "@/lib/mail";
import { ContactForm } from "./ContactForm";
import { getPagesContent } from "@/lib/site-content/pages-store";
import { CompanyDetailsBlock } from "@/components/content/CompanyDetails";
import { HeaderContact } from "@/components/marketing/HeaderContact";

export async function generateMetadata(): Promise<Metadata> {
  const { seo } = await getPagesContent();
  return { title: { absolute: seo.contact.title }, description: seo.contact.description };
}
export const dynamic = "force-dynamic"; // mail configuration is read per request

export default async function ContactPage() {
  const pages = await getPagesContent();
  const c = pages.contact;
  return (
    <AuthShell headline={c.headline} mobileHeadline={c.headline} intro={c.intro} points={[{ icon: Mail, text: c.point }]}>
      <h1 className="text-2xl font-bold tracking-tight text-slate-900">{c.heading}</h1>
      <div className="mt-6">{isMailConfigured() ? <ContactForm /> : <p className="text-sm text-slate-700">{c.unavailable}</p>}</div>
      <HeaderContact labels={pages.header} className="mt-6 border-t border-slate-200 pt-5 text-sm" />
      <CompanyDetailsBlock company={pages.company} className="mt-6" />
      <p className="mt-6 text-center text-xs text-slate-500">
        <Link href="/" className="font-medium text-indigo-600 hover:text-indigo-700">{c.back}</Link>
      </p>
    </AuthShell>
  );
}
