import type { Metadata } from "next";
import { appBaseUrl, isMailConfigured, mailSettingsProblems } from "@/lib/mail";
import { makeLogger } from "@/lib/log";
import { getPagesContent } from "@/lib/site-content/pages-store";
import { ForgotView } from "@/components/auth/AuthViews";
import { tx } from "@/lib/text/t";

export async function generateMetadata(): Promise<Metadata> {
  return { title: tx("public.tab-title.forgot-password", "Forgot password") };
}
// Reads mail configuration from the environment, so it must be rendered per request, never baked in at build time.
export const dynamic = "force-dynamic";

const log = makeLogger("recovery");
let warned = false; // once per server process, not on every page view
function warnNotConfiguredOnce() {
  if (warned) return;
  warned = true;
  log.warn("recovery.not_configured", { problems: mailSettingsProblems() });
}


export default async function ForgotPasswordPage() {
  // Whether this system can send email at all is configuration, not account information, so it is safe to say.
  const available = isMailConfigured() && appBaseUrl() !== null;
  // For whoever runs the server: names the missing or invalid SETTINGS (never their values). The visitor only sees the plain notice.
  if (!available) warnNotConfiguredOnce();
  // The page itself is in components/auth/AuthViews.tsx, shared with the website editor's preview.
  return <ForgotView pages={await getPagesContent()} available={available} />;
}
