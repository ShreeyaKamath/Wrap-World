import assert from "node:assert/strict";
import { openSave, SAVE_BACKUP_KEY, SAVE_KEY, SAVE_STAGE_KEY } from "../src/save.js";
import { createGovernor } from "../src/render3d/governor.js";
import { diagnostics } from "../src/ui/reliability.js";

const original = JSON.stringify({ saveVersion: 1, stars: { "flat-land": 1 } });
const values = new Map([[SAVE_KEY, original]]);
const io = [];
const storage = {
  getItem: key => values.get(key) ?? null,
  setItem(key, value) { io.push(key); values.set(key, value); },
  removeItem: key => values.delete(key)
};
const session = openSave(() => storage);
session.save.stars["flat-land"] = 3;
assert.equal(session.persist(), true);
assert.deepEqual(io, [SAVE_STAGE_KEY, SAVE_BACKUP_KEY, SAVE_KEY]);
assert.equal(values.get(SAVE_BACKUP_KEY), original);
assert.equal(values.has(SAVE_STAGE_KEY), false);
values.set(SAVE_KEY, "{truncated");
const damaged = openSave(() => storage);
assert.equal(damaged.status, "recoverable");
assert.equal(damaged.persist(), false);
assert.equal(values.get(SAVE_KEY), "{truncated");
assert.equal(damaged.recover(), true);
assert.equal(values.get(SAVE_KEY), original);
const blocked = openSave(() => ({
  ...storage, setItem(key, value) { if (key === SAVE_KEY) throw Error("quota"); storage.setItem(key, value); }
}));
blocked.save.stars["flat-land"] = 2;
assert.equal(blocked.persist(), false);
assert.equal(blocked.status, "session");
assert.equal(values.get(SAVE_KEY), original);
assert.equal(blocked.save.stars["flat-land"], 2);
assert.equal(openSave(() => { throw Error("private mode"); }).status, "session");

const governor = createGovernor();
for (let i = 0; i < 8; i++) assert.equal(governor.frame(35), "high");
let tier = "high";
for (let i = 0; i < 40 && tier === "high"; i++) tier = governor.frame(i % 2 ? 17 : 50);
assert.equal(tier, "low");
for (let i = 0; i < 100; i++) assert.equal(governor.frame(17), "low");
for (let i = 0; i < 200; i++) tier = governor.frame(17);
assert.equal(tier, "high");
assert.equal(governor.frame(30, "low"), "low");
governor.reset();
assert.equal(governor.frame(1_000), "low");

assert.deepEqual(diagnostics(new TypeError("C:/Users/Test/password"), "Chromium", { quality: "low", nickname: "Hidden" }), {
  version: "3.0.0", browser: "Chromium", settings: { quality: "low" }, lastError: "TypeError"
});
console.log("PASS verified save staging, corruption recovery, quota fallback, sustained quality changes and safe diagnostics");
