import { db } from "@/lib/db";
import { makeLogger } from "@/lib/log";
import { appBaseUrl, isMailConfigured, sendMail } from "@/lib/mail";
import { invoiceEmail } from "@/lib/mail/templates";
import { buildInvoicePdf } from "./pdf";
import { formatMoney } from "./money";
import { getBillingSettings } from "./settings";

const log = makeLogger("billing");

// Sends the invoice PDF to the address the member gave for invoices. Throws when it could not be sent.
export async function emailInvoice(id: string): Promise<void> {
  const base = appBaseUrl();
  if (!isMailConfigured() || !base) throw new Error("Email is not set up on this server.");
  const inv = await db.invoice.findUniqueOrThrow({ where: { id } });
  const to = (JSON.parse(inv.buyerJson) as { email: string }).email;
  try {
    const pdf = await buildInvoicePdf(inv, { logo: (await getBillingSettings())?.showLogo ?? true });
    await sendMail({ to, ...invoiceEmail(base, { number: inv.number, total: formatMoney(inv.totalMinor) }), attachments: [{ filename: `${inv.number}.pdf`, content: pdf, contentType: "application/pdf" }] });
    await db.invoice.update({ where: { id }, data: { emailedAt: new Date() } });
  } catch (err) {
    log.error("invoice.email_failed", { invoice: inv.number, code: (err as { code?: string }).code ?? "ERROR" });
    throw new Error("The invoice email could not be sent.");
  }
}
