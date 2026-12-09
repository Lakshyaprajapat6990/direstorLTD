// The CMS "Text directory": every piece of wording in the website content, as one flat, searchable list. Pure functions only,
// so they run in the browser editor and in tests. Only text is listed: link destinations, image ids, styles, section order and other
// settings are left out, so editing the list can never change the layout.

export type TextSource = "home" | "pages" | "texts";

export interface TextEntry {
  source: TextSource;
  path: (string | number)[];
  group: string; // the page or area it belongs to
  label: string; // where on that page
  value: string;
}

// Keys whose string values are settings, not wording.
const SKIP_KEYS = new Set(["href", "mediaId", "fit", "kind", "anchor", "id", "type", "slot", "size", "align", "provider", "videoId", "url", "src", "target", "color", "bg", "variant", "icon", "layout", "theme", "tone", "level", "on"]);
// Whole branches that hold no wording.
const SKIP_BRANCHES = new Set(["styles", "order"]);

const HOME_GROUPS: Record<string, string> = {
  hero: "Home page: top (hero)",
  builtFor: "Home page: Built for",
  ukRegister: "Home page: UK register",
  officialSource: "Home page: Official source",
  search: "Home page: Search",
  filters: "Home page: Filters",
  workflow: "Home page: Reports & CRM",
  platform: "Home page: Platform",
  apart: "Home page: What sets us apart",
  useCases: "Home page: Use cases",
  faq: "Home page: FAQ",
  finalCta: "Home page: Final call to action",
  header: "Header menu links",
  footer: "Footer: tagline and links",
  custom: "Home page: extra sections",
};
const PAGES_GROUPS: Record<string, string> = {
  company: "Company details (address, phone, email)",
  header: "Header buttons",
  footer: "Footer: bottom line",
  corporate: "Home page: Corporate structure",
  about: "About us page",
  contact: "Contact page",
  privacy: "Privacy policy page",
  cookie: "Cookie policy page",
  auth: "Sign-in pages",
  cookieBanner: "Cookie banner",
  seo: "Google titles and descriptions",
  homeExtras: "Home page: small labels and sign-up line",
};

function words(key: string): string {
  const s = key.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/_/g, " ").toLowerCase();
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function labelFor(path: (string | number)[]): string {
  return path
    .slice(1)
    .map((p) => (typeof p === "number" ? `#${p + 1}` : p === "q" ? "Question" : p === "a" ? "Answer" : p === "runs" ? "part" : words(p)))
    .join(" › ")
    .replace(/ › part › #(\d+) › Text/g, " (part $1)")
    .replace(/ › Text$/, "") || words(String(path[0]));
}

export function flattenText(content: unknown, source: TextSource): TextEntry[] {
  const out: TextEntry[] = [];
  const groups = source === "home" ? HOME_GROUPS : PAGES_GROUPS;
  const walk = (v: unknown, path: (string | number)[]) => {
    if (typeof v === "string") {
      const key = path[path.length - 1];
      if (typeof key === "string" && SKIP_KEYS.has(key)) return;
      const top = String(path[0]);
      const sub = source === "pages" && top === "auth" && typeof path[1] === "string" ? ` (${words(path[1])})` : "";
      out.push({ source, path, group: (groups[top] ?? words(top)) + sub, label: labelFor(source === "pages" && top === "auth" ? [top, ...path.slice(2)] : path), value: v });
      return;
    }
    if (Array.isArray(v)) return v.forEach((x, i) => walk(x, [...path, i]));
    if (v && typeof v === "object") {
      for (const [k, x] of Object.entries(v)) {
        if (path.length === 0 && SKIP_BRANCHES.has(k)) continue;
        walk(x, [...path, k]);
      }
    }
  };
  walk(content, []);
  return out;
}

// A copy of `content` with the string at `path` replaced. Never changes anything else.
export function setAtPath<T>(content: T, path: (string | number)[], value: string): T {
  if (path.length === 0) return value as unknown as T;
  const [head, ...rest] = path;
  const node = content as unknown as Record<string | number, unknown>;
  const copy = (Array.isArray(content) ? [...(content as unknown[])] : { ...node }) as Record<string | number, unknown>;
  copy[head] = setAtPath(node[head], rest, value);
  return copy as unknown as T;
}

export const entryKey = (e: { source: TextSource; path: (string | number)[] }) => `${e.source}:${e.path.join(".")}`;

// ---- fixed wording from the code (the tx function with a key and text, see src/lib/text) -------------------------------------------------------
// Group names by the first two parts of a key; anything else is named from the key itself.
export const TEXT_GROUPS: Record<string, string> = {
  "public.home": "Home page: other fixed text",
  "public.auth": "Sign-in pages: forms and messages",
  "public.contact": "Contact page: form",
  "public.cookies": "Cookie banner and settings window",
  "public.legal": "Privacy and Cookie policy: fixed text",
  "public.nav": "Header and menu",
  "app.nav": "After login: top menu",
  "app.dashboard": "After login: Dashboard",
  "app.companies": "After login: UK Companies",
  "app.company": "After login: Company page",
  "app.search": "After login: Advanced Search",
  "app.reports": "After login: Reports",
  "app.crm": "After login: Saved, Watches, Red flags",
  "app.calendar": "After login: Calendar",
  "app.work": "After login: My work",
  "app.trash": "After login: Trash",
  "app.settings": "After login: Settings",
  "app.admin": "After login: Admin pages",
  "app.common": "After login: shared buttons and messages",
};

export function textGroup(key: string): string {
  const [a, b] = key.split(".");
  return TEXT_GROUPS[`${a}.${b}`] ?? `${words(a)}: ${words(b ?? "")}`;
}

export function flattenCatalog(catalog: readonly { key: string; text: string }[], overrides: Readonly<Record<string, string>>): TextEntry[] {
  return catalog.map(({ key, text }) => ({
    source: "texts" as const,
    path: [key],
    group: textGroup(key),
    label: key.split(".").slice(2).map(words).join(" › ") || key,
    value: overrides[key] ?? text,
  }));
}

// ---- the editable texts inside a clicked part of the page (home page editor, locked parts) -------------------------------------------
const squash = (s: string) => s.replace(/\s+/g, " ").trim();

// A text is inside the clicked part when every fixed piece of it (the parts between {n}-style markers) appears in the part's words.
// The most specific texts are kept: one that is only a piece of another found text is dropped. Ordered as they appear on the page.
export function textsInside(all: TextEntry[], clickedWords: string, max = 12): TextEntry[] {
  const clicked = squash(clickedWords);
  const pieces = (v: string) => v.split(/\{[a-z0-9]+\}/i).map(squash).filter((p) => p.length >= 2);
  const hits = all.filter((e) => {
    const p = pieces(e.value);
    return p.length > 0 && p.every((x) => clicked.includes(x));
  });
  // A text that also sits inside a longer found text is kept only if it appears on its own somewhere too
  // (e.g. the heading "Corporate structure" and the same words inside the section's paragraph).
  const count = (hay: string, needle: string) => (needle ? hay.split(needle).length - 1 : 0);
  const kept = hits.filter((e) => {
    const v = squash(e.value);
    const within = hits.filter((o) => o !== e && o.value.length > e.value.length && squash(o.value).includes(v)).reduce((n, o) => n + count(clicked, squash(o.value)) * count(squash(o.value), v), 0);
    return within === 0 || count(clicked, v) > within;
  });
  const at = (e: TextEntry) => clicked.indexOf(pieces(e.value)[0]);
  return kept.sort((a, b) => at(a) - at(b)).slice(0, max);
}
