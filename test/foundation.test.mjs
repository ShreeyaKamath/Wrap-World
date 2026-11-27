import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { CHAPTERS, LEVELS } from "../src/levels.js";
import { expansionAccess, LEGACY_LEVEL_IDS, legacyLevel, legacyPar, levelIndex, recordLegacyBest } from "../src/campaign.js";
import { advanceState, DIRS, initialState, parse, rate, solve, step } from "../src/engine.js";
import { advancePatrols, advanceRace, applyHypothesis, applyMove, getLegalActions, isVictory, serializeState } from "../src/simulation.js";
import { migrateSave, openSave, SAVE_KEY, SAVE_BACKUP_KEY, SAVE_VERSION } from "../src/save.js";

assert.deepEqual(LEVELS.map(level => level.id), LEGACY_LEVEL_IDS);
assert.equal(createHash("sha256").update(JSON.stringify([CHAPTERS, LEVELS])).digest("hex"),
  "5b4050b49d0670a3ec708cea2f36246aeda1225ca8bc95c181c028bb4d34228f");
assert.equal(legacyLevel("flat-land"), LEVELS[0]);
assert.equal(levelIndex("missing"), -1);
assert.equal(legacyLevel("missing"), undefined);

const old = {
  stars: { "flat-land": 3, "cylinder-shortcut": 2 }, xp: 415, levelXp: { "flat-land": 195 },
  achievements: { chapter_1: true }, journal: { Cylinder: true }, medals: { "flat-land": ["Mission clear"] },
  eulerWins: 3, muted: true, audio: { master: 47 }, magic: { preferences: { companion: false }, discoveries: { star: true } },
  extension: { keep: [1, 2] }
};
const makeStorage = raw => {
  const items = new Map([[SAVE_KEY, raw]]);
  return { getItem: key => items.get(key) ?? null, setItem: (key, value) => items.set(key, value) };
};
const raw = JSON.stringify(old);
const storage = makeStorage(raw);
const session = openSave(() => storage);
assert.equal(session.save.saveVersion, SAVE_VERSION);
for (const [key, value] of Object.entries(old)) assert.deepEqual(session.save[key], value, key);
assert.equal(storage.getItem(SAVE_KEY), raw, "read does not overwrite the original");
session.save.stars["torus-signal"] = 1;
assert.equal(session.persist(), true);
assert.equal(storage.getItem(SAVE_BACKUP_KEY), raw);
assert.equal(openSave(() => storage).save.stars["torus-signal"], 1);
assert.deepEqual(migrateSave({ stars: { invalid: 9 }, magic: ["bad"], xp: -1 }).stars, {});
const broken = makeStorage("{broken");
assert.equal(openSave(() => broken).persist(), true);
assert.equal(broken.getItem(SAVE_BACKUP_KEY), "{broken");
const future = makeStorage(JSON.stringify({ saveVersion: SAVE_VERSION + 1 }));
assert.equal(openSave(() => future).persist(), false);
const blocked = { ...makeStorage(raw), setItem() { throw new Error("quota"); } };
assert.equal(openSave(() => blocked).persist(), false);
assert.equal(blocked.getItem(SAVE_KEY), raw);
assert.equal(openSave(() => { throw Error("storage unavailable"); }).persist(), false);

