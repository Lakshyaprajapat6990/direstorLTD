import Link from "next/link";
import { Fragment, type ReactNode } from "react";
import { CookieSettingsLink } from "@/components/consent/CookieSettingsLink";

// Renders editable text with three small formats, as React elements (never as HTML):
//   **bold**   [label](/path | #anchor | https://... | mailto:...)   [[cookie-settings]]
// Anything else is shown exactly as typed. A link with any other kind of address is shown as plain text.
const TOKEN = /\*\*([^*]+)\*\*|\[([^\]]+)\]\(([^)\s]+)\)|\[\[cookie-settings\]\]/g;

function safeHref(href: string): string | null {
  if (/^\/(?!\/)/.test(href) || href.startsWith("#")) return href;
  if (/^https:\/\/[^\s]+$/i.test(href) || /^mailto:[^\s]+$/i.test(href)) return href;
  return null;
}

export function InlineText({ text, linkClassName }: { text: string; linkClassName?: string }) {
  const out: ReactNode[] = [];
  let last = 0;
  let i = 0;
  for (const m of text.matchAll(TOKEN)) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const key = i++;
    if (m[1] !== undefined) out.push(<strong key={key}>{m[1]}</strong>);
    else if (m[2] !== undefined) {
      const href = safeHref(m[3]);
      if (!href) out.push(m[2]);
      else if (href.startsWith("/")) out.push(<Link key={key} href={href} className={linkClassName}>{m[2]}</Link>);
      else out.push(<a key={key} href={href} className={linkClassName} {...(href.startsWith("https:") ? { target: "_blank", rel: "noopener noreferrer" } : {})}>{m[2]}</a>);
    } else out.push(<CookieSettingsLink key={key} className="font-semibold text-indigo-700 underline underline-offset-2 focus-ring" />);
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return <Fragment>{out}</Fragment>;
}
