import type { Metadata } from "next";
import { getPagesContent } from "@/lib/site-content/pages-store";
import { ResetView } from "@/components/auth/AuthViews";
import { tx } from "@/lib/text/t";

export async function generateMetadata(): Promise<Metadata> {
  return { title: tx("public.tab-title.choose-a-new-password", "Choose a new password"), robots: { index: false, follow: false } };
}


// The reset secret travels in the URL fragment (#token=...), which browsers never send to a server, so it cannot appear in
// access logs or Referer headers. The form reads it in the browser and removes it from the address bar.
export default async function ResetPasswordPage() {
  // The page itself is in components/auth/AuthViews.tsx, shared with the website editor's preview.
  return <ResetView pages={await getPagesContent()} />;
}
