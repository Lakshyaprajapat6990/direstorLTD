import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from "node:crypto";
import { getAuthSecret } from "@/lib/auth/session";

// The Stripe keys at rest: AES-256-GCM with a key derived (for this purpose only) from AUTH_SECRET, which every installation has.
// If AUTH_SECRET is ever changed the stored keys cannot be read any more and the Super Admin pastes them again.
let cached: { secret: string; key: Buffer } | null = null;
function key(): Buffer {
  const secret = getAuthSecret();
  if (cached?.secret !== secret) cached = { secret, key: scryptSync(secret, "director-ltd-billing-keys", 32) };
  return cached.key;
}

export function sealSecret(plain: string): string {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key(), iv);
  const data = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return [iv, c.getAuthTag(), data].map((b) => b.toString("base64")).join(".");
}

// null when it cannot be opened (AUTH_SECRET changed, or the value was altered).
export function openSecret(sealed: string | null | undefined): string | null {
  if (!sealed) return null;
  try {
    const [iv, tag, data] = sealed.split(".").map((p) => Buffer.from(p, "base64"));
    const d = createDecipheriv("aes-256-gcm", key(), iv, { authTagLength: 16 });
    d.setAuthTag(tag);
    return Buffer.concat([d.update(data), d.final()]).toString("utf8");
  } catch {
    return null;
  }
}
