import { LegalPage } from "@/components/legal/LegalPage";
import { LegalSections } from "@/components/legal/LegalSections";
import type { PagesContent } from "@/lib/site-content/pages";
import { SESSION_COOKIE_NAME } from "@/lib/auth/session";
import { SESSION_MAX_AGE_SECONDS } from "@/lib/staff/sessions";
import { OAUTH_STATE_COOKIE, OAUTH_STATE_TTL_SECONDS } from "@/lib/calendar/oauth-state";
import { CONSENT_COOKIE, CONSENT_MAX_AGE_SECONDS } from "@/lib/consent";
import { GA_COOKIES } from "@/lib/analytics";
import { getTx } from "@/lib/text/store";
import { cmsAt } from "@/components/content/cms-at";


const days = (s: number) => `${Math.round(s / 86400)} days`;
const minutes = (s: number) => `${Math.round(s / 60)} minutes`;

// Every name and lifetime in the table comes from the constant used by the code that sets it, so this page cannot drift from the
// implementation (a test also fails if a new cookie or storage key is added without being listed here). Anything the code does not
// establish (who runs the site, contact details) is deliberately NOT stated.
interface Row {
  names: string[];
  kind: string;
  provider: string;
  purpose: string;
  lifetime: string;
  category: string;
}
const ROWS: Row[] = [
  { names: [SESSION_COOKIE_NAME], kind: "Cookie", provider: "DIRECTOR.LTD (first party)", purpose: "Keeps you signed in and protects your account. Set only when you sign in. HttpOnly (not readable by page scripts), SameSite=Lax, and Secure on HTTPS.", lifetime: `${days(SESSION_MAX_AGE_SECONDS)}, or until you sign out`, category: "Strictly necessary" },
  { names: [OAUTH_STATE_COOKIE], kind: "Cookie", provider: "DIRECTOR.LTD (first party)", purpose: "Protects the connection of a Google Calendar from forged requests. Set only while a signed-in user starts that connection. HttpOnly, SameSite=Lax, limited to /api/calendar.", lifetime: `${minutes(OAUTH_STATE_TTL_SECONDS)}, deleted when the connection finishes`, category: "Strictly necessary" },
  { names: [CONSENT_COOKIE], kind: "Cookie", provider: "DIRECTOR.LTD (first party)", purpose: "Remembers your cookie choice so you are not asked on every visit. Holds only the policy version, your choices for analytics and embedded videos and the time you chose. No personal data.", lifetime: days(CONSENT_MAX_AGE_SECONDS), category: "Strictly necessary (records your choice)" },
  { names: ["pendingReportFilter", "pendingReportQuery", "pendingReportColumns", "pendingReportSort"], kind: "Browser session storage", provider: "DIRECTOR.LTD (first party)", purpose: "Carries the search or filter you were looking at to the Report Builder when a signed-in user clicks to create a report from it. Removed as soon as it is used.", lifetime: "Until used, or until the browser tab is closed", category: "Strictly necessary (for a feature you asked for)" },
  { names: ["cms-colour-memory-v1"], kind: "Browser local storage", provider: "DIRECTOR.LTD (first party)", purpose: "Remembers recently used colours in the website editor. Used only by the Super Admin's editor. Never set for public visitors or customers.", lifetime: "Until cleared from the browser", category: "Staff-only editor preference" },
  { names: GA_COOKIES, kind: "Cookie", provider: "Google", purpose: "Google Analytics: counts visits and shows which public pages are used, so we can improve the site. Set only if you allow analytics, and deleted if you withdraw. Google receives the pages you open, general browser and device details and your approximate location. Not used on the pages after sign-in, and not used for advertising.", lifetime: `${days(CONSENT_MAX_AGE_SECONDS)} after your last visit`, category: "Optional (analytics)" },
];


