import type { MailMessage } from "./index";
import { tx } from "@/lib/text/t";
// Loads the CMS text replacements in any process that sends email (the website and the scheduler).
import "@/lib/text/store";

// Every email the site sends. Pure functions: no database, no environment. All values are escaped in the HTML part, and no
// template carries a password. (The reset email carries its one-time link, as it must.)
// The HTML is built for email clients, not browsers: tables for layout, inline styles only, no web fonts, no images, so it looks
// the same in Gmail, Outlook and Apple Mail, on a phone or a desktop, and nothing is blocked as a remote image.
type Content = Pick<MailMessage, "subject" | "text" | "html">;

export const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
// One line, bounded: for subjects and for values typed by strangers.
export const oneLine = (s: string, max = 150) => s.replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, " ").trim().slice(0, max);

// One colour theme per kind of email, so it can be recognised at a glance.
interface Theme { color: string; soft: string; icon: string; label: string }
const THEMES = {
  welcome: { color: "#4f46e5", soft: "#eef2ff", icon: "&#127881;", get label() { return tx("app.emails.welcome", "Welcome"); } },
  alert: { color: "#0891b2", soft: "#ecfeff", icon: "&#128100;", get label() { return tx("app.emails.new-sign-up", "New sign-up"); } },
  security: { color: "#dc2626", soft: "#fef2f2", icon: "&#128274;", get label() { return tx("app.emails.security", "Security"); } },
  invite: { color: "#7c3aed", soft: "#f5f3ff", icon: "&#9993;&#65039;", get label() { return tx("app.emails.invitation", "Invitation"); } },
  report: { color: "#059669", soft: "#ecfdf5", icon: "&#128202;", get label() { return tx("app.emails.daily-report", "Daily report"); } },
  reminder: { color: "#d97706", soft: "#fffbeb", icon: "&#9200;", get label() { return tx("app.emails.reminder", "Reminder"); } },
  contact: { color: "#db2777", soft: "#fdf2f8", icon: "&#128172;", get label() { return tx("app.emails.contact-form", "Contact form"); } },
  test: { color: "#2563eb", soft: "#eff6ff", icon: "&#9989;", get label() { return tx("app.emails.test", "Test"); } },
  invoice: { color: "#2563eb", soft: "#eff6ff", icon: "&#129534;", get label() { return tx("app.emails.invoice", "Invoice"); } },
} satisfies Record<string, Theme>;

interface Parts {
  theme: Theme;
  subject: string;
  title: string;
  paragraphs?: string[];
  facts?: [string, string][]; // label / value rows in a tinted box
  stats?: [string, number][]; // big number tiles
  rows?: { left: string; right: string; note?: string | null }[]; // a list, e.g. follow-ups
  quote?: string; // a message typed by someone, shown as a quote
  link?: { label: string; url: string };
  footnote?: string;
}

const FONT = "font-family:Arial,Helvetica,sans-serif";
const h = (s: string) => escapeHtml(s).replace(/\n/g, "<br>");
const n = (v: number) => v.toLocaleString("en-GB");

