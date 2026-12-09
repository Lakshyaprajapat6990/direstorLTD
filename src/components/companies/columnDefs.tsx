import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { companyAgeYears, formatAddress, formatDateOnly, STATUS_LABELS, STATUS_TONE, typeLabel } from "@/lib/data/format";
import { directorDisplay } from "@/lib/data/director-display";
import { OFFICER_UNAVAILABLE_REASON, dormantState, ds01DateState, overdueState, postcodeArea, prettySlug, profileFetchedAt, sicList, statusDetailState, accountsState, type YesNoState } from "@/lib/columns/cellRules";
import { getField } from "@/lib/columns/catalogue";
import type { SortableField } from "@/lib/data/companies";
import type { CompanyRow } from "./ResultsTable";
import { tx } from "@/lib/text/t";

// How each displayable catalogue field is drawn in the company table. The Company column (sticky) is drawn by
// ResultsTable itself. Cells that exist today keep their exact markup. A cell never shows a false zero: blank,
// unknown and not-applicable values use the wording agreed with the product owner.

const PUBLIC_COMPANY_URL = "https://find-and-update.company-information.service.gov.uk/company";

export interface ColumnRenderer {
  header: string;
  hint: string;
  sortKey?: SortableField;
  // Sorts on sortKey's column but in the opposite direction (Age is the mirror of Incorporated: youngest = newest).
  sortInverted?: boolean;
  tdClass: string;
  render: (row: CompanyRow) => React.ReactNode;
}

function Muted({ label, title }: { label: string; title?: string }) {
  return (
    <span className="text-xs text-slate-400" title={title}>
      {label}
    </span>
  );
}

const Dash = () => <span className="text-slate-300">—</span>;

function text(value: string | null | undefined, title?: string) {
  return value ? <span title={title ?? value}>{value}</span> : <Dash />;
}

function date(value: string | null | undefined, missing: React.ReactNode = <Dash />) {
  return value ? <>{formatDateOnly(value)}</> : <>{missing}</>;
}

function yesNo(state: YesNoState, yesTone: "red" | "amber" | "slate" | "green" = "slate", unknownTitle = tx("app.companies.not-enough-data-to-say", "Not enough data to say")) {
  if (state === "yes") return <Badge tone={yesTone}>{tx("app.companies.yes", "Yes")}</Badge>;
  if (state === "no") return <span className="text-slate-500">{tx("app.companies.no", "No")}</span>;
  if (state === "not_applicable") return <Muted label={tx("app.companies.not-applicable", "Not applicable")} title={tx("app.companies.only-active-companies-have-a-filing", "Only active companies have a filing duty")} />;
  return <Muted label={tx("app.companies.unknown", "Unknown")} title={unknownTitle} />;
}

const base = "px-3 py-2";
const nowrap = "whitespace-nowrap px-3 py-2 tabular-nums text-slate-600";

