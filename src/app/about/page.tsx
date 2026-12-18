import type { Metadata } from "next";
import { getPagesContent } from "@/lib/site-content/pages-store";
import { AboutView } from "./AboutView";

export async function generateMetadata(): Promise<Metadata> {
  const { seo } = await getPagesContent();
  return { title: { absolute: seo.about.title }, description: seo.about.description };
}
// The text is edited in Admin > Website content > Other pages; a save refreshes this page straight away.
export const revalidate = 60;

// The page itself is in AboutView.tsx, shared with the website editor's preview.
export default async function AboutPage() {
  return <AboutView pages={await getPagesContent()} />;
}
