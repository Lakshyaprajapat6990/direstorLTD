import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { requireRole } from "@/lib/auth/guard";
import { isMissingTable } from "@/lib/site-content/store";
import { getPagesEditorState } from "@/lib/site-content/pages-store";
import { appBaseUrl, isMailConfigured } from "@/lib/mail";
import { AboutView } from "@/app/about/AboutView";
import { ContactView } from "@/app/contact/ContactView";
import { PrivacyView } from "@/app/privacy-policy/PrivacyView";
import { CookiePolicyView } from "@/app/cookie-policy/CookiePolicyView";
import { ForgotView, LoginView, RegisterView, ResetView } from "@/components/auth/AuthViews";
import { EDITABLE_PAGES, type EditablePage } from "@/lib/site-content/page-editor";
import { PagesCanvas } from "./PagesCanvas";

// The canvas of the page editor for one of the other pages: the real page, rendered from the saved DRAFT (or the published text) with
// click targets. Super Admin only, never cached or indexed, and framed only by this same site (next.config.ts).
export const dynamic = "force-dynamic";
export async function generateMetadata(): Promise<Metadata> {
  return { title: "Page editor canvas", robots: { index: false, follow: false, nocache: true } };
}

export default async function PagesCanvasPage({ params }: { params: Promise<{ page: string }> }) {
  await requireRole("SUPER_ADMIN");
  const { page } = await params;
  if (!(EDITABLE_PAGES as readonly string[]).includes(page) || page === "home") notFound();
  let pages;
  try {
    pages = (await getPagesEditorState()).content;
  } catch (err) {
    if (isMissingTable(err)) redirect("/admin/website-content");
    throw err;
  }
  const views: Record<Exclude<EditablePage, "home">, React.ReactNode> = {
    about: <AboutView pages={pages} edit />,
    contact: <ContactView pages={pages} mailOn={isMailConfigured()} edit />,
    privacy: <PrivacyView pages={pages} edit />,
    cookie: <CookiePolicyView pages={pages} edit />,
    login: <LoginView pages={pages} edit />,
    register: <RegisterView pages={pages} edit />,
    forgot: <ForgotView pages={pages} available={isMailConfigured() && appBaseUrl() !== null} edit />,
    reset: <ResetView pages={pages} edit />,
  };
  return <PagesCanvas>{views[page as Exclude<EditablePage, "home">]}</PagesCanvas>;
}
