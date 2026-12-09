"use client";

import { ShieldCheck } from "lucide-react";
import { useTx } from "@/components/text/TextProvider";


export function MonitoringNotice({ className }: { className?: string }) {
  const tx = useTx();
  return (
    <p className={className ?? "flex items-start gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs leading-relaxed text-slate-600"}>
      <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-indigo-500" aria-hidden />
      <span>
        <strong className="font-semibold text-slate-700">{tx("public.auth.monitoring.title", "Activity is recorded.")} </strong>
        {tx("public.auth.monitoring.text", "DIRECTOR.LTD records when you sign in and out and the actions you take inside the application (searches, opening companies, CRM changes, contacts you log, reports, exports) so supervisors can see work that was done. It does not record your password, keystrokes, screen, location or anything you do outside DIRECTOR.LTD.")}
      </span>
    </p>
  );
}
