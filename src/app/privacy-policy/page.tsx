import type { Metadata } from "next";
import { getPagesContent } from "@/lib/site-content/pages-store";
import { PrivacyView } from "./PrivacyView";

export async function generateMetadata(): Promise<Metadata> {
  const { seo } = await getPagesContent();
  return { title: { absolute: seo.privacy.title }, description: seo.privacy.description };
}
export const revalidate = 60;

// The page itself is in PrivacyView.tsx, shared with the website editor's preview.
export default async function PrivacyPolicyPage() {
  return <PrivacyView pages={await getPagesContent()} />;
}
