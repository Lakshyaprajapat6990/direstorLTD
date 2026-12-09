"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { NumericCaptcha } from "@/components/auth/NumericCaptcha";
import { useTx } from "@/components/text/TextProvider";

const label = "mb-1.5 block text-xs font-medium text-slate-700";

export function ContactForm() {
  const tx = useTx();
  const [v, setV] = useState({ name: "", email: "", message: "" });
  const [captcha, setCaptcha] = useState<{ ticket: string | null; answer: string }>({ ticket: null, answer: "" });
  const [resetSignal, setResetSignal] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [captchaError, setCaptchaError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const set = (k: keyof typeof v) => (e: { target: { value: string } }) => setV((p) => ({ ...p, [k]: e.target.value }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (loading) return;
    setError(null);
    setCaptchaError(null);
    if (!captcha.ticket || !captcha.answer.trim()) return setCaptchaError(tx("public.auth.common.captcha-missing", "Please type the number shown in the security check."));
    setLoading(true);
    try {
      const res = await fetch("/api/contact", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...v, captchaToken: captcha.ticket, captchaAnswer: captcha.answer }) });
      const data = await res.json().catch(() => ({}));
      if (res.ok) return setSent(true);
      if (data.captcha) setCaptchaError(data.error);
      else setError(data.error ?? tx("public.auth.common.error-generic", "Something went wrong. Please try again."));
    } catch {
      setError(tx("public.auth.common.error-offline", "Could not reach the server. Please try again."));
    }
    setResetSignal((n) => n + 1);
    setCaptcha({ ticket: null, answer: "" });
    setLoading(false);
  }

  if (sent) return <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-5 text-sm text-slate-700">{tx("public.contact.form.sent", "Thank you. Your message has been sent.")}</p>;
  return (
    <form onSubmit={submit} className="space-y-4">
      {error && <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}
      <div><label htmlFor="contact-name" className={label}>{tx("public.contact.form.name-label", "Name")}</label><Input id="contact-name" required maxLength={100} autoComplete="name" value={v.name} onChange={set("name")} disabled={loading} /></div>
      <div><label htmlFor="contact-email" className={label}>{tx("public.auth.common.email-label", "Email address")}</label><Input id="contact-email" type="email" required maxLength={254} autoComplete="email" value={v.email} onChange={set("email")} disabled={loading} /></div>
      <div>
        <label htmlFor="contact-message" className={label}>{tx("public.contact.form.message-label", "Message")}</label>
        <textarea id="contact-message" required minLength={10} maxLength={5000} rows={5} value={v.message} onChange={set("message")} disabled={loading} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus-ring" />
      </div>
      <NumericCaptcha resetSignal={resetSignal} onChange={setCaptcha} disabled={loading} error={captchaError} />
      <Button type="submit" size="lg" className="w-full" disabled={loading}>{loading ? tx("public.contact.form.sending", "Sending…") : tx("public.contact.form.submit", "Send message")}</Button>
      <p className="text-xs text-slate-500">{tx("public.contact.form.privacy-note", "We use your name and email address only to answer you. See the")} <Link href="/privacy-policy" className="underline">{tx("public.auth.common.privacy-link", "Privacy policy")}</Link>.</p>
    </form>
  );
}
