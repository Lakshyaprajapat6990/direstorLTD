import { test, after } from "node:test";
import assert from "node:assert/strict";
import { BASE, db, sessionFor } from "./helpers";

after(async () => {
  await db.$disconnect();
});

// Behind IIS the app sees its internal address (https://localhost:3000), so a redirect built from request.url sent visitors to
// localhost. Every redirect to the site's own pages must therefore be relative.
test("logout signs out and sends the browser to /login with a relative address, never the internal host", async () => {
  const s = await sessionFor("USER", "redir");
  const res = await fetch(`${BASE}/api/auth/logout`, { method: "POST", headers: { cookie: `director_session=${s.cookie}`, host: "localhost:3000" }, redirect: "manual" });
  assert.equal(res.status, 303);
  assert.equal(res.headers.get("location"), "/login");
  assert.match(res.headers.get("set-cookie") ?? "", /director_session=;.*Expires=Thu, 01 Jan 1970/);
  const row = await db.userSession.findFirstOrThrow({ where: { userId: s.userId }, orderBy: { startedAt: "desc" } });
  assert.equal(row.endReason, "logout");
  const dash = await fetch(`${BASE}/api/auth/expired`, { redirect: "manual" });
  assert.equal(dash.status, 303);
  assert.equal(dash.headers.get("location"), "/login");
});
