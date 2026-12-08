import type { Metadata } from "next";
import Link from "next/link";
import { Building2, ClipboardList, Filter, Search, ShieldCheck, Users } from "lucide-react";
import { MarketingHeader } from "@/components/marketing/Header";
import { MarketingFooter } from "@/components/marketing/Footer";
import { LinkButton } from "@/components/ui/Button";
import { DEFAULT_SITE_CONTENT } from "@/lib/site-content/defaults";

export const metadata: Metadata = {
  title: "About us",
  description: "DIRECTOR.LTD is a UK company data platform built on official Companies House data, and a sister company of UK.company.",
};

// The header's section links point at parts of the home page, so they get "/" in front here.
const header = { links: DEFAULT_SITE_CONTENT.header.links.filter((l) => l.href !== "#api").map((l) => (l.href.startsWith("#") ? { ...l, href: `/${l.href}` } : l)) };
const footer = { ...DEFAULT_SITE_CONTENT.footer, links: DEFAULT_SITE_CONTENT.footer.links.filter((l) => l.href !== "#api").map((l) => (l.href.startsWith("#") ? { ...l, href: `/${l.href}` } : l)) };

const FEATURES = [
  { icon: Search, title: "Search the register", text: "Find any UK company by name, company number or postcode, and open its full record." },
  { icon: Filter, title: "Powerful filters", text: "Combine status, industry (SIC code), location, dates and filing deadlines to build exactly the list you need." },
  { icon: ClipboardList, title: "Reports that stay fresh", text: "Save a search as a report. It refreshes automatically every day and exports to Excel or PDF." },
  { icon: Users, title: "Built-in CRM", text: "Follow companies, save and flag them, keep notes and contacts, and set follow-up reminders." },
  { icon: Building2, title: "Directors and officers", text: "See who runs a company, with officer data fetched from Companies House." },
  { icon: ShieldCheck, title: "Safe and controlled", text: "Role-based access, activity history and Super Admin oversight for teams." },
];

export default function AboutPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <MarketingHeader content={header} />
      <main className="flex-1">
        <section className="mx-auto max-w-5xl px-6 py-16 sm:py-20">
          <p className="text-[13px] font-semibold uppercase tracking-[0.16em] text-indigo-600">About us</p>
          <h1 className="mt-4 text-4xl font-extrabold tracking-tight sm:text-5xl">
            UK company data, <span className="hero-accent text-indigo-600">made simple</span>
          </h1>
          <p className="mt-6 max-w-3xl text-lg leading-relaxed text-slate-600">
            DIRECTOR.LTD helps businesses, researchers and professionals search, check and follow UK companies. All company data comes
            from Companies House, the official UK register, and is kept up to date automatically.
          </p>
          <p className="mt-4 max-w-3xl text-lg leading-relaxed text-slate-600">
            We are a sister company of{" "}
            <a href="https://uk.company" target="_blank" rel="noopener noreferrer" className="font-semibold text-indigo-600 hover:underline">UK.company</a>
            , which helps people form and run UK limited companies. Together we cover a company&apos;s whole life: from forming it to
            researching and following it.
          </p>
        </section>

        <section className="mx-auto max-w-6xl px-6 pb-16">
          <h2 className="text-3xl font-bold tracking-tight">What we offer</h2>
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(({ icon: Icon, title, text }) => (
              <div key={title} className="rounded-2xl border border-slate-200 bg-white p-6">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-600 text-white">
                  <Icon className="h-5 w-5" aria-hidden />
                </span>
                <h3 className="mt-4 text-lg font-bold">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{text}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-5xl px-6 pb-20">
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center sm:p-10">
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">Ready to explore UK company data?</h2>
            <p className="mt-3 text-slate-600">Create a free account. No payment details needed.</p>
            <div className="mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <LinkButton href="/register" size="lg" className="rounded-md px-8 py-3">Create your free account</LinkButton>
              <LinkButton href="/contact" variant="outline" size="lg" className="rounded-md border-2 border-indigo-600 px-8 py-3 text-indigo-600">Contact us</LinkButton>
            </div>
          </div>
        </section>
      </main>
      <MarketingFooter content={footer} />
    </div>
  );
}
