"use client";

import { createContext, useContext, useMemo } from "react";
import { makeTx, type TextOverrides, type Tx } from "@/lib/text/tx";
import { setBrowserOverrides } from "@/lib/text/t";

// Gives browser components the CMS replacements for fixed wording. Server components use getTx() from "@/lib/text/store" instead.
const TextContext = createContext<TextOverrides>({});

export function TextProvider({ overrides, children }: { overrides: TextOverrides; children: React.ReactNode }) {
  // Lets the tx function from "@/lib/text/t" work in any browser component, without a hook.
  if (typeof window !== "undefined") setBrowserOverrides(overrides);
  return <TextContext.Provider value={overrides}>{children}</TextContext.Provider>;
}

export function useTx(): Tx {
  const overrides = useContext(TextContext);
  return useMemo(() => makeTx(overrides), [overrides]);
}
