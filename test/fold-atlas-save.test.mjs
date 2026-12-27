import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { openSave, SAVE_KEY } from "../src/save.js";
import { adaptLegacySave } from "../src/save/fold-atlas.js";

for (const [file, expected] of [
  ["legacy-browser-save.json", { "flat-01": 3 }],
  ["legacy-two-clears.json", { "flat-01": 3, "cyl-01": 3 }],
  ["legacy-visual-qa-save.json", { "flat-01": 3, "tor-01": 3, "cyl-04": 3 }]
]) {
  const text = await readFile(new URL(`./fixtures/${file}`, import.meta.url), "utf8");
  const source = JSON.parse(text);
  const storage = new Map([[SAVE_KEY, text], ["wrapworld.observatory.v1", "legacy room"]]);
  const session = openSave(() => ({ getItem: key => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value) }));
  const adapted = adaptLegacySave(session.save);
  for (const [key, value] of Object.entries(source)) assert.deepEqual(adapted[key], value, key);
  assert.deepEqual(adapted.foldAtlas.stars, expected);
  Object.assign(session.save, adapted);
  assert.equal(session.persist(), true);
  const saved = storage.get(SAVE_KEY);
  Object.assign(session.save, adaptLegacySave(JSON.parse(saved)));
  assert.equal(session.persist(), true);
  assert.equal(storage.get(SAVE_KEY), saved);
  assert.equal(storage.get("wrapworld.observatory.v1"), "legacy room");
}
const mixed = adaptLegacySave({
  stars: { "flat-land": 2, "exp-first-relay": 3 },
  foldAtlas: { version: 1, stars: { "flat-01": 3, "cyl-02": 2 }, daily: { streak: 4 } }
});
assert.deepEqual(mixed.foldAtlas.stars, { "flat-01": 3, "cyl-02": 2 });
assert.equal(mixed.stars["exp-first-relay"], 3);
assert.equal(mixed.foldAtlas.daily.streak, 4);
const future = { version: 9, opaqueValue: true };
assert.deepEqual(adaptLegacySave({ foldAtlas: future }).foldAtlas, future);
assert.deepEqual(adaptLegacySave(null).foldAtlas.stars, {});
console.log("PASS Fold Atlas migration, original progress preservation, and idempotent re-save");
