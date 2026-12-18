// The pages the visual editor can edit, and the list rules it applies to the "pages" content. Shared by the editor (browser) and the
// canvas route (server); nothing here reads the database. The server checks every save again (src/lib/site-content/pages.ts).

export const EDITABLE_PAGES = ["home", "about", "contact", "privacy", "cookie", "login", "register", "forgot", "reset"] as const;
export type EditablePage = (typeof EDITABLE_PAGES)[number];

export const PAGE_LABELS: Record<EditablePage, string> = {
  home: "Home",
  about: "About us",
  contact: "Contact",
  privacy: "Privacy policy",
  cookie: "Cookie policy",
  login: "Sign in",
  register: "Create account",
  forgot: "Forgot password",
  reset: "New password",
};

// The public address of each page (for "open the page").
export const PAGE_HREF: Record<EditablePage, string> = {
  home: "/",
  about: "/about",
  contact: "/contact",
  privacy: "/privacy-policy",
  cookie: "/cookie-policy",
  login: "/login",
  register: "/register",
  forgot: "/forgot-password",
  reset: "/reset-password",
};

// Which Google title and description belong to each page (pages without one use their built-in title).
export const PAGE_SEO: Partial<Record<EditablePage, "about" | "contact" | "privacy" | "cookie" | "login" | "register">> = {
  about: "about",
  contact: "contact",
  privacy: "privacy",
  cookie: "cookie",
  login: "login",
  register: "register",
};

export type Seg = string | number;
export const toPath = (s: string): Seg[] => s.split(".").map((p) => (/^\d+$/.test(p) ? Number(p) : p));

// Lists a person can add to, remove from and reorder: [where, fewest, most, a new item].
export interface ListRule {
  min: number;
  max: number;
  label: string;
  make: () => unknown;
}
const RULES: [RegExp, ListRule][] = [
  [/^about\.paragraphs$/, { min: 1, max: 8, label: "paragraph", make: () => "New paragraph" }],
  [/^about\.features$/, { min: 1, max: 9, label: "card", make: () => ({ title: "New card", text: "Card text" }) }],
  [/^(privacy|cookie)\.sections$/, { min: 1, max: 30, label: "section", make: () => ({ heading: "New section", blocks: [{ kind: "p", text: "Text" }] }) }],
  [/^(privacy|cookie)\.sections\.\d+\.blocks$/, { min: 1, max: 12, label: "paragraph or list", make: () => ({ kind: "p", text: "Text" }) }],
  [/^(privacy|cookie)\.sections\.\d+\.blocks\.\d+\.items$/, { min: 1, max: 20, label: "bullet", make: () => "New bullet" }],
];
export function listRule(listPath: string): ListRule | null {
  return RULES.find(([re]) => re.test(listPath))?.[1] ?? null;
}

// The lists that the selected text sits in, innermost first: { list path, index of the item, rule }.
export function listsAround(path: string): { list: string; index: number; rule: ListRule }[] {
  const segs = toPath(path);
  const out: { list: string; index: number; rule: ListRule }[] = [];
  for (let i = segs.length - 1; i > 0; i--) {
    if (typeof segs[i] !== "number") continue;
    const list = segs.slice(0, i).join(".");
    const rule = listRule(list);
    if (rule) out.push({ list, index: segs[i] as number, rule });
  }
  return out;
}

// Which page a content path is shown on (header, footer and company details are on several).
export function pageOfPath(path: string): EditablePage | null {
  const top = path.split(".")[0];
  if (top === "auth") return (path.split(".")[1] as EditablePage) ?? null;
  return (["about", "contact", "privacy", "cookie"] as const).find((p) => p === top) ?? null;
}

export function getAt(root: unknown, path: Seg[]): unknown {
  return path.reduce<unknown>((v, k) => (v == null ? undefined : (v as Record<string | number, unknown>)[k]), root);
}

// A copy with the value at `path` replaced (only the objects and arrays on the way are copied).
export function setAt<T>(root: T, path: Seg[], value: unknown): T {
  if (path.length === 0) return value as T;
  const [k, ...rest] = path;
  const node = root as unknown as Record<string | number, unknown>;
  const copy = (Array.isArray(root) ? [...(root as unknown[])] : { ...node }) as Record<string | number, unknown>;
  copy[k] = setAt(node[k], rest, value);
  return copy as unknown as T;
}

export type ListOp = "up" | "down" | "add" | "remove";
export function changeList<T>(root: T, list: string, index: number, op: ListOp): { content: T; select: number | null } {
  const segs = toPath(list);
  const rule = listRule(list);
  const items = [...((getAt(root, segs) as unknown[]) ?? [])];
  if (op === "up" && index > 0) [items[index - 1], items[index]] = [items[index], items[index - 1]];
  else if (op === "down" && index < items.length - 1) [items[index + 1], items[index]] = [items[index], items[index + 1]];
  else if (op === "add" && rule && items.length < rule.max) items.splice(index + 1, 0, rule.make());
  else if (op === "remove" && rule && items.length > rule.min) items.splice(index, 1);
  else return { content: root, select: index };
  const select = op === "up" ? index - 1 : op === "down" ? index + 1 : op === "add" ? index + 1 : Math.min(index, items.length - 1);
  return { content: setAt(root, segs, items), select };
}
