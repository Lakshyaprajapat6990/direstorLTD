import type { Metadata } from "next";
import Link from "next/link";
import { Mail } from "lucide-react";
import { AuthShell } from "@/components/auth/AuthShell";
import { isMailConfigured } from "@/lib/mail";
import { ContactForm } from "./ContactForm";

export const metadata: Metadata = { title: "Contact us" };
export const dynamic = "force-dynamic"; // mail configuration is read per request

export default function ContactPage() {
  return (
    <AuthShell headline="Contact us" mobileHeadline="Contact us" intro="Send us a message and we will reply by email." points={[{ icon: Mail, text: "We reply to the email address you give us" }]}>
      <h1 className="text-2xl font-bold tracking-tight text-slate-900">Contact us</h1>
      <div className="mt-6">{isMailConfigured() ? <ContactForm /> : <p className="text-sm text-slate-700">The contact form is not available right now.</p>}</div>
      <p className="mt-6 text-center text-xs text-slate-500">
        <Link href="/" className="font-medium text-indigo-600 hover:text-indigo-700">Back to the home page</Link>
      </p>
    </AuthShell>
  );
}
