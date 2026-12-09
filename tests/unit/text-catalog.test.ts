import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { collect, render } from "../../scripts/extract-texts";
import { cleanOverrides, makeTx, TEXT_KEY } from "../../src/lib/text/tx";
import { flattenCatalog } from "../../src/lib/site-content/directory";
import { TEXT_CATALOG } from "../../src/lib/text/catalog.generated";

test("the text catalog lists every tx() text in the code and is up to date", () => {
  const { entries, problems } = collect();
  assert.deepEqual(problems, []);
  assert.ok(entries.length > 100);
  for (const e of entries) assert.match(e.key, TEXT_KEY, e.key);
  const file = fs.readFileSync(path.join(__dirname, "../../src/lib/text/catalog.generated.ts"), "utf8").replace(/\r\n/g, "\n");
  assert.equal(file, render(entries), "run npm run texts:extract");
});

test("a CMS replacement is used; an empty or missing one falls back to the built-in text", () => {
  const tx = makeTx({ "public.a.b": "New wording", "public.a.c": "   " });
  assert.equal(tx("public.a.b", "Old"), "New wording");
  assert.equal(tx("public.a.c", "Old"), "Old");
  assert.equal(tx("public.a.d", "Old"), "Old");
});

test("stored replacements are cleaned: bad keys, markup, empty and non-text values are dropped", () => {
  assert.deepEqual(cleanOverrides({ "public.a.b": " Hi ", "Bad Key": "x", "public.a.c": "<b>x</b>", "public.a.d": "", "public.a.e": 5 }), { "public.a.b": "Hi" });
  assert.deepEqual(cleanOverrides(null), {});
  assert.deepEqual(cleanOverrides(["x"]), {});
});

test("the text directory shows every catalog text, with the replacement where there is one", () => {
  const key = TEXT_CATALOG[0].key;
  const list = flattenCatalog(TEXT_CATALOG, { [key]: "Changed" });
  assert.equal(list.length, TEXT_CATALOG.length);
  assert.equal(list[0].value, "Changed");
  assert.ok(list.every((e) => e.group && e.label));
});
