"use client";

import { BrandLogo } from "@/components/brand/BrandLogo";

import { BrandDot } from "@/components/brand/BrandDot";
import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X, LogOut, Plus, Database } from "lucide-react";
import type { UserRole } from "@/lib/types";
import { visibleNavItems, findActiveNavItem } from "@/lib/nav";
import { cn } from "@/lib/cn";
import { Avatar } from "@/components/profile/Avatar";
import { tx } from "@/lib/text/t";
import { HeaderContact } from "@/components/marketing/HeaderContact";
import type { HeaderLabels } from "@/lib/site-content/pages-basic";

const ROLE_RANK: Record<UserRole, number> = { CUSTOMER: -1, USER: 0, ADMIN: 1, SUPER_ADMIN: 2 };

// Product shell: a two-row header (brand + actions, then primary navigation) over a centred content area,
// the same structure as a company-data platform rather than an admin sidebar.
export function AppShell({
  role,
  permissions,
  userName,
  userEmail,
  avatarSrc,
  realCompanyCount,
  contact,
  children,
}: {
  role: UserRole;
  permissions: string[];
  userName: string;
  userEmail: string;
  contact?: HeaderLabels;
  avatarSrc: string | null;
  realCompanyCount: number;
  children: React.ReactNode;
}) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const pathname = usePathname();
  const items = visibleNavItems({ role, permissions }, ROLE_RANK);
  const activeHref = findActiveNavItem(pathname, items)?.href;
  const primary = items.filter((i) => !i.secondary);
  const secondary = items.filter((i) => i.secondary);

  const link = (item: (typeof items)[number], mobile = false) => {
    const active = item.href === activeHref;
    const Icon = item.icon;
    return (
      <Link
        key={item.href}
        href={item.href}
        onClick={() => setMobileOpen(false)}
        aria-current={active ? "page" : undefined}
        className={cn(
          mobile
            ? "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium"
            : "relative flex h-10 items-center gap-1.5 whitespace-nowrap px-3 text-[13px] font-medium transition-colors",
          active
            ? mobile
              ? "bg-indigo-50 text-indigo-700"
              : "text-indigo-700 after:absolute after:inset-x-2 after:bottom-0 after:h-0.5 after:rounded-full after:bg-indigo-600"
            : mobile
              ? "text-slate-600 hover:bg-slate-50"
              : "text-slate-600 hover:text-slate-900"
        )}
      >
        {mobile && <Icon className={cn("h-4 w-4", active ? "text-indigo-600" : "text-slate-400")} />}
        {item.label}
      </Link>
    );
  };

  return (
    <div className="app-light min-h-screen bg-slate-50">
      <header className="site-header sticky top-0 z-30 border-b border-slate-200 bg-white">
        <div className="app-container flex min-h-[72px] items-center justify-between gap-4 py-2 md:min-h-[120px] md:py-[10px]">
          <div className="flex items-center gap-3">
            <button onClick={() => setMobileOpen(true)} aria-label={tx("app.nav.open-menu", "Open menu")} className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 lg:hidden">
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex flex-col items-start gap-1">
              <Link href="/dashboard" className="flex items-center" title={tx("app.nav.uk-company-intelligence", "UK company intelligence")}>
                <BrandLogo heightClass="h-12 sm:h-14 md:h-[100px]" />
              </Link>
              {contact && <HeaderContact labels={contact} className="pl-1" />}
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span
              className="hidden items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs text-slate-600 xl:inline-flex"
              title={tx("app.nav.companies-loaded-from-the-official-companies", "Companies loaded from the official Companies House register")}
            >
              <Database className="h-3.5 w-3.5 text-slate-400" />
              <span className="font-semibold tabular-nums text-slate-800">{realCompanyCount.toLocaleString()}</span> {tx("app.nav.uk-companies-count", "UK companies")}
            </span>
            {(role === "SUPER_ADMIN" || permissions.includes("reports.create")) && (
            <Link
              href="/reports/new"
              className="hidden items-center gap-1.5 rounded-md bg-indigo-600 px-3.5 py-2 text-[13px] font-semibold text-white shadow-sm hover:bg-indigo-700 sm:inline-flex"
            >
              <Plus className="h-4 w-4" /> {tx("app.nav.create-report", "Create report")}
            </Link>
            )}
            <div className="hidden text-right leading-tight md:block">
              <div className="text-[13px] font-medium text-slate-900">{userName}</div>
              <div className="text-[10px] uppercase tracking-wide text-slate-500">{role.replace("_", " ")}</div>
            </div>
            <Link href="/settings#profile-picture" title={tx("app.nav.change-your-profile-picture", "Change your profile picture")} aria-label={tx("app.nav.profile-picture-settings", "Profile picture settings")} className="rounded-full focus-ring">
              <Avatar src={avatarSrc} initials={userName.slice(0, 2).toUpperCase()} className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-200 text-[11px] font-semibold text-slate-600" />
            </Link>
            <form action="/api/auth/logout" method="POST">
              <button title={`Sign out (${userEmail})`} aria-label={tx("app.nav.sign-out", "Sign out")} className="rounded-md p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-600">
                <LogOut className="h-4 w-4" />
              </button>
            </form>
          </div>
        </div>

        <nav aria-label={tx("app.nav.primary", "Primary")} className="hidden border-t border-slate-100 lg:block">
          <div className="app-container flex items-center justify-between gap-4 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <div className="flex shrink-0 items-center">{primary.map((i) => link(i))}</div>
            <div className="flex shrink-0 items-center">{secondary.map((i) => link(i))}</div>
          </div>
        </nav>
      </header>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-black/60" onClick={() => setMobileOpen(false)} />
          <div className="absolute inset-y-0 left-0 flex w-72 flex-col bg-white shadow-xl">
            <div className="flex h-14 items-center justify-between border-b border-slate-200 px-4">
              <span className="text-sm font-bold text-slate-900">DIRECTOR<BrandDot />LTD</span>
              <button onClick={() => setMobileOpen(false)} aria-label={tx("app.nav.close-menu", "Close menu")} className="rounded-md p-1.5 hover:bg-slate-100">
                <X className="h-5 w-5 text-slate-500" />
              </button>
            </div>
            <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 py-4">{items.map((i) => link(i, true))}</nav>
          </div>
        </div>
      )}

      {/* One shared content column for header, nav and every page: centred, max 1480px, responsive gutters. Wide tables scroll inside their own wrapper. */}
      <main className="app-container py-6 sm:py-8">{children}</main>

      {/* Signed-in users can always reach the cookie policy (it lists the sign-in cookie and the browser storage this app uses). Only necessary cookies are used inside the app, so there is no banner, just the link. */}
      <footer className="app-container pb-6 text-xs text-slate-500">
        <Link href="/cookie-policy" className="font-medium text-slate-600 underline underline-offset-2 hover:text-indigo-700 focus-ring">
          {tx("app.nav.cookie-policy", "Cookie policy")}
        </Link>
      </footer>
    </div>
  );
}
