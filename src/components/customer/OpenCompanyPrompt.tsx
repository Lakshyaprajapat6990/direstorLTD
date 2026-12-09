"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { tx } from "@/lib/text/t";

export function OpenCompanyPrompt({ companyId, remaining, limit }: { companyId: string; remaining: number; limit: number }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function open() {
    if (loading) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/customer/companies/${encodeURIComponent(companyId)}/open`, { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? tx("app.customer.something-went-wrong-please-try-again", "Something went wrong. Please try again."));
        setLoading(false);
      }
      router.refresh();
    } catch {
      setError(tx("app.customer.could-not-reach-the-server-please", "Could not reach the server. Please try again."));
      setLoading(false);
    }
  }

  return (
    <div>
      <p className="text-sm text-slate-700">
        Opening this company uses <strong>1</strong> of your {limit} free company views. You have <strong>{remaining}</strong> left. You can open it again at any time without using another.
      </p>
      <Button className="mt-4" onClick={open} disabled={loading}>
        {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
        {loading ? tx("app.customer.opening", "Opening…") : tx("app.customer.open-this-company", "Open this company")}
      </Button>
      {error && (
        <p role="alert" className="mt-3 text-sm text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}
