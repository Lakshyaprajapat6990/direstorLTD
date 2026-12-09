import type { UserRole } from "@/lib/types";
import { tx } from "@/lib/text/t";

// Granular permissions. The catalogue below is the single source of truth: the create/edit-user UI renders it, the
// server checks keys from it, and nothing is listed that is not enforced somewhere (see the "Enforced in" notes).
//
// Storage: User.permissions is a JSON array of keys, or NULL meaning "the role's default set" - so every account that
// existed before permissions were introduced keeps exactly the access it had. SUPER_ADMIN always has everything and
// can never be restricted (it is also the only role that may change permissions or system configuration).

export type PermissionGroup = "Company data" | "Reports" | "CRM and collaboration" | "Administration";

export interface PermissionDef {
  key: string;
  label: string;
  description: string;
  group: PermissionGroup;
}

export const PERMISSIONS = [
  // Company data
  { key: "companies.view", group: "Company data", get label() { return tx("app.admin.permissions.view-and-search-companies", "View and search companies"); }, get description() { return tx("app.admin.permissions.companies-list-search-box-company-pages", "Companies list, search box, company pages. Enforced in: search API, company pages, export."); } },
  { key: "companies.advancedSearch", group: "Company data", get label() { return tx("app.admin.permissions.advanced-search-and-and-or-filters", "Advanced Search and AND / OR filters"); }, get description() { return tx("app.admin.permissions.the-advanced-search-page-and-any", "The Advanced Search page and any filter using OR or nested groups (also in the Report Builder)."); } },
  { key: "companies.directors", group: "Company data", get label() { return tx("app.admin.permissions.view-director-information", "View director information"); }, get description() { return tx("app.admin.permissions.officers-and-director-details-on-company", "Officers and director details on company pages and the director refresh API."); } },
  { key: "crm.manage", group: "Company data", get label() { return tx("app.admin.permissions.follow-save-flag-and-trash-companies", "Follow, save, flag and trash companies"); }, get description() { return tx("app.admin.permissions.the-followed-saved-red-flagged-and", "The Followed, Saved, Red flagged and Trash markers, including bulk changes."); } },

  // Reports
  { key: "reports.create", group: "Reports", get label() { return tx("app.admin.permissions.create-reports", "Create reports"); }, get description() { return tx("app.admin.permissions.report-builder-and-saving-a-new", "Report Builder and saving a new report."); } },
  { key: "reports.viewOwn", group: "Reports", get label() { return tx("app.admin.permissions.view-their-own-reports", "View their own reports"); }, get description() { return tx("app.admin.permissions.saved-reports-list-and-report-pages", "Saved Reports list and report pages they own."); } },
  { key: "reports.edit", group: "Reports", get label() { return tx("app.admin.permissions.edit-and-delete-their-own-reports", "Edit and delete their own reports"); }, description: "Changing a saved report's name, conditions, columns, daily refresh; deleting it; refreshing it." },
  { key: "reports.exportCsv", group: "Reports", get label() { return tx("app.admin.permissions.export-csv", "Export CSV"); }, get description() { return tx("app.admin.permissions.csv-downloads-of-companies-and-reports", "CSV downloads of companies and reports."); } },
  { key: "reports.exportDocs", group: "Reports", get label() { return tx("app.admin.permissions.download-pdf-and-word", "Download PDF and Word"); }, get description() { return tx("app.admin.permissions.pdf-and-word-downloads-of-a", "PDF and Word downloads of a saved report."); } },
  { key: "reports.share", group: "Reports", get label() { return tx("app.admin.permissions.share-reports", "Share reports"); }, description: "The Share menu on a report (links are never public; recipients still need access)." },
  { key: "reports.viewOthers", group: "Reports", get label() { return tx("app.admin.permissions.view-other-users-reports", "View other users' reports"); }, get description() { return tx("app.admin.permissions.open-any-user-s-saved-report", "Open any user's saved report, including its exports."); } },

  // CRM and collaboration
  { key: "crm.notes", group: "CRM and collaboration", get label() { return tx("app.admin.permissions.notes-follow-ups-and-contact-log", "Notes, follow-ups and contact log"); }, get description() { return tx("app.admin.permissions.adding-notes-and-follow-ups-managing", "Adding notes and follow-ups, managing contacts and recording contact outcomes."); } },
  { key: "calendar.use", group: "CRM and collaboration", get label() { return tx("app.admin.permissions.calendar", "Calendar"); }, get description() { return tx("app.admin.permissions.the-calendar-page-and-calendar-connections", "The Calendar page and calendar connections."); } },
  { key: "timesheets.submit", group: "CRM and collaboration", get label() { return tx("app.admin.permissions.submit-timesheets", "Submit timesheets"); }, get description() { return tx("app.admin.permissions.report-their-own-working-hours-for", "Report their own working hours for approval."); } },
  { key: "work.assigned", group: "CRM and collaboration", get label() { return tx("app.admin.permissions.receive-assigned-work", "Receive assigned work"); }, get description() { return tx("app.admin.permissions.be-assigned-companies-to-work-on", "Be assigned companies to work on and see their own work queue."); } },

  // Administration (a supervisor sees only their own team)
  { key: "staff.view", group: "Administration", get label() { return tx("app.admin.permissions.view-the-staff-directory", "View the staff directory"); }, get description() { return tx("app.admin.permissions.staff-list-and-profiles-for-their", "Staff list and profiles for their own team."); } },
  { key: "staff.activity", group: "Administration", get label() { return tx("app.admin.permissions.view-staff-activity-and-monitoring-reports", "View staff activity and monitoring reports"); }, get description() { return tx("app.admin.permissions.sessions-activity-timeline-and-period-reports", "Sessions, activity timeline and period reports for their own team."); } },
  { key: "staff.manage", group: "Administration", get label() { return tx("app.admin.permissions.manage-staff-accounts", "Manage staff accounts"); }, get description() { return tx("app.admin.permissions.create-user-accounts-and-activate-deactivate", "Create user accounts and activate / deactivate users in their team."); } },
  { key: "team.assign", group: "Administration", get label() { return tx("app.admin.permissions.assign-work-to-staff", "Assign work to staff"); }, get description() { return tx("app.admin.permissions.allocate-companies-to-members-of-their", "Allocate companies to members of their team and review their queues."); } },
  { key: "timesheets.approve", group: "Administration", get label() { return tx("app.admin.permissions.approve-timesheets", "Approve timesheets"); }, get description() { return tx("app.admin.permissions.review-adjust-and-approve-or-reject", "Review, adjust and approve or reject their team's timesheets."); } },
] as const satisfies readonly PermissionDef[];

