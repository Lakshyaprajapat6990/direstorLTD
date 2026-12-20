import { billingMutation } from "@/lib/billing/http";
import { accessBody, enabledBody, invoiceSettingsBody } from "@/lib/billing/schemas";
import { permissionsJson, saveSettings, setEnabled } from "@/lib/billing/admin";
import { logActivity } from "@/lib/activity";

// Super Admin only. PUT = invoice details, PATCH = what free members may use, POST = switch payments on or off.
export async function PUT(request: Request) {
  return billingMutation("admin", request, invoiceSettingsBody, async (b, s) => {
    await saveSettings(b);
    await logActivity(s, "billing_settings_changed", { meta: { what: "invoice" } });
  });
}
export async function PATCH(request: Request) {
  return billingMutation("admin", request, accessBody, async (b, s) => {
    await saveSettings({ freePermissions: permissionsJson(b.freePermissions), testEmails: JSON.stringify(b.testEmails) });
    await logActivity(s, "billing_settings_changed", { meta: { what: "free access" } });
  });
}
export async function POST(request: Request) {
  return billingMutation("admin", request, enabledBody, (b, s) => setEnabled(s, b.enabled));
}
