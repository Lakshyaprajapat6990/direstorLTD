import type { MailMessage } from "./index";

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
  welcome: { color: "#4f46e5", soft: "#eef2ff", icon: "&#127881;", label: "Welcome" },
  alert: { color: "#0891b2", soft: "#ecfeff", icon: "&#128100;", label: "New sign-up" },
  security: { color: "#dc2626", soft: "#fef2f2", icon: "&#128274;", label: "Security" },
  invite: { color: "#7c3aed", soft: "#f5f3ff", icon: "&#9993;&#65039;", label: "Invitation" },
  report: { color: "#059669", soft: "#ecfdf5", icon: "&#128202;", label: "Daily report" },
  reminder: { color: "#d97706", soft: "#fffbeb", icon: "&#9200;", label: "Reminder" },
  contact: { color: "#db2777", soft: "#fdf2f8", icon: "&#128172;", label: "Contact form" },
  test: { color: "#2563eb", soft: "#eff6ff", icon: "&#9989;", label: "Test" },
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
    "Info & Support - UK.company / DIRECTOR.LTD",
  ].join("\n\n");
  return { subject: oneLine(p.subject), text, html };
}

// Deliberately without the name: anyone can type someone else's address (and any text as a name) into the public form.
export const welcomeEmail = (base: string) =>
  render({
    theme: THEMES.welcome,
    subject: "Welcome to DIRECTOR.LTD",
    title: "Your free account is ready",
    paragraphs: ["Thanks for joining DIRECTOR.LTD. You can now search UK companies and their directors, save companies and build reports.", "Sign in with this email address and the password you chose."],
    link: { label: "Sign in", url: `${base}/login` },
    footnote: "Did not create this account? You can ignore this email, or reset the password from the sign-in page.",
  });

export const newUserAlertEmail = (base: string, u: { name: string; email: string }) =>
  render({
    theme: THEMES.alert,
    subject: "New user registered",
    title: "A new customer has registered",
    facts: [["Name", oneLine(u.name)], ["Email", oneLine(u.email, 254)]],
    link: { label: "Open users", url: `${base}/users` },
  });

export const passwordChangedEmail = (base: string) =>
  render({
    theme: THEMES.security,
    subject: "Your password was changed",
    title: "Your password was changed",
    paragraphs: ["The password of your DIRECTOR.LTD account was just changed. For your safety, every other signed-in session was signed out."],
    link: { label: "Not you? Reset password", url: `${base}/forgot-password` },
    footnote: "If you made this change, there is nothing else to do.",
  });

export const resetPasswordEmail = (link: string, minutes: number) =>
  render({
    theme: THEMES.security,
    subject: "Reset your DIRECTOR.LTD password",
    title: "Reset your password",
    paragraphs: ["Someone asked to reset the password for this DIRECTOR.LTD account. To choose a new password, use the button below."],
    link: { label: "Choose a new password", url: link },
    footnote: `This link works once and expires in ${minutes} minutes. If you did not ask for this, ignore this email: your password has not changed.`,
  });

export const inviteEmail = (base: string, u: { name: string; email: string }) =>
  render({
    theme: THEMES.invite,
    subject: "Your DIRECTOR.LTD account",
    title: `Hello ${oneLine(u.name, 60)}, you have an account`,
    paragraphs: ["An administrator created a DIRECTOR.LTD account for you. Choose your own password with the button below, and we will email you a link."],
    facts: [["Sign-in email", oneLine(u.email, 254)]],
    link: { label: "Set my password", url: `${base}/forgot-password` },
  });

export interface DigestMailInput { day: string; newCompanies: number; dissolved: number; officerCompanies: number; directorRows: number; attached: boolean }
export const digestEmail = (base: string, d: DigestMailInput) =>
  render({
    theme: THEMES.report,
    subject: `Daily report ${d.day}`,
    title: `Daily report for ${d.day}`,
    paragraphs: ["Here is what changed in the Companies House data yesterday (UTC)."],
    stats: [["New companies", d.newCompanies], ["Dissolved", d.dissolved], ["Directors updated", d.officerCompanies]],
    facts: [["Director rows", n(d.directorRows)], ["Files", d.attached ? "Excel and PDF attached" : "Too large to attach: download them below"]],
    link: { label: "Open daily reports", url: `${base}/admin/daily-digests` },
  });

export const MAX_REMINDER_LINES = 50;
export const followUpEmail = (base: string, items: { company: string; due: string; note: string | null }[]) =>
  render({
    theme: THEMES.reminder,
    subject: items.length === 1 ? "Reminder: 1 follow-up is due" : `Reminder: ${items.length} follow-ups are due`,
    title: items.length === 1 ? "You have 1 follow-up due" : `You have ${items.length} follow-ups due`,
    rows: items.slice(0, MAX_REMINDER_LINES).map((i) => ({ left: oneLine(i.company), right: i.due, note: i.note ? oneLine(i.note, 200) : null })),
    footnote: items.length > MAX_REMINDER_LINES ? `...and ${items.length - MAX_REMINDER_LINES} more in your calendar.` : undefined,
    link: { label: "Open calendar", url: `${base}/calendar` },
  });

export const contactEmail = (m: { name: string; email: string; message: string }) =>
  render({
    theme: THEMES.contact,
    subject: "Website contact form message",
    title: "New message from the website",
    facts: [["Name", oneLine(m.name)], ["Email", oneLine(m.email, 254)]],
    quote: m.message.slice(0, 5000),
    footnote: "Reply to this email to answer the visitor directly.",
  });

// To the visitor. Deliberately WITHOUT their message or name: anyone can type another person's address into the form, so this email
// must carry nothing a stranger wrote (otherwise the form would let anyone send their own text from our address).
export const contactThanksEmail = (base: string) =>
  render({
    theme: THEMES.contact,
    subject: "We received your message",
    title: "Thank you for contacting us",
    paragraphs: ["We have received your message and will reply to this email address as soon as we can."],
    link: { label: "Visit DIRECTOR.LTD", url: base },
    footnote: "Did not send us a message? You can ignore this email.",
  });

export const testEmail = () =>
  render({
    theme: THEMES.test,
    subject: "DIRECTOR.LTD email test",
    title: "Email is working",
    paragraphs: ["This is a test message from DIRECTOR.LTD. If you can read it, the website can send email."],
  });
