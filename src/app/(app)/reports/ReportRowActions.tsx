"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { RefreshCw, Trash2, Pencil } from "lucide-react";
import { tx } from "@/lib/text/t";

export function ReportRowActions({ reportId }: { reportId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function refresh() {
    setBusy(true);
    try {
      await fetch(`/api/reports/${reportId}/refresh`, { method: "POST" });
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!confirm(tx("app.reports.delete-this-saved-report-this-does", "Delete this saved report? This does not delete any companies."))) return;
    setBusy(true);
    try {
      await fetch(`/api/reports/${reportId}`, { method: "DELETE" });
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex items-center justify-end gap-1">
      <Link href={`/reports/${reportId}/edit`} title={tx("app.reports.edit-report", "Edit report")} aria-label={tx("app.reports.edit-report", "Edit report")} className="rounded-md p-1.5 text-slate-400 hover:bg-indigo-50 hover:text-indigo-600">
        <Pencil className="h-4 w-4" />
      </Link>
      <button onClick={refresh} disabled={busy} title={tx("app.reports.refresh-now", "Refresh now")} aria-label={tx("app.reports.refresh-now", "Refresh now")} className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700">
        <RefreshCw className="h-4 w-4" />
      </button>
      <button onClick={remove} disabled={busy} title={tx("app.reports.delete-report", "Delete report")} aria-label={tx("app.reports.delete-report", "Delete report")} className="rounded-md p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600">
        <Trash2 className="h-4 w-4" />
      </button>
    </div>
  );
}
