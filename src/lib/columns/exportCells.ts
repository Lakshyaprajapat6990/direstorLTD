import type { Company } from "@prisma/client";
import { companyAgeYears, formatAddress, formatDateOnly, STATUS_LABELS, typeLabel } from "@/lib/data/format";
import { directorCsvCells } from "@/lib/data/director-display";
import { OFFICER_UNAVAILABLE_REASON, dormantState, ds01DateState, overdueState, postcodeArea, prettySlug, profileFetchedAt, sicList, statusDetailState, accountsState, type YesNoState } from "./cellRules";
import type { CompanyStatus } from "@/lib/types";
import { tx } from "@/lib/text/t";

// Server-side CSV cell for every displayable field, in the same wording as the on-screen table. Pure functions of the
// company row (plus, for the four CRM markers, the signed-in user's own state for that company). Nothing here queries
// the database or calls Companies House per company.

export interface ExportContext {
  now: Date;
  staleAfterDays: number;
  // The signed-in user's own markers for this company (only needed for the CRM columns).
  crm?: { followed: boolean; saved: boolean; redFlagged: boolean; trashed: boolean };
}

interface ExportColumn {
  header: string; // identical to the table's column heading (unit-tested)
  value: (c: Company, x: ExportContext) => string | number;
  crm?: true;
}

const PUBLIC_COMPANY_URL = "https://find-and-update.company-information.service.gov.uk/company";
const d = (v: Date | null | undefined) => (v ? formatDateOnly(v) : "");
const yn = (b: boolean) => (b ? tx("app.exports.yes", "Yes") : tx("app.exports.no", "No"));
const state = (s: YesNoState) => ({ yes: tx("app.exports.yes", "Yes"), no: tx("app.exports.no", "No"), unknown: tx("app.exports.unknown", "Unknown"), not_applicable: tx("app.exports.not-applicable", "Not applicable") })[s];
const officer = (c: Company, x: ExportContext) => directorCsvCells(c, x.now, x.staleAfterDays);

