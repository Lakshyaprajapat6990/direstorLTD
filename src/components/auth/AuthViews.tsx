import Link from "next/link";
import { Suspense } from "react";
import { Building2, FileSpreadsheet, Filter, KeyRound, LockKeyhole, Mail, ShieldCheck, Sparkles, Users2, type LucideIcon } from "lucide-react";
import { AuthShell } from "@/components/auth/AuthShell";
import { AuthHeadline } from "@/components/auth/AuthHeadline";
import { MonitoringNotice } from "@/components/staff/MonitoringNotice";
import { cmsAt } from "@/components/content/cms-at";
import type { AuthPanel, PagesContent } from "@/lib/site-content/pages";
import { LoginForm } from "@/app/login/LoginForm";
import { RegisterForm } from "@/app/register/RegisterForm";
import { ForgotPasswordForm } from "@/app/forgot-password/ForgotPasswordForm";
import { ResetPasswordForm } from "@/app/reset-password/ResetPasswordForm";

// The sign-in pages (Sign in, Create account, Forgot password, Choose a new password). Rendered by their routes with the published
// text, and by the website editor's preview with the draft and `edit` on (every text then carries its click target).

type Page = "login" | "register" | "forgot" | "reset";
const ICONS: Record<Page, LucideIcon[]> = {
  login: [Filter, FileSpreadsheet, Users2, ShieldCheck],
  register: [Sparkles, Building2, ShieldCheck],
  forgot: [Mail, KeyRound, ShieldCheck],
  reset: [LockKeyhole, ShieldCheck, KeyRound],
};
const linkClass = "font-medium text-indigo-600 hover:text-indigo-700";

function Shell({ page, pages, edit, children }: { page: Page; pages: PagesContent; edit: boolean; children: React.ReactNode }) {
  const t: AuthPanel = pages.auth[page];
  const at = (path: string) => cmsAt(edit, `auth.${page}.${path}`);
  return (
    <AuthShell
      headline={<AuthHeadline lead={t.headlineLead} accent={t.headlineAccent} leadAttrs={at("headlineLead")} accentAttrs={at("headlineAccent")} />}
      mobileHeadline={<AuthHeadline lead={t.headlineLead} accent={t.headlineAccent} />}
      intro={t.intro}
      introAttrs={at("intro")}
      points={ICONS[page].map((icon, i) => ({ icon, text: t.points[i] }))}
      pointAttrs={t.points.map((_, i) => at(`points.${i}`))}
      contact={pages.header}
    >
      <h1 className="text-2xl font-bold tracking-tight text-slate-900" {...at("heading")}>{t.heading}</h1>
      <p className="mt-1 text-sm text-slate-500" {...at("subheading")}>{t.subheading}</p>
      {children}
    </AuthShell>
  );
}

export function LoginView({ pages, edit = false }: { pages: PagesContent; edit?: boolean }) {
  const t = pages.auth.login;
  const at = (path: string) => cmsAt(edit, `auth.login.${path}`);
  return (
    <Shell page="login" pages={pages} edit={edit}>
      <div className="mt-6">
        <Suspense>
          <LoginForm />
          <div className="mt-6">
            <MonitoringNotice />
          </div>
        </Suspense>
      </div>
      <p className="mt-6 text-center text-xs text-slate-500">
        <span {...at("newCustomer")}>{t.newCustomer}</span>{" "}
        <Link href="/register" className={linkClass} {...at("createAccount")}>{t.createAccount}</Link>
      </p>
      <p className="mt-2 text-center text-xs text-slate-500">
        <span {...at("staffNote")}>{t.staffNote}</span>{" "}
        <Link href="/" className={linkClass} {...at("backHome")}>{t.backHome}</Link>
      </p>
    </Shell>
  );
}

export function RegisterView({ pages, edit = false }: { pages: PagesContent; edit?: boolean }) {
  const t = pages.auth.register;
  const at = (path: string) => cmsAt(edit, `auth.register.${path}`);
  return (
    <Shell page="register" pages={pages} edit={edit}>
      <div className="mt-6">
        <RegisterForm />
      </div>
      <p className="mt-6 text-center text-xs text-slate-500">
        <span {...at("haveAccount")}>{t.haveAccount}</span>{" "}
        <Link href="/login" className={linkClass} {...at("signIn")}>{t.signIn}</Link>
      </p>
    </Shell>
  );
}

export function ForgotView({ pages, available, edit = false }: { pages: PagesContent; available: boolean; edit?: boolean }) {
  const t = pages.auth.forgot;
  const at = (path: string) => cmsAt(edit, `auth.forgot.${path}`);
  return (
    <Shell page="forgot" pages={pages} edit={edit}>
      <div className="mt-6">
        {available ? (
          <ForgotPasswordForm />
        ) : (
          <div role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900" {...at("unavailable")}>
            {t.unavailable}
          </div>
        )}
      </div>
      <p className="mt-6 text-center text-xs text-slate-500">
        <span {...at("remembered")}>{t.remembered}</span>{" "}
        <Link href="/login" className={linkClass} {...at("backToSignIn")}>{t.backToSignIn}</Link>
      </p>
    </Shell>
  );
}

export function ResetView({ pages, edit = false }: { pages: PagesContent; edit?: boolean }) {
  const t = pages.auth.reset;
  const at = (path: string) => cmsAt(edit, `auth.reset.${path}`);
  return (
    <Shell page="reset" pages={pages} edit={edit}>
      <div className="mt-6">
        <ResetPasswordForm />
      </div>
      <p className="mt-6 text-center text-xs text-slate-500">
        <Link href="/login" className={linkClass} {...at("backToSignIn")}>{t.backToSignIn}</Link>
      </p>
    </Shell>
  );
}
