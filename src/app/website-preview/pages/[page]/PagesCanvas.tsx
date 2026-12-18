"use client";

import { useEffect, useRef } from "react";
import { asToCanvas, type FromCanvas } from "@/lib/site-content/editor-protocol";

// Wraps one of the other pages (About us, Contact, policies, sign-in pages) inside the page editor's iframe. The page is the very same
// component the public route renders, server-rendered from the saved draft with click targets (data-cms). This part only:
//   - reports clicks to the editor (a text's place in the content, or the words of something that has none),
//   - outlines the selected text and shows new wording at once while it is typed,
//   - stops links, buttons and forms from doing anything, so the editor is never left and nothing is submitted.
const send = (m: FromCanvas) => window.parent.postMessage(m, window.location.origin);
const TEXTY = "h1,h2,h3,h4,p,li,dt,dd,label,button,a,span,th,td";

export function PagesCanvas({ children }: { children: React.ReactNode }) {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = root.current;
    const select = (path: string | null, scroll: boolean) => {
      el?.querySelectorAll("[data-cms-selected]").forEach((n) => n.removeAttribute("data-cms-selected"));
      if (!path) return;
      const target = el?.querySelector(`[data-cms="${CSS.escape(path)}"]`);
      target?.setAttribute("data-cms-selected", "");
      if (scroll) target?.scrollIntoView({ block: "center", behavior: "smooth" });
    };
    const on = (e: MessageEvent) => {
      if (e.origin !== window.location.origin || e.source !== window.parent) return;
      const m = asToCanvas(e.data);
      if (!m) return;
      if (m.type === "cms:select") select(m.path, !!m.scroll);
      else if (m.type === "cms:text") el?.querySelectorAll(`[data-cms="${CSS.escape(m.path)}"]`).forEach((n) => (n.textContent = m.value));
    };
    window.addEventListener("message", on);
    // After a reload the editor asks again for the selection; tell it this page is ready.
    send({ type: "cms:ready" });
    return () => window.removeEventListener("message", on);
  }, []);

  const onClick = (e: React.MouseEvent) => {
    const target = e.target as HTMLElement;
    if (target.closest("a,button,input,select,textarea,label,summary")) e.preventDefault();
    const hit = target.closest("[data-cms]") as HTMLElement | null;
    if (hit && root.current?.contains(hit)) {
      e.preventDefault();
      send({ type: "cms:select", path: hit.getAttribute("data-cms") });
      return;
    }
    // Something without a place in the page content (a form label, a button, the footer...): send its words, so the editor can find
    // the text in the text catalogue.
    const block = target.closest(TEXTY) ?? target;
    const words = (block.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, 1500);
    if (words.length >= 2) send({ type: "cms:locked", reason: "", text: words });
    else send({ type: "cms:select", path: null });
  };

  return (
    <div ref={root} className="cms-editing" onClickCapture={onClick} onSubmitCapture={(e) => e.preventDefault()} onKeyDownCapture={(e) => e.key === "Enter" && (e.target as HTMLElement).closest("form") && e.preventDefault()} data-testid="pages-canvas-root">
      {children}
    </div>
  );
}
