import { z } from "zod";
import { CUSTOMER_PERMISSIONS, isPermissionKey } from "@/lib/auth/permissions";
import { COUNTRY_CODES } from "@/lib/customer/profile";

const line = (max: number) => z.string().max(max, `Use at most ${max} characters.`).transform((s) => s.replace(/[\u0000-\u001f\u007f]+/g, " ").trim());
const text = (max: number) => z.string().max(max, `Use at most ${max} characters.`).transform((s) => s.replace(/\r\n/g, "\n").trim());
const need = (max: number, message: string) => line(max).refine((s) => s.length > 0, message);
const email = line(254).refine((s) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s), "Enter a valid email address.");
const features = z.array(z.string().max(60)).max(60).refine((a) => a.every((k) => isPermissionKey(k) && CUSTOMER_PERMISSIONS.includes(k)), "Unknown feature.");
const id = z.string().regex(/^[a-z0-9]{10,40}$/i);

export const connectBody = z.object({ key: z.string().trim().min(1, "Paste the Stripe secret key.").max(300) }).strict();
export const webhookBody = z.object({ secret: z.string().trim().regex(/^whsec_[A-Za-z0-9+/=_-]{10,200}$/, "The signing secret starts with whsec_.") }).strict();
export const planBody = z
  .object({
    name: need(80, "Give the plan a name."),
    description: text(600),
    priceMinor: z.number().int().min(100, "The price must be at least £1.").max(10_000_000, "That price is too high."),
    interval: z.enum(["month", "year"]),
    permissions: features,
    active: z.boolean(),
    sortOrder: z.number().int().min(0).max(999),
  })
  .strict();
export const invoiceSettingsBody = z
  .object({
    businessName: line(120),
    businessAddress: text(400),
    businessEmail: z.union([z.literal(""), email]),
    companyNumber: line(20),
    vatNumber: line(20),
    vatRateBp: z.number().int().min(0).max(5000, "The VAT rate looks too high."),
    invoicePrefix: z.string().trim().regex(/^[A-Za-z0-9/-]{0,12}$/, "Use letters, numbers, - and / only (12 at most)."),
    invoiceFooter: text(600),
    showLogo: z.boolean(),
    terms: text(5000),
  })
  .strict()
  .refine((v) => v.vatRateBp === 0 || v.vatNumber.length > 0, { message: "Only a VAT-registered business may charge VAT: enter the VAT number, or set the rate to 0.", path: ["vatNumber"] });
export const accessBody = z.object({ freePermissions: features, testEmails: z.array(email.transform((s) => s.toLowerCase())).max(20) }).strict();
export const enabledBody = z.object({ enabled: z.boolean() }).strict();
export const refundBody = z.object({ amountMinor: z.number().int().min(1, "Enter an amount.") }).strict();
export const adminCancelBody = z.object({ when: z.enum(["period_end", "now"]) }).strict();
export const emptyBody = z.object({}).strict();

export const detailsBody = z
  .object({
    name: need(120, "Enter your name."),
    company: line(160),
    email,
    address1: need(160, "Enter your address."),
    address2: line(160),
    town: need(80, "Enter your town or city."),
    county: line(80),
    postcode: need(16, "Enter your postcode."),
    country: z.string().refine((c) => (COUNTRY_CODES as readonly string[]).includes(c), "Choose a country."),
    vatNumber: line(20),
  })
  .strict();
export const checkoutBody = z.object({ planId: id, acceptTerms: z.boolean() }).strict();
export const changeBody = z.object({ action: z.enum(["change", "cancel", "resume", "keep"]), planId: id.optional(), acceptTerms: z.boolean().optional() }).strict();
export const cardBody = z.object({ action: z.enum(["default", "remove"]), cardId: z.string().regex(/^(pm|card|src)_[A-Za-z0-9_]{3,60}$/) }).strict();
export const syncBody = z.object({ sessionId: z.string().regex(/^cs_[A-Za-z0-9_]{5,200}$/) }).strict();
