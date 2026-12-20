// One way to call the billing routes from the browser: always JSON, always an answer (never a thrown error).
export async function sendBilling<T>(url: string, method: string, body: unknown): Promise<{ ok: true; data: T } | { ok: false; error: string; field?: string }> {
  try {
    const res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const data = (await res.json().catch(() => ({}))) as T & { error?: string; field?: string };
    return res.ok ? { ok: true, data } : { ok: false, error: data.error ?? "Something went wrong. Please try again.", field: data.field };
  } catch {
    return { ok: false, error: "The server could not be reached. Please try again." };
  }
}
