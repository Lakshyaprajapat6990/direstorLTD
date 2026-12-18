import type { Metadata } from "next";
import { getPagesContent } from "@/lib/site-content/pages-store";
import { CookiePolicyView } from "./CookiePolicyView";

export async function generateMetadata(): Promise<Metadata> {
  const { seo } = await getPagesContent();
  return { title: { absolute: seo.cookie.title }, description: seo.cookie.description };
}
export const revalidate = 60;

// The page itself is in CookiePolicyView.tsx, shared with the website editor's preview.
export default async function CookiePolicyPage() {
  return <CookiePolicyView pages={await getPagesContent()} />;
}
