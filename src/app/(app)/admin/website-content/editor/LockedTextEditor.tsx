"use client";

import { useEffect, useMemo, useState } from "react";
import { tx } from "@/lib/text/t";
import { TEXT_CATALOG } from "@/lib/text/catalog.generated";
import { entryKey, flattenCatalog, flattenText, setAtPath, textsInside, type TextEntry } from "@/lib/site-content/directory";
import type { PagesContent } from "@/lib/site-content/pages";

// Shown when a locked part of the home page is clicked in the visual editor: every editable text found inside that part (fixed
// wording from the code, or text of the other pages such as the Corporate structure section), ready to change and save here.
// Live figures stay locked: a number is never part of the text that is edited. Saving publishes at once through the same routes as
// the Text directory, and the server checks every field again.

const input = "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200";
// textsOnly: offer only the fixed wording from the code (the page editor edits the pages' own text in its draft instead).
export function LockedTextEditor({ text, textsOnly = false }: { text: string; textsOnly?: boolean }) {
  const [texts, setTexts] = useState<{ overrides: Record<string, string>; version: number } | null>(null);
  const [pages, setPages] = useState<{ content: PagesContent; version: number } | null>(null);
  const [edits, setEdits] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    Promise.all([fetch("/api/admin/website-content/texts").then((r) => r.json()), fetch("/api/admin/website-content/pages").then((r) => r.json())])
      .then(([t, p]) => {
        if (cancelled) return;
        setTexts({ overrides: t.overrides ?? {}, version: t.version ?? 0 });
        setPages({ content: p.content, version: p.version ?? 0 });
      })
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, []);

  const found = useMemo(() => {
    if (!texts || !pages) return [];
    const all: TextEntry[] = [...flattenCatalog(TEXT_CATALOG, texts.overrides), ...(textsOnly ? [] : flattenText(pages.content, "pages"))];
    return textsInside(all, text);
  }, [texts, pages, text]);

  const changed = found.filter((e) => entryKey(e) in edits);

  async function save() {
    if (!texts || !pages) return;
    setBusy(true);
    setMsg(null);
    try {
      const t = changed.filter((e) => e.source === "texts");
      const p = changed.filter((e) => e.source === "pages");
      if (t.length) {
        const overrides = { ...texts.overrides };
        for (const e of t) {
          const key = String(e.path[0]);
          const v = edits[entryKey(e)].trim();
          const builtIn = TEXT_CATALOG.find((c) => c.key === key)?.text;
          if (!v || v === builtIn) delete overrides[key];
          else overrides[key] = v;
        }
        const res = await fetch("/api/admin/website-content/texts", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ overrides, expectedVersion: texts.version }) });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) return setMsg({ ok: false, text: data.error ?? tx("app.admin.cms.locked-save-failed", "Saving failed. Nothing was changed.") });
        setTexts({ overrides, version: data.version });
      }
      if (p.length) {
        let content = pages.content;
        for (const e of p) content = setAtPath(content, e.path, edits[entryKey(e)]);
        const res = await fetch("/api/admin/website-content/pages", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ content, expectedVersion: pages.version }) });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) return setMsg({ ok: false, text: data.error ?? tx("app.admin.cms.locked-save-failed", "Saving failed. Nothing was changed.") });
        setPages({ content, version: data.version });
      }
      setEdits({});
      setMsg({ ok: true, text: tx("app.admin.cms.locked-saved", "Saved and published. Reload this page to see it in the preview.") });
    } catch {
      setMsg({ ok: false, text: tx("app.admin.cms.locked-offline", "Could not reach the server. Nothing was changed.") });
    } finally {
      setBusy(false);
    }
  }

  if (failed) return <p className="text-sm text-red-700">{tx("app.admin.cms.locked-load-failed", "The text of this part could not be loaded.")}</p>;
  if (!texts || !pages) return <p className="text-sm text-slate-500">{tx("app.admin.cms.locked-loading", "Loading the text of this part…")}</p>;
  if (found.length === 0) return <p className="text-sm text-slate-600">{tx("app.admin.cms.locked-nothing", "This part has no wording to change: it shows live figures or the design only.")}</p>;

  return (
    <div className="space-y-3" data-testid="locked-text-editor">
      <p className="text-sm font-semibold text-slate-900">{tx("app.admin.cms.locked-edit-heading", "Change the wording of this part")}</p>
      <p className="text-xs text-slate-500">{tx("app.admin.cms.locked-edit-help", "Numbers are filled in automatically: keep markers such as {n} in place. Leave a box empty to go back to the original text.")}</p>
      {found.map((e) => {
        const k = entryKey(e);
        const value = edits[k] ?? e.value;
        const set = (v: string) =>
          setEdits((prev) => {
            const next = { ...prev };
            if (v === e.value) delete next[k];
            else next[k] = v;
            return next;
          });
        return (
          <label key={k} className={`block rounded-lg border p-2 ${k in edits ? "border-amber-400 ring-1 ring-amber-200" : "border-slate-200"}`}>
            <span className="text-[11px] font-semibold text-slate-500">{e.label}</span>
            {e.value.length > 60 ? (
              <textarea className={`${input} mt-1 min-h-20`} value={value} onChange={(ev) => set(ev.target.value.replace(/\n/g, " "))} />
            ) : (
              <input className={`${input} mt-1`} value={value} onChange={(ev) => set(ev.target.value)} />
            )}
          </label>
        );
      })}
      <button type="button" onClick={save} disabled={busy || changed.length === 0} className="w-full rounded-lg bg-indigo-600 px-3 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50" data-testid="locked-text-save">
        {busy ? tx("app.admin.cms.locked-saving", "Saving…") : tx("app.admin.cms.locked-save", "Save and publish")}
      </button>
      {msg && (
        <p role="status" className={`text-sm ${msg.ok ? "text-emerald-700" : "text-red-700"}`}>
          {msg.text}
        </p>
      )}
    </div>
  );
}
