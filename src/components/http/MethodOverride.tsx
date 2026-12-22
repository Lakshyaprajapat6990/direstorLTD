"use client";

// The live host refuses PUT and DELETE (405). Every same-origin /api/ call with one of those methods is sent as POST with
// the real method in a header instead; the route turns it back (lib/http/method-override.ts). Runs once, on first import.
const HEADER = "x-http-method-override";

if (typeof window !== "undefined" && !(window as { __methodOverride?: boolean }).__methodOverride) {
  (window as { __methodOverride?: boolean }).__methodOverride = true;
  const original = window.fetch.bind(window);
  window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
    const isRequest = typeof Request !== "undefined" && input instanceof Request;
    const method = (init?.method ?? (isRequest ? (input as Request).method : "GET")).toUpperCase();
    if (method !== "PUT" && method !== "DELETE") return original(input, init);
    const url = new URL(isRequest ? (input as Request).url : String(input), window.location.href);
    if (url.origin !== window.location.origin || !url.pathname.startsWith("/api/")) return original(input, init);
    const headers = new Headers(init?.headers ?? (isRequest ? (input as Request).headers : undefined));
    headers.set(HEADER, method);
    if (isRequest) return original(new Request(input as Request, { ...init, method: "POST", headers }));
    return original(input, { ...init, method: "POST", headers });
  };
}

export function MethodOverride() {
  return null;
}
