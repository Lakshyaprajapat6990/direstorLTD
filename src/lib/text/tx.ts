// Every fixed line of wording in the site's code is written as tx("area.name", "Default text"). The CMS can store a replacement for
// any key; an empty or missing replacement falls back to the default, so a page can never lose its text. Keys and defaults are
// collected from the source into catalog.generated.ts (npm run texts:extract) so the CMS text directory can list them all.
export type TextOverrides = Readonly<Record<string, string>>;
export type Tx = (key: string, fallback: string) => string;

export function makeTx(overrides: TextOverrides): Tx {
  return (key, fallback) => {
    const v = overrides[key];
    return typeof v === "string" && v.trim() ? v : fallback;
  };
}

export const TEXT_KEY = /^[a-z][a-z0-9-]*(\.[a-z0-9-]+)+$/;
export const MAX_TEXT_LENGTH = 3000;
export const MAX_OVERRIDES = 5000;

// Stored replacements are checked again on every read: unknown shapes are ignored, never rendered.
export function cleanOverrides(input: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  if (!input || typeof input !== "object" || Array.isArray(input)) return out;
  let n = 0;
  for (const [k, v] of Object.entries(input as Record<string, unknown>)) {
    if (n >= MAX_OVERRIDES) break;
    if (!TEXT_KEY.test(k) || typeof v !== "string") continue;
    const t = v.normalize("NFC").trim();
    if (!t || t.length > MAX_TEXT_LENGTH || /[<>\u0000-\u0008\u000B-\u001F\u007F]/.test(t)) continue;
    out[k] = t;
    n++;
  }
  return out;
}
