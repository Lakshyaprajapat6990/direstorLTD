"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp, ImagePlus, Plus, Trash2 } from "lucide-react";
import { MediaPicker } from "../editor/MediaPicker";
import { mediaSrc } from "@/lib/site-content/sections";
import { SEO_PAGES, type AuthPanel, type LegalDoc, type LegalSection, type PagesContent, type SeoPage } from "@/lib/site-content/pages";
import { tx } from "@/lib/text/t";

// Form editor for the text outside the home page body. Saving publishes at once (the server validates every field again).
type Issue = { path: string; message: string };

const input = "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200";
const smallBtn = "inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40";

function Field({ label, value, onChange, long, hint }: { label: string; value: string; onChange: (v: string) => void; long?: boolean; hint?: string }) {
  return (
    <label className="block">
      <span className="text-sm font-semibold text-slate-800">{label}</span>
      {hint && <span className="ml-2 text-xs text-slate-500">{hint}</span>}
      {long ? (
        <textarea className={`${input} mt-1 min-h-24`} value={value} onChange={(e) => onChange(e.target.value.replace(/\n/g, " "))} />
      ) : (
        <input className={`${input} mt-1`} value={value} onChange={(e) => onChange(e.target.value)} />
      )}
    </label>
  );
}

function Card({ title, children, open = false }: { title: string; children: React.ReactNode; open?: boolean }) {
  return (
    <details open={open} className="rounded-xl border border-slate-200 bg-white shadow-sm">
      <summary className="cursor-pointer select-none px-5 py-4 text-base font-bold text-slate-900">{title}</summary>
      <div className="space-y-4 border-t border-slate-100 px-5 py-5">{children}</div>
    </details>
  );
}

// A list of items with add / remove / move up / move down.
function ListEditor<T>({ items, onChange, render, make, min = 1, max = 20, addLabel }: { items: T[]; onChange: (v: T[]) => void; render: (item: T, set: (v: T) => void, i: number) => React.ReactNode; make: () => T; min?: number; max?: number; addLabel: string }) {
  const move = (i: number, d: number) => {
    const next = [...items];
    [next[i], next[i + d]] = [next[i + d], next[i]];
    onChange(next);
  };
  return (
    <div className="space-y-3">
      {items.map((item, i) => (
        <div key={i} className="rounded-lg border border-slate-200 bg-slate-50 p-3">
          <div className="mb-2 flex justify-end gap-1.5">
            <button type="button" className={smallBtn} disabled={i === 0} onClick={() => move(i, -1)} aria-label={tx("app.admin.cms.move-up", "Move up")}><ArrowUp className="h-3.5 w-3.5" /></button>
            <button type="button" className={smallBtn} disabled={i === items.length - 1} onClick={() => move(i, 1)} aria-label={tx("app.admin.cms.move-down", "Move down")}><ArrowDown className="h-3.5 w-3.5" /></button>
            <button type="button" className={smallBtn} disabled={items.length <= min} onClick={() => onChange(items.filter((_, j) => j !== i))}><Trash2 className="h-3.5 w-3.5" /> {tx("app.admin.cms.remove", "Remove")}</button>
          </div>
          {render(item, (v) => onChange(items.map((x, j) => (j === i ? v : x))), i)}
        </div>
      ))}
      {items.length < max && (
        <button type="button" className={smallBtn} onClick={() => onChange([...items, make()])}><Plus className="h-3.5 w-3.5" /> {addLabel}</button>
      )}
    </div>
  );
}

