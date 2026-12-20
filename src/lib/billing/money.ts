// Money and VAT arithmetic for paid membership. Whole pence only; no floating point amounts are stored. Safe for the browser.

export const CURRENCY = "gbp";
export const INTERVALS = ["month", "year"] as const;
export type Interval = (typeof INTERVALS)[number];

export const formatMoney = (minor: number) => new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP" }).format(minor / 100);
export const formatRate = (bp: number) => `${bp / 100}%`;

// Price without VAT -> what the member pays.
export function addVat(netMinor: number, rateBp: number): { net: number; vat: number; total: number } {
  const vat = Math.round((netMinor * rateBp) / 10_000);
  return { net: netMinor, vat, total: netMinor + vat };
}

// What was paid -> the VAT inside it.
export function splitVat(totalMinor: number, rateBp: number): { net: number; vat: number; total: number } {
  const net = Math.round((totalMinor * 10_000) / (10_000 + rateBp));
  return { net, vat: totalMinor - net, total: totalMinor };
}

// The same for several lines: the net lines always add up to exactly the net total.
export function splitLines(grossLines: number[], rateBp: number): number[] {
  const net = splitVat(grossLines.reduce((a, b) => a + b, 0), rateBp).net;
  const out = grossLines.map((g) => splitVat(g, rateBp).net);
  if (out.length) out[out.length - 1] += net - out.reduce((a, b) => a + b, 0);
  return out;
}

// "12", "12.5", "£1,200.00" -> pence, or null when it is not an amount.
export function parsePounds(input: string): number | null {
  const s = input.trim().replace(/^£/, "").replace(/,/g, "");
  if (!/^\d{1,6}(\.\d{1,2})?$/.test(s)) return null;
  const [pounds, pence = ""] = s.split(".");
  return Number(pounds) * 100 + Number(pence.padEnd(2, "0"));
}

// When a member moves from one plan to another:
//  now        the dearer plan starts at once; Stripe credits the unused time and charges the difference
//  renewal    the cheaper plan starts when the period already paid for ends
//  refused    yearly to a monthly plan (or a cheaper yearly one): cancel, then choose again when the year ends
export function planChange(from: { interval: string; gross: number }, to: { interval: string; gross: number }): "now" | "renewal" | "refused" {
  if (from.interval === to.interval) return to.gross >= from.gross ? "now" : "renewal";
  return from.interval === "month" && to.gross >= from.gross ? "now" : "refused";
}
