import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ShieldCheck, Filter, FileSpreadsheet, Users2 } from "lucide-react";
import { LoginForm } from "./LoginForm";
import { AuthShell } from "@/components/auth/AuthShell";
import { MonitoringNotice } from "@/components/staff/MonitoringNotice";
import { AuthHeadline } from "@/components/auth/AuthHeadline";
import { getPagesContent } from "@/lib/site-content/pages-store";

export async function generateMetadata(): Promise<Metadata> {
  const { seo } = await getPagesContent();
  return { title: { absolute: seo.login.title }, description: seo.login.description };
}

const ICONS = [Filter, FileSpreadsheet, Users2, ShieldCheck];

export default async function LoginPage() {
  const t = (await getPagesContent()).auth.login;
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
        <Suspense>
          <LoginForm />
          <div className="mt-6">
            <MonitoringNotice />
          </div>
        </Suspense>
      </div>

      <p className="mt-6 text-center text-xs text-slate-500">
        {t.newCustomer}{" "}
        <Link href="/register" className="font-medium text-indigo-600 hover:text-indigo-700">
          {t.createAccount}
        </Link>
      </p>
      <p className="mt-2 text-center text-xs text-slate-500">
        {t.staffNote}{" "}
        <Link href="/" className="font-medium text-indigo-600 hover:text-indigo-700">
          {t.backHome}
        </Link>
      </p>
    </AuthShell>
  );
}
