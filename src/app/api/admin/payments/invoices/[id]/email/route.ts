import { billingMutation, BillingError } from "@/lib/billing/http";
import { emptyBody } from "@/lib/billing/schemas";
import { emailInvoice } from "@/lib/billing/email";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return billingMutation("admin", request, emptyBody, () =>
    emailInvoice(id).catch(() => {
      throw new BillingError("The invoice email could not be sent. Check that email is set up on this server.", 502);
    })
  );
}
