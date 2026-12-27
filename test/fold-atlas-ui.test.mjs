import assert from "node:assert/strict";
import { LEVELS } from "../src/levels/index.js";
import { validateLevel } from "../src/levels/schema.js";
import { openAtlasProgress } from "../src/save/atlas-progress.js";
import { createInputBuffer, createRun, describeRun, previewRoute } from "../src/ui/session.js";

const received = [];
const buffer = createInputBuffer(direction => {
  received.push(direction);
  buffer.lock();
});
buffer.enqueue(["east", "south", "west"]);
buffer.enqueue(["north"]);
assert.deepEqual(received, ["east"]);
buffer.release();
buffer.release();
assert.deepEqual(received, ["east", "south", "west"]);
buffer.clear();
buffer.release();
assert.equal(received.length, 3);

const cylinder = validateLevel(LEVELS.find(level => level.id === "cyl-01"));
const run = createRun(cylinder);
assert.deepEqual(run.hint(), { stage: 1 });
assert.deepEqual(run.hint(), { stage: 2, path: [{ move: "west" }] });
assert.deepEqual(run.hint(), { stage: 3, path: [{ move: "west" }] });
assert.equal(run.hint().stage, 3);
const route = previewRoute(run.state, cylinder.goal);
assert.equal(route[0].direction, "west");
assert.equal(route[0].crossed.label, "a");
assert.match(describeRun(run.state), /wall, beacon.*east joins west/);
run.move("west");
assert.equal(run.moves, 1);
assert.equal(run.stars, 2);
assert.equal(run.undo(), true);
assert.equal(run.hints, 0);
assert.equal(run.moves, 0);

const corridor = createRun(validateLevel({
  ...LEVELS[0], tiles: ["S..G"], par: 3
}));
for (let index = 0; index < 500; index++) assert.ok(corridor.move(index % 2 ? "west" : "east"));
for (let index = 0; index < 500; index++) assert.equal(corridor.undo(), true);
assert.deepEqual(corridor.state.position, { x: 0, y: 0 });
assert.equal(corridor.undo(), false);

const legacy = { saveVersion: 1, stars: { "flat-land": 3 }, xp: 270, customProperty: { seen: true } };
const records = new Map([["wrapworld.v2", JSON.stringify(legacy)]]);
const getStorage = () => ({ getItem: key => records.get(key) ?? null, setItem: (key, value) => records.set(key, value) });
const atlas = openAtlasProgress(getStorage);
assert.equal(atlas.progress.stars["flat-01"], 3);
atlas.complete("cyl-01", 3);
atlas.complete("cyl-01", 1);
atlas.progress.onboarding = 3;
atlas.progress.preferences.leftHanded = true;
assert.equal(atlas.persist(), true);
const reloaded = openAtlasProgress(getStorage);
assert.equal(reloaded.progress.stars["cyl-01"], 3);
assert.equal(reloaded.progress.onboarding, 3);
assert.equal(reloaded.progress.preferences.leftHanded, true);
assert.deepEqual(JSON.parse(records.get("wrapworld.v2")).customProperty, legacy.customProperty);
assert.deepEqual(JSON.parse(records.get("wrapworld.v2")).stars, legacy.stars);
console.log("PASS Fold Atlas input buffering, tap preview, hints, 500-move undo and browser save round trip");
