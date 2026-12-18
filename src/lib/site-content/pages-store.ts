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

// ---- drafts for the page editor ------------------------------------------------------------------------------------------------
// The visual page editor saves a DRAFT first (draftJson on the same row) and publishes it when the person is ready, like the home
// page. The form editor and the text directory above still publish straight away; if they publish while a draft is open, that draft
// becomes "stale" and must be re-based before it can publish, so nobody's published change is overwritten without being seen.

export interface PagesRevision {
  version: number;
  kind: "publish" | "rollback";
  restoredFromVersion: number | null;
  note: string | null;
  authorName: string;
  createdAt: string;
}

export interface PagesEditorState {
  content: PagesContent;
  source: "draft" | "published" | "defaults";
  publishedVersion: number;
  publishedAt: string | null;
  draftVersion: number;
  hasDraft: boolean;
  draftBaseVersion: number | null;
  draftStale: boolean;
  revisions: PagesRevision[];
}

export async function getPagesEditorState(): Promise<PagesEditorState> {
  const [row, revisions] = await Promise.all([
    db.siteContent.findUnique({ where: { key: PAGES_KEY } }),
    db.siteContentRevision.findMany({ where: { contentKey: PAGES_KEY }, orderBy: { version: "desc" }, take: 100, select: { version: true, kind: true, restoredFromVersion: true, note: true, authorName: true, createdAt: true } }),
  ]);
  const draft = row?.draftJson != null ? parsePagesContent(row.draftJson) : null;
  const published = row?.publishedJson != null && row.publishedVersion > 0 ? parsePagesContent(row.publishedJson) : null;
  const hasDraft = row?.draftJson != null;
  return {
    content: draft?.ok ? draft.content : published?.ok ? published.content : DEFAULT_PAGES,
    source: draft?.ok ? "draft" : published?.ok ? "published" : "defaults",
    publishedVersion: row?.publishedVersion ?? 0,
    publishedAt: row?.publishedAt?.toISOString() ?? null,
    draftVersion: row?.draftVersion ?? 0,
    hasDraft,
    draftBaseVersion: row?.draftBaseVersion ?? null,
    draftStale: hasDraft && row?.draftBaseVersion !== row?.publishedVersion,
    revisions: revisions.map((r) => ({ ...r, kind: r.kind === "rollback" ? "rollback" : "publish", createdAt: r.createdAt.toISOString() })),
  };
}

export type PagesStoreResult<T> = { ok: true; value: T } | { ok: false; status: number; code: string; error: string; issues?: { path: string; message: string }[] };
const nope = (status: number, code: string, error: string, issues?: { path: string; message: string }[]): PagesStoreResult<never> => ({ ok: false, status, code, error, ...(issues ? { issues } : {}) });
type Row = { draftVersion: number; draftBaseVersion: number | null; publishedVersion: number; hasDraft: boolean; draftJson: unknown; publishedJson: unknown };

async function lockRow(tx: Prisma.TransactionClient): Promise<Row> {
  await tx.$executeRaw`insert into "SiteContent" ("key", "schemaVersion", "updatedAt") values (${PAGES_KEY}, ${SCHEMA_VERSION}, now()) on conflict ("key") do nothing`;
  const [row] = await tx.$queryRaw<Row[]>`select "draftVersion", "draftBaseVersion", "publishedVersion", ("draftJson" is not null) as "hasDraft", "draftJson", "publishedJson" from "SiteContent" where "key" = ${PAGES_KEY} for update`;
  return row;
}

async function checked(input: unknown): Promise<PagesStoreResult<PagesContent>> {
  const parsed = parsePagesContent(input);
  if (!parsed.ok) return nope(422, "invalid_content", "Some text is not valid.", parsed.issues);
  const missing = await missingMediaIds((parsed.content.about.photos ?? []).map((ph) => ph.mediaId));
  if (missing.length) return nope(422, "invalid_content", "A photo on the About us page no longer exists. Choose another.", [{ path: "about.photos", message: "This image no longer exists." }]);
  return { ok: true, value: parsed.content };
}

async function inTransaction<T>(what: string, fn: (tx: Prisma.TransactionClient) => Promise<PagesStoreResult<T>>): Promise<PagesStoreResult<T>> {
  try {
    return await db.$transaction(fn);
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") return nope(409, "version_conflict", "Another change was saved at the same moment. Reload to see the current state.");
    log.error(`${what} failed`, { error: err instanceof Error ? err.message : String(err) });
    return nope(500, "failed", "Saving failed. Nothing was changed.");
  }
}

