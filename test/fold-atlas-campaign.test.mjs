import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { proveCampaign } from "../src/levels/validate.js";
import { dailyPuzzle } from "../src/levels/daily.js";
import { LEVELS } from "../src/levels/index.js";
import { validateLevel } from "../src/levels/schema.js";
import { possibleSurfaces, proveMystery } from "../src/engine/deduction.js";
import { solve, verifyStitches } from "../src/engine/solver.js";
import { openAtlasProgress } from "../src/save/atlas-progress.js";
import { initialState, step } from "../src/engine/index.js";

const proofs = proveCampaign();
assert.equal(proofs.length, 72);
assert.ok(LEVELS.filter(level => level.beam).length >= 8);
for (let index = 1; index < LEVELS.length; index++) {
  if (LEVELS[index - 1].chapter !== LEVELS[index].chapter) continue;
  const last = proofs[index - 1].par;
  const next = proofs[index].par;
  assert.ok(Math.max(last, next) <= 2 * Math.min(last, next), `${LEVELS[index].id}: par ${last} → ${next}`);
}
for (const level of LEVELS.filter(level => level.mystery)) {
  const board = validateLevel(level);
  const evidence = proveMystery(board);
  assert.deepEqual(possibleSurfaces(board, evidence), [board.topology.surface]);
  assert.ok(possibleSurfaces(board, evidence.slice(0, 1)).length > 1);
}
const stitched = LEVELS.filter(level => level.stitches).map(validateLevel).map(board => verifyStitches(board));
assert.ok(stitched.every(result => result.checked > 0 && result.unsafe.length === 0));
for (const offline of [false, true]) {
  let last = "";
  let yesterday;
  for (let index = 0; index < 500; index++) {
    const date = new Date(Date.UTC(2026, 0, index + 1));
    const board = dailyPuzzle(date, { offline });
    const result = solve(board);
    assert.equal(result?.par, board.par);
    const signature = board.tiles.join("/");
    assert.notEqual(signature, last);
    assert.equal(signature, dailyPuzzle(date.toISOString(), { offline }).tiles.join("/"));
    if (yesterday && date.getUTCDay() !== 1) assert.ok(board.par >= yesterday.par);
    last = signature;
    yesterday = board;
  }
}
for (const name of ["bottle-06", "bottle-11"]) {
  const board = validateLevel(LEVELS.find(level => level.id === name));
  for (const direction of ["west", "east"]) {
    let state = initialState(board);
    for (let index = 0; index < board.width; index++) state = step(state, direction);
    assert.equal(state.loop.flipped, true);
    for (let index = 0; index < board.width; index++) state = step(state, direction);
    assert.equal(state.loop.flipped, false);
    assert.equal(state.loop.contractible, name === "bottle-11");
  }
}
const fixture = readFileSync(new URL("./fixtures/atlas-v1-campaign.json", import.meta.url), "utf8");
const records = new Map([["wrapworld.v2", fixture]]);
const storage = () => ({ getItem: key => records.get(key) ?? null, setItem: (key, value) => records.set(key, value) });
const player = openAtlasProgress(storage);
player.complete("stitch-09", 3, { moves: 5, stitches: 2 });
player.complete("stitch-09", 1, { moves: 9, stitches: 2 });
player.completeDaily(100);
player.completeDaily(100);
player.completeDaily(104);
const reopened = openAtlasProgress(storage).progress;
assert.equal(reopened.version, 2);
assert.deepEqual(reopened.daily, { lastDay: 104, streak: 2 });
assert.deepEqual(reopened.stitchBest["stitch-09"], { moves: 5, stitches: 2 });
assert.equal(reopened.stars["flat-01"], 3);
assert.equal(reopened.stars["cyl-02"], 2);
console.log("PASS 72 level proofs and difficulty checks, all mystery and stitch proofs, 500 UTC dates and fallbacks, save v2");