function render(p: Parts): Content {
  const t = p.theme;
  const block = (inner: string, pad = "0 32px 20px") => `<tr><td style="padding:${pad}">${inner}</td></tr>`;
  const parts: string[] = [];
  for (const para of p.paragraphs ?? []) parts.push(block(`<p style="margin:0;${FONT};font-size:15px;line-height:24px;color:#334155">${h(para)}</p>`, "0 32px 16px"));
  if (p.stats?.length) {
    const cells = p.stats
      .map(([label, value]) => `<td width="${Math.floor(100 / p.stats!.length)}%" style="padding:6px" valign="top"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${t.soft};border-radius:12px"><tr><td align="center" style="padding:16px 8px;${FONT}"><div style="font-size:26px;font-weight:bold;color:${t.color};line-height:32px">${n(value)}</div><div style="font-size:12px;color:#475569;line-height:16px;padding-top:4px">${h(label)}</div></td></tr></table></td>`)
      .join("");
    parts.push(block(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>${cells}</tr></table>`, "0 26px 16px"));
  }
  if (p.facts?.length) {
    const rows = p.facts
      .map(([k, v]) => `<tr><td style="padding:8px 16px;${FONT};font-size:13px;color:#64748b;width:90px" valign="top">${h(k)}</td><td style="padding:8px 16px 8px 0;${FONT};font-size:15px;color:#0f172a;font-weight:bold;word-break:break-all">${h(v)}</td></tr>`)
      .join("");
    parts.push(block(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${t.soft};border-left:4px solid ${t.color};border-radius:8px">${rows}</table>`));
  }
  if (p.rows?.length) {
    const rows = p.rows
      .map((r) => `<tr><td style="padding:12px 0;border-bottom:1px solid #e2e8f0;${FONT}"><div style="font-size:15px;font-weight:bold;color:#0f172a">${h(r.left)}</div>${r.note ? `<div style="font-size:13px;color:#64748b;padding-top:2px">${h(r.note)}</div>` : ""}</td><td align="right" valign="top" style="padding:12px 0 12px 12px;border-bottom:1px solid #e2e8f0;${FONT};white-space:nowrap"><span style="display:inline-block;background:${t.soft};color:${t.color};font-size:12px;font-weight:bold;padding:4px 10px;border-radius:999px">${h(r.right)}</span></td></tr>`)
      .join("");
    parts.push(block(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${rows}</table>`));
  }
  if (p.quote) parts.push(block(`<div style="border-left:4px solid ${t.color};background:#f8fafc;padding:14px 16px;${FONT};font-size:15px;line-height:24px;color:#334155;border-radius:0 8px 8px 0">${h(p.quote)}</div>`));
  if (p.link) {
    parts.push(block(
      `<table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="background:${t.color};border-radius:10px"><a href="${escapeHtml(p.link.url)}" style="display:inline-block;padding:14px 28px;${FONT};font-size:15px;font-weight:bold;color:#ffffff;text-decoration:none">${h(p.link.label)} &rarr;</a></td></tr></table>` +
        `<p style="margin:12px 0 0;${FONT};font-size:12px;line-height:18px;color:#94a3b8">Button not working? Copy this address into your browser:<br><span style="color:#64748b;word-break:break-all">${h(p.link.url)}</span></p>`,
      "8px 32px 24px",
    ));
  }
  if (p.footnote) parts.push(block(`<p style="margin:0;${FONT};font-size:13px;line-height:20px;color:#64748b">${h(p.footnote)}</p>`));

  const html = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${h(p.subject)}</title></head>
<body style="margin:0;padding:0;background:#f1f5f9">
<div style="display:none;max-height:0;overflow:hidden">${h(p.title)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f1f5f9"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px">
<tr><td style="padding:0 4px 14px;${FONT};font-size:20px;font-weight:bold;color:#1e1b4b">DIRECTOR<span style="color:${t.color}">.</span>LTD</td></tr>
<tr><td style="background:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 1px 3px rgba(15,23,42,0.08)">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0">
<tr><td style="background:${t.color};background-image:linear-gradient(135deg,${t.color},#1e1b4b);padding:28px 32px;border-radius:16px 16px 0 0">
<div style="${FONT};font-size:12px;font-weight:bold;letter-spacing:1px;text-transform:uppercase;color:#ffffff;opacity:0.85">${t.icon}&nbsp; ${h(t.label)}</div>
<div style="${FONT};font-size:24px;line-height:32px;font-weight:bold;color:#ffffff;padding-top:8px">${h(p.title)}</div>
</td></tr>
<tr><td style="height:24px;line-height:24px;font-size:0">&nbsp;</td></tr>
${parts.join("\n")}
</table></td></tr>
<tr><td align="center" style="padding:20px 16px;${FONT};font-size:12px;line-height:18px;color:#94a3b8">Info &amp; Support &middot; UK.company / DIRECTOR.LTD<br>Company data from Companies House. We will never ask you to email your password.</td></tr>
</table></td></tr></table></body></html>`;

  const text = [
    p.title,
    ...(p.paragraphs ?? []),
    ...(p.stats?.length ? [p.stats.map(([k, v]) => `${k}: ${n(v)}`).join("\n")] : []),
    ...(p.facts?.length ? [p.facts.map(([k, v]) => `${k}: ${v}`).join("\n")] : []),
    ...(p.rows?.length ? [p.rows.map((r) => `${r.right}  ${r.left}${r.note ? ` (${r.note})` : ""}`).join("\n")] : []),
    ...(p.quote ? [p.quote] : []),
    ...(p.link ? [`${p.link.label}:\n${p.link.url}`] : []),
    ...(p.footnote ? [p.footnote] : []),
    tx("app.emails.info-support-uk-company-director-ltd", "Info & Support - UK.company / DIRECTOR.LTD"),
  ].join("\n\n");
  return { subject: oneLine(p.subject), text, html };
}

// Deliberately without the name: anyone can type someone else's address (and any text as a name) into the public form.
export const welcomeEmail = (base: string) =>
  render({
    theme: THEMES.welcome,
    subject: tx("app.emails.welcome-to-director-ltd", "Welcome to DIRECTOR.LTD"),
    title: tx("app.emails.your-free-account-is-ready", "Your free account is ready"),
    paragraphs: [tx("app.emails.thanks-for-joining-director-ltd-you", "Thanks for joining DIRECTOR.LTD. You can now search UK companies and their directors, save companies and build reports."), tx("app.emails.sign-in-with-this-email-address", "Sign in with this email address and the password you chose.")],
    link: { label: tx("app.emails.sign-in", "Sign in"), url: `${base}/login` },
    footnote: tx("app.emails.did-not-create-this-account-you", "Did not create this account? You can ignore this email, or reset the password from the sign-in page."),
  });

export const newUserAlertEmail = (base: string, u: { name: string; email: string }) =>
  render({
    theme: THEMES.alert,
    subject: tx("app.emails.new-user-registered", "New user registered"),
    title: tx("app.emails.a-new-customer-has-registered", "A new customer has registered"),
    facts: [[tx("app.emails.name", "Name"), oneLine(u.name)], [tx("app.emails.email", "Email"), oneLine(u.email, 254)]],
    link: { label: tx("app.emails.open-users", "Open users"), url: `${base}/users` },
  });

export const invoiceEmail = (base: string, i: { number: string; total: string }) =>
  render({
    theme: THEMES.invoice,
    subject: tx("app.emails.your-invoice-1", "Your DIRECTOR.LTD invoice {1}").replace("{1}", i.number),
    title: tx("app.emails.thank-you-for-your-payment", "Thank you for your payment"),
    paragraphs: [tx("app.emails.your-invoice-is-attached", "Your invoice is attached as a PDF. You can also find every invoice in your account.")],
    facts: [[tx("app.emails.invoice", "Invoice"), i.number], [tx("app.emails.total-paid", "Total paid"), i.total]],
    link: { label: tx("app.emails.open-billing", "Open billing"), url: `${base}/settings/billing` },
  });

export const passwordChangedEmail = (base: string) =>
  render({
    theme: THEMES.security,
    subject: tx("app.emails.your-password-was-changed", "Your password was changed"),
    title: tx("app.emails.your-password-was-changed", "Your password was changed"),
    paragraphs: [tx("app.emails.the-password-of-your-director-ltd", "The password of your DIRECTOR.LTD account was just changed. For your safety, every other signed-in session was signed out.")],
    link: { label: tx("app.emails.not-you-reset-password", "Not you? Reset password"), url: `${base}/forgot-password` },
    footnote: tx("app.emails.if-you-made-this-change-there", "If you made this change, there is nothing else to do."),
  });

export const resetPasswordEmail = (link: string, minutes: number) =>
  render({
    theme: THEMES.security,
    subject: tx("app.emails.reset-your-director-ltd-password", "Reset your DIRECTOR.LTD password"),
    title: tx("app.emails.reset-your-password", "Reset your password"),
    paragraphs: [tx("app.emails.someone-asked-to-reset-the-password", "Someone asked to reset the password for this DIRECTOR.LTD account. To choose a new password, use the button below.")],
    link: { label: tx("app.emails.choose-a-new-password", "Choose a new password"), url: link },
    footnote: tx("app.emails.this-link-works-once-and-expires", "This link works once and expires in {1} minutes. If you did not ask for this, ignore this email: your password has not changed.").replace("{1}", String(minutes)),
  });

export const inviteEmail = (base: string, u: { name: string; email: string }) =>
  render({
    theme: THEMES.invite,
    subject: tx("app.emails.your-director-ltd-account", "Your DIRECTOR.LTD account"),
    title: tx("app.emails.hello-1-you-have-an-account", "Hello {1}, you have an account").replace("{1}", String(oneLine(u.name, 60))),
    paragraphs: [tx("app.emails.an-administrator-created-a-director-ltd", "An administrator created a DIRECTOR.LTD account for you. Choose your own password with the button below, and we will email you a link.")],
    facts: [[tx("app.emails.sign-in-email", "Sign-in email"), oneLine(u.email, 254)]],
    link: { label: tx("app.emails.set-my-password", "Set my password"), url: `${base}/forgot-password` },
  });

export interface DigestMailInput { day: string; newCompanies: number; dissolved: number; officerCompanies: number; directorRows: number; attached: boolean }
export const digestEmail = (base: string, d: DigestMailInput) =>
  render({
    theme: THEMES.report,
    subject: tx("app.emails.daily-report-1", "Daily report {1}").replace("{1}", String(d.day)),
    title: tx("app.emails.daily-report-for-1", "Daily report for {1}").replace("{1}", String(d.day)),
    paragraphs: [tx("app.emails.here-is-what-changed-in-the", "Here is what changed in the Companies House data yesterday (UTC).")],
    stats: [[tx("app.emails.new-companies", "New companies"), d.newCompanies], [tx("app.emails.dissolved", "Dissolved"), d.dissolved], [tx("app.emails.directors-updated", "Directors updated"), d.officerCompanies]],
    facts: [[tx("app.emails.director-rows", "Director rows"), n(d.directorRows)], [tx("app.emails.files", "Files"), d.attached ? tx("app.emails.excel-and-pdf-attached", "Excel and PDF attached") : tx("app.emails.too-large-to-attach-download-them", "Too large to attach: download them below")]],
    link: { label: tx("app.emails.open-daily-reports", "Open daily reports"), url: `${base}/admin/daily-digests` },
  });

export const MAX_REMINDER_LINES = 50;
export const followUpEmail = (base: string, items: { company: string; due: string; note: string | null }[]) =>
  render({
    theme: THEMES.reminder,
    subject: items.length === 1 ? tx("app.emails.reminder-1-follow-up-is-due", "Reminder: 1 follow-up is due") : tx("app.emails.reminder-1-follow-ups-are-due", "Reminder: {1} follow-ups are due").replace("{1}", String(items.length)),
    title: items.length === 1 ? tx("app.emails.you-have-1-follow-up-due", "You have 1 follow-up due") : tx("app.emails.you-have-1-follow-ups-due", "You have {1} follow-ups due").replace("{1}", String(items.length)),
    rows: items.slice(0, MAX_REMINDER_LINES).map((i) => ({ left: oneLine(i.company), right: i.due, note: i.note ? oneLine(i.note, 200) : null })),
    footnote: items.length > MAX_REMINDER_LINES ? tx("app.emails.and-1-more-in-your-calendar", "...and {1} more in your calendar.").replace("{1}", String(items.length - MAX_REMINDER_LINES)) : undefined,
    link: { label: tx("app.emails.open-calendar", "Open calendar"), url: `${base}/calendar` },
  });

export const contactEmail = (m: { name: string; email: string; message: string }) =>
  render({
    theme: THEMES.contact,
    subject: tx("app.emails.website-contact-form-message", "Website contact form message"),
    title: tx("app.emails.new-message-from-the-website", "New message from the website"),
    facts: [[tx("app.emails.name", "Name"), oneLine(m.name)], [tx("app.emails.email", "Email"), oneLine(m.email, 254)]],
    quote: m.message.slice(0, 5000),
    footnote: tx("app.emails.reply-to-this-email-to-answer", "Reply to this email to answer the visitor directly."),
  });

// To the visitor. Deliberately WITHOUT their message or name: anyone can type another person's address into the form, so this email
// must carry nothing a stranger wrote (otherwise the form would let anyone send their own text from our address).
export const contactThanksEmail = (base: string) =>
  render({
    theme: THEMES.contact,
    subject: tx("app.emails.we-received-your-message", "We received your message"),
    title: tx("app.emails.thank-you-for-contacting-us", "Thank you for contacting us"),
    paragraphs: [tx("app.emails.we-have-received-your-message-and", "We have received your message and will reply to this email address as soon as we can.")],
    link: { label: tx("app.emails.visit-director-ltd", "Visit DIRECTOR.LTD"), url: base },
    footnote: tx("app.emails.did-not-send-us-a-message", "Did not send us a message? You can ignore this email."),
  });

export const testEmail = () =>
  render({
    theme: THEMES.test,
    subject: tx("app.emails.director-ltd-email-test", "DIRECTOR.LTD email test"),
    title: tx("app.emails.email-is-working", "Email is working"),
    paragraphs: [tx("app.emails.this-is-a-test-message-from", "This is a test message from DIRECTOR.LTD. If you can read it, the website can send email.")],
  });
