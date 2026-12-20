import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/auth/session";
import { billingFailure } from "@/lib/billing/http";
import { buildInvoicePdf } from "@/lib/billing/pdf";
import { getBillingSettings } from "@/lib/billing/settings";

// ?credit=<refund id> gives that refund's credit note. A member gets only their own; anybody else's answers "not found".
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  const credit = new URL(request.url).searchParams.get("credit");
  try {
    const inv = await db.invoice.findFirst({ where: { id, ...(session.role === "SUPER_ADMIN" ? {} : { userId: session.userId }) }, include: { refunds: true } });
    const refund = credit ? inv?.refunds.find((r) => r.id === credit) : undefined;
    if (!inv || (credit && !refund)) return NextResponse.json({ error: "Not found" }, { status: 404 });
    const pdf = await buildInvoicePdf(inv, { refund, logo: (await getBillingSettings())?.showLogo ?? true });
    const name = (refund?.number ?? inv.number).replace(/[^A-Za-z0-9-]/g, "-");
    return new NextResponse(new Uint8Array(pdf), { headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="${name}.pdf"`, "Cache-Control": "private, no-store" } });
  } catch (err) {
    return billingFailure(err, "member");
  }
}
