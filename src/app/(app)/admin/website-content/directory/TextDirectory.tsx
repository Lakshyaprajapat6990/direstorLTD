"use client";

import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import type { EditableContent } from "@/lib/site-content/schema";
import type { PagesContent } from "@/lib/site-content/pages";
import { entryKey, flattenCatalog, flattenText, setAtPath, type TextEntry } from "@/lib/site-content/directory";
import { TEXT_CATALOG } from "@/lib/text/catalog.generated";
import { tx } from "@/lib/text/t";

// One searchable list of all website wording. Changed lines are kept here until "Save and publish", which saves the home page text
// (as a draft, then publishes it) and the other pages' text through the same server routes as the other editors; the server checks
// every field again.
type Issue = { path: string; message: string };
interface Props {
  home: { content: EditableContent; draftVersion: number; publishedVersion: number; hasDraft: boolean };
  pages: { content: PagesContent; version: number };
  texts: { overrides: Readonly<Record<string, string>>; version: number };
  initialQuery?: string;
}

const input = "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200";

export function TextDirectory({ home: initialHome, pages: initialPages, texts: initialTexts, initialQuery = "" }: Props) {
  const [texts, setTexts] = useState(initialTexts);
  const [home, setHome] = useState(initialHome);
  const [pages, setPages] = useState(initialPages);
  const [edits, setEdits] = useState<Record<string, string>>({});
  const [query, setQuery] = useState(initialQuery);
  const [group, setGroup] = useState("");
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string; issues?: Issue[] } | null>(null);

  const entries = useMemo(() => [...flattenText(pages.content, "pages"), ...flattenText(home.content, "home"), ...flattenCatalog(TEXT_CATALOG, texts.overrides)], [home.content, pages.content, texts.overrides]);
  const groups = useMemo(() => [...new Set(entries.map((e) => e.group))], [entries]);
  const q = query.trim().toLowerCase();
  const shown = entries.filter((e) => (!group || e.group === group) && (!q || (edits[entryKey(e)] ?? e.value).toLowerCase().includes(q) || e.label.toLowerCase().includes(q) || e.group.toLowerCase().includes(q)));
  const changed = Object.keys(edits).length;

  const setValue = (e: TextEntry, v: string) => {
    const k = entryKey(e);
    setEdits((prev) => {
      const next = { ...prev };
      if (v === e.value) delete next[k];
      else next[k] = v;
      return next;
    });
  };

  async function save() {
    setSaving(true);
    setMsg(null);
    const homeEdits = entries.filter((e) => e.source === "home" && entryKey(e) in edits);
    const pageEdits = entries.filter((e) => e.source === "pages" && entryKey(e) in edits);
    const textEdits = entries.filter((e) => e.source === "texts" && entryKey(e) in edits);
    const done: string[] = [];
    try {
      if (textEdits.length) {
        const overrides: Record<string, string> = { ...texts.overrides };
        for (const e of textEdits) {
          const key = String(e.path[0]);
          const v = edits[entryKey(e)].trim();
          const builtIn = TEXT_CATALOG.find((c) => c.key === key)?.text;
          // Empty, or back to the built-in text: the replacement is removed and the built-in text shows again.
          if (!v || v === builtIn) delete overrides[key];
          else overrides[key] = v;
        }
        const res = await fetch("/api/admin/website-content/texts", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ overrides, expectedVersion: texts.version }) });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) return setMsg({ ok: false, text: data.error ?? tx("app.admin.cms.saving-failed", "Saving failed.") });
        setTexts({ overrides, version: data.version });
        done.push(...textEdits.map(entryKey));
      }
      if (pageEdits.length) {
        let content = pages.content;
        for (const e of pageEdits) content = setAtPath(content, e.path, edits[entryKey(e)]);
        const res = await fetch("/api/admin/website-content/pages", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ content, expectedVersion: pages.version }) });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) return setMsg({ ok: false, text: data.error ?? tx("app.admin.cms.saving-failed", "Saving failed."), issues: data.issues });
        setPages({ content, version: data.version });
        done.push(...pageEdits.map(entryKey));
      }
      if (homeEdits.length) {
        let content = home.content;
        for (const e of homeEdits) content = setAtPath(content, e.path, edits[entryKey(e)]);
        const draft = await fetch("/api/admin/website-content/draft", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ content, expectedDraftVersion: home.draftVersion }) });
        const d = await draft.json().catch(() => ({}));
        if (!draft.ok) return setMsg({ ok: false, text: d.error ?? tx("app.admin.cms.saving-the-home-page-text-failed", "Saving the home page text failed."), issues: d.issues });
        const pub = await fetch("/api/admin/website-content/publish", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ expectedDraftVersion: d.draftVersion, expectedPublishedVersion: home.publishedVersion, note: tx("app.admin.cms.edited-in-the-text-directory", "Edited in the text directory") }) });
        const p = await pub.json().catch(() => ({}));
        if (!pub.ok) return setMsg({ ok: false, text: p.error ?? tx("app.admin.cms.publishing-the-home-page-text-failed", "Publishing the home page text failed."), issues: p.issues });
        const state = p.state as { editing: EditableContent; draftVersion: number; publishedVersion: number; hasDraft: boolean } | null;
        setHome(state ? { content: state.editing, draftVersion: state.draftVersion, publishedVersion: state.publishedVersion, hasDraft: state.hasDraft } : { ...home, content });
        done.push(...homeEdits.map(entryKey));
      }
      setMsg({ ok: true, text: tx("app.admin.cms.saved-and-published-the-website-shows", "Saved and published. The website shows the new text now.") });
    } catch {
      setMsg({ ok: false, text: tx("app.admin.cms.could-not-reach-the-server-unsaved", "Could not reach the server. Unsaved lines are still here.") });
    } finally {
      // Lines that were saved leave the "changed" list; any that failed stay so nothing typed is lost.
      if (done.length) setEdits((prev) => Object.fromEntries(Object.entries(prev).filter(([k]) => !done.includes(k))));
      setSaving(false);
    }
  }

  let lastGroup = "";
  return (
    <div className="space-y-4">
      {home.hasDraft && (
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          {tx("app.admin.cms.the-home-page-has-unpublished-changes", "The home page has unpublished changes from the visual editor. Saving a home page line here publishes those changes too.")}
        </p>
      )}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row">
        <label className="relative flex-1">
          <span className="sr-only">{tx("app.admin.cms.search-the-text", "Search the text")}</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden />
          <input className={`${input} pl-9`} placeholder={tx("app.admin.cms.search-any-word-e-g-companies", "Search any word, e.g. Companies House")} value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
        <select className={`${input} sm:w-72`} value={group} onChange={(e) => setGroup(e.target.value)} aria-label={tx("app.admin.cms.page", "Page")}>
          <option value="">All pages ({entries.length} texts)</option>
          {groups.map((g) => (
            <option key={g} value={g}>{g}</option>
          ))}
        </select>
      </div>
      <p className="text-sm text-slate-500">
        Showing {shown.length} of {entries.length}. You can use <code className="rounded bg-slate-100 px-1">**bold**</code> and links like{" "}
        <code className="rounded bg-slate-100 px-1">[text](/contact)</code> in the other pages&apos; long text. Photos, lists and sections are added in the other editors.
      </p>

      <div className="space-y-2">
        {shown.map((e) => {
          const k = entryKey(e);
          const value = edits[k] ?? e.value;
          const heading = e.group !== lastGroup ? e.group : null;
          lastGroup = e.group;
          return (
            <div key={k}>
              {heading && <h2 className="mb-2 mt-6 text-sm font-bold uppercase tracking-wider text-indigo-700">{heading}</h2>}
              <label className={`block rounded-lg border bg-white p-3 ${k in edits ? "border-amber-400 ring-1 ring-amber-200" : "border-slate-200"}`}>
                <span className="text-xs font-semibold text-slate-500">{e.label}</span>
                {e.value.length > 70 ? (
                  <textarea className={`${input} mt-1 min-h-20`} value={value} onChange={(ev) => setValue(e, ev.target.value.replace(/\n/g, " "))} />
                ) : (
                  <input className={`${input} mt-1`} value={value} onChange={(ev) => setValue(e, ev.target.value)} />
                )}
              </label>
            </div>
          );
        })}
        {shown.length === 0 && <p className="rounded-lg border border-slate-200 bg-white p-6 text-center text-sm text-slate-500">{tx("app.admin.cms.no-text-matches-your-search", "No text matches your search.")}</p>}
      </div>

      <div className="sticky bottom-4 z-10 flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white px-5 py-4 shadow-lg">
        <button type="button" onClick={save} disabled={saving || changed === 0} className="rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50">
          {saving ? tx("app.admin.cms.saving", "Saving...") : `Save and publish${changed ? ` (${changed})` : ""}`}
        </button>
        {changed > 0 && !saving && (
          <button type="button" onClick={() => setEdits({})} className="text-sm font-medium text-slate-600 hover:underline">{tx("app.admin.cms.undo-all-changes", "Undo all changes")}</button>
        )}
        {msg && (
          <div role="status" className={`text-sm ${msg.ok ? "text-emerald-700" : "text-red-700"}`}>
            {msg.text}
            {msg.issues && (
              <ul className="mt-1 list-disc pl-5">
                {msg.issues.map((i, n) => (
                  <li key={n}>{i.path ? `${i.path}: ` : ""}{i.message}</li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
