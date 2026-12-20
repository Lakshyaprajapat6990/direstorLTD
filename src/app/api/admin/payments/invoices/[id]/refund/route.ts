import { billingMutation } from "@/lib/billing/http";
import { refundBody } from "@/lib/billing/schemas";
import { refundInvoice } from "@/lib/billing/admin";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return billingMutation("admin", request, refundBody, (b, s) => refundInvoice(s, id, b.amountMinor));
}
