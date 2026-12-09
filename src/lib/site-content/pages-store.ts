import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { makeLogger } from "@/lib/log";
import { missingMediaIds } from "./media-store";
import { contentHash } from "./canonical";
import { DEFAULT_PAGES, PAGES_KEY, parsePagesContent, type PagesContent } from "./pages";

// Reading and saving the "pages" content (header buttons, footer bottom line, Corporate structure, About, Contact and the policy
// pages). Saving publishes straight away and keeps every version as a revision, so an earlier text can always be found again.

const log = makeLogger("site-content");
const SCHEMA_VERSION = 1;

// What the public pages render: the published, re-validated content, or the built-in text when there is none or it cannot be read.
export async function getPagesContent(): Promise<PagesContent> {
  try {
    const row = await db.siteContent.findUnique({ where: { key: PAGES_KEY }, select: { publishedJson: true, publishedVersion: true } });
    if (!row || row.publishedJson == null || row.publishedVersion < 1) return DEFAULT_PAGES;
    const parsed = parsePagesContent(row.publishedJson);
    if (!parsed.ok) {
      log.error("stored pages content ignored; using built-in text", { issues: parsed.issues.slice(0, 3) });
      return DEFAULT_PAGES;
    }
    return parsed.content;
  } catch (err) {
    log.error("pages content unavailable; using built-in text", { error: err instanceof Error ? err.message.split("\n").filter(Boolean).slice(-1)[0] : String(err) });
    return DEFAULT_PAGES;
  }
}

export async function getPagesState(): Promise<{ content: PagesContent; version: number; publishedAt: string | null }> {
  const row = await db.siteContent.findUnique({ where: { key: PAGES_KEY }, select: { publishedJson: true, publishedVersion: true, publishedAt: true } });
  const parsed = row?.publishedJson != null ? parsePagesContent(row.publishedJson) : null;
  return { content: parsed?.ok ? parsed.content : DEFAULT_PAGES, version: row?.publishedVersion ?? 0, publishedAt: row?.publishedAt?.toISOString() ?? null };
}

export type SavePagesResult = { ok: true; version: number } | { ok: false; status: number; error: string; issues?: { path: string; message: string }[] };

// Validates and publishes. expectedVersion stops two people overwriting each other's changes without noticing.
export async function savePages(input: unknown, expectedVersion: number, actor: { userId: string; name: string }): Promise<SavePagesResult> {
  const parsed = parsePagesContent(input);
  if (!parsed.ok) return { ok: false, status: 422, error: "Some text is not valid.", issues: parsed.issues };
  const content = parsed.content;
  const missing = await missingMediaIds((content.about.photos ?? []).map((ph) => ph.mediaId));
  if (missing.length) return { ok: false, status: 422, error: "A photo on the About us page no longer exists. Choose another.", issues: missing.map(() => ({ path: "about.photos", message: "This image no longer exists." })) };
  try {
    return await db.$transaction(async (tx) => {
      await tx.$executeRaw`insert into "SiteContent" ("key", "schemaVersion", "updatedAt") values (${PAGES_KEY}, ${SCHEMA_VERSION}, now()) on conflict ("key") do nothing`;
      const [row] = await tx.$queryRaw<{ publishedVersion: number }[]>`select "publishedVersion" from "SiteContent" where "key" = ${PAGES_KEY} for update`;
      if (row.publishedVersion !== expectedVersion) return { ok: false as const, status: 409, error: "Someone else saved these pages in the meantime. Reload the page to see their changes." };
      const version = row.publishedVersion + 1;
      const json = content as unknown as Prisma.InputJsonValue;
      await tx.siteContent.update({ where: { key: PAGES_KEY }, data: { publishedJson: json, publishedVersion: version, publishedAt: new Date(), publishedById: actor.userId, schemaVersion: SCHEMA_VERSION } });
      await tx.siteContentRevision.create({ data: { contentKey: PAGES_KEY, version, kind: "publish", contentJson: json, schemaVersion: SCHEMA_VERSION, authorId: actor.userId, authorName: actor.name, contentHash: contentHash(content) } });
      return { ok: true as const, version };
    });
  } catch (err) {
    log.error("saving pages content failed", { error: err instanceof Error ? err.message : String(err) });
    return { ok: false, status: 500, error: "Saving failed. Nothing was changed." };
  }
}