export const COLUMN_RENDERERS: Record<string, ColumnRenderer> = {
  // ---- the nine columns the table has always had (markup unchanged) ----
  companyNumber: {
    get header() { return tx("app.companies.company-no", "Company No."); },
    get hint() { return tx("app.companies.sort-by-company-number-ascending-descending", "Sort by company number, ascending / descending"); },
    sortKey: "companyNumber",
    tdClass: "px-3 py-2 font-mono text-xs",
    render: (row) => (
      <Link href={`/companies/${row.id}`} className="text-slate-600 underline-offset-2 hover:text-indigo-700 hover:underline">
        {row.companyNumber}
      </Link>
    ),
  },
  status: {
    get header() { return tx("app.companies.status", "Status"); },
    get hint() { return tx("app.companies.sort-by-company-status", "Sort by company status"); },
    sortKey: "status",
    tdClass: base,
    render: (row) => <Badge tone={STATUS_TONE[row.status]}>{STATUS_LABELS[row.status]}</Badge>,
  },
  type: {
    get header() { return tx("app.companies.type", "Type"); },
    get hint() { return tx("app.companies.sort-by-legal-type-companies-house", "Sort by legal type (Companies House company type)"); },
    sortKey: "type",
    tdClass: "max-w-[170px] truncate whitespace-nowrap px-3 py-2 text-slate-600",
    render: (row) => (row.type ? <span title={typeLabel(row.type)}>{typeLabel(row.type)}</span> : "—"),
  },
  incorporationDate: {
    get header() { return tx("app.companies.incorporated", "Incorporated"); },
    get hint() { return tx("app.companies.sort-by-incorporation-date", "Sort by incorporation date"); },
    sortKey: "incorporationDate",
    tdClass: nowrap,
    render: (row) => formatDateOnly(row.incorporationDate),
  },
  registeredCity: {
    get header() { return tx("app.companies.city-town", "City / town"); },
    get hint() { return tx("app.companies.sort-by-registered-city-town-a", "Sort by registered city / town, A → Z / Z → A (companies with no city listed last)"); },
    sortKey: "registeredCity",
    tdClass: "max-w-[140px] truncate whitespace-nowrap px-3 py-2 text-slate-700",
    render: (row) => (row.registeredCity ? <span title={row.registeredCity}>{row.registeredCity}</span> : <Dash />),
  },
  registeredPostcode: {
    get header() { return tx("app.companies.postcode", "Postcode"); },
    get hint() { return tx("app.companies.sort-by-registered-postcode-a-z", "Sort by registered postcode, A → Z / Z → A (companies with no postcode listed last)"); },
    sortKey: "registeredPostcode",
    tdClass: "whitespace-nowrap px-3 py-2 font-mono text-xs text-slate-700",
    render: (row) => (row.registeredPostcode ? row.registeredPostcode : <Dash />),
  },
  directorCount: {
    get header() { return tx("app.companies.directors", "Directors"); },
    get hint() { return tx("app.companies.sort-by-director-count-companies-whose", "Sort by director count. Companies whose officers are not fetched or unavailable always come last, never as 0."); },
    sortKey: "directorCount",
    tdClass: "px-3 py-2 text-slate-600",
    render: (row) => {
      const d = directorDisplay(row);
      if (d.state !== "fetched") {
        return (
          <span className="text-xs text-slate-400" title={d.tooltip}>
            {d.label}
          </span>
        );
      }
      return (
        <span title={d.tooltip ?? undefined}>
          {d.label}
          {d.single && (
            <Badge tone="amber" className="ml-1.5">
              {tx("app.companies.single", "Single")}
            </Badge>
          )}
          {d.freshness !== "fresh" && (
            <Badge tone="slate" className="ml-1.5">
              {d.freshness === "dirty" ? tx("app.companies.update-pending", "Update pending") : tx("app.companies.not-recently-verified", "Not recently verified")}
            </Badge>
          )}
        </span>
      );
    },
  },
  filingSummary: {
    get header() { return tx("app.companies.filing", "Filing"); },
    get hint() { return tx("app.companies.sort-by-filing-position-ds01-filed", "Sort by filing position: DS01 filed, late accounts, then accounts due date (no due date last)"); },
    sortKey: "filing",
    tdClass: base,
    render: (row) => (
      <div className="flex flex-wrap gap-1">
        {row.accountsOverdue && <Badge tone="red">{tx("app.companies.late-accounts", "Late accounts")}</Badge>}
        {row.hasDS01 && <Badge tone="amber">DS01</Badge>}
        {!row.accountsOverdue && !row.hasDS01 && <span className="text-slate-400">—</span>}
      </div>
    ),
  },

  // ---- identity ----
  statusDetail: {
    sortKey: "statusDetail",
    get header() { return tx("app.companies.status-detail", "Status detail"); },
    get hint() { return tx("app.companies.status-detail-hint", "Extra status detail. Known only for companies whose profile has been fetched, plus proposals to strike off. Not fetched = profile not fetched yet; None recorded = fetched, no detail."); },
    tdClass: "whitespace-nowrap px-3 py-2 text-slate-600",
    render: (row) => {
      if (row.statusDetail) return prettySlug(row.statusDetail);
      return statusDetailState(row.source) === "none_recorded" ? (
        <Muted label={tx("app.companies.none-recorded", "None recorded")} title={tx("app.companies.the-companies-house-profile-was-fetched", "The Companies House profile was fetched and carries no status detail")} />
      ) : (
        <Muted label={tx("app.companies.not-fetched", "Not fetched")} title={tx("app.companies.the-register-extract-only-identifies-proposals", "The register extract only identifies proposals to strike off. The Companies House profile has not been fetched, so any other status detail is not known yet")} />
      );
    },
  },
  companyAgeYears: {
    get header() { return tx("app.companies.age", "Age"); },
    get hint() { return tx("app.companies.whole-years-since-incorporation-sorts-by", "Whole years since incorporation. Sorts by incorporation date: youngest first, then oldest first."); },
    sortKey: "incorporationDate",
    sortInverted: true,
    tdClass: nowrap,
    render: (row) => `${companyAgeYears(row.incorporationDate)} yrs`,
  },
  dissolutionDate: {
    sortKey: "dissolutionDate",
    get header() { return tx("app.companies.dissolved", "Dissolved"); },
    get hint() { return tx("app.companies.date-the-company-was-dissolved-empty", "Date the company was dissolved. Empty for almost every company in the register file."); },
    tdClass: nowrap,
    render: (row) => (row.status === "dissolved" ? date(row.dissolutionDate, <Muted label={tx("app.companies.not-provided", "Not provided")} />) : <Muted label={tx("app.companies.not-applicable", "Not applicable")} />),
  },
  chLink: {
    get header() { return tx("app.companies.companies-house", "Companies House"); },
    get hint() { return tx("app.companies.open-this-company-on-find-and", "Open this company on Find and update company information"); },
    tdClass: base,
    render: (row) => (
      <a
        href={`${PUBLIC_COMPANY_URL}/${encodeURIComponent(row.companyNumber)}`}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1 text-xs font-medium text-indigo-700 hover:underline"
      >
        View <ExternalLink className="h-3 w-3" aria-hidden />
      </a>
    ),
  },

  // ---- address ----
  registeredAddress1: { sortKey: "registeredAddress1", get header() { return tx("app.companies.address-line-1", "Address line 1"); }, get hint() { return tx("app.companies.first-line-of-the-registered-office", "First line of the registered office address"); }, tdClass: "max-w-[220px] truncate whitespace-nowrap px-3 py-2 text-slate-700", render: (row) => text(row.registeredAddress1 as string | undefined) },
  registeredAddress2: { sortKey: "registeredAddress2", get header() { return tx("app.companies.address-line-2", "Address line 2"); }, get hint() { return tx("app.companies.second-line-of-the-registered-office", "Second line of the registered office address"); }, tdClass: "max-w-[200px] truncate whitespace-nowrap px-3 py-2 text-slate-700", render: (row) => text(row.registeredAddress2) },
  registeredCounty: { sortKey: "registeredCounty", get header() { return tx("app.companies.county", "County"); }, get hint() { return tx("app.companies.registered-office-county-blank-for-most", "Registered office county (blank for most companies)"); }, tdClass: "max-w-[140px] truncate whitespace-nowrap px-3 py-2 text-slate-700", render: (row) => text(row.registeredCounty) },
  postcodeArea: { get header() { return tx("app.companies.postcode-area", "Postcode area"); }, get hint() { return tx("app.companies.outward-part-of-the-postcode", "Outward part of the postcode"); }, tdClass: "whitespace-nowrap px-3 py-2 font-mono text-xs text-slate-700", render: (row) => text(postcodeArea(row.registeredPostcode)) },
  fullAddress: {
    get header() { return tx("app.companies.full-address", "Full address"); },
    get hint() { return tx("app.companies.all-registered-address-lines", "All registered address lines"); },
    tdClass: "max-w-[320px] truncate whitespace-nowrap px-3 py-2 text-slate-700",
    render: (row) => {
      const a = formatAddress({
        registeredAddress1: row.registeredAddress1 ?? "",
        registeredAddress2: row.registeredAddress2,
        registeredCity: row.registeredCity ?? "",
        registeredPostcode: row.registeredPostcode ?? "",
        registeredCounty: row.registeredCounty,
      });
      return text(a);
    },
  },

  // ---- classification ----
  sicCodes: { sortKey: "sicCodes", get header() { return tx("app.companies.sic-codes", "SIC codes"); }, get hint() { return tx("app.companies.standard-industrial-classification-codes", "Standard Industrial Classification codes"); }, tdClass: "max-w-[180px] truncate whitespace-nowrap px-3 py-2 font-mono text-xs text-slate-700", render: (row) => text(sicList(row.sicCodes).join(", ")) },
  sicFirst: { get header() { return tx("app.companies.main-sic", "Main SIC"); }, get hint() { return tx("app.companies.first-listed-sic-code", "First listed SIC code"); }, tdClass: "whitespace-nowrap px-3 py-2 font-mono text-xs text-slate-700", render: (row) => text(sicList(row.sicCodes)[0]) },
  sicCount: { get header() { return tx("app.companies.sic-count", "SIC count"); }, get hint() { return tx("app.companies.number-of-sic-codes", "Number of SIC codes"); }, tdClass: nowrap, render: (row) => (sicList(row.sicCodes).length || <Dash />) },

  // ---- filing & compliance ----
  accountsNextDue: {
    sortKey: "accountsNextDue",
    get header() { return tx("app.companies.accounts-due", "Accounts due"); },
    get hint() { return tx("app.companies.date-the-next-accounts-are-due", "Date the next accounts are due."); },
    tdClass: nowrap,
    render: (row) => date(row.accountsNextDue),
  },
  accountsLastMadeUp: {
    sortKey: "accountsLastMadeUp",
    get header() { return tx("app.companies.accounts-made-up-to", "Accounts made up to"); },
    get hint() { return tx("app.companies.end-of-the-last-accounting-period", "End of the last accounting period filed"); },
    tdClass: nowrap,
    render: (row) => date(row.accountsLastMadeUp, <Muted label={tx("app.companies.not-provided", "Not provided")} title={tx("app.companies.companies-house-shows-no-accounts-made", "Companies House shows no accounts made up. This usually means none have been filed yet.")} />),
  },
  accountsOverdue: {
    sortKey: "accountsOverdue",
    get header() { return tx("app.companies.accounts-overdue", "Accounts overdue"); },
    get hint() { return tx("app.companies.yes-when-an-active-company-s", "Yes when an active company's accounts due date has passed. Updated daily."); },
    tdClass: base,
    render: (row) => yesNo(overdueState(row.status, row.accountsOverdue, row.accountsNextDue), "red", tx("app.companies.this-active-company-has-no-accounts", "This active company has no accounts due date on record")),
  },
  accountType: {
    sortKey: "accountType",
    get header() { return tx("app.companies.accounts-type", "Accounts type"); },
    get hint() { return tx("app.companies.type-of-the-last-accounts-filed", "Type of the last accounts filed"); },
    tdClass: "whitespace-nowrap px-3 py-2 text-slate-600",
    render: (row) => {
      const s = accountsState(row.accountType, row.accountsLastMadeUp);
      if (s === "has_type") return prettySlug(row.accountType);
      return s === "no_accounts" ? <Muted label={tx("app.companies.no-accounts-filed", "No accounts filed")} title={tx("app.companies.the-register-shows-no-accounts-made", "The register shows no accounts made up to a date for this company yet")} /> : <Muted label={tx("app.companies.not-recorded", "Not recorded")} title={tx("app.companies.accounts-have-been-filed-but-the", "Accounts have been filed, but the register does not give their type")} />;
    },
  },
  dormant: {
    sortKey: "dormant",
    get header() { return tx("app.companies.dormant", "Dormant"); },
    get hint() { return tx("app.companies.yes-when-the-last-accounts-filed", "Yes when the last accounts filed were dormant accounts"); },
    tdClass: base,
    render: (row) =>
      accountsState(row.accountType, row.accountsLastMadeUp) === "no_accounts" ? (
        <Muted label={tx("app.companies.no-accounts-filed", "No accounts filed")} title={tx("app.companies.dormancy-is-read-from-the-last", "Dormancy is read from the last accounts filed, and none are on the register yet")} />
      ) : (
        yesNo(dormantState(row.accountType, !!row.dormant), "slate", tx("app.companies.accounts-have-been-filed-but-their", "Accounts have been filed, but their type is not recorded, so dormancy cannot be told"))
      ),
  },
  confirmationNextDue: { sortKey: "confirmationNextDue", get header() { return tx("app.companies.confirmation-due", "Confirmation due"); }, get hint() { return tx("app.companies.date-the-next-confirmation-statement-is", "Date the next confirmation statement is due"); }, tdClass: nowrap, render: (row) => date(row.confirmationNextDue) },
  confirmationLastMadeUp: { sortKey: "confirmationLastMadeUp", get header() { return tx("app.companies.confirmation-made-up-to", "Confirmation made up to"); }, get hint() { return tx("app.companies.date-the-last-confirmation-statement-was", "Date the last confirmation statement was made up to"); }, tdClass: nowrap, render: (row) => date(row.confirmationLastMadeUp) },
  confirmationOverdue: {
    sortKey: "confirmationOverdue",
    get header() { return tx("app.companies.confirmation-overdue", "Confirmation overdue"); },
    get hint() { return tx("app.companies.yes-when-an-active-company-s-2", "Yes when an active company's confirmation statement is late. Updated daily."); },
    tdClass: base,
    render: (row) => yesNo(overdueState(row.status, !!row.confirmationOverdue, row.confirmationNextDue), "red", tx("app.companies.this-active-company-has-no-confirmation", "This active company has no confirmation due date on record")),
  },
  hasDS01: { sortKey: "hasDS01", get header() { return tx("app.companies.ds01-filed", "DS01 filed"); }, get hint() { return tx("app.companies.whether-an-application-to-strike-the", "Whether an application to strike the company off has been filed"); }, tdClass: base, render: (row) => yesNo(row.hasDS01 ? "yes" : "no", "amber") },
  ds01FiledAt: {
    sortKey: "ds01FiledAt",
    get header() { return tx("app.companies.ds01-date", "DS01 date"); },
    get hint() { return tx("app.companies.date-the-ds01-filing-was-seen", "Date the DS01 filing was seen on the live filing stream"); },
    tdClass: nowrap,
    render: (row) => {
      const s = ds01DateState(row.hasDS01, row.ds01FiledAt);
      if (s === "date") return formatDateOnly(row.ds01FiledAt);
      if (s === "not_recorded") return <Muted label={tx("app.companies.not-recorded", "Not recorded")} title={tx("app.companies.strike-off-is-shown-on-the", "Strike-off is shown on the register, but the filing date was not seen on the live stream")} />;
      return <Muted label={tx("app.companies.not-applicable", "Not applicable")} />;
    },
  },

  // ---- officers ----
  singleDirector: {
    sortKey: "singleDirector",
    get header() { return tx("app.companies.single-director", "Single director"); },
    get hint() { return tx("app.companies.whether-the-company-has-exactly-one", "Whether the company has exactly one confirmed director"); },
    tdClass: base,
    render: (row) => {
      const d = directorDisplay(row);
      if (d.state !== "fetched") return <Muted label={d.label} title={d.tooltip} />;
      return yesNo(d.single ? "yes" : "no", "amber");
    },
  },
  officersCoverage: {
    sortKey: "officersCoverage",
    get header() { return tx("app.companies.officer-data", "Officer data"); },
    get hint() { return tx("app.companies.fetched-not-fetched-or-unavailable", "Fetched, Not fetched or Unavailable"); },
    tdClass: "whitespace-nowrap px-3 py-2 text-slate-600",
    render: (row) => {
      const d = directorDisplay(row);
      return d.state === "fetched" ? tx("app.companies.fetched", "Fetched") : <Muted label={d.label} title={d.tooltip} />;
    },
  },
  officersFetchedAt: {
    sortKey: "officersFetchedAt",
    get header() { return tx("app.companies.officers-fetched", "Officers fetched"); },
    get hint() { return tx("app.companies.when-the-officers-were-last-verified", "When the officers were last verified"); },
    tdClass: nowrap,
    render: (row) => (row.officersCoverage === "full" && row.officersFetchedAt ? formatDateOnly(row.officersFetchedAt) : <Muted label={tx("app.companies.not-fetched", "Not fetched")} title={tx("app.companies.officer-data-has-not-been-fetched", "Officer data has not been fetched yet")} />),
  },
  officersUnavailableReason: {
    sortKey: "officersUnavailableReason",
    get header() { return tx("app.companies.officer-data-issue", "Officer data issue"); },
    get hint() { return tx("app.companies.why-companies-house-has-no-officer", "Why Companies House has no officer data for the company"); },
    tdClass: "whitespace-nowrap px-3 py-2 text-slate-600",
    render: (row) =>
      row.officersCoverage === "unavailable" ? (
        row.officersUnavailableReason ? OFFICER_UNAVAILABLE_REASON[row.officersUnavailableReason] ?? prettySlug(row.officersUnavailableReason) : <Muted label={tx("app.companies.not-provided", "Not provided")} />
      ) : row.officersCoverage === "full" ? (
        <Muted label={tx("app.companies.not-applicable", "Not applicable")} title={tx("app.companies.officer-data-was-fetched-so-there", "Officer data was fetched, so there is no issue to explain")} />
      ) : (
        <Muted label={tx("app.companies.not-fetched", "Not fetched")} title={tx("app.companies.officer-data-has-not-been-fetched-2", "Officer data has not been fetched yet, so it is not known whether there is an issue")} />
      ),
  },

  // ---- provenance ----
  source: { sortKey: "source", get header() { return tx("app.companies.data-source", "Data source"); }, get hint() { return tx("app.companies.where-the-record-came-from", "Where the record came from"); }, tdClass: "whitespace-nowrap px-3 py-2 text-slate-600", render: (row) => (row.source ? prettySlug(row.source) : <Dash />) },
  chLastFetchedAt: {
    sortKey: "chLastFetchedAt",
    get header() { return tx("app.companies.profile-fetched", "Profile fetched"); },
    get hint() { return tx("app.companies.when-the-company-profile-was-last", "When the company profile was last fetched from Companies House"); },
    tdClass: nowrap,
    render: (row) => {
      const at = profileFetchedAt(row.source, row.chLastFetchedAt);
      return at ? formatDateOnly(at) : <Muted label={tx("app.companies.not-fetched", "Not fetched")} title={tx("app.companies.the-companies-house-profile-has-not", "The Companies House profile has not been fetched for this company (the bulk file only supplied its register entry)")} />;
    },
  },

  // ---- my CRM (your own markers) ----
  followed: { get header() { return tx("app.companies.followed", "Followed"); }, get hint() { return tx("app.companies.whether-you-follow-the-company", "Whether you follow the company"); }, tdClass: base, render: (row) => yesNo(row.followed ? "yes" : "no", "amber") },
  saved: { get header() { return tx("app.companies.saved", "Saved"); }, get hint() { return tx("app.companies.whether-you-have-saved-the-company", "Whether you have saved the company"); }, tdClass: base, render: (row) => yesNo(row.saved ? "yes" : "no", "slate") },
  redFlagged: { get header() { return tx("app.companies.red-flagged", "Red flagged"); }, get hint() { return tx("app.companies.your-own-red-flag-not-an", "Your own red flag, not an official status"); }, tdClass: base, render: (row) => yesNo(row.redFlagged ? "yes" : "no", "red") },
  trashed: { get header() { return tx("app.companies.in-trash", "In Trash"); }, get hint() { return tx("app.companies.whether-you-moved-the-company-to", "Whether you moved the company to Trash"); }, tdClass: base, render: (row) => yesNo(row.trashed ? "yes" : "no", "slate") },
};

export function rendererFor(key: string): ColumnRenderer | null {
  if (key === "name") return null; // drawn by ResultsTable (sticky)
  const def = getField(key);
  if (!def || !def.selectable) return null;
  return COLUMN_RENDERERS[key] ?? null;
}
