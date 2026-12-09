import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ShieldCheck, Building2, Sparkles } from "lucide-react";
import { RegisterForm } from "./RegisterForm";
import { AuthShell } from "@/components/auth/AuthShell";
import { getSession } from "@/lib/auth/session";
import { AuthHeadline } from "@/components/auth/AuthHeadline";
import { getPagesContent } from "@/lib/site-content/pages-store";

export async function generateMetadata(): Promise<Metadata> {
  const { seo } = await getPagesContent();
  return { title: { absolute: seo.register.title }, description: seo.register.description };
}

const ICONS = [Sparkles, Building2, ShieldCheck];

export default async function RegisterPage() {
  // Already signed in: nothing to register. (getSession is null for an expired or ended session, so this can never loop
  // with the proxy, which does not handle /register.)
  if (await getSession({ touch: false })) redirect("/dashboard");
  const t = (await getPagesContent()).auth.register;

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
        <RegisterForm />
      </div>

      <p className="mt-6 text-center text-xs text-slate-500">
        {t.haveAccount}{" "}
        <Link href="/login" className="font-medium text-indigo-600 hover:text-indigo-700">
          {t.signIn}
        </Link>
      </p>
    </AuthShell>
  );
}
