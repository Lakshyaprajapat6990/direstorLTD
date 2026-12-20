import path from "node:path";
import PDFDocument from "pdfkit";
import type { Invoice, InvoiceRefund } from "@prisma/client";
import { pdfSafe } from "@/lib/reports/documents";
import { appTimezone } from "@/lib/staff/periods";
import { tx } from "@/lib/text/t";
import "@/lib/text/store";
import { formatMoney, formatRate, splitVat } from "./money";

// One invoice, or the credit note of one refund, as an A4 PDF. Everything comes from the stored snapshot.
export function buildInvoicePdf(inv: Invoice, options: { refund?: InvoiceRefund; logo: boolean }): Promise<Buffer> {
  const { refund } = options;
  const seller = JSON.parse(inv.sellerJson) as { name: string; address: string; email: string; companyNumber: string; vatNumber: string; footer: string };
  const buyer = JSON.parse(inv.buyerJson) as { name: string; company: string; email: string; vatNumber: string; address: string };
  const number = refund?.number ?? inv.number;
  const title = refund ? tx("app.billing.pdf-credit-note", "Credit note") : seller.vatNumber ? tx("app.billing.pdf-vat-invoice", "VAT invoice") : tx("app.billing.pdf-invoice", "Invoice");
  const date = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: appTimezone() });

  const doc = new PDFDocument({ size: "A4", margin: 50, info: { Title: `${title} ${number}`, Producer: "DIRECTOR.LTD" } });
  const parts: Buffer[] = [];
  doc.on("data", (c: Buffer) => parts.push(c));
  const done = new Promise<Buffer>((resolve, reject) => {
    doc.on("end", () => resolve(Buffer.concat(parts)));
    doc.on("error", reject);
  });
  const left = 50;
  const right = doc.page.width - 50;
  const width = right - left;
  const block = (text: string, x: number, w: number) => {
    for (const line of text.split("\n").filter((l) => l.trim())) doc.text(pdfSafe(line), x, doc.y, { width: w });
  };

  let textX = left;
  if (options.logo) {
    try {
      doc.image(path.join(process.cwd(), "public", "brand", "director-ltd-badge.png"), left, 45, { width: 52 });
      textX = left + 66;
    } catch {
      /* the logo is decoration: an invoice without it is still right */
    }
  }
  doc.font("Helvetica-Bold").fontSize(16).fillColor("#0f172a").text(pdfSafe(seller.name || "DIRECTOR.LTD"), textX, 58, { width: 250 });
  doc.font("Helvetica-Bold").fontSize(20).fillColor("#1d4ed8").text(pdfSafe(title), right - 200, 55, { width: 200, align: "right" });
  if (!inv.liveMode) doc.font("Helvetica-Bold").fontSize(10).fillColor("#b91c1c").text(tx("app.billing.pdf-test", "TEST - not a real payment"), right - 200, 80, { width: 200, align: "right" });

  const top = 120;
  doc.font("Helvetica").fontSize(9.5).fillColor("#334155");
  doc.y = top;
  block([seller.address, seller.email, seller.companyNumber && `${tx("app.billing.pdf-company-number", "Company number")}: ${seller.companyNumber}`, seller.vatNumber && `${tx("app.billing.pdf-vat-number", "VAT number")}: ${seller.vatNumber}`].filter(Boolean).join("\n"), left, 240);
  const leftEnd = doc.y;
  doc.y = top;
  block([`${refund ? tx("app.billing.pdf-credit-note-number", "Credit note number") : tx("app.billing.pdf-invoice-number", "Invoice number")}: ${number}`, `${tx("app.billing.pdf-date", "Date")}: ${date(refund?.createdAt ?? inv.issuedAt)}`, refund ? `${tx("app.billing.pdf-for-invoice", "For invoice")}: ${inv.number}` : tx("app.billing.pdf-paid-by-card", "Paid by card")].join("\n"), left + 280, width - 280);

  doc.y = Math.max(leftEnd, doc.y) + 22;
  doc.font("Helvetica-Bold").text(tx("app.billing.pdf-billed-to", "Billed to"), left, doc.y);
  doc.font("Helvetica");
  block([buyer.company, buyer.name, buyer.address, buyer.email, buyer.vatNumber && `${tx("app.billing.pdf-vat-number", "VAT number")}: ${buyer.vatNumber}`].filter(Boolean).join("\n"), left, 300);

  const amounts = refund ? splitVat(refund.amountMinor, inv.vatRateBp) : { net: inv.netMinor, vat: inv.vatMinor, total: inv.totalMinor };
  const lines = refund ? [{ text: tx("app.billing.pdf-refund-line", "Refund of invoice {1}").replace("{1}", inv.number), netMinor: amounts.net }] : (JSON.parse(inv.linesJson) as { text: string; netMinor: number }[]);
  const row = (label: string, value: string, o: { bold?: boolean; fill?: string; from?: number } = {}) => {
    const x = o.from ?? left;
    doc.font(o.bold ? "Helvetica-Bold" : "Helvetica").fontSize(10);
    const h = doc.heightOfString(pdfSafe(label), { width: right - x - 120 }) + 12;
    if (doc.y + h > doc.page.height - 70) doc.addPage();
    const y = doc.y;
    if (o.fill) doc.rect(x, y, right - x, h).fill(o.fill);
    doc.fillColor("#0f172a").text(pdfSafe(label), x + 8, y + 6, { width: right - x - 120 });
    doc.text(pdfSafe(value), right - 108, y + 6, { width: 100, align: "right" });
    doc.y = y + h;
  };
  doc.y += 22;
  row(tx("app.billing.pdf-description", "Description"), tx("app.billing.pdf-amount", "Amount"), { bold: true, fill: "#e0e7ff" });
  for (const l of lines) row(l.text, formatMoney(l.netMinor));
  doc.moveTo(left, doc.y + 4).lineTo(right, doc.y + 4).strokeColor("#cbd5e1").stroke();
  doc.y += 10;
  if (inv.vatRateBp > 0) {
    row(tx("app.billing.pdf-net", "Total without VAT"), formatMoney(amounts.net), { from: left + 240 });
    row(`${tx("app.billing.pdf-vat", "VAT")} ${formatRate(inv.vatRateBp)}`, formatMoney(amounts.vat), { from: left + 240 });
  }
  row(refund ? tx("app.billing.pdf-total-refunded", "Total refunded") : tx("app.billing.pdf-total-paid", "Total paid"), formatMoney(amounts.total), { bold: true, fill: "#f1f5f9", from: left + 240 });
  if (seller.footer.trim()) {
    doc.y += 26;
    doc.font("Helvetica").fontSize(9).fillColor("#475569");
    block(seller.footer, left, width);
  }
  doc.end();
  return done;
}