// The text sections are edited in Admin > Website content > Other pages. The table of cookies is NOT editable: it is built from the
// code that sets each cookie, so it always matches what the site really does.
// The Cookie policy. Rendered by /cookie-policy with the published text, and by the website editor's preview with the draft and
// `edit` on (every editable text then carries its click target; the table itself is built from the code).
export async function CookiePolicyView({ pages, edit = false }: { pages: PagesContent; edit?: boolean }) {
  const tx = await getTx();
  const doc = pages.cookie;
  // The cookie names and lifetimes come from the code; what each one is for, and its category, can be reworded in the CMS.
  const purposes = [tx("public.legal.cookies.row-1-purpose", "Keeps you signed in and protects your account. Set only when you sign in. HttpOnly (not readable by page scripts), SameSite=Lax, and Secure on HTTPS."), tx("public.legal.cookies.row-2-purpose", "Protects the connection of a Google Calendar from forged requests. Set only while a signed-in user starts that connection. HttpOnly, SameSite=Lax, limited to /api/calendar."), tx("public.legal.cookies.row-3-purpose-analytics", "Remembers your cookie choice so you are not asked on every visit. Holds only the policy version, your choices for analytics and embedded videos and the time you chose. No personal data."), tx("public.legal.cookies.row-4-purpose", "Carries the search or filter you were looking at to the Report Builder when a signed-in user clicks to create a report from it. Removed as soon as it is used."), tx("public.legal.cookies.row-5-purpose", "Remembers recently used colours in the website editor. Used only by the Super Admin's editor. Never set for public visitors or customers."), tx("public.legal.cookies.row-6-purpose", "Google Analytics: counts visits and shows which public pages are used, so we can improve the site. Set only if you allow analytics, and deleted if you withdraw. Google receives the pages you open, general browser and device details and your approximate location. Not used on the pages after sign-in, and not used for advertising.")];
  const categories = [tx("public.legal.cookies.row-1-category", "Strictly necessary"), tx("public.legal.cookies.row-2-category", "Strictly necessary"), tx("public.legal.cookies.row-3-category", "Strictly necessary (records your choice)"), tx("public.legal.cookies.row-4-category", "Strictly necessary (for a feature you asked for)"), tx("public.legal.cookies.row-5-category", "Staff-only editor preference"), tx("public.legal.cookies.row-6-category", "Optional (analytics)")];
  const rows = ROWS.map((r, i) => ({ ...r, purpose: purposes[i] ?? r.purpose, category: categories[i] ?? r.category }));
  const fields = [{ key: "purpose" as const, label: tx("public.legal.cookies.col-purpose", "What it is for") }, { key: "lifetime" as const, label: tx("public.legal.cookies.col-lifetime", "How long") }, { key: "category" as const, label: tx("public.legal.cookies.col-category", "Category") }];
  const [first, ...rest] = doc.sections;
  return (
    <LegalPage title={doc.title} intro={doc.intro} lastUpdated={doc.lastUpdated} cookieText={pages.cookieBanner} footer={pages.footer} company={pages.company} headerLabels={pages.header} preview={edit} attrs={{ title: cmsAt(edit, "cookie.title"), intro: cmsAt(edit, "cookie.intro"), lastUpdated: cmsAt(edit, "cookie.lastUpdated") }}>
      <nav aria-label={tx("public.legal.cookies.toc-label", "On this page")} className="text-sm">
        <ul className="flex flex-wrap gap-x-6 gap-y-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
          <li><a href="#what-we-use">{tx("public.legal.cookies.toc-use", "What we use")}</a></li>
          <li><a href="#embedded-videos">{tx("public.legal.cookies.toc-videos", "Embedded videos")}</a></li>
          <li><a href="#change-your-choice">{tx("public.legal.cookies.toc-choice", "Change or withdraw your choice")}</a></li>
        </ul>
      </nav>

      <LegalSections sections={[first]} base={edit ? "cookie.sections" : undefined} />

      <section id="what-we-use" data-wide>
        <h2 className="scroll-mt-6">{tx("public.legal.cookies.toc-use", "What we use")}</h2>
        {/* Wide screens: a table. Phones: one card per item (nothing scrolls sideways). The hidden copy is removed from the page for screen readers too. */}
        <div className="hidden overflow-hidden rounded-xl border border-slate-200 md:block">
          <table className="w-full table-fixed text-left text-[13px]">
            <caption className="sr-only">{tx("public.legal.cookies.table-caption", "Cookies and similar storage used by DIRECTOR.LTD")}</caption>
            <colgroup>
              <col className="w-[21%]" />
              <col className="w-[14%]" />
              <col className="w-[31%]" />
              <col className="w-[16%]" />
              <col className="w-[18%]" />
            </colgroup>
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th scope="col" className="px-3 py-2.5">{tx("public.legal.cookies.col-name", "Name")}</th>
                <th scope="col" className="px-3 py-2.5">{tx("public.legal.cookies.col-type", "Type and provider")}</th>
                <th scope="col" className="px-3 py-2.5">{tx("public.legal.cookies.col-purpose", "What it is for")}</th>
                <th scope="col" className="px-3 py-2.5">{tx("public.legal.cookies.col-lifetime", "How long")}</th>
                <th scope="col" className="px-3 py-2.5">{tx("public.legal.cookies.col-category", "Category")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 align-top">
              {rows.map((r) => (
                <tr key={r.names[0]}>
                  <th scope="row" className="px-3 py-3 font-mono text-[12px] font-semibold text-slate-900">
                    {r.names.map((n) => (
                      <span key={n} className="block break-all">{n}</span>
                    ))}
                  </th>
                  <td className="px-3 py-3">
                    <span className="block font-medium text-slate-900">{r.kind}</span>
                    <span className="block text-slate-600">{r.provider}</span>
                  </td>
                  <td className="px-3 py-3">{r.purpose}</td>
                  <td className="px-3 py-3">{r.lifetime}</td>
                  <td className="px-3 py-3">{r.category}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <ul className="space-y-3 md:hidden" aria-label={tx("public.legal.cookies.table-caption", "Cookies and similar storage used by DIRECTOR.LTD")}>
          {rows.map((r) => (
            <li key={r.names[0]} className="rounded-xl border border-slate-200 p-4">
              <p className="font-mono text-[13px] font-semibold text-slate-900">
                {r.names.map((n) => (
                  <span key={n} className="block break-all">{n}</span>
                ))}
              </p>
              <p className="mt-1 text-[13px] text-slate-600">
                {r.kind}, {r.provider}
              </p>
              <dl className="mt-3 space-y-2 text-[13px]">
                {fields.map((f) => (
                  <div key={f.key}>
                    <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">{f.label}</dt>
                    <dd className="mt-0.5">{r[f.key]}</dd>
                  </div>
                ))}
              </dl>
            </li>
          ))}
        </ul>
      </section>

      <LegalSections sections={rest} base={edit ? "cookie.sections" : undefined} from={1} />
    </LegalPage>
  );
}
