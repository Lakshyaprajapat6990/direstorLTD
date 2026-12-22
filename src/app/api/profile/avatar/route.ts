import { withMethodOverride } from "@/lib/http/method-override";
import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import { logActivity } from "@/lib/activity";
import { AVATAR_MAX_BYTES, detectImageType, removeAvatar, saveAvatar } from "@/lib/avatar";
import { tx } from "@/lib/text/t";

// A person changes ONLY their own picture: the target is always the signed-in user's id from the server-side session,
// never a value from the request. The file is checked by size and by its real bytes before anything is written.
async function handlePOST(request: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: tx("app.api.unauthorized", "Unauthorized") }, { status: 401 });

  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: tx("app.api.choose-an-image-to-upload", "Choose an image to upload.") }, { status: 400 });
  if (file.size === 0) return NextResponse.json({ error: tx("app.api.that-file-is-empty", "That file is empty.") }, { status: 400 });
  if (file.size > AVATAR_MAX_BYTES) return NextResponse.json({ error: tx("app.api.the-image-is-too-large-2", "The image is too large (2 MB maximum).") }, { status: 413 });

  const bytes = Buffer.from(await file.arrayBuffer());
  const ext = detectImageType(bytes);
  if (!ext) return NextResponse.json({ error: tx("app.api.use-a-jpeg-png-or-webp", "Use a JPEG, PNG or WebP image.") }, { status: 415 });

  await saveAvatar(session.userId, ext, bytes);
  await logActivity(session, "profile_picture_changed", { meta: { action: "set" } });
  return NextResponse.json({ ok: true });
}

async function handleDELETE() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: tx("app.api.unauthorized", "Unauthorized") }, { status: 401 });
  await removeAvatar(session.userId);
  await logActivity(session, "profile_picture_changed", { meta: { action: "removed" } });
  return NextResponse.json({ ok: true });
}

// The live host blocks PUT and DELETE, so the browser sends them as POST (see lib/http/method-override.ts).
export const POST = withMethodOverride({ POST: handlePOST, DELETE: handleDELETE });
export const DELETE = handleDELETE;
