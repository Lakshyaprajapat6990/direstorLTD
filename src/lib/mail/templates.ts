import type { MailMessage } from "./index";

// Every notification the site sends. Pure functions: no database, no environment. All values are escaped in the HTML part, and
// no template ever carries a password or a token.
type Content = Pick<MailMessage, "subject" | "text" | "html">;

export const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
// One line, bounded: for subjects and for values typed by strangers.
export const oneLine = (s: string, max = 150) => s.replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, " ").trim().slice(0, max);

function build(subject: string, paragraphs: string[], link?: { label: string; url: string }): Content {
  const text = [...paragraphs, ...(link ? [`${link.label}:\n${link.url}`] : []), "DIRECTOR.LTD"].join("\n\n");
  const body = paragraphs.map((p) => `<p>${escapeHtml(p).replace(/\n/g, "<br>")}</p>`).join("");
  const button = link
    ? `<p><a href="${escapeHtml(link.url)}" style="display:inline-block;background:#2563eb;color:#fff;text-decoration:none;padding:12px 20px;border-radius:8px;font-weight:600">${escapeHtml(link.label)}</a></p>`
    : "";
  return {
    subject: oneLine(subject),
    text,
    html: `<div style="font-family:Arial,Helvetica,sans-serif;max-width:560px;color:#0f172a"><h2 style="color:#1e1b4b">${escapeHtml(oneLine(subject))}</h2>${body}${button}<p style="font-size:13px;color:#475569">DIRECTOR.LTD</p></div>`,
  };
}

// Deliberately without the name: anyone can type someone else's address (and any text as a name) into the public form.
export const welcomeEmail = (base: string) =>
  build("Welcome to DIRECTOR.LTD", ["Your free account is ready. Sign in with this email address and the password you chose.", "If you did not create this account, you can ignore this email or reset its password from the sign-in page."], { label: "Sign in", url: `${base}/login` });

export const newUserAlertEmail = (base: string, u: { name: string; email: string }) =>
  build("New user registered", ["A new customer has registered.", `Name: ${oneLine(u.name)}\nEmail: ${oneLine(u.email, 254)}`], { label: "Open users", url: `${base}/users` });

export const passwordChangedEmail = (base: string) =>
  build("Your password was changed", ["The password of your DIRECTOR.LTD account was just changed and other sessions were signed out.", "If this was not you, reset your password now and tell your administrator."], { label: "Reset password", url: `${base}/forgot-password` });

export const inviteEmail = (base: string, u: { name: string; email: string }) =>
  build("Your DIRECTOR.LTD account", [`Hello ${oneLine(u.name)},`, `An administrator created a DIRECTOR.LTD account for you. Your sign-in email is ${oneLine(u.email, 254)}.`, "Choose your own password with the button below. We will email you a link."], { label: "Set my password", url: `${base}/forgot-password` });

export interface DigestMailInput { day: string; newCompanies: number; dissolved: number; officerCompanies: number; directorRows: number; attached: boolean }
export const digestEmail = (base: string, d: DigestMailInput) =>
  build(`Daily report ${d.day}`, [
    `Companies House data for ${d.day} (UTC).`,
    `New companies: ${d.newCompanies}\nDissolved companies: ${d.dissolved}\nCompanies with directors updated: ${d.officerCompanies}\nDirector rows: ${d.directorRows}`,
    d.attached ? "The Excel and PDF files are attached." : "The files are too large to attach. Download them from the website.",
  ], { label: "Open daily reports", url: `${base}/admin/daily-digests` });

export const MAX_REMINDER_LINES = 50;
export const followUpEmail = (base: string, items: { company: string; due: string; note: string | null }[]) =>
  build(items.length === 1 ? "Reminder: 1 follow-up is due" : `Reminder: ${items.length} follow-ups are due`, [
    items.slice(0, MAX_REMINDER_LINES).map((i) => `${i.due}: ${oneLine(i.company)}${i.note ? ` (${oneLine(i.note, 200)})` : ""}`).join("\n") +
      (items.length > MAX_REMINDER_LINES ? `\n...and ${items.length - MAX_REMINDER_LINES} more` : ""),
  ], { label: "Open calendar", url: `${base}/calendar` });

export const contactEmail = (m: { name: string; email: string; message: string }) =>
  build("Website contact form message", [`Name: ${oneLine(m.name)}\nEmail: ${oneLine(m.email, 254)}`, m.message.slice(0, 5000)]);