export const EXPORT_COLUMNS: Record<string, ExportColumn> = {
  name: { get header() { return tx("app.exports.company", "Company"); }, value: (c) => c.name },
  companyNumber: { get header() { return tx("app.exports.company-no", "Company No."); }, value: (c) => c.companyNumber },
  status: { get header() { return tx("app.exports.status", "Status"); }, value: (c) => STATUS_LABELS[c.status as CompanyStatus] ?? c.status },
  type: { get header() { return tx("app.exports.type", "Type"); }, value: (c) => (c.type ? typeLabel(c.type) : "") },
  incorporationDate: { get header() { return tx("app.exports.incorporated", "Incorporated"); }, value: (c) => d(c.incorporationDate) },
  registeredCity: { get header() { return tx("app.exports.city-town", "City / town"); }, value: (c) => c.registeredCity },
  registeredPostcode: { get header() { return tx("app.exports.postcode", "Postcode"); }, value: (c) => c.registeredPostcode },
  directorCount: { get header() { return tx("app.exports.directors", "Directors"); }, value: (c, x) => officer(c, x)[0] },
  filingSummary: { header: "Filing", value: (c) => [c.hasDS01 ? "DS01 filed" : "", c.accountsOverdue ? "Late accounts" : ""].filter(Boolean).join(" + ") || "None" },

  statusDetail: { get header() { return tx("app.exports.status-detail", "Status detail"); }, value: (c) => (c.statusDetail ? prettySlug(c.statusDetail) : statusDetailState(c.source) === "none_recorded" ? tx("app.exports.none-recorded", "None recorded") : tx("app.exports.not-fetched", "Not fetched")) },
  companyAgeYears: { get header() { return tx("app.exports.age", "Age"); }, value: (c, x) => companyAgeYears(c.incorporationDate, x.now) },
  dissolutionDate: { get header() { return tx("app.exports.dissolved", "Dissolved"); }, value: (c) => (c.status === "dissolved" ? d(c.dissolutionDate) : tx("app.exports.not-applicable", "Not applicable")) },
  chLink: { get header() { return tx("app.exports.companies-house", "Companies House"); }, value: (c) => `${PUBLIC_COMPANY_URL}/${encodeURIComponent(c.companyNumber)}` },

  registeredAddress1: { get header() { return tx("app.exports.address-line-1", "Address line 1"); }, value: (c) => c.registeredAddress1 ?? "" },
  registeredAddress2: { get header() { return tx("app.exports.address-line-2", "Address line 2"); }, value: (c) => c.registeredAddress2 ?? "" },
  registeredCounty: { get header() { return tx("app.exports.county", "County"); }, value: (c) => c.registeredCounty ?? "" },
  postcodeArea: { get header() { return tx("app.exports.postcode-area", "Postcode area"); }, value: (c) => postcodeArea(c.registeredPostcode) },
  fullAddress: { get header() { return tx("app.exports.full-address", "Full address"); }, value: (c) => formatAddress(c) },

  sicCodes: { get header() { return tx("app.exports.sic-codes", "SIC codes"); }, value: (c) => sicList(c.sicCodes).join(", ") },
  sicFirst: { get header() { return tx("app.exports.main-sic", "Main SIC"); }, value: (c) => sicList(c.sicCodes)[0] ?? "" },
  sicCount: { get header() { return tx("app.exports.sic-count", "SIC count"); }, value: (c) => sicList(c.sicCodes).length },

  accountsNextDue: { get header() { return tx("app.exports.accounts-due", "Accounts due"); }, value: (c) => d(c.accountsNextDue) },
  accountsLastMadeUp: { get header() { return tx("app.exports.accounts-made-up-to", "Accounts made up to"); }, value: (c) => d(c.accountsLastMadeUp) },
  accountsOverdue: { get header() { return tx("app.exports.accounts-overdue", "Accounts overdue"); }, value: (c) => state(overdueState(c.status, c.accountsOverdue, c.accountsNextDue)) },
  accountType: { get header() { return tx("app.exports.accounts-type", "Accounts type"); }, value: (c) => { const s = accountsState(c.accountType, c.accountsLastMadeUp); return s === "has_type" ? prettySlug(c.accountType) : s === "no_accounts" ? tx("app.exports.no-accounts-filed", "No accounts filed") : tx("app.exports.not-recorded", "Not recorded"); } },
  dormant: { get header() { return tx("app.exports.dormant", "Dormant"); }, value: (c) => (accountsState(c.accountType, c.accountsLastMadeUp) === "no_accounts" ? tx("app.exports.no-accounts-filed", "No accounts filed") : state(dormantState(c.accountType, c.dormant))) },
  confirmationNextDue: { get header() { return tx("app.exports.confirmation-due", "Confirmation due"); }, value: (c) => d(c.confirmationNextDue) },
  confirmationLastMadeUp: { get header() { return tx("app.exports.confirmation-made-up-to", "Confirmation made up to"); }, value: (c) => d(c.confirmationLastMadeUp) },
  confirmationOverdue: { get header() { return tx("app.exports.confirmation-overdue", "Confirmation overdue"); }, value: (c) => state(overdueState(c.status, c.confirmationOverdue, c.confirmationNextDue)) },
  hasDS01: { get header() { return tx("app.exports.ds01-filed", "DS01 filed"); }, value: (c) => yn(c.hasDS01) },
  ds01FiledAt: {
    get header() { return tx("app.exports.ds01-date", "DS01 date"); },
    value: (c) => {
      const s = ds01DateState(c.hasDS01, c.ds01FiledAt);
      return s === "date" ? d(c.ds01FiledAt) : s === "not_recorded" ? tx("app.exports.not-recorded", "Not recorded") : tx("app.exports.not-applicable", "Not applicable");
    },
  },

  singleDirector: { get header() { return tx("app.exports.single-director", "Single director"); }, value: (c, x) => officer(c, x)[1] },
  officersCoverage: { get header() { return tx("app.exports.officer-data", "Officer data"); }, value: (c) => (c.officersCoverage === "full" ? tx("app.exports.fetched", "Fetched") : c.officersCoverage === "unavailable" ? tx("app.exports.unavailable", "Unavailable") : tx("app.exports.not-fetched", "Not fetched")) },
  officersFetchedAt: { get header() { return tx("app.exports.officers-fetched", "Officers fetched"); }, value: (c) => (c.officersCoverage === "full" && c.officersFetchedAt ? d(c.officersFetchedAt) : tx("app.exports.not-fetched", "Not fetched")) },
  officersUnavailableReason: {
    get header() { return tx("app.exports.officer-data-issue", "Officer data issue"); },
    value: (c) => (c.officersCoverage === "unavailable" ? (c.officersUnavailableReason ? OFFICER_UNAVAILABLE_REASON[c.officersUnavailableReason] ?? prettySlug(c.officersUnavailableReason) : tx("app.exports.not-provided", "Not provided")) : c.officersCoverage === "full" ? tx("app.exports.not-applicable", "Not applicable") : tx("app.exports.not-fetched", "Not fetched")),
  },

  source: { get header() { return tx("app.exports.data-source", "Data source"); }, value: (c) => (c.source ? prettySlug(c.source) : "") },
  chLastFetchedAt: { get header() { return tx("app.exports.profile-fetched", "Profile fetched"); }, value: (c) => { const at = profileFetchedAt(c.source, c.chLastFetchedAt); return at ? d(at) : tx("app.exports.not-fetched", "Not fetched"); } },

  followed: { get header() { return tx("app.exports.followed", "Followed"); }, value: (_c, x) => yn(!!x.crm?.followed), crm: true },
  saved: { get header() { return tx("app.exports.saved", "Saved"); }, value: (_c, x) => yn(!!x.crm?.saved), crm: true },
  redFlagged: { get header() { return tx("app.exports.red-flagged", "Red flagged"); }, value: (_c, x) => yn(!!x.crm?.redFlagged), crm: true },
  trashed: { get header() { return tx("app.exports.in-trash", "In Trash"); }, value: (_c, x) => yn(!!x.crm?.trashed), crm: true },
};

export function needsCrmState(columns: readonly string[]): boolean {
  return columns.some((k) => EXPORT_COLUMNS[k]?.crm);
}

export function exportHeaders(columns: readonly string[]): string[] {
  return columns.map((k) => EXPORT_COLUMNS[k]?.header ?? k);
}

export function exportRow(c: Company, columns: readonly string[], x: ExportContext): (string | number)[] {
  return columns.map((k) => EXPORT_COLUMNS[k]?.value(c, x) ?? "");
}
