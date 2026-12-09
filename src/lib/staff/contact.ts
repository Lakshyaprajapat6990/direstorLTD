import { tx } from "@/lib/text/t";
// Contact-log vocabulary shared by the API validation, the company page form and the reports.
export const CONTACT_CHANNELS = ["call", "email", "meeting", "other"] as const;
export const CONTACT_OUTCOMES = ["reached", "no_answer", "left_message", "callback_requested", "not_interested", "other"] as const;
export type ContactChannel = (typeof CONTACT_CHANNELS)[number];
export type ContactOutcome = (typeof CONTACT_OUTCOMES)[number];

export const CHANNEL_LABEL: Record<ContactChannel, string> = { get call() { return tx("app.company.contact.phone-call", "Phone call"); }, get email() { return tx("app.company.contact.email", "Email"); }, get meeting() { return tx("app.company.contact.meeting", "Meeting"); }, get other() { return tx("app.company.contact.other", "Other"); } };
export const OUTCOME_LABEL: Record<ContactOutcome, string> = {
  get reached() { return tx("app.company.contact.spoke-to-someone", "Spoke to someone"); },
  get no_answer() { return tx("app.company.contact.no-answer", "No answer"); },
  get left_message() { return tx("app.company.contact.left-a-message", "Left a message"); },
  get callback_requested() { return tx("app.company.contact.call-back-requested", "Call-back requested"); },
  get not_interested() { return tx("app.company.contact.not-interested", "Not interested"); },
  get other() { return tx("app.company.contact.other-outcome", "Other outcome"); },
};

// An attempt that reached no one is still a recorded contact ATTEMPT, but only these outcomes mean a person was actually
// reached. Reports show both numbers and never merge them.
export const REACHED_OUTCOMES: ContactOutcome[] = ["reached", "callback_requested", "not_interested"];
