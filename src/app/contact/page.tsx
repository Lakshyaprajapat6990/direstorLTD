import type { Metadata } from "next";
import { isMailConfigured } from "@/lib/mail";
import { getPagesContent } from "@/lib/site-content/pages-store";
import { ContactView } from "./ContactView";

export async function generateMetadata(): Promise<Metadata> {
  const { seo } = await getPagesContent();
  return { title: { absolute: seo.contact.title }, description: seo.contact.description };
}
export const dynamic = "force-dynamic"; // mail configuration is read per request

// The page itself is in ContactView.tsx, shared with the website editor's preview.
export default async function ContactPage() {
  return <ContactView pages={await getPagesContent()} mailOn={isMailConfigured()} />;
}