function LegalEditor({ doc, onChange, note }: { doc: LegalDoc; onChange: (d: LegalDoc) => void; note?: string }) {
  const set = <K extends keyof LegalDoc>(k: K, v: LegalDoc[K]) => onChange({ ...doc, [k]: v });
  return (
    <>
      {note && <p className="rounded-lg bg-indigo-50 px-3 py-2 text-sm text-indigo-900">{note}</p>}
      <Field label={tx("app.admin.cms.page-title", "Page title")} value={doc.title} onChange={(v) => set("title", v)} />
      <Field label={tx("app.admin.cms.intro", "Intro")} value={doc.intro} onChange={(v) => set("intro", v)} long />
      <Field label={tx("app.admin.cms.last-updated", "Last updated")} value={doc.lastUpdated} onChange={(v) => set("lastUpdated", v)} hint={tx("app.admin.cms.e-g-9-december-2026", "e.g. 9 December 2026")} />
      <p className="text-sm font-semibold text-slate-800">{tx("app.admin.cms.sections", "Sections")}</p>
      <ListEditor<LegalSection>
        items={doc.sections}
        onChange={(v) => set("sections", v)}
        max={30}
        addLabel={tx("app.admin.cms.add-section", "Add section")}
        make={() => ({ heading: tx("app.admin.cms.new-section", "New section"), blocks: [{ kind: "p", text: tx("app.admin.cms.text", "Text") }] })}
        render={(s, setS) => (
          <div className="space-y-3">
            <Field label={tx("app.admin.cms.heading", "Heading")} value={s.heading} onChange={(v) => setS({ ...s, heading: v })} />
            <ListEditor
              items={s.blocks}
              onChange={(blocks) => setS({ ...s, blocks })}
              max={12}
              addLabel={tx("app.admin.cms.add-paragraph-or-list", "Add paragraph or list")}
              make={() => ({ kind: "p" as const, text: tx("app.admin.cms.text", "Text") })}
              render={(b, setB) => (
                <div className="space-y-2">
                  <select className={`${input} w-auto`} value={b.kind} onChange={(e) => setB(e.target.value === "ul" ? { kind: "ul", items: [b.text ?? tx("app.admin.cms.item", "Item")] } : { kind: "p", text: (b.items ?? []).join(" ") || tx("app.admin.cms.text", "Text") })}>
                    <option value="p">{tx("app.admin.cms.paragraph", "Paragraph")}</option>
                    <option value="ul">{tx("app.admin.cms.bullet-list", "Bullet list")}</option>
                  </select>
                  {b.kind === "ul" ? (
                    <label className="block">
                      <span className="text-xs text-slate-500">{tx("app.admin.cms.one-bullet-per-line", "One bullet per line")}</span>
                      <textarea className={`${input} mt-1 min-h-32`} value={(b.items ?? []).join("\n")} onChange={(e) => setB({ kind: "ul", items: e.target.value.split("\n") })} />
                    </label>
                  ) : (
                    <textarea className={`${input} min-h-24`} value={b.text ?? ""} onChange={(e) => setB({ kind: "p", text: e.target.value.replace(/\n/g, " ") })} />
                  )}
                </div>
              )}
            />
          </div>
        )}
      />
    </>
  );
}

// The left panel and form heading of one sign-in page. The number of points is fixed (each has its own icon).
function PanelFields<T extends AuthPanel>({ v, set }: { v: T; set: (v: T) => void }) {
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={tx("app.admin.cms.big-headline-white-part", "Big headline (white part)")} value={v.headlineLead} onChange={(x) => set({ ...v, headlineLead: x })} />
        <Field label={tx("app.admin.cms.big-headline-blue-part", "Big headline (blue part)")} value={v.headlineAccent} onChange={(x) => set({ ...v, headlineAccent: x })} />
      </div>
      <Field label={tx("app.admin.cms.intro-left-side", "Intro (left side)")} value={v.intro} onChange={(x) => set({ ...v, intro: x })} long />
      {v.points.map((pt, i) => (
        <Field key={i} label={tx("app.admin.cms.point-1-left-side", "Point {1} (left side)").replace("{1}", String(i + 1))} value={pt} onChange={(x) => set({ ...v, points: v.points.map((y, j) => (j === i ? x : y)) })} />
      ))}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={tx("app.admin.cms.form-heading", "Form heading")} value={v.heading} onChange={(x) => set({ ...v, heading: x })} />
        <Field label={tx("app.admin.cms.text-under-the-form-heading", "Text under the form heading")} value={v.subheading} onChange={(x) => set({ ...v, subheading: x })} />
      </div>
    </>
  );
}

