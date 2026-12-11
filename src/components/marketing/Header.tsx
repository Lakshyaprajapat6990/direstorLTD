import { BrandLogo } from "@/components/brand/BrandLogo";
import Link from "next/link";
import { LinkButton } from "@/components/ui/Button";
import { MobileNav } from "./MobileNav";
import { HeaderContact } from "./HeaderContact";
import { DEFAULT_SITE_CONTENT, type SiteContent } from "@/lib/site-content/defaults";
import { noEd, type Ed } from "./cms-edit";
import { DEFAULT_HEADER_LABELS, type HeaderLabels } from "@/lib/site-content/pages-basic";

// Like UK.company: logo at the far left, section links in the same row on wide screens, then the action buttons.
// `content` defaults to the built-in copy; a caller may pass validated content of the same shape.
export function MarketingHeader({ content = DEFAULT_SITE_CONTENT.header, ed = noEd, labels = DEFAULT_HEADER_LABELS }: { content?: SiteContent["header"]; ed?: Ed; labels?: HeaderLabels }) {
  // The link to the removed API section is not shown. Stored content keeps one label per default link (by position), so the
  // entry stays in the list and is skipped here; the remaining links keep their original positions for the editor.
  const links = content.links;
  const shown = links.filter((l) => l.href !== "#api");
  // Section links: in the top row next to the logo on wide screens (like UK.company), in a second row on medium screens, and in the
  // menu button on phones.
  const sectionLinks = (
    <>
      {/* A plain link (full page load), so it also works when you are already on the home page: it goes back to the top. */}
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
      <a href="/" className="rounded-sm text-[15px] font-semibold text-indigo-900 hover:text-indigo-600 focus-ring">
        {labels.home}
      </a>
      {links.map((l, i) =>
        l.href === "#api" ? null : (
          <a key={l.href} href={l.href} className="rounded-sm text-[15px] font-semibold text-indigo-900 hover:text-indigo-600 focus-ring" {...ed(`header.links.${i}.label`)}>
            {l.label}
          </a>
        )
      )}
      <Link href="/about" className="rounded-sm text-[15px] font-semibold text-indigo-900 hover:text-indigo-600 focus-ring">
        {labels.about}
      </Link>
    </>
  );
  return (
    <header className="site-header sticky top-0 z-30 border-b border-slate-200 bg-white">
      {/* Full width with the logo at the far left, about 355 px wide in a 120 px row: the same place and size as UK.company's logo. */}
      <div className="flex min-h-[72px] w-full items-center justify-between gap-6 px-4 py-2 sm:px-6 md:min-h-[120px] lg:px-[50px]">
        {/* Logo, with the phone number and WhatsApp link underneath (edited in the CMS). */}
        <div className="flex shrink-0 flex-col items-start gap-1">
          <Link href="/" className="flex items-center rounded-md focus-ring">
            <BrandLogo heightClass="h-12 sm:h-14 md:h-[100px]" />
          </Link>
          <HeaderContact labels={labels} className="pl-1" />
        </div>
        <nav className="hidden flex-1 items-center justify-center gap-8 2xl:flex" aria-label="Sections">
          {sectionLinks}
        </nav>
        <div className="flex shrink-0 items-center gap-3">
          <LinkButton href="/login" size="md">
            {labels.signIn}
          </LinkButton>
          <div className="hidden lg:block">
            <LinkButton href="/register" variant="outline" size="md">
              {labels.freeAccount}
            </LinkButton>
          </div>
          {/* The wrapper hides it on narrow screens: LinkButton's own inline-flex would beat a `hidden` class on the link itself. */}
          <div className="hidden sm:block">
            <LinkButton href="#uk-data" variant="outline" size="md">
              {labels.explore}
            </LinkButton>
          </div>
          <MobileNav links={[{ href: "/", label: labels.home }, ...shown, { href: "/about", label: labels.about }]} />
        </div>
      </div>
      <nav className="hidden h-11 w-full items-center gap-9 px-6 md:flex lg:px-[50px] 2xl:hidden" aria-label="Sections (second row)">
        {sectionLinks}
      </nav>
    </header>
  );
}
