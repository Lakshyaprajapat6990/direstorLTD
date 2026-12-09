import { makeTx, type TextOverrides } from "./tx";

// tx("area.name", "Default text"): the one function every page, component and helper uses for fixed wording. It works anywhere,
// without hooks or props: in the browser it reads the replacements that TextProvider received from the server; on the server it
// reads the process-wide copy kept by "@/lib/text/store" (refreshed on every save and at least every 30 seconds).
let browserOverrides: TextOverrides = {};
let serverSource: (() => TextOverrides) | null = null;

export function setBrowserOverrides(o: TextOverrides) {
  browserOverrides = o;
}
export function setServerSource(get: () => TextOverrides) {
  serverSource = get;
}

export function tx(key: string, fallback: string): string {
  const o = typeof window === "undefined" ? (serverSource?.() ?? {}) : browserOverrides;
  return makeTx(o)(key, fallback);
}