export async function savePagesDraft(actor: { userId: string }, input: { content: unknown; expectedDraftVersion: number; rebase?: boolean }): Promise<PagesStoreResult<{ draftVersion: number }>> {
  const c = await checked(input.content);
  if (!c.ok) return c;
  return inTransaction("saving the pages draft", async (tx) => {
    const row = await lockRow(tx);
    if (row.draftVersion !== input.expectedDraftVersion) return nope(409, "version_conflict", "The draft was changed by someone else since you opened it. Reload to see the current state.");
    // A new draft starts from what is published now; an existing one keeps its base until it is explicitly re-based.
    const base = !row.hasDraft || input.rebase ? row.publishedVersion : (row.draftBaseVersion ?? row.publishedVersion);
    const draftVersion = row.draftVersion + 1;
    await tx.siteContent.update({ where: { key: PAGES_KEY }, data: { draftJson: c.value as unknown as Prisma.InputJsonValue, draftVersion, draftBaseVersion: base, draftUpdatedAt: new Date(), draftUpdatedById: actor.userId } });
    return { ok: true, value: { draftVersion } };
  });
}

export async function publishPagesDraft(actor: { userId: string; name: string }, input: { expectedDraftVersion: number; expectedPublishedVersion: number; note?: string | null }): Promise<PagesStoreResult<{ version: number }>> {
  return inTransaction("publishing the pages draft", async (tx) => {
    const row = await lockRow(tx);
    if (!row.hasDraft) return nope(409, "no_draft", "There is no saved draft to publish.");
    if (row.draftVersion !== input.expectedDraftVersion) return nope(409, "version_conflict", "The draft changed since you last loaded it. Reload to see the current state.");
    if (row.publishedVersion !== input.expectedPublishedVersion) return nope(409, "version_conflict", "The published version changed since you last loaded it. Reload to see the current state.");
    if (row.draftBaseVersion !== row.publishedVersion) return nope(409, "stale_draft", `This draft was started from version ${row.draftBaseVersion}, but version ${row.publishedVersion} is now published. Check the draft, save it "re-based", then publish.`);
    const c = await checked(row.draftJson);
    if (!c.ok) return c;
    const hash = contentHash(c.value);
    if (row.publishedVersion > 0) {
      const live = parsePagesContent(row.publishedJson);
      if (live.ok && contentHash(live.content) === hash) return nope(409, "no_changes", "The draft is the same as what is published: there is nothing to publish.");
    }
    const version = row.publishedVersion + 1;
    const json = c.value as unknown as Prisma.InputJsonValue;
    await tx.siteContentRevision.create({ data: { contentKey: PAGES_KEY, version, kind: "publish", contentJson: json, schemaVersion: SCHEMA_VERSION, note: input.note ?? null, authorId: actor.userId, authorName: (actor.name.trim() || "Unknown").slice(0, 200), contentHash: hash } });
    await tx.siteContent.update({ where: { key: PAGES_KEY }, data: { publishedJson: json, publishedVersion: version, publishedAt: new Date(), publishedById: actor.userId, schemaVersion: SCHEMA_VERSION, draftJson: Prisma.DbNull, draftBaseVersion: null, draftUpdatedAt: null, draftUpdatedById: null } });
    return { ok: true, value: { version } };
  });
}

// Publishes an older version again as a NEW version. History is never edited; an open draft is kept (and becomes stale).
export async function rollbackPages(actor: { userId: string; name: string }, input: { toVersion: number; expectedPublishedVersion: number; note?: string | null }): Promise<PagesStoreResult<{ version: number }>> {
  return inTransaction("restoring a pages version", async (tx) => {
    const row = await lockRow(tx);
    if (row.publishedVersion !== input.expectedPublishedVersion) return nope(409, "version_conflict", "The published version changed since you last loaded it. Reload to see the current state.");
    if (input.toVersion === row.publishedVersion) return nope(409, "already_current", "That version is already the published one.");
    const source = await tx.siteContentRevision.findUnique({ where: { contentKey_version: { contentKey: PAGES_KEY, version: input.toVersion } } });
    if (!source) return nope(404, "no_such_revision", `Version ${input.toVersion} does not exist.`);
    const c = await checked(source.contentJson);
    if (!c.ok) return nope(422, "incompatible_snapshot", `Version ${source.version} no longer passes the current rules and cannot be restored.`, c.issues);
    const version = row.publishedVersion + 1;
    const json = c.value as unknown as Prisma.InputJsonValue;
    await tx.siteContentRevision.create({ data: { contentKey: PAGES_KEY, version, kind: "rollback", restoredFromVersion: source.version, contentJson: json, schemaVersion: SCHEMA_VERSION, note: input.note ?? null, authorId: actor.userId, authorName: (actor.name.trim() || "Unknown").slice(0, 200), contentHash: contentHash(c.value) } });
    await tx.siteContent.update({ where: { key: PAGES_KEY }, data: { publishedJson: json, publishedVersion: version, publishedAt: new Date(), publishedById: actor.userId, schemaVersion: SCHEMA_VERSION } });
    return { ok: true, value: { version } };
  });
}
