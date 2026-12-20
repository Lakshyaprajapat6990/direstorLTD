import { tx } from "@/lib/text/t";
// One catalogue of recorded event types: how each reads in a feed, and which category it filters under.
// Used by the Super Admin feed, the staff profile timeline, the monitoring reports and the CSV export so they agree.

export type ActionCategory = "security" | "companies" | "crm" | "reports" | "exports" | "work" | "admin";

export const CATEGORY_LABEL: Record<ActionCategory, string> = {
  get security() { return tx("app.work.actions.sign-in-security", "Sign-in & security"); },
  get companies() { return tx("app.work.actions.company-research", "Company research"); },
  crm: "CRM",
  get reports() { return tx("app.work.actions.reports", "Reports"); },
  get exports() { return tx("app.work.actions.exports-sharing", "Exports & sharing"); },
  get work() { return tx("app.work.actions.assigned-work-time", "Assigned work & time"); },
  get admin() { return tx("app.work.actions.administration", "Administration"); },
};

export const ACTION_CATEGORY_KEYS = Object.keys(CATEGORY_LABEL) as ActionCategory[];

type Meta = Record<string, unknown>;
const s = (v: unknown, fallback = "") => (typeof v === "string" && v ? v : fallback);

interface ActionDef {
  category: ActionCategory;
  describe: (m: Meta) => string;
  // Counts toward "meaningful work" totals (a sign-in or a settings change does not).
  meaningful?: boolean;
}