for (const level of LEVELS) {
  const world = parse(level);
  const par = solve(world);
  assert.ok(par, level.id);
  let state = initialState(world, { detectiveSolved: true });
  for (const direction of par.path) {
    const transition = step(world, state.pos.x, state.pos.y, ...direction, state);
    const prediction = level.predict && transition.wrapped ? transition : undefined;
    const outcome = applyMove(world, state, direction, prediction);
    assert.deepEqual(outcome, applyMove(world, state, direction, prediction), level.id);
    assert.equal(outcome.status, "moved");
    assert.deepEqual(outcome.next, advanceState(world,
      prediction ? { ...state, insight: state.insight + 1 } : state, ...direction));
    state = outcome.next;
  }
  assert.ok(isVictory(world, state), level.id);
}
const world = parse(legacyLevel("predictive-seam"));
const start = initialState(world), { left } = DIRS;
assert.equal(applyMove(world, start, left).status, "prediction-required");
assert.ok(!getLegalActions(world, start).includes("left"));
const miss = applyMove(world, start, left, start.pos);
assert.equal(miss.predictionResult, "missed");
assert.equal(miss.won, false);
assert.equal(applyMove(world, start, left, world.goal).won, true);
assert.equal(applyMove(world, start, [-1, -1]).status, "invalid-action");
assert.equal(applyMove(world, start, [-1, 0, {}]).status, "invalid-action");
assert.notEqual(serializeState(start), serializeState({ ...start, orientation: -1 }));
const enemy = { ...start.pos, route: ["right"], routeIndex: 0 };
assert.deepEqual(advancePatrols(world, start, [enemy]), { enemies: [enemy], caught: true });
assert.deepEqual(advanceRace(world, [start.pos, world.goal], 0), { index: 1, position: world.goal, caught: true });
const mystery = parse(legacyLevel("mystery-cylinder"));
const mysteryStart = initialState(mystery);
assert.equal(applyHypothesis(mystery, mysteryStart, "torus").status, "incorrect");
assert.equal(applyHypothesis(mystery, mysteryStart, "cylinder").next.detectiveSolved, true);
const safeRoutes = new Map([
  ["enemy-geometry", ["up", "right", "right", "right", "right", "right", "down", "right"]],
  ["anomaly-core", ["down", "down", "down", "right", "right", "right", "right", "right", "right", "down", "right"]]
]);
for (const level of LEVELS) {
  const board = parse(level), staticPar = solve(board).dist;
  const path = safeRoutes.get(level.id), par = legacyPar(level.id, staticPar);
  if (!path) { assert.equal(par, staticPar, level.id); continue; }
  assert.equal(staticPar, level.id === "enemy-geometry" ? 7 : 9);
  assert.equal(par, path.length);
  assert.equal(legacyPar(level.name, staticPar), staticPar);
  let state = initialState(board), patrols = board.enemies.map(enemy => ({ ...enemy, routeIndex: 0 })), correct = 0;
  for (const [index, direction] of path.entries()) {
    const landing = step(board, state.pos.x, state.pos.y, ...DIRS[direction], state);
    const outcome = applyMove(board, state, DIRS[direction], board.predict && landing?.wrapped ? landing : undefined);
    assert.equal(outcome.status, "moved");
    state = outcome.next;
    if (outcome.predictionResult === "correct") correct++;
    assert.equal(outcome.won, index === path.length - 1);
    if (!outcome.won) {
      const patrol = advancePatrols(board, state, patrols);
      assert.equal(patrol.caught, false);
      patrols = patrol.enemies;
    }
  }
  if (board.predict) assert(correct >= board.goalRule.insight);
  assert.equal(rate(path.length, par, false), 3);
  assert.equal(rate(path.length, par, true), 2);
  assert.equal(rate(path.length, par, false, 1), 2);
}
const history = { stars: { "enemy-geometry": 2, "anomaly-core": 2 }, xp: 500,
  levelXp: { "enemy-geometry": 135 }, medals: { "enemy-geometry": ["Mission clear", "Independent proof"] },
  achievements: { chapter_6: true } };
const legacyStorage = makeStorage(JSON.stringify(history));
const legacySave = openSave(() => legacyStorage);
for (const [key, value] of Object.entries(history)) assert.deepEqual(legacySave.save[key], value);
const medals = [{ label: "Mission clear", xp: 100 }, { label: "Optimal route", xp: 60 }, { label: "Independent proof", xp: 35 }];
assert.equal(recordLegacyBest(legacySave.save, "enemy-geometry", 3, medals), 60);
assert.equal(recordLegacyBest(legacySave.save, "enemy-geometry", 3, medals), 0);
assert.equal(recordLegacyBest(legacySave.save, "enemy-geometry", 2, medals.slice(0, 2)), 0);
assert.deepEqual(new Set(legacySave.save.medals["enemy-geometry"]), new Set(medals.map(medal => medal.label)));
assert.equal(legacySave.save.stars["enemy-geometry"], 3);
assert.equal(legacySave.save.stars["anomaly-core"], 2);
assert.equal(legacySave.save.xp, 560);
assert.equal(expansionAccess("exp-first-relay", legacySave.save.stars).unlocked, true);
assert(legacySave.persist());
assert.equal(legacyStorage.getItem(SAVE_BACKUP_KEY), JSON.stringify(history));
console.log("PASS legacy campaign fingerprint, 24 par traces, live move parity, and save migration/recovery");
