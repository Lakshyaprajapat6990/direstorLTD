"use client";

// The visual editor for the other pages (About, Contact, Privacy, Cookie policy and the sign-in pages): the real page in the middle,
// click any text to edit it on the right. Changes are saved as a DRAFT automatically; Publish makes them live; History rolls back.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Monitor, Smartphone, Tablet } from "lucide-react";
import type { PagesEditorState } from "@/lib/site-content/pages-store";
import type { PagesContent } from "@/lib/site-content/pages";
import { asFromCanvas, type ToCanvas } from "@/lib/site-content/editor-protocol";
import { changeList, getAt, listsAround, PAGE_HREF, PAGE_LABELS, PAGE_SEO, setAt, toPath, type EditablePage, type ListOp } from "@/lib/site-content/page-editor";
import { flattenText, textsInside } from "@/lib/site-content/directory";
import { PhotosEditor } from "./pages/PagesEditor";
import { LockedTextEditor } from "./editor/LockedTextEditor";

const DEVICES = { desktop: { width: 1280, label: "Desktop", Icon: Monitor }, tablet: { width: 768, label: "Tablet", Icon: Tablet }, mobile: { width: 375, label: "Mobile", Icon: Smartphone } };
type DeviceId = keyof typeof DEVICES;
const input = "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200";
const btn = "inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40";
const primary = "inline-flex items-center rounded-lg bg-indigo-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-40";

type Msg = { tone: "ok" | "err"; text: string } | null;