export type PermissionKey = (typeof PERMISSIONS)[number]["key"];

export const ALL_PERMISSION_KEYS: PermissionKey[] = PERMISSIONS.map((p) => p.key);
export const PERMISSION_GROUPS: PermissionGroup[] = ["Company data", "Reports", "CRM and collaboration", "Administration"];
const KEY_SET = new Set<string>(ALL_PERMISSION_KEYS);

const ADMIN_ONLY: PermissionKey[] = ["staff.view", "staff.activity", "staff.manage", "team.assign", "timesheets.approve"];

// What a USER could do before permissions existed (unchanged behaviour for existing accounts).
export const LEGACY_USER_PERMISSIONS: PermissionKey[] = ALL_PERMISSION_KEYS.filter((k) => !ADMIN_ONLY.includes(k) && k !== "reports.viewOthers");

// Phase One: a self-registered customer gets every platform feature a USER has (search, Advanced Search, director data, reports,
// exports, notes, calendar, watches / saved / red flags), without the staff work queue and timesheets. Fixed in code, never read from
// the database, so no stored value can widen it; reports.viewOthers and every administration key stay out of reach.
export const CUSTOMER_PERMISSIONS: PermissionKey[] = LEGACY_USER_PERMISSIONS.filter((k) => k !== "work.assigned" && k !== "timesheets.submit");

// What an ADMIN could do before: everything a user can, see all reports, manage users.
export const LEGACY_ADMIN_PERMISSIONS: PermissionKey[] = ALL_PERMISSION_KEYS;

