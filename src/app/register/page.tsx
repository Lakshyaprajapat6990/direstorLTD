import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { getPagesContent } from "@/lib/site-content/pages-store";
import { RegisterView } from "@/components/auth/AuthViews";

export async function generateMetadata(): Promise<Metadata> {
  const { seo } = await getPagesContent();
  return { title: { absolute: seo.register.title }, description: seo.register.description };
}


export default async function RegisterPage() {
  // Already signed in: nothing to register. (getSession is null for an expired or ended session, so this can never loop
  // with the proxy, which does not handle /register.)
  if (await getSession({ touch: false })) redirect("/dashboard");

  // The page itself is in components/auth/AuthViews.tsx, shared with the website editor's preview.
  return <RegisterView pages={await getPagesContent()} />;
}
