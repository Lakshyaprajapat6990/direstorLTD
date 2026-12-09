import type { FilterFieldDef } from "./types";
import { LETTER_OPTIONS } from "./nameLetter";
import { tx } from "@/lib/text/t";

// Matches the real Companies House `company_status` enum exactly
// (companieshouse/api-enumerations) — not an invented simplification.
export const COMPANY_STATUS_OPTIONS = [
  { value: "active", get label() { return tx("app.search.fields.active", "Active"); } },
  { value: "dissolved", get label() { return tx("app.search.fields.dissolved", "Dissolved"); } },
  { value: "liquidation", get label() { return tx("app.search.fields.liquidation", "Liquidation"); } },
  { value: "receivership", get label() { return tx("app.search.fields.receivership", "Receivership"); } },
  { value: "converted-closed", get label() { return tx("app.search.fields.converted-closed", "Converted / closed"); } },
  { value: "voluntary-arrangement", get label() { return tx("app.search.fields.voluntary-arrangement", "Voluntary arrangement"); } },
  { value: "insolvency-proceedings", get label() { return tx("app.search.fields.insolvency-proceedings", "Insolvency proceedings"); } },
  { value: "administration", get label() { return tx("app.search.fields.administration", "Administration"); } },
  { value: "open", get label() { return tx("app.search.fields.open", "Open"); } },
  { value: "closed", get label() { return tx("app.search.fields.closed", "Closed"); } },
  { value: "registered", get label() { return tx("app.search.fields.registered", "Registered"); } },
  { value: "removed", get label() { return tx("app.search.fields.removed", "Removed"); } },
];

// Company.type stores whatever raw company_type string Companies House
// returns (there are ~35 real values). This is a curated subset of the
// common ones for the filter dropdown — anything else still matches via
// the "contains" operator, it just isn't in this list.
export const COMPANY_TYPE_OPTIONS = [
  { value: "ltd", get label() { return tx("app.search.fields.private-limited-company", "Private limited company"); } },
  { value: "plc", get label() { return tx("app.search.fields.public-limited-company", "Public limited company"); } },
  { value: "llp", get label() { return tx("app.search.fields.limited-liability-partnership", "Limited liability partnership"); } },
  { value: "limited-partnership", get label() { return tx("app.search.fields.limited-partnership", "Limited partnership"); } },
  { value: "private-unlimited", get label() { return tx("app.search.fields.private-unlimited-company", "Private unlimited company"); } },
  { value: "community-interest-company", get label() { return tx("app.search.fields.community-interest-company", "Community interest company"); } },
  { value: "scottish-partnership", get label() { return tx("app.search.fields.scottish-partnership", "Scottish partnership"); } },
  { value: "uk-establishment", get label() { return tx("app.search.fields.uk-establishment-overseas-company", "UK establishment (overseas company)"); } },
];

