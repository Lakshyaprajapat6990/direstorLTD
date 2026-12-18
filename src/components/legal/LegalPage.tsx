import { BrandLogo } from "@/components/brand/BrandLogo";
import Link from "next/link";
import { CookieConsent } from "@/components/consent/CookieConsent";
import { CookieSettingsLink } from "@/components/consent/CookieSettingsLink";
import { DEFAULT_COMPANY, DEFAULT_FOOTER_LABELS, DEFAULT_HEADER_LABELS, type CompanyDetails, type CookieBannerText, type FooterLabels, type HeaderLabels } from "@/lib/site-content/pages-basic";
import { HeaderContact } from "@/components/marketing/HeaderContact";
import { CompanyDetailsBlock } from "@/components/content/CompanyDetails";
import { getTx } from "@/lib/text/store";

// The frame for the public policy pages (/cookie-policy, /privacy-policy). Plain, readable, no authentication, in the site's navy /
// royal blue / white. The cookie banner is mounted here too, so "Cookie settings" works on these pages.
//
// Body copy is held to a readable line length (max-w-3xl); a section marked data-wide (the cookie table) may use the full width of the
// page. Navigation and footer links are real lists, so they stay separate items in every reader, copy/paste and text-only view.
export const POLICY_LAST_UPDATED = "14 December 2026";

const navLink = "rounded-sm focus-ring";

export async function LegalPage({ title, intro, lastUpdated = POLICY_LAST_UPDATED, cookieText, footer = DEFAULT_FOOTER_LABELS, company = DEFAULT_COMPANY, headerLabels = DEFAULT_HEADER_LABELS, preview = false, attrs = {}, children }: { title: string; intro: string; lastUpdated?: string; cookieText?: CookieBannerText; footer?: FooterLabels; company?: CompanyDetails; headerLabels?: HeaderLabels; preview?: boolean; attrs?: Partial<Record<"title" | "intro" | "lastUpdated", Record<string, string>>>; children: React.ReactNode }) {
  const tx = await getTx();
  return (
    <div className="flex min-h-screen flex-col bg-white text-slate-800">
      <header className="site-header border-b border-slate-200 bg-white">
        <div className="flex min-h-[72px] w-full items-center justify-between gap-4 px-4 py-2 sm:px-6 md:min-h-[120px] lg:px-[50px]">
          <div className="flex shrink-0 flex-col items-start gap-1">
            <Link href="/" className="flex items-center rounded-md focus-ring">
              <BrandLogo heightClass="h-12 sm:h-14 md:h-[100px]" />
            </Link>
            <HeaderContact labels={headerLabels} className="pl-1" />
          </div>
          <nav aria-label={tx("public.legal.frame.nav-site", "Site")}>
            <ul className="flex items-center gap-5 text-sm font-semibold">
              <li>
                <Link href="/" className={`${navLink} text-indigo-900 hover:text-indigo-600`}>
                  {tx("public.legal.frame.home", "Home")}
                </Link>
              </li>
              <li>
                <Link href="/login" className={`${navLink} text-indigo-900 hover:text-indigo-600`}>
                  {tx("public.legal.frame.sign-in", "Sign in")}
                </Link>
              </li>
            </ul>
          </nav>
        </div>
      </header>

      <main id="main" className="mx-auto w-full max-w-5xl flex-1 px-5 py-10 sm:px-6 sm:py-14">
        <h1 className="max-w-3xl text-3xl font-bold tracking-tight text-indigo-950 sm:text-4xl" {...attrs.title}>{title}</h1>
        <p className="mt-3 max-w-3xl text-base leading-relaxed text-slate-600" {...attrs.intro}>{intro}</p>
        <p className="mt-2 text-sm text-slate-500">{tx("public.legal.frame.last-updated", "Last updated:")} <span {...attrs.lastUpdated}>{lastUpdated}</span></p>
        <div className="mt-8 space-y-9 text-[15px] leading-relaxed [&>*]:max-w-3xl [&>[data-wide]]:max-w-none [&_a]:font-semibold [&_a]:text-indigo-700 [&_a]:underline [&_a]:underline-offset-2 [&_h2]:mb-3 [&_h2]:scroll-mt-6 [&_h2]:text-xl [&_h2]:font-bold [&_h2]:text-indigo-950 [&_li]:mt-1.5 [&_ul.prose-list]:list-disc [&_ul.prose-list]:pl-6">{children}</div>
      </main>

      <footer className="border-t border-slate-200 bg-indigo-950 text-blue-100">
        <div className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-3 px-5 py-5 text-xs sm:flex-row sm:px-6">
          <p>© {new Date().getFullYear()} {footer.copyright}</p>
          <nav aria-label={tx("public.legal.frame.nav-legal", "Legal")}>
            <ul className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
              <li>
                <Link href="/cookie-policy" className={`${navLink} hover:text-white hover:underline`}>
                  {footer.cookiePolicy}
                </Link>
              </li>
              <li>
                <Link href="/privacy-policy" className={`${navLink} hover:text-white hover:underline`}>
                  {footer.privacyPolicy}
                </Link>
              </li>
              <li>
                <CookieSettingsLink className={`${navLink} hover:text-white hover:underline`} />
              </li>
            </ul>
          </nav>
        </div>
        <HeaderContact labels={headerLabels} className="mx-auto max-w-5xl px-5 pb-3 sm:px-6" />
        <CompanyDetailsBlock company={company} tone="dark" heading={false} className="mx-auto max-w-5xl px-5 pb-5 sm:px-6" />
      </footer>
      {/* Not in the website editor's preview: the banner would cover the page being edited. */}
      {!preview && <CookieConsent text={cookieText} />}
    </div>
  );
}