// Least privilege preset for a NEWLY created account (Super Admin can tick more). No exports, sharing, director data,
// Advanced Search or other people's reports unless explicitly granted.
export const NEW_ACCOUNT_DEFAULT: PermissionKey[] = [
  "companies.view",
  "crm.manage",
  "crm.notes",
  "calendar.use",
  "reports.create",
  "reports.viewOwn",
  "reports.edit",
  "timesheets.submit",
  "work.assigned",
];

export function isPermissionKey(k: unknown): k is PermissionKey {
  return typeof k === "string" && KEY_SET.has(k);
}

export function parsePermissions(json: string | null | undefined): PermissionKey[] | null {
  if (!json) return null;
  try {
    const v = JSON.parse(json);
    return Array.isArray(v) ? v.filter(isPermissionKey) : null;
  } catch {
    return null;
  }
}

// Implications: you cannot meaningfully edit/export/share a report you cannot view, nor open Advanced Search without
// being able to search.
const IMPLIES: Partial<Record<PermissionKey, PermissionKey[]>> = {
  "reports.create": ["reports.viewOwn"],
  "reports.edit": ["reports.viewOwn"],
  "reports.exportCsv": ["reports.viewOwn"],
  "reports.exportDocs": ["reports.viewOwn"],
  "reports.share": ["reports.viewOwn"],
  "reports.viewOthers": ["reports.viewOwn"],
  "companies.advancedSearch": ["companies.view"],
  "companies.directors": ["companies.view"],
  "crm.manage": ["companies.view"],
  "crm.notes": ["companies.view"],
};

export function withImplied(keys: Iterable<PermissionKey>): PermissionKey[] {
  const out = new Set<PermissionKey>(keys);
  for (const k of [...out]) for (const i of IMPLIES[k] ?? []) out.add(i);
  return ALL_PERMISSION_KEYS.filter((k) => out.has(k));
}

export function resolvePermissions(role: UserRole, stored: string | null | undefined): PermissionKey[] {
  if (role === "SUPER_ADMIN") return [...ALL_PERMISSION_KEYS];
  // A customer always gets the fixed Phase One set, whatever is stored (registration stores "[]"; a NULL list must never fall back to the USER set).
  if (role === "CUSTOMER") return [...CUSTOMER_PERMISSIONS];
  const explicit = parsePermissions(stored);
  if (explicit) return withImplied(explicit);
  return role === "ADMIN" ? [...LEGACY_ADMIN_PERMISSIONS] : [...LEGACY_USER_PERMISSIONS];
}

export interface HasPermissions {
  role: UserRole;
  permissions: readonly string[];
}

export function can(subject: HasPermissions | null | undefined, key: PermissionKey): boolean {
  if (!subject) return false;
  if (subject.role === "SUPER_ADMIN") return true;
  return subject.permissions.includes(key);
}

export type PermissionListResult = { ok: true; keys: PermissionKey[] } | { ok: false; error: string };

// Validates an untrusted list from the API: only known keys, no duplicates, administration keys only for ADMIN accounts.
export function validatePermissionList(input: unknown, role: UserRole): PermissionListResult {
  if (!Array.isArray(input)) return { ok: false, error: tx("app.admin.permissions.permissions-must-be-a-list", "Permissions must be a list.") };
  const keys: PermissionKey[] = [];
  for (const k of input) {
    if (!isPermissionKey(k)) return { ok: false, error: tx("app.admin.permissions.unknown-permission-1", "Unknown permission \"{1}\".").replace("{1}", String(String(k).slice(0, 40))) };
    if (!keys.includes(k)) keys.push(k);
  }
  if (role === "USER" && keys.some((k) => ADMIN_ONLY.includes(k))) {
    return { ok: false, error: tx("app.admin.permissions.administration-permissions-can-only-be-given", "Administration permissions can only be given to Admin accounts.") };
  }
  return { ok: true, keys: withImplied(keys) };
}

export const ADMIN_ONLY_KEYS = ADMIN_ONLY;
