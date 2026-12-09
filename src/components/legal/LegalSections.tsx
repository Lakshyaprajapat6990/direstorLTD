import { InlineText } from "@/components/content/InlineText";
import type { LegalSection } from "@/lib/site-content/pages";

// The editable sections of a policy page (Admin > Website content > Other pages).
export function LegalSections({ sections }: { sections: LegalSection[] }) {
  return (
    <>
      {sections.map((s, i) => (
        <section key={i} {...(s.anchor ? { id: s.anchor } : {})}>
          <h2>{s.heading}</h2>
          {s.blocks.map((b, j) =>
            b.kind === "ul" ? (
              <ul key={j} className={`prose-list${j > 0 ? " mt-3" : ""}`}>
                {(b.items ?? []).map((item, k) => (
                  <li key={k}><InlineText text={item} /></li>
                ))}
              </ul>
            ) : (
              <p key={j} className={j > 0 ? "mt-3" : undefined}><InlineText text={b.text ?? ""} /></p>
            )
          )}
        </section>
      ))}
    </>
  );
}
