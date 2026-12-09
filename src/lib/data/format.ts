import type { CompanyStatus } from "@/lib/types";
import { tx } from "@/lib/text/t";

export function formatDate(date: Date | string | null | undefined): string {
  if (!date) return "—";
  const d = typeof date === "string" ? new Date(date) : date;
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

// For date-only values (no time-of-day meaning) that were parsed from a
// plain "YYYY-MM-DD" string — e.g. FollowUp.dueDate, sourced from an
// <input type="date">. `new Date("YYYY-MM-DD")` is spec'd to parse as UTC
// midnight; formatting that with the *local* timezone (as formatDate does)
// rolls the displayed calendar date back a day for any viewer west of UTC.
// Reading the date back out in UTC undoes exactly that shift, so the
// calendar day picked by the user is always the day shown, everywhere.
export function formatDateOnly(date: Date | string | null | undefined): string {
  if (!date) return "—";
  const d = typeof date === "string" ? new Date(date) : date;
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });
}

// Whole years elapsed between two calendar dates (UTC, no time-of-day): a
// company incorporated on 2016-09-30 turns 10 on 2026-09-30 exactly.
export function companyAgeYears(incorporationDate: Date | string, now: Date = new Date()): number {
  const inc = typeof incorporationDate === "string" ? new Date(incorporationDate) : incorporationDate;
  let years = now.getUTCFullYear() - inc.getUTCFullYear();
  const beforeAnniversary =
    now.getUTCMonth() < inc.getUTCMonth() ||
    (now.getUTCMonth() === inc.getUTCMonth() && now.getUTCDate() < inc.getUTCDate());
  if (beforeAnniversary) years--;
  return Math.max(0, years);
}

// Matches the real Companies House company_status enum (see
// src/lib/types.ts) — every value CH can actually return has a label here.
export const STATUS_LABELS: Record<CompanyStatus, string> = {
  get active() { return tx("app.common.format.active", "Active"); },
  get dissolved() { return tx("app.common.format.dissolved", "Dissolved"); },
  get liquidation() { return tx("app.common.format.liquidation", "Liquidation"); },
  get receivership() { return tx("app.common.format.receivership", "Receivership"); },
  get "converted-closed"() { return tx("app.common.format.converted-closed", "Converted / closed"); },
  get "voluntary-arrangement"() { return tx("app.common.format.voluntary-arrangement", "Voluntary arrangement"); },
  get "insolvency-proceedings"() { return tx("app.common.format.insolvency-proceedings", "Insolvency proceedings"); },
  get administration() { return tx("app.common.format.administration", "Administration"); },
  get open() { return tx("app.common.format.open", "Open"); },
  get closed() { return tx("app.common.format.closed", "Closed"); },
  get registered() { return tx("app.common.format.registered", "Registered"); },
  get removed() { return tx("app.common.format.removed", "Removed"); },
};

export const STATUS_TONE: Record<CompanyStatus, "green" | "red" | "amber" | "slate"> = {
  active: "green",
  dissolved: "slate",
  liquidation: "red",
  receivership: "red",
  "converted-closed": "slate",
  "voluntary-arrangement": "amber",
  "insolvency-proceedings": "red",
  administration: "amber",
  open: "green",
  closed: "slate",
  registered: "green",
  removed: "slate",
};

// company.type is a raw, open-ended Companies House string (~35 real
// values) — not a closed enum. This covers the common ones the filter
// dropdown curates; anything else falls back to a humanized version of the
// raw value rather than silently rendering nothing.
const COMMON_TYPE_LABELS: Record<string, string> = {
  get ltd() { return tx("app.common.format.private-limited-company", "Private limited company"); },
  get plc() { return tx("app.common.format.public-limited-company", "Public limited company"); },
  get llp() { return tx("app.common.format.limited-liability-partnership", "Limited liability partnership"); },
  get "limited-partnership"() { return tx("app.common.format.limited-partnership", "Limited partnership"); },
  get "private-unlimited"() { return tx("app.common.format.private-unlimited-company", "Private unlimited company"); },
  get "community-interest-company"() { return tx("app.common.format.community-interest-company", "Community interest company"); },
  get "scottish-partnership"() { return tx("app.common.format.scottish-partnership", "Scottish partnership"); },
  get "uk-establishment"() { return tx("app.common.format.uk-establishment-overseas-company", "UK establishment (overseas company)"); },
};

export function typeLabel(type: string): string {
  if (COMMON_TYPE_LABELS[type]) return COMMON_TYPE_LABELS[type];
  if (!type) return "—";
  return type
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

export function formatAddress(company: {
  registeredAddress1: string;
  registeredAddress2?: string | null;
  registeredCity: string;
  registeredPostcode: string;
  registeredCounty?: string | null;
}): string {
  return [
    company.registeredAddress1,
    company.registeredAddress2,
    company.registeredCity,
    company.registeredCounty,
    company.registeredPostcode,
  ]
    .filter(Boolean)
    .join(", ");
}
