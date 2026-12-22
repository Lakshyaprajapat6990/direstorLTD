import { test } from "node:test";
import assert from "node:assert/strict";
import { withMethodOverride } from "../../src/lib/http/method-override";

const say = (what: string) => () => new Response(what);
const post = (header?: string) => new Request("https://x.test/api/a", { method: "POST", headers: header ? { "x-http-method-override": header } : {} });

test("POST with a PUT or DELETE override reaches that handler; plain POST reaches POST", async () => {
  const route = withMethodOverride({ POST: say("post"), PUT: say("put"), DELETE: say("delete") });
  assert.equal(await (await route(post(), {}))!.text(), "post");
  assert.equal(await (await route(post("PUT"), {}))!.text(), "put");
  assert.equal(await (await route(post("delete"), {}))!.text(), "delete");
});

test("an override the route does not have, or any other method name, is refused with 405", async () => {
  const route = withMethodOverride({ PUT: say("put") });
  assert.equal((await route(post("DELETE"), {}))!.status, 405);
  assert.equal((await route(post("PATCH"), {}))!.status, 405);
  assert.equal((await route(post(), {}))!.status, 405);
});
