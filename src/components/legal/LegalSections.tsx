import { InlineText } from "@/components/content/InlineText";
import type { LegalSection } from "@/lib/site-content/pages";

// The editable sections of a policy page. In the website editor, `base` is where these sections sit in the content (for example
// "privacy.sections") and `from` is the index of the first one shown, so every heading, paragraph and bullet gets its click target.
export function LegalSections({ sections, base, from = 0 }: { sections: LegalSection[]; base?: string; from?: number }) {
  const at = (...parts: (string | number)[]) => (base ? { "data-cms": [base, ...parts].join(".") } : {});
  return (
    <>
      {sections.map((s, n) => {
        const i = from + n;
        return (
          <section key={i} {...(s.anchor ? { id: s.anchor } : {})}>
            <h2 {...at(i, "heading")}>{s.heading}</h2>
            {s.blocks.map((b, j) =>
              b.kind === "ul" ? (
                <ul key={j} className={`prose-list${j > 0 ? " mt-3" : ""}`}>
                  {(b.items ?? []).map((item, k) => (
                    <li key={k} {...at(i, "blocks", j, "items", k)}><InlineText text={item} /></li>
                  ))}
                </ul>
              ) : (
                <p key={j} className={j > 0 ? "mt-3" : undefined} {...at(i, "blocks", j, "text")}><InlineText text={b.text ?? ""} /></p>
              )
            )}
          </section>
        );
      })}
    </>
  );
}