// Up to 4 photos for the About us page, picked from (or uploaded to) the same image library as the home page.
export function PhotosEditor({ photos, onChange }: { photos: { mediaId: string; alt: string }[]; onChange: (v: { mediaId: string; alt: string }[]) => void }) {
  const [picking, setPicking] = useState(false);
  return (
    <div className="space-y-3">
      <p className="text-sm font-semibold text-slate-800">{tx("app.admin.cms.photos", "Photos")} <span className="font-normal text-slate-500">(up to 4, shown under the intro)</span></p>
      {photos.map((ph, i) => (
        <div key={ph.mediaId} className="flex items-start gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
          {/* eslint-disable-next-line @next/next/no-img-element -- preview of an image from our own media library */}
          <img src={mediaSrc(ph.mediaId)} alt="" className="h-16 w-24 shrink-0 rounded-md object-cover" />
          <div className="flex-1">
            <Field label={tx("app.admin.cms.description-for-screen-readers", "Description for screen readers")} hint={tx("app.admin.cms.what-the-photo-shows", "what the photo shows")} value={ph.alt} onChange={(v) => onChange(photos.map((x, j) => (j === i ? { ...x, alt: v } : x)))} />
          </div>
          <button type="button" className={smallBtn} onClick={() => onChange(photos.filter((_, j) => j !== i))}><Trash2 className="h-3.5 w-3.5" /> {tx("app.admin.cms.remove", "Remove")}</button>
        </div>
      ))}
      {photos.length < 4 && (
        <button type="button" className={smallBtn} onClick={() => setPicking(true)}><ImagePlus className="h-3.5 w-3.5" /> {tx("app.admin.cms.add-photo", "Add photo")}</button>
      )}
      <MediaPicker
        open={picking}
        onClose={() => setPicking(false)}
        onPick={(m) => {
          setPicking(false);
          if (!photos.some((x) => x.mediaId === m.id)) onChange([...photos, { mediaId: m.id, alt: tx("app.admin.cms.photo", "Photo") }]);
        }}
      />
    </div>
  );
}

const SEO_NAMES: Record<SeoPage, string> = { get home() { return tx("app.admin.cms.home-page", "Home page"); }, get about() { return tx("app.admin.cms.about-us", "About us"); }, get contact() { return tx("app.admin.cms.contact", "Contact"); }, get privacy() { return tx("app.admin.cms.privacy-policy", "Privacy policy"); }, get cookie() { return tx("app.admin.cms.cookie-policy", "Cookie policy"); }, get login() { return tx("app.admin.cms.sign-in", "Sign in"); }, get register() { return tx("app.admin.cms.create-a-free-account", "Create a free account"); } };

