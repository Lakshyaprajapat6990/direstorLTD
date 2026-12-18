import { Building2, ClipboardList, Filter, Search, ShieldCheck, Users } from "lucide-react";
import { MarketingHeader } from "@/components/marketing/Header";
import { MarketingFooter } from "@/components/marketing/Footer";
import { InlineText } from "@/components/content/InlineText";
import { CompanyDetailsBlock } from "@/components/content/CompanyDetails";
import { cmsAt } from "@/components/content/cms-at";
import { mediaSrc } from "@/lib/site-content/sections";
import { LinkButton } from "@/components/ui/Button";
import { DEFAULT_SITE_CONTENT } from "@/lib/site-content/defaults";
import { HeaderContact } from "@/components/marketing/HeaderContact";
import type { PagesContent } from "@/lib/site-content/pages";

// The About us page. Rendered by /about with the published text, and by the website editor's preview with the draft and
// `edit` on (every text then carries its click target).

// The header's section links point at parts of the home page, so they get "/" in front here.
const header = { links: DEFAULT_SITE_CONTENT.header.links.filter((l) => l.href !== "#api").map((l) => (l.href.startsWith("#") ? { ...l, href: `/${l.href}` } : l)) };
const footer = { ...DEFAULT_SITE_CONTENT.footer, links: DEFAULT_SITE_CONTENT.footer.links.filter((l) => l.href !== "#api").map((l) => (l.href.startsWith("#") ? { ...l, href: `/${l.href}` } : l)) };

// Card icons in order; more cards than icons reuse them from the start.
const ICONS = [Search, Filter, ClipboardList, Users, Building2, ShieldCheck];
const LINK = "font-semibold text-indigo-600 hover:underline";

export function AboutView({ pages, edit = false }: { pages: PagesContent; edit?: boolean }) {
  const a = pages.about;
  const at = (path: string) => cmsAt(edit, `about.${path}`);
  const photos = a.photos ?? [];
  return (
    <div className="flex min-h-screen flex-col">
      <MarketingHeader content={header} labels={pages.header} />
      <main className="flex-1">
        <section className="mx-auto max-w-5xl px-6 py-16 sm:py-20">
          <p className="text-[13px] font-semibold uppercase tracking-[0.16em] text-indigo-600" {...at("eyebrow")}>{a.eyebrow}</p>
          <h1 className="mt-4 text-4xl font-extrabold tracking-tight sm:text-5xl">
            <span {...at("headingLead")}>{a.headingLead}</span> <span className="hero-accent text-indigo-600" {...at("headingAccent")}>{a.headingAccent}</span>
          </h1>
          {a.paragraphs.map((text, i) => (
            <p key={i} className={`${i === 0 ? "mt-6" : "mt-4"} max-w-3xl text-lg leading-relaxed text-slate-600`} {...at(`paragraphs.${i}`)}>
              <InlineText text={text} linkClassName={LINK} />
            </p>
          ))}
        </section>

        {(photos.length > 0 || edit) && (
          <section className="mx-auto max-w-6xl px-6 pb-16" {...at("photos")}>
            {photos.length > 0 ? (
              <div className={`grid gap-5 ${photos.length === 1 ? "" : photos.length === 2 ? "sm:grid-cols-2" : photos.length === 3 ? "sm:grid-cols-3" : "sm:grid-cols-2 lg:grid-cols-4"}`}>
                {photos.map((ph) => (
                  // eslint-disable-next-line @next/next/no-img-element -- CMS images are served by our own /media route at their stored size
                  <img key={ph.mediaId} src={mediaSrc(ph.mediaId)} alt={ph.alt} loading="lazy" className="aspect-[4/3] w-full rounded-2xl border border-slate-200 object-cover" />
                ))}
              </div>
            ) : (
              // Only in the editor: a place to click to add photos. Visitors never see it.
              <div className="rounded-2xl border-2 border-dashed border-slate-300 px-6 py-10 text-center text-sm text-slate-500">Photos (up to 4): click here to add some</div>
            )}
          </section>
        )}

        <section className="mx-auto max-w-6xl px-6 pb-16">
          <h2 className="text-3xl font-bold tracking-tight" {...at("offerHeading")}>{a.offerHeading}</h2>
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {a.features.map(({ title, text }, i) => {
              const Icon = ICONS[i % ICONS.length];
              return (
                <div key={i} className="rounded-2xl border border-slate-200 bg-white p-6">
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-600 text-white">
                    <Icon className="h-5 w-5" aria-hidden />
                  </span>
                  <h3 className="mt-4 text-lg font-bold" {...at(`features.${i}.title`)}>{title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600" {...at(`features.${i}.text`)}>
                    <InlineText text={text} linkClassName={LINK} />
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        <CompanyDetailsBlock company={pages.company} className="mx-auto max-w-5xl px-6 pb-16" />

        <section className="mx-auto max-w-5xl px-6 pb-20">
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center sm:p-10">
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl" {...at("ctaHeading")}>{a.ctaHeading}</h2>
            <p className="mt-3 text-slate-600" {...at("ctaText")}>{a.ctaText}</p>
            <div className="mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <LinkButton href="/register" size="lg" className="rounded-md px-8 py-3" attrs={at("ctaPrimary")}>{a.ctaPrimary}</LinkButton>
              <LinkButton href="/contact" variant="outline" size="lg" className="rounded-md border-2 border-indigo-600 px-8 py-3 text-indigo-600" attrs={at("ctaSecondary")}>{a.ctaSecondary}</LinkButton>
            </div>
            <HeaderContact labels={pages.header} className="mt-6 justify-center text-sm" />
          </div>
        </section>
      </main>
      <MarketingFooter content={footer} labels={pages.footer} company={pages.company} contact={pages.header} />
    </div>
  );
}
