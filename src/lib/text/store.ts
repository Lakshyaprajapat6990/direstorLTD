import { cache } from "react";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { makeLogger } from "@/lib/log";
import { contentHash } from "@/lib/site-content/canonical";
import { cleanOverrides, makeTx, type TextOverrides, type Tx } from "./tx";
import { setServerSource } from "./t";

// The CMS replacements for the site's fixed wording, stored as one content row (key "texts") with a revision per save.
export const TEXTS_KEY = "texts";
const log = makeLogger("site-content");

// Process-wide copy for tx() on the server: replaced on every save, refreshed in the background when older than 30 seconds.
let current: TextOverrides = {};
let loadedAt = 0;
let loading: Promise<void> | null = null;
function refresh(): Promise<void> {
  loading ??= db.siteContent
    .findUnique({ where: { key: TEXTS_KEY }, select: { publishedJson: true } })
    .then((row) => {
      current = cleanOverrides(row?.publishedJson ?? null);
      loadedAt = Date.now();
    })
    .catch(() => {
      loadedAt = Date.now(); // try again later; keep the last good copy
    })
    .finally(() => {
      loading = null;
    });
  return loading;
}
// Not while the site is being built: there may be no database then, and pages read the text again when they are served.
const building = process.env.NEXT_PHASE === "phase-production-build";
setServerSource(() => {
  if (!building && Date.now() - loadedAt > 30_000) void refresh();
  return current;
});
if (!building) void refresh();

// Read once per request. Any problem reading them means "no replacements": the built-in text is shown.
export const getTextOverrides = cache(async (): Promise<TextOverrides> => {
  try {
    const row = await db.siteContent.findUnique({ where: { key: TEXTS_KEY }, select: { publishedJson: true } });
    current = cleanOverrides(row?.publishedJson ?? null);
    loadedAt = Date.now();
    return current;
  } catch (err) {
    log.error("text replacements unavailable; using built-in text", { error: err instanceof Error ? err.message.split("\n").filter(Boolean).slice(-1)[0] : String(err) });
    return {};
  }
});

export async function getTx(): Promise<Tx> {
  return makeTx(await getTextOverrides());
}

export async function getTextsState(): Promise<{ overrides: TextOverrides; version: number }> {
  const row = await db.siteContent.findUnique({ where: { key: TEXTS_KEY }, select: { publishedJson: true, publishedVersion: true } });
  return { overrides: cleanOverrides(row?.publishedJson ?? null), version: row?.publishedVersion ?? 0 };
}

export type SaveTextsResult = { ok: true; version: number } | { ok: false; status: number; error: string };

export async function saveTextOverrides(input: unknown, expectedVersion: number, actor: { userId: string; name: string }): Promise<SaveTextsResult> {
  const overrides = cleanOverrides(input);
  try {
    return await db.$transaction(async (tx) => {
      await tx.$executeRaw`insert into "SiteContent" ("key", "schemaVersion", "updatedAt") values (${TEXTS_KEY}, 1, now()) on conflict ("key") do nothing`;
      const [row] = await tx.$queryRaw<{ publishedVersion: number }[]>`select "publishedVersion" from "SiteContent" where "key" = ${TEXTS_KEY} for update`;
      if (row.publishedVersion !== expectedVersion) return { ok: false as const, status: 409, error: "Someone else saved text in the meantime. Reload the page to see their changes." };
      const version = row.publishedVersion + 1;
      const json = overrides as Prisma.InputJsonValue;
      await tx.siteContent.update({ where: { key: TEXTS_KEY }, data: { publishedJson: json, publishedVersion: version, publishedAt: new Date(), publishedById: actor.userId } });
      await tx.siteContentRevision.create({ data: { contentKey: TEXTS_KEY, version, kind: "publish", contentJson: json, schemaVersion: 1, authorId: actor.userId, authorName: actor.name, contentHash: contentHash(overrides) } });
      current = overrides;
      loadedAt = Date.now();
      return { ok: true as const, version };
    });
  } catch (err) {
    log.error("saving text replacements failed", { error: err instanceof Error ? err.message : String(err) });
    return { ok: false, status: 500, error: "Saving failed. Nothing was changed." };
  }
}