export function PagesVisualEditor({ initial, page }: { initial: PagesEditorState; page: EditablePage }) {
  const [state, setState] = useState(initial);
  const [content, setContent] = useState<PagesContent>(initial.content);
  const [saved, setSaved] = useState(JSON.stringify(initial.content));
  const [selected, setSelected] = useState<string | null>(null);
  const [lockedText, setLockedText] = useState<string | null>(null);
  const [device, setDevice] = useState<DeviceId>("desktop");
  const [reloadKey, setReloadKey] = useState(0);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<Msg>(null);
  const [showHistory, setShowHistory] = useState(false);
  const [pane, setPane] = useState({ w: 900, h: 700 });
  const iframe = useRef<HTMLIFrameElement>(null);
  const paneRef = useRef<HTMLDivElement>(null);
  const draftVersion = useRef(initial.draftVersion);
  const latest = useRef(content);
  useEffect(() => {
    latest.current = content;
  }, [content]);
  const dirty = useMemo(() => JSON.stringify(content) !== saved, [content, saved]);

  const post = useCallback((m: ToCanvas) => iframe.current?.contentWindow?.postMessage(m, window.location.origin), []);

  const apply = useCallback((s: PagesEditorState) => {
    setState(s);
    draftVersion.current = s.draftVersion;
  }, []);

  const call = useCallback(async (url: string, method: string, body: unknown): Promise<PagesEditorState | null> => {
    const res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      const issue = json.issues?.[0];
      setMsg({ tone: "err", text: (json.error ?? "Something went wrong.") + (issue ? ` (${issue.path}: ${issue.message})` : "") });
      return null;
    }
    apply(json.state);
    return json.state;
  }, [apply]);

  const saveDraft = useCallback(async (rebase = false) => {
    const snapshot = latest.current;
    setBusy(true);
    try {
      const s = await call("/api/admin/website-content/pages/draft", "PUT", { content: snapshot, expectedDraftVersion: draftVersion.current, ...(rebase ? { rebase: true } : {}) });
      if (s) {
        setSaved(JSON.stringify(snapshot));
        setMsg(null);
      }
      return !!s;
    } finally {
      setBusy(false);
    }
  }, [call]);

  // Autosave a second after the last change.
  useEffect(() => {
    if (!dirty || busy) return;
    const t = setTimeout(() => void saveDraft(), 1000);
    return () => clearTimeout(t);
  }, [dirty, busy, content, saveDraft]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  // Messages from the page in the middle.
  const pagesEntries = useMemo(() => flattenText(content, "pages"), [content]);
  useEffect(() => {
    const on = (e: MessageEvent) => {
      if (e.origin !== window.location.origin || e.source !== iframe.current?.contentWindow) return;
      const m = asFromCanvas(e.data);
      if (!m || m.type === "cms:ready") return;
      if (m.type === "cms:select") {
        setSelected(m.path);
        setLockedText(null);
        return;
      }
      // Text without a click target: maybe it is page text shown in a shared place (header, footer); otherwise fixed wording.
      const hit = m.text ? textsInside(pagesEntries, m.text, 1)[0] : undefined;
      if (hit) {
        setSelected(hit.path.join("."));
        setLockedText(null);
      } else {
        setSelected(null);
        setLockedText(m.text ?? "");
      }
    };
    window.addEventListener("message", on);
    return () => window.removeEventListener("message", on);
  }, [pagesEntries]);

  useEffect(() => {
    post({ type: "cms:select", path: selected, scroll: false });
  }, [selected, post, reloadKey]);

  useEffect(() => {
    const el = paneRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setPane({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // ---- editing -------------------------------------------------------------------------------------------------------------
  const setText = (path: string, value: string) => {
    setContent((c) => setAt(c, toPath(path), value));
    post({ type: "cms:text", path, value });
  };
  const setValue = (path: string, value: unknown) => setContent((c) => setAt(c, toPath(path), value));

  // Lists and photos change the page's shape: save now, then reload the page in the middle.
  const structural = async (next: PagesContent, select: string | null) => {
    latest.current = next;
    setContent(next);
    setSelected(select);
    if (await saveDraft()) setReloadKey((k) => k + 1);
  };
  const listOp = (list: string, index: number, op: ListOp) => {
    const r = changeList(content, list, index, op);
    if (r.content === content) return;
    void structural(r.content, r.select == null ? null : firstText(r.content, `${list}.${r.select}`));
  };

  async function publish() {
    if (dirty && !(await saveDraft())) return;
    const note = window.prompt("Publish these changes? Optional note for the history:", "");
    if (note === null) return;
    setBusy(true);
    try {
      const s = await call("/api/admin/website-content/pages/publish", "POST", { expectedDraftVersion: draftVersion.current, expectedPublishedVersion: state.publishedVersion, note: note.trim() || null });
      if (s) setMsg({ tone: "ok", text: `Published v${s.publishedVersion}. The live page shows it now.` });
    } finally {
      setBusy(false);
    }
  }

  async function rollback(v: number) {
    if (!window.confirm(`Make version ${v} live again? Your unpublished draft is kept.`)) return;
    setBusy(true);
    try {
      const s = await call("/api/admin/website-content/pages/rollback", "POST", { toVersion: v, expectedPublishedVersion: state.publishedVersion, note: null });
      if (s) setMsg({ tone: "ok", text: `Version ${v} is live again (now v${s.publishedVersion}).` });
    } finally {
      setBusy(false);
    }
  }

  // ---- panel ---------------------------------------------------------------------------------------------------------------
  const value = selected ? getAt(content, toPath(selected)) : undefined;
  const lists = selected ? listsAround(selected) : [];
  const blockMatch = selected?.match(/^((?:privacy|cookie)\.sections\.\d+\.blocks\.\d+)\./);
  const block = blockMatch ? (getAt(content, toPath(blockMatch[1])) as { kind: "p"; text: string } | { kind: "ul"; items: string[] }) : null;
  const seo = PAGE_SEO[page];

  const dw = DEVICES[device].width;
  const scale = Math.min(1, Math.max(0.2, (pane.w - 16) / dw));
  const pill = (warn: boolean, text: string) => <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${warn ? "bg-amber-50 text-amber-800 ring-1 ring-amber-200" : "bg-slate-100 text-slate-600"}`}>{text}</span>;

  return (
    <div className="space-y-3" data-testid="pages-visual-editor">
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
        {pill(false, state.publishedVersion > 0 ? `Published v${state.publishedVersion}` : "Built-in wording")}
        {pill(state.draftStale, state.hasDraft ? `Draft v${state.draftVersion}${state.draftStale ? " (stale)" : ""}` : "No saved draft")}
        <span className="text-xs text-slate-500">{busy ? "Saving…" : dirty ? "Unsaved changes" : "All changes saved"}</span>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          {(Object.keys(DEVICES) as DeviceId[]).map((id) => {
            const D = DEVICES[id];
            return (
              <button key={id} type="button" onClick={() => setDevice(id)} aria-pressed={device === id} className={`${btn} ${device === id ? "border-indigo-400 bg-indigo-50 text-indigo-700" : ""}`}>
                <D.Icon className="h-3.5 w-3.5" /> {D.label}
              </button>
            );
          })}
          <a href={PAGE_HREF[page]} target="_blank" rel="noreferrer" className={btn}>Open live page</a>
          <button type="button" className={btn} onClick={() => setShowHistory((v) => !v)}>History</button>
          <button type="button" className={btn} disabled={busy || !dirty} onClick={() => void saveDraft()}>Save draft</button>
          <button type="button" className={primary} disabled={busy || state.draftStale || (!state.hasDraft && !dirty)} onClick={() => void publish()}>Publish</button>
        </div>
      </div>

      {state.draftStale && (
        <div role="alert" className="flex flex-wrap items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Someone published the pages from another editor after this draft was started. Re-base to keep your draft on top of the new live version.
          <button type="button" className={btn} disabled={busy} onClick={() => void saveDraft(true)}>Re-base draft</button>
        </div>
      )}
      {msg && <p role={msg.tone === "err" ? "alert" : "status"} className={`rounded-xl px-4 py-2 text-sm ${msg.tone === "err" ? "border border-red-200 bg-red-50 text-red-800" : "border border-green-200 bg-green-50 text-green-800"}`}>{msg.text}</p>}

      {showHistory && (
        <div className="rounded-xl border border-slate-200 bg-white p-3 text-sm shadow-sm">
          {state.revisions.length === 0 ? <p className="text-slate-500">Nothing published from here yet.</p> : (
            <ul className="divide-y divide-slate-100">
              {state.revisions.map((r) => (
                <li key={r.version} className="flex flex-wrap items-center gap-3 py-2">
                  <span className="font-semibold">v{r.version}</span>
                  <span className="text-slate-500">{new Date(r.createdAt).toLocaleString("en-GB")} · {r.authorName}{r.kind === "rollback" ? ` · rolled back to v${r.restoredFromVersion}` : ""}{r.note ? ` · ${r.note}` : ""}</span>
                  {r.version !== state.publishedVersion && <button type="button" className={`${btn} ml-auto`} disabled={busy} onClick={() => void rollback(r.version)}>Make live again</button>}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <div className="grid gap-3 lg:grid-cols-[1fr_340px]">
        <div ref={paneRef} className="overflow-hidden rounded-xl border border-slate-200 bg-slate-200" style={{ height: "calc(100vh - 16rem)", minHeight: 480 }}>
          <div style={{ width: dw * scale, height: pane.h, margin: "0 auto" }}>
            <iframe
              ref={iframe}
              key={reloadKey}
              title={`${PAGE_LABELS[page]} preview`}
              src={`/website-preview/pages/${page}?r=${reloadKey}`}
              className="border-0 bg-white"
              style={{ width: dw, height: pane.h / scale, transform: `scale(${scale})`, transformOrigin: "top left" }}
            />
          </div>
        </div>

        <aside className="space-y-4 overflow-y-auto rounded-xl border border-slate-200 bg-white p-4 shadow-sm" style={{ maxHeight: "calc(100vh - 16rem)", minHeight: 480 }}>
          {selected && typeof value === "string" ? (
            <>
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold text-slate-800">Edit text</p>
                <button type="button" className={btn} onClick={() => setSelected(null)}>Close</button>
              </div>
              <textarea className={input} rows={Math.min(12, Math.max(2, Math.ceil(value.length / 38)))} value={value} onChange={(e) => setText(selected, e.target.value)} aria-label="Text" />
              {block && (
                <div className="flex items-center gap-2 text-xs">
                  <span className="text-slate-600">This block is a</span>
                  <button type="button" className={btn} disabled={block.kind === "p"} onClick={() => void structural(setAt(content, toPath(blockMatch![1]), { kind: "p", text: block.kind === "ul" ? block.items.join(" ") : block.text }), `${blockMatch![1]}.text`)}>paragraph</button>
                  <button type="button" className={btn} disabled={block.kind === "ul"} onClick={() => void structural(setAt(content, toPath(blockMatch![1]), { kind: "ul", items: block.kind === "p" ? [block.text] : block.items }), `${blockMatch![1]}.items.0`)}>bullet list</button>
                </div>
              )}
              {lists.map(({ list, index, rule }) => {
                const n = ((getAt(content, toPath(list)) as unknown[]) ?? []).length;
                return (
                  <div key={list} className="space-y-1 rounded-lg bg-slate-50 p-2">
                    <p className="text-xs font-medium text-slate-600">This {rule.label} ({index + 1} of {n})</p>
                    <div className="flex flex-wrap gap-1">
                      <button type="button" className={btn} disabled={busy || index === 0} onClick={() => listOp(list, index, "up")}>↑ Move up</button>
                      <button type="button" className={btn} disabled={busy || index >= n - 1} onClick={() => listOp(list, index, "down")}>↓ Move down</button>
                      <button type="button" className={btn} disabled={busy || n >= rule.max} onClick={() => listOp(list, index, "add")}>+ Add {rule.label}</button>
                      <button type="button" className={btn} disabled={busy || n <= rule.min} onClick={() => window.confirm(`Remove this ${rule.label}?`) && listOp(list, index, "remove")}>Remove</button>
                    </div>
                  </div>
                );
              })}
            </>
          ) : selected === "about.photos" ? (
            <>
              <button type="button" className={btn} onClick={() => setSelected(null)}>Close</button>
              <PhotosEditor photos={content.about.photos ?? []} onChange={(v) => void structural(setAt(content, ["about", "photos"], v), "about.photos")} />
            </>
          ) : lockedText !== null ? (
            <>
              <p className="text-sm text-slate-600">This wording is fixed in the site. You can still change it here (it changes everywhere it is used, straight away):</p>
              <LockedTextEditor text={lockedText} textsOnly />
            </>
          ) : (
            <>
              <p className="text-sm text-slate-600">Click any text on the page to edit it. Lists (paragraphs, cards, sections, bullets) can be added, moved and removed from there.</p>
              {seo && (
                <div className="space-y-2">
                  <p className="text-sm font-semibold text-slate-800">Google title and description</p>
                  <input className={input} maxLength={70} value={content.seo[seo].title} onChange={(e) => setValue(`seo.${seo}.title`, e.target.value)} aria-label="Google title" />
                  <textarea className={input} rows={3} maxLength={160} value={content.seo[seo].description} onChange={(e) => setValue(`seo.${seo}.description`, e.target.value)} aria-label="Google description" />
                </div>
              )}
              {page === "about" && <button type="button" className={btn} onClick={() => setSelected("about.photos")}>Edit photos</button>}
            </>
          )}
        </aside>
      </div>
    </div>
  );
}

// The first text inside an item (a card selects its title, a section its heading).
function firstText(root: unknown, path: string): string {
  const v = getAt(root, toPath(path));
  if (typeof v === "string") return path;
  if (v && typeof v === "object") {
    for (const [k, child] of Object.entries(v)) {
      if (k === "kind") continue;
      const p = firstText(root, `${path}.${k}`);
      if (typeof getAt(root, toPath(p)) === "string") return p;
      void child;
    }
  }
  return path;
}