const ACTIONS: Record<string, ActionDef> = {
  login: { category: "security", describe: () => tx("app.work.actions.signed-in", "Signed in") },
  logout: { category: "security", describe: () => tx("app.work.actions.signed-out", "Signed out") },
  login_failed: { category: "security", describe: (m) => tx("app.work.actions.failed-sign-in-attempt-1", "Failed sign-in attempt{1}").replace("{1}", String(m.reason === "inactive" ? " (account deactivated)" : m.reason === "bad_second_factor" ? " (wrong authenticator code)" : "")) },

  search: {
    category: "companies",
    meaningful: true,
    describe: (m) => `Searched${m.q ? ` "${s(m.q)}"` : ""}${m.activeRules ? ` with ${m.activeRules} filter${Number(m.activeRules) > 1 ? "s" : ""}` : ""} (${m.total ?? "?"} results)`,
  },
  company_viewed: { category: "companies", meaningful: true, describe: (m) => `Opened ${s(m.companyName, "a company")}` },
  director_contact_added: { category: "crm", meaningful: true, describe: (m) => tx("app.work.actions.added-contact-1", "Added contact \"{1}\"").replace("{1}", String(s(m.name))) },

  company_follow_toggle: { category: "crm", meaningful: true, describe: (m) => `${m.followed ? tx("app.work.actions.followed", "Followed") : tx("app.work.actions.unfollowed", "Unfollowed")} ${s(m.companyName, "a company")}` },
  company_trash_toggle: { category: "crm", meaningful: true, describe: (m) => `${m.trashed ? tx("app.work.actions.sent-to-trash", "Sent to trash") : tx("app.work.actions.restored", "Restored")} ${s(m.companyName, "a company")}` },
  company_state_change: {
    category: "crm",
    meaningful: true,
    describe: (m) => {
      const changes = (["saved", "followed", "trashed", "redFlagged"] as const)
        .filter((k) => m[k] !== undefined)
        .map((k) => `${m[k] ? "set" : "cleared"} ${k === "redFlagged" ? "red flag" : k}`);
      return `${s(m.companyName, `${m.count ?? "?"} companies`)}: ${changes.join(", ")}`;
    },
  },
  note_added: { category: "crm", meaningful: true, describe: () => tx("app.work.actions.added-a-note", "Added a note") },
  note_edited: { category: "crm", describe: () => tx("app.work.actions.edited-a-note", "Edited a note") },
  note_deleted: { category: "crm", describe: () => tx("app.work.actions.deleted-a-note", "Deleted a note") },
  followup_created: { category: "crm", meaningful: true, describe: (m) => `Created a follow-up${m.dueDate ? ` due ${s(m.dueDate)}` : ""}` },
  followup_done: { category: "crm", meaningful: true, describe: () => tx("app.work.actions.completed-a-follow-up", "Completed a follow-up") },
  followup_reopened: { category: "crm", describe: () => tx("app.work.actions.re-opened-a-follow-up", "Re-opened a follow-up") },
  contact_edited: { category: "crm", describe: (m) => tx("app.work.actions.edited-contact-1", "Edited contact \"{1}\"").replace("{1}", String(s(m.name))) },
  contact_deleted: { category: "crm", describe: (m) => tx("app.work.actions.deleted-contact-1", "Deleted contact \"{1}\"").replace("{1}", String(s(m.name))) },
  contact_logged: { category: "crm", meaningful: true, describe: (m) => `Logged a ${s(m.channel, "contact")} (${s(m.outcome).replace(/_/g, " ")})` },

  report_created: { category: "reports", meaningful: true, describe: (m) => tx("app.work.actions.created-report-1", "Created report \"{1}\"").replace("{1}", String(s(m.name))) },
  report_updated: { category: "reports", meaningful: true, describe: (m) => tx("app.work.actions.edited-report-1", "Edited report \"{1}\"").replace("{1}", String(s(m.name))) },
  report_deleted: { category: "reports", describe: (m) => tx("app.work.actions.deleted-report-1", "Deleted report \"{1}\"").replace("{1}", String(s(m.name))) },
  report_refreshed: { category: "reports", describe: (m) => tx("app.work.actions.refreshed-report-1", "Refreshed report \"{1}\"").replace("{1}", String(s(m.name))) },
  report_viewed: { category: "reports", describe: (m) => tx("app.work.actions.viewed-report-1", "Viewed report \"{1}\"").replace("{1}", String(s(m.name))) },
  report_shared: { category: "exports", describe: (m) => tx("app.work.actions.shared-report-1-2", "Shared report \"{1}\" ({2})").replace("{1}", String(s(m.name))).replace("{2}", String(s(m.method, "link"))) },

  export_csv: { category: "exports", meaningful: true, describe: (m) => tx("app.work.actions.exported-1-companies-to-csv", "Exported {1} companies to CSV").replace("{1}", String(m.rows ?? "?")) },
  export_pdf: { category: "exports", meaningful: true, describe: (m) => tx("app.work.actions.downloaded-a-pdf-report-1-companies", "Downloaded a PDF report ({1} companies)").replace("{1}", String(m.rows ?? "?")) },
  export_docx: { category: "exports", meaningful: true, describe: (m) => tx("app.work.actions.downloaded-a-word-report-1-companies", "Downloaded a Word report ({1} companies)").replace("{1}", String(m.rows ?? "?")) },

  assignment_created: { category: "work", describe: (m) => `Assigned ${s(m.companyName, "a company")} to ${s(m.assigneeName, "a colleague")}` },
  assignment_reassigned: { category: "work", describe: (m) => `Reassigned ${s(m.companyName, "a company")} to ${s(m.assigneeName, "a colleague")}` },
  assignment_completed: { category: "work", meaningful: true, describe: (m) => tx("app.work.actions.completed-assigned-work-1", "Completed assigned work: {1}").replace("{1}", String(s(m.companyName, "a company"))) },
  assignment_cancelled: { category: "work", describe: (m) => tx("app.work.actions.cancelled-assignment-1", "Cancelled assignment: {1}").replace("{1}", String(s(m.companyName, "a company"))) },
  timesheet_submitted: { category: "work", describe: (m) => tx("app.work.actions.1-a-timesheet-for-2-3", "{1} a timesheet for {2} ({3} min)").replace("{1}", String(m.resubmitted ? tx("app.work.actions.resubmitted", "Resubmitted") : tx("app.work.actions.submitted", "Submitted"))).replace("{2}", String(s(m.workDate))).replace("{3}", String(m.minutes ?? "?")) },
  timesheet_approved: { category: "admin", describe: (m) => `Approved a timesheet (${m.approvedMinutes ?? "?"} min)` },
  timesheet_rejected: { category: "admin", describe: () => tx("app.work.actions.rejected-a-timesheet", "Rejected a timesheet") },
  timesheet_returned: { category: "admin", describe: () => tx("app.work.actions.returned-a-timesheet-for-correction", "Returned a timesheet for correction") },
  timesheet_amended: { category: "admin", describe: (m) => `Amended an approved timesheet (${m.fromMinutes ?? "?"} -> ${m.toMinutes ?? "?"} min)` },

  user_created: { category: "admin", describe: (m) => `Created a ${s(m.role, "USER").replace("_", " ").toLowerCase()} account` },
  user_updated: { category: "admin", describe: (m) => `Changed a user account${Array.isArray(m.changed) && m.changed.length ? ` (${m.changed.join(", ")})` : ""}` },
  permissions_changed: { category: "admin", describe: (m) => tx("app.work.actions.changed-permissions-1-granted-2-revoked", "Changed permissions ({1} granted, {2} revoked)").replace("{1}", String(m.granted ?? 0)).replace("{2}", String(m.revoked ?? 0)) },
  staff_report_exported: { category: "admin", describe: (m) => tx("app.work.actions.exported-a-staff-activity-report-1", "Exported a staff activity report ({1} people, {2} to {3})").replace("{1}", String(m.rows ?? "?")).replace("{2}", String(s(m.from))).replace("{3}", String(s(m.to))) },
  session_ended_by_admin: { category: "admin", describe: () => tx("app.work.actions.ended-a-session", "Ended a session") },
  profile_picture_changed: { category: "admin", describe: (m) => (m.action === "removed" ? tx("app.work.actions.removed-their-profile-picture", "Removed their profile picture") : tx("app.work.actions.changed-their-profile-picture", "Changed their profile picture")) },
  profile_updated: { category: "admin", describe: (m) => `Updated their account details${Array.isArray(m.fields) && m.fields.length ? ` (${m.fields.join(", ")})` : ""}` },
  billing_checkout_started: { category: "admin", describe: (m) => `Opened the payment page for ${s(m.plan, "a plan")}` },
  billing_cancelled: { category: "admin", describe: (m) => `Cancelled the plan ${s(m.plan)}` },
  billing_resumed: { category: "admin", describe: (m) => `Kept the plan ${s(m.plan)} after cancelling` },
  billing_plan_kept: { category: "admin", describe: (m) => `Kept the plan ${s(m.plan)}` },
  billing_plan_changed: { category: "admin", describe: (m) => `Changed plan from ${s(m.plan)} to ${s(m.to)}` },
  billing_details_saved: { category: "admin", describe: () => `Saved their billing details` },
  billing_stripe_connected: { category: "admin", describe: (m) => `Connected Stripe (${m.live ? "live" : "test"} key)` },
  billing_stripe_disconnected: { category: "admin", describe: () => `Disconnected Stripe` },
  billing_switched_on: { category: "admin", describe: () => `Switched payments on` },
  billing_switched_off: { category: "admin", describe: () => `Switched payments off` },
  billing_settings_changed: { category: "admin", describe: (m) => `Changed payment settings (${s(m.what)})` },
  billing_plan_saved: { category: "admin", describe: (m) => `Saved the plan ${s(m.plan)}` },
  billing_plan_deleted: { category: "admin", describe: (m) => `Deleted the plan ${s(m.plan)}` },
  billing_refunded: { category: "admin", describe: (m) => `Refunded invoice ${s(m.invoice)}` },
  marketing_consent_changed: { category: "admin", describe: (m) => `${m.granted ? tx("app.work.actions.allowed", "Allowed") : tx("app.work.actions.withdrew", "Withdrew")} ${s(m.channel, "marketing")} marketing` },
  two_factor_setup_started: { category: "security", describe: () => tx("app.work.actions.started-authenticator-app-setup", "Started authenticator app setup") },
  two_factor_enabled: { category: "security", describe: () => tx("app.work.actions.switched-on-authenticator-app-sign-in", "Switched on authenticator app sign-in") },
  two_factor_disabled: { category: "security", describe: () => tx("app.work.actions.switched-off-authenticator-app-sign-in", "Switched off authenticator app sign-in") },
  two_factor_recovery_regenerated: { category: "security", describe: () => tx("app.work.actions.replaced-their-recovery-codes", "Replaced their recovery codes") },
  column_settings_changed: { category: "admin", describe: (m) => tx("app.work.actions.changed-column-settings-1", "Changed column settings ({1})").replace("{1}", String(s(m.what, "settings").replace(/_/g, " "))) },
  officer_retry_parked: { category: "admin", describe: () => tx("app.work.actions.re-queued-parked-officer-fetches", "Re-queued parked officer fetches") },
  ch_breaker_reset: { category: "admin", describe: () => tx("app.work.actions.reset-a-companies-house-circuit-breaker", "Reset a Companies House circuit breaker") },
  officer_fetch_queued: { category: "companies", describe: () => tx("app.work.actions.queued-an-officer-fetch", "Queued an officer fetch") },
  officer_queued_tracked: { category: "companies", describe: (m) => `Queued ${m.queued ?? "?"} company officer fetch(es) (${s(m.reason, "followed").replace(/_/g, " ")})` },
  officer_queued_report: { category: "companies", describe: (m) => `Queued ${m.queued ?? "?"} company officer fetch(es) for a report` },
  officer_queued_prefetch: { category: "companies", describe: (m) => `Queued ${m.queued ?? "?"} company officer fetch(es) from search results` },
};

export function actionCategory(action: string): ActionCategory {
  return ACTIONS[action]?.category ?? "admin";
}

export function isMeaningful(action: string): boolean {
  return !!ACTIONS[action]?.meaningful;
}

export const MEANINGFUL_ACTIONS = Object.entries(ACTIONS)
  .filter(([, d]) => d.meaningful)
  .map(([k]) => k);
export const ALL_ACTIONS = Object.keys(ACTIONS);

export function actionsInCategory(c: ActionCategory): string[] {
  return Object.entries(ACTIONS)
    .filter(([, d]) => d.category === c)
    .map(([k]) => k);
}

export function describeAction(action: string, meta: string | null): string {
  let data: Meta = {};
  try {
    data = meta ? (JSON.parse(meta) as Meta) : {};
  } catch {
    /* unreadable meta: fall back to the bare action name */
  }
  const def = ACTIONS[action];
  return def ? def.describe(data) : action.replace(/_/g, " ");
}