export function PagesEditor({ initial, initialVersion }: { initial: PagesContent; initialVersion: number }) {
  const [c, setC] = useState<PagesContent>(initial);
  const [version, setVersion] = useState(initialVersion);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string; issues?: Issue[] } | null>(null);
  const [dirty, setDirty] = useState(false);

  const update = <K extends keyof PagesContent>(k: K, v: PagesContent[K]) => {
    setC((prev) => ({ ...prev, [k]: v }));
    setDirty(true);
  };

  async function save() {
    setSaving(true);
    setMsg(null);
    // Empty bullet lines are dropped before sending.
    const clean: PagesContent = {
      ...c,
      privacy: { ...c.privacy, sections: c.privacy.sections.map((s) => ({ ...s, blocks: s.blocks.map((b) => (b.kind === "ul" ? { kind: "ul", items: (b.items ?? []).map((x) => x.trim()).filter(Boolean) } : b)) })) },
      cookie: { ...c.cookie, sections: c.cookie.sections.map((s) => ({ ...s, blocks: s.blocks.map((b) => (b.kind === "ul" ? { kind: "ul", items: (b.items ?? []).map((x) => x.trim()).filter(Boolean) } : b)) })) },
    };
    try {
      const res = await fetch("/api/admin/website-content/pages", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ content: clean, expectedVersion: version }) });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setVersion(data.version);
        setDirty(false);
        setMsg({ ok: true, text: tx("app.admin.cms.saved-and-published-the-website-shows", "Saved and published. The website shows the new text now.") });
      } else setMsg({ ok: false, text: data.error ?? tx("app.admin.cms.saving-failed", "Saving failed."), issues: data.issues });
    } catch {
      setMsg({ ok: false, text: tx("app.admin.cms.could-not-reach-the-server-nothing", "Could not reach the server. Nothing was changed.") });
    } finally {
      setSaving(false);
    }
  }

  const h = c.header;
  const f = c.footer;
  const corp = c.corporate;
  const a = c.about;
  const ct = c.contact;

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-slate-200 bg-white px-5 py-4 text-sm text-slate-600 shadow-sm">
        In long text you can use <code className="rounded bg-slate-100 px-1">**bold**</code>{tx("app.admin.cms.links-like", ", links like")} <code className="rounded bg-slate-100 px-1">[Privacy policy](/privacy-policy)</code> or{" "}
        <code className="rounded bg-slate-100 px-1">[UK.company](https://uk.company)</code>{tx("app.admin.cms.and", ", and")} <code className="rounded bg-slate-100 px-1">[[cookie-settings]]</code> for the Cookie settings button. Where buttons and links go stays fixed in code.
      </div>

      <Card title={tx("app.admin.cms.company-details-address-phone-email", "Company details (address, phone, email)")} open>
        <p className="text-sm text-slate-600">{tx("app.admin.cms.shown-in-the-footer-and-on", "Shown in the footer and on the Contact and About us pages. Leave a line empty to hide it.")}</p>
        <Field label={tx("app.admin.cms.heading", "Heading")} value={c.company.heading} onChange={(v) => update("company", { ...c.company, heading: v })} />
        <Field label={tx("app.admin.cms.company-name", "Company name")} value={c.company.name} onChange={(v) => update("company", { ...c.company, name: v })} />
        <Field label={tx("app.admin.cms.address", "Address")} hint={tx("app.admin.cms.one-line-e-g-27-old", "one line, e.g. 27 Old Gloucester Street, London, WC1N 3AX")} value={c.company.address} onChange={(v) => update("company", { ...c.company, address: v })} long />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={tx("app.admin.cms.phone", "Phone")} value={c.company.phone} onChange={(v) => update("company", { ...c.company, phone: v })} />
          <Field label={tx("app.admin.cms.email", "Email")} value={c.company.email} onChange={(v) => update("company", { ...c.company, email: v })} />
        </div>
      </Card>

      <Card title={tx("app.admin.cms.header-buttons-and-links", "Header buttons and links")}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={tx("app.admin.cms.header-phone", "Phone under the logo")} hint={tx("app.admin.cms.header-phone-hint", "empty = hidden")} value={h.phone} onChange={(v) => update("header", { ...h, phone: v })} />
          <Field label={tx("app.admin.cms.header-whatsapp-label", "WhatsApp link text")} value={h.whatsappLabel} onChange={(v) => update("header", { ...h, whatsappLabel: v })} />
          <Field label={tx("app.admin.cms.header-whatsapp-number", "WhatsApp number")} hint={tx("app.admin.cms.header-whatsapp-hint", "digits with country code, e.g. 447700900123; empty = hidden")} value={h.whatsappNumber} onChange={(v) => update("header", { ...h, whatsappNumber: v })} />
          <Field label={tx("app.admin.cms.home-link", "Home link")} value={h.home} onChange={(v) => update("header", { ...h, home: v })} />
          <Field label={tx("app.admin.cms.about-us-link", "About us link")} value={h.about} onChange={(v) => update("header", { ...h, about: v })} />
          <Field label={tx("app.admin.cms.sign-in-button", "Sign in button")} value={h.signIn} onChange={(v) => update("header", { ...h, signIn: v })} />
          <Field label={tx("app.admin.cms.free-account-button", "Free account button")} value={h.freeAccount} onChange={(v) => update("header", { ...h, freeAccount: v })} />
          <Field label={tx("app.admin.cms.explore-uk-data-button", "Explore UK data button")} value={h.explore} onChange={(v) => update("header", { ...h, explore: v })} />
        </div>
      </Card>

      <Card title={tx("app.admin.cms.footer-bottom-line", "Footer bottom line")}>
        <Field label={tx("app.admin.cms.copyright-text", "Copyright text")} hint={tx("app.admin.cms.the-and-year-are-added-automatically", "the © and year are added automatically")} value={f.copyright} onChange={(v) => update("footer", { ...f, copyright: v })} long />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={tx("app.admin.cms.about-us-link", "About us link")} value={f.about} onChange={(v) => update("footer", { ...f, about: v })} />
          <Field label={tx("app.admin.cms.contact-us-link", "Contact us link")} value={f.contact} onChange={(v) => update("footer", { ...f, contact: v })} />
          <Field label={tx("app.admin.cms.cookie-policy-link", "Cookie policy link")} value={f.cookiePolicy} onChange={(v) => update("footer", { ...f, cookiePolicy: v })} />
          <Field label={tx("app.admin.cms.privacy-policy-link", "Privacy policy link")} value={f.privacyPolicy} onChange={(v) => update("footer", { ...f, privacyPolicy: v })} />
          <Field label={tx("app.admin.cms.sign-in-link", "Sign in link")} value={f.signIn} onChange={(v) => update("footer", { ...f, signIn: v })} />
        </div>
      </Card>

      <Card title={tx("app.admin.cms.corporate-structure-section-home-page", "Corporate structure section (home page)")}>
        <Field label={tx("app.admin.cms.small-title-above", "Small title above")} value={corp.eyebrow} onChange={(v) => update("corporate", { ...corp, eyebrow: v })} />
        <Field label={tx("app.admin.cms.heading", "Heading")} value={corp.heading} onChange={(v) => update("corporate", { ...corp, heading: v })} />
        <Field label={tx("app.admin.cms.text", "Text")} value={corp.text} onChange={(v) => update("corporate", { ...corp, text: v })} long />
        {[0, 1, 2].map((i) => (
          <Field key={i} label={tx("app.admin.cms.list-item-1", "List item {1}").replace("{1}", String(i + 1))} value={corp.items[i]} onChange={(v) => update("corporate", { ...corp, items: corp.items.map((x, j) => (j === i ? v : x)) as [string, string, string] })} />
        ))}
      </Card>

      <Card title={tx("app.admin.cms.about-us-page", "About us page")}>
        <Field label={tx("app.admin.cms.small-title-above", "Small title above")} value={a.eyebrow} onChange={(v) => update("about", { ...a, eyebrow: v })} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={tx("app.admin.cms.heading-white-part", "Heading (white part)")} value={a.headingLead} onChange={(v) => update("about", { ...a, headingLead: v })} />
          <Field label={tx("app.admin.cms.heading-blue-part", "Heading (blue part)")} value={a.headingAccent} onChange={(v) => update("about", { ...a, headingAccent: v })} />
        </div>
        <p className="text-sm font-semibold text-slate-800">{tx("app.admin.cms.paragraphs", "Paragraphs")}</p>
        <ListEditor items={a.paragraphs} onChange={(v) => update("about", { ...a, paragraphs: v })} max={8} addLabel={tx("app.admin.cms.add-paragraph", "Add paragraph")} make={() => tx("app.admin.cms.new-paragraph", "New paragraph")} render={(t, set) => <textarea className={`${input} min-h-24`} value={t} onChange={(e) => set(e.target.value.replace(/\n/g, " "))} />} />
        <PhotosEditor photos={a.photos ?? []} onChange={(v) => update("about", { ...a, photos: v })} />
        <Field label={tx("app.admin.cms.cards-heading", "Cards heading")} value={a.offerHeading} onChange={(v) => update("about", { ...a, offerHeading: v })} />
        <p className="text-sm font-semibold text-slate-800">{tx("app.admin.cms.cards", "Cards")}</p>
        <ListEditor
          items={a.features}
          onChange={(v) => update("about", { ...a, features: v })}
          max={9}
          addLabel={tx("app.admin.cms.add-card", "Add card")}
          make={() => ({ title: tx("app.admin.cms.new-card", "New card"), text: tx("app.admin.cms.card-text", "Card text") })}
          render={(card, set) => (
            <div className="space-y-2">
              <Field label={tx("app.admin.cms.title", "Title")} value={card.title} onChange={(v) => set({ ...card, title: v })} />
              <Field label={tx("app.admin.cms.text", "Text")} value={card.text} onChange={(v) => set({ ...card, text: v })} long />
            </div>
          )}
        />
        <Field label={tx("app.admin.cms.bottom-box-heading", "Bottom box heading")} value={a.ctaHeading} onChange={(v) => update("about", { ...a, ctaHeading: v })} />
        <Field label={tx("app.admin.cms.bottom-box-text", "Bottom box text")} value={a.ctaText} onChange={(v) => update("about", { ...a, ctaText: v })} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={tx("app.admin.cms.blue-button", "Blue button")} value={a.ctaPrimary} onChange={(v) => update("about", { ...a, ctaPrimary: v })} />
          <Field label={tx("app.admin.cms.outline-button", "Outline button")} value={a.ctaSecondary} onChange={(v) => update("about", { ...a, ctaSecondary: v })} />
        </div>
      </Card>

      <Card title={tx("app.admin.cms.contact-page", "Contact page")}>
        <Field label={tx("app.admin.cms.big-headline-left-side", "Big headline (left side)")} value={ct.headline} onChange={(v) => update("contact", { ...ct, headline: v })} />
        <Field label={tx("app.admin.cms.intro-left-side", "Intro (left side)")} value={ct.intro} onChange={(v) => update("contact", { ...ct, intro: v })} />
        <Field label={tx("app.admin.cms.point-with-tick-left-side", "Point with tick (left side)")} value={ct.point} onChange={(v) => update("contact", { ...ct, point: v })} />
        <Field label={tx("app.admin.cms.form-heading", "Form heading")} value={ct.heading} onChange={(v) => update("contact", { ...ct, heading: v })} />
        <Field label={tx("app.admin.cms.message-when-the-form-is-switched", "Message when the form is switched off")} value={ct.unavailable} onChange={(v) => update("contact", { ...ct, unavailable: v })} />
        <Field label={tx("app.admin.cms.back-link", "Back link")} value={ct.back} onChange={(v) => update("contact", { ...ct, back: v })} />
      </Card>

      <Card title={tx("app.admin.cms.privacy-policy-page", "Privacy policy page")}>
        <LegalEditor doc={c.privacy} onChange={(d) => update("privacy", d)} note="This is a legal page. Ask the client to check any change before saving." />
      </Card>

      <Card title={tx("app.admin.cms.cookie-policy-page", "Cookie policy page")}>
        <LegalEditor doc={c.cookie} onChange={(d) => update("cookie", d)} note="The table of cookies is filled in automatically from the website's code, after the first section, so it always matches what the site really does. Only the text sections are edited here." />
      </Card>

      <Card title={tx("app.admin.cms.sign-in-pages-sign-in-create", "Sign-in pages (Sign in, Create account, Forgot password, New password)")}>
        <p className="rounded-lg bg-indigo-50 px-3 py-2 text-sm text-indigo-900">{tx("app.admin.cms.some-points-describe-how-the-site", "Some points describe how the site really works (for example the 30-minute link). If you change them, keep them true.")}</p>
        <p className="text-sm font-bold text-slate-900">{tx("app.admin.cms.sign-in-page", "Sign in page")}</p>
        <PanelFields v={c.auth.login} set={(v) => update("auth", { ...c.auth, login: v })} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={tx("app.admin.cms.new-customer-text", "'New customer?' text")} value={c.auth.login.newCustomer} onChange={(v) => update("auth", { ...c.auth, login: { ...c.auth.login, newCustomer: v } })} />
          <Field label={tx("app.admin.cms.create-account-link", "Create account link")} value={c.auth.login.createAccount} onChange={(v) => update("auth", { ...c.auth, login: { ...c.auth.login, createAccount: v } })} />
          <Field label={tx("app.admin.cms.staff-note", "Staff note")} value={c.auth.login.staffNote} onChange={(v) => update("auth", { ...c.auth, login: { ...c.auth.login, staffNote: v } })} />
          <Field label={tx("app.admin.cms.back-to-home-link", "Back to home link")} value={c.auth.login.backHome} onChange={(v) => update("auth", { ...c.auth, login: { ...c.auth.login, backHome: v } })} />
        </div>
        <p className="border-t border-slate-100 pt-4 text-sm font-bold text-slate-900">{tx("app.admin.cms.create-a-free-account-page", "Create a free account page")}</p>
        <PanelFields v={c.auth.register} set={(v) => update("auth", { ...c.auth, register: v })} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={tx("app.admin.cms.already-have-an-account-text", "'Already have an account?' text")} value={c.auth.register.haveAccount} onChange={(v) => update("auth", { ...c.auth, register: { ...c.auth.register, haveAccount: v } })} />
          <Field label={tx("app.admin.cms.sign-in-link", "Sign in link")} value={c.auth.register.signIn} onChange={(v) => update("auth", { ...c.auth, register: { ...c.auth.register, signIn: v } })} />
        </div>
        <p className="border-t border-slate-100 pt-4 text-sm font-bold text-slate-900">{tx("app.admin.cms.forgot-password-page", "Forgot password page")}</p>
        <PanelFields v={c.auth.forgot} set={(v) => update("auth", { ...c.auth, forgot: v })} />
        <Field label={tx("app.admin.cms.message-when-email-is-not-set", "Message when email is not set up")} value={c.auth.forgot.unavailable} onChange={(v) => update("auth", { ...c.auth, forgot: { ...c.auth.forgot, unavailable: v } })} long />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={tx("app.admin.cms.remembered-it-text", "'Remembered it?' text")} value={c.auth.forgot.remembered} onChange={(v) => update("auth", { ...c.auth, forgot: { ...c.auth.forgot, remembered: v } })} />
          <Field label={tx("app.admin.cms.back-to-sign-in-link", "Back to sign in link")} value={c.auth.forgot.backToSignIn} onChange={(v) => update("auth", { ...c.auth, forgot: { ...c.auth.forgot, backToSignIn: v } })} />
        </div>
        <p className="border-t border-slate-100 pt-4 text-sm font-bold text-slate-900">{tx("app.admin.cms.choose-a-new-password-page", "Choose a new password page")}</p>
        <PanelFields v={c.auth.reset} set={(v) => update("auth", { ...c.auth, reset: v })} />
        <Field label={tx("app.admin.cms.back-to-sign-in-link", "Back to sign in link")} value={c.auth.reset.backToSignIn} onChange={(v) => update("auth", { ...c.auth, reset: { ...c.auth.reset, backToSignIn: v } })} />
      </Card>

      <Card title={tx("app.admin.cms.cookie-banner", "Cookie banner")}>
        <p className="rounded-lg bg-indigo-50 px-3 py-2 text-sm text-indigo-900">{tx("app.admin.cms.legal-notice-keep-true", "This is a legal notice. Keep it true: the site only uses necessary cookies and, if allowed, Google Analytics and YouTube/Vimeo videos.")}</p>
        <Field label={tx("app.admin.cms.bold-start", "Bold start")} value={c.cookieBanner.title} onChange={(v) => update("cookieBanner", { ...c.cookieBanner, title: v })} />
        <Field label={tx("app.admin.cms.text", "Text")} value={c.cookieBanner.text} onChange={(v) => update("cookieBanner", { ...c.cookieBanner, text: v })} long />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={tx("app.admin.cms.cookie-policy-link", "Cookie policy link")} value={c.cookieBanner.policyLink} onChange={(v) => update("cookieBanner", { ...c.cookieBanner, policyLink: v })} />
          <Field label={tx("app.admin.cms.cookie-settings-button", "Cookie settings button")} value={c.cookieBanner.settings} onChange={(v) => update("cookieBanner", { ...c.cookieBanner, settings: v })} />
          <Field label={tx("app.admin.cms.reject-button-red", "Reject button (red)")} value={c.cookieBanner.reject} onChange={(v) => update("cookieBanner", { ...c.cookieBanner, reject: v })} />
          <Field label={tx("app.admin.cms.accept-button-green", "Accept button (green)")} value={c.cookieBanner.accept} onChange={(v) => update("cookieBanner", { ...c.cookieBanner, accept: v })} />
        </div>
      </Card>

      <Card title={tx("app.admin.cms.google-page-titles-and-descriptions-seo", "Google page titles and descriptions (SEO)")}>
        <p className="text-sm text-slate-600">{tx("app.admin.cms.what-google-and-browser-tabs-show", "What Google and browser tabs show. Title: up to 70 characters. Description: up to 160 characters.")}</p>
        {SEO_PAGES.map((k) => (
          <div key={k} className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
            <p className="text-sm font-bold text-slate-900">{SEO_NAMES[k]}</p>
            <Field label={tx("app.admin.cms.title", "Title")} hint={`${c.seo[k].title.length}/70`} value={c.seo[k].title} onChange={(v) => update("seo", { ...c.seo, [k]: { ...c.seo[k], title: v } })} />
            <Field label={tx("app.admin.cms.description", "Description")} hint={`${c.seo[k].description.length}/160`} value={c.seo[k].description} onChange={(v) => update("seo", { ...c.seo, [k]: { ...c.seo[k], description: v } })} long />
          </div>
        ))}
      </Card>

      <div className="sticky bottom-4 z-10 flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white px-5 py-4 shadow-lg">
        <button type="button" onClick={save} disabled={saving || !dirty} className="rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50">
          {saving ? tx("app.admin.cms.saving", "Saving...") : tx("app.admin.cms.save-and-publish", "Save and publish")}
        </button>
        {dirty && !saving && <span className="text-sm text-amber-700">{tx("app.admin.cms.you-have-unsaved-changes", "You have unsaved changes.")}</span>}
        {msg && (
          <div role="status" className={`text-sm ${msg.ok ? "text-emerald-700" : "text-red-700"}`}>
            {msg.text}
            {msg.issues && (
              <ul className="mt-1 list-disc pl-5">
                {msg.issues.map((i, k) => (
                  <li key={k}>{i.path ? `${i.path}: ` : ""}{i.message}</li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
