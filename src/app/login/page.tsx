import type { Metadata } from "next";
import { getPagesContent } from "@/lib/site-content/pages-store";
import { LoginView } from "@/components/auth/AuthViews";

export async function generateMetadata(): Promise<Metadata> {
  const { seo } = await getPagesContent();
  return { title: { absolute: seo.login.title }, description: seo.login.description };
}


export default async function LoginPage() {
  // The page itself is in components/auth/AuthViews.tsx, shared with the website editor's preview.
  return <LoginView pages={await getPagesContent()} />;
}
