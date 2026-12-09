import type { Metadata } from "next";
import Link from "next/link";
import { KeyRound, LockKeyhole, ShieldCheck } from "lucide-react";
import { AuthShell } from "@/components/auth/AuthShell";
import { ResetPasswordForm } from "./ResetPasswordForm";
import { AuthHeadline } from "@/components/auth/AuthHeadline";
import { getPagesContent } from "@/lib/site-content/pages-store";
import { tx } from "@/lib/text/t";

export async function generateMetadata(): Promise<Metadata> {
  return { title: tx("public.tab-title.choose-a-new-password", "Choose a new password"), robots: { index: false, follow: false } };
}

const ICONS = [LockKeyhole, ShieldCheck, KeyRound];

// The reset secret travels in the URL fragment (#token=...), which browsers never send to a server, so it cannot appear in
// access logs or Referer headers. The form reads it in the browser and removes it from the address bar.
export default async function ResetPasswordPage() {
  const t = (await getPagesContent()).auth.reset;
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
        <ResetPasswordForm />
      </div>
      <p className="mt-6 text-center text-xs text-slate-500">
        <Link href="/login" className="font-medium text-indigo-600 hover:text-indigo-700">
          {t.backToSignIn}
        </Link>
      </p>
    </AuthShell>
  );
}
