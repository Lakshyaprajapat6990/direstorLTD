import { billingMutation } from "@/lib/billing/http";
import { adminCancelBody } from "@/lib/billing/schemas";
import { adminCancel } from "@/lib/billing/admin";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return billingMutation("admin", request, adminCancelBody, (b, s) => adminCancel(s, id, b.when));
}