// Declarative registry: every filterable Companies House attribute the
// product exposes today. Add a row here (+ a branch in compile.ts if the
// field needs custom SQL, e.g. a derived value) to add a new filter —
// nothing else in the report builder needs to change.
export const COMPANY_FILTER_FIELDS: FilterFieldDef[] = [
  {
    key: "name",
    get label() { return tx("app.search.fields.company-name", "Company name"); },
    type: "string",
    operators: ["contains", "equals", "startsWith"],
    group: "Identity",
  },
  {
    key: "nameLetter",
    get label() { return tx("app.search.fields.company-name-starts-with-letter", "Company name starts with letter"); },
    type: "enum",
    operators: ["equals"],
    options: LETTER_OPTIONS,
    group: "Identity",
    get description() { return tx("app.search.fields.the-same-as-the-a-to", "The same as the A to Z bar on the Companies page."); },
  },
  {
    key: "companyNumber",
    get label() { return tx("app.search.fields.company-number", "Company number"); },
    type: "string",
    operators: ["equals", "contains", "startsWith"],
    group: "Identity",
  },
  {
    key: "status",
    get label() { return tx("app.search.fields.status", "Status"); },
    type: "enum",
    operators: ["equals"],
    options: COMPANY_STATUS_OPTIONS,
    group: "Identity",
  },
  {
    key: "type",
    get label() { return tx("app.search.fields.company-type", "Company type"); },
    type: "enum",
    operators: ["equals"],
    options: COMPANY_TYPE_OPTIONS,
    group: "Identity",
  },
  {
    key: "dormant",
    get label() { return tx("app.search.fields.dormant", "Dormant"); },
    type: "boolean",
    operators: ["isTrue", "isFalse"],
    group: "Filing status",
  },
  {
    key: "companyAgeYears",
    get label() { return tx("app.search.fields.company-age-years", "Company age (years)"); },
    type: "number",
    operators: ["between", "gt", "gte", "lt", "lte"],
    group: "Identity",
    get description() { return tx("app.search.fields.derived-from-incorporation-date", "Derived from incorporation date"); },
  },
  {
    key: "incorporationDate",
    get label() { return tx("app.search.fields.incorporation-date", "Incorporation date"); },
    type: "date",
    operators: ["before", "after", "dateBetween"],
    group: "Identity",
  },
  {
    key: "registeredPostcode",
    get label() { return tx("app.search.fields.postcode", "Postcode"); },
    type: "string",
    operators: ["startsWith", "contains", "equals"],
    group: "Address",
    placeholder: "e.g. SW1A",
  },
  {
    key: "registeredCity",
    get label() { return tx("app.search.fields.city-town", "City / town"); },
    type: "string",
    operators: ["contains", "equals"],
    group: "Address",
  },
  {
    key: "registeredCounty",
    get label() { return tx("app.search.fields.county", "County"); },
    type: "string",
    operators: ["contains", "equals"],
    group: "Address",
  },
  {
    key: "directorCount",
    get label() { return tx("app.search.fields.director-count", "Director count"); },
    type: "number",
    operators: ["equals", "gt", "gte", "lt", "lte", "between"],
    group: "Directors",
  },
  {
    key: "singleDirector",
    get label() { return tx("app.search.fields.single-director", "Single director"); },
    type: "boolean",
    operators: ["isTrue", "isFalse"],
    group: "Directors",
  },
  {
    key: "accountsOverdue",
    get label() { return tx("app.search.fields.late-filing-accounts", "Late filing (accounts)"); },
    type: "boolean",
    operators: ["isTrue", "isFalse"],
    group: "Filing status",
  },
  {
    key: "confirmationOverdue",
    get label() { return tx("app.search.fields.late-confirmation-statement", "Late confirmation statement"); },
    type: "boolean",
    operators: ["isTrue", "isFalse"],
    group: "Filing status",
  },
  {
    key: "accountsNextDue",
    get label() { return tx("app.search.fields.accounts-next-due", "Accounts next due"); },
    type: "date",
    operators: ["before", "after", "dateBetween"],
    group: "Filing status",
  },
  {
    key: "accountsLastMadeUp",
    get label() { return tx("app.search.fields.accounts-last-made-up-to", "Accounts last made up to"); },
    type: "date",
    operators: ["before", "after", "dateBetween"],
    group: "Filing status",
    get description() { return tx("app.search.fields.end-date-of-the-last-accounts", "End date of the last accounts filed. Companies with no accounts filed never match."); },
  },
  {
    key: "confirmationNextDue",
    get label() { return tx("app.search.fields.confirmation-statement-due", "Confirmation statement due"); },
    type: "date",
    operators: ["before", "after", "dateBetween"],
    group: "Filing status",
  },
  {
    key: "confirmationLastMadeUp",
    get label() { return tx("app.search.fields.confirmation-last-made-up", "Confirmation last made up"); },
    type: "date",
    operators: ["before", "after", "dateBetween"],
    group: "Filing status",
    get description() { return tx("app.search.fields.companies-that-have-never-filed-a", "Companies that have never filed a confirmation statement never match."); },
  },
  {
    key: "hasDS01",
    get label() { return tx("app.search.fields.ds01-filed-strike-off", "DS01 filed (strike-off)"); },
    type: "boolean",
    operators: ["isTrue", "isFalse"],
    group: "Filing status",
  },
  {
    key: "followed",
    get label() { return tx("app.search.fields.followed", "Followed"); },
    type: "boolean",
    operators: ["isTrue", "isFalse"],
    group: "My CRM",
    get description() { return tx("app.search.fields.your-own-followed-companies", "Your own followed companies"); },
  },
  {
    key: "saved",
    get label() { return tx("app.search.fields.saved", "Saved"); },
    type: "boolean",
    operators: ["isTrue", "isFalse"],
    group: "My CRM",
    get description() { return tx("app.search.fields.your-own-saved-companies", "Your own saved companies"); },
  },
  {
    key: "redFlagged",
    get label() { return tx("app.search.fields.red-flagged", "Red flagged"); },
    type: "boolean",
    operators: ["isTrue", "isFalse"],
    group: "My CRM",
    get description() { return tx("app.search.fields.your-own-red-flagged-companies", "Your own red-flagged companies"); },
  },
  {
    key: "sicCodes",
    get label() { return tx("app.search.fields.sic-code", "SIC code"); },
    type: "string",
    operators: ["contains"],
    group: "Identity",
    placeholder: "e.g. 62012",
  },
  {
    key: "dissolutionDate",
    get label() { return tx("app.search.fields.dissolved-date", "Dissolved date"); },
    type: "date",
    operators: ["before", "after", "dateBetween"],
    group: "Identity",
  },
  {
    key: "registeredAddress1",
    get label() { return tx("app.search.fields.address-line-1", "Address line 1"); },
    type: "string",
    operators: ["contains"],
    group: "Address",
  },
  {
    key: "registeredAddress2",
    get label() { return tx("app.search.fields.address-line-2", "Address line 2"); },
    type: "string",
    operators: ["contains"],
    group: "Address",
  },
];

export function getFieldDef(key: string): FilterFieldDef | undefined {
  return COMPANY_FILTER_FIELDS.find((f) => f.key === key);
}

export const OPERATOR_LABELS: Record<string, string> = {
  equals: "is",
  notEquals: "is not",
  contains: "contains",
  startsWith: "starts with",
  gt: "greater than",
  gte: "at least",
  lt: "less than",
  lte: "at most",
  between: "between",
  before: "before",
  after: "after",
  dateBetween: "between",
  isTrue: "yes",
  isFalse: "no",
  in: "is one of",
};

// The group names above are internal (used for icons and ordering). This is the heading shown for a group, editable in the CMS.
export function groupLabel(group: string): string {
  switch (group) {
    case "Identity":
      return tx("app.search.fields.identity", "Identity");
    case "Filing status":
      return tx("app.search.fields.filing-status", "Filing status");
    case "Address":
      return tx("app.search.fields.address", "Address");
    case "Directors":
      return tx("app.search.fields.directors", "Directors");
    case "My CRM":
      return tx("app.search.fields.my-crm", "My CRM");
    default:
      return group;
  }
}
