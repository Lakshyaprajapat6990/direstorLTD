import type { Metadata } from "next";
import Link from "next/link";
import { KeyRound, Mail, ShieldCheck } from "lucide-react";
import { AuthShell } from "@/components/auth/AuthShell";
import { appBaseUrl, isMailConfigured, mailSettingsProblems } from "@/lib/mail";
import { makeLogger } from "@/lib/log";
import { ForgotPasswordForm } from "./ForgotPasswordForm";
import { AuthHeadline } from "@/components/auth/AuthHeadline";
import { getPagesContent } from "@/lib/site-content/pages-store";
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

const ICONS = [Mail, KeyRound, ShieldCheck];

export default async function ForgotPasswordPage() {
  const t = (await getPagesContent()).auth.forgot;
  // Whether this system can send email at all is configuration, not account information, so it is safe to say.
  const available = isMailConfigured() && appBaseUrl() !== null;
  // For whoever runs the server: names the missing or invalid SETTINGS (never their values). The visitor only sees the plain notice.
  if (!available) warnNotConfiguredOnce();
  return (
    <AuthShell
      headline={<AuthHeadline lead={t.headlineLead} accent={t.headlineAccent} />}
      mobileHeadline={<AuthHeadline lead={t.headlineLead} accent={t.headlineAccent} />}
      intro={t.intro}
      points={ICONS.map((icon, i) => ({ icon, text: t.points[i] }))}
    >
      <h1 className="text-2xl font-bold tracking-tight text-slate-900">{t.heading}</h1>
      <p className="mt-1 text-sm text-slate-500">{t.subheading}</p>
      <div className="mt-6">
        {available ? (
          <ForgotPasswordForm />
        ) : (
          <div role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            {t.unavailable}
          </div>
        )}
      </div>
      <p className="mt-6 text-center text-xs text-slate-500">
        {t.remembered}{" "}
        <Link href="/login" className="font-medium text-indigo-600 hover:text-indigo-700">
          {t.backToSignIn}
        </Link>
      </p>
    </AuthShell>
  );
}
