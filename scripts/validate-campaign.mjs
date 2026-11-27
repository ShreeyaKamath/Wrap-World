import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { CHAPTERS, LEVELS } from "../src/levels.js";
import { EXPANSION_CHAPTERS, EXPANSION_LEVELS } from "../src/expansion.js";
import { demoSession, prepareDemo, solveDemo } from "../src/advanced.js";
import { DIRS, rate } from "../src/engine.js";

assert.equal(createHash("sha256").update(JSON.stringify([CHAPTERS, LEVELS])).digest("hex"),
  "5b4050b49d0670a3ec708cea2f36246aeda1225ca8bc95c181c028bb4d34228f");
const ids = [...LEVELS, ...EXPANSION_LEVELS].map(level => level.id);
assert.equal(new Set(ids).size, ids.length);
const selected = process.argv[2] ? Number(process.argv[2]) : null;
assert.ok(selected ? EXPANSION_CHAPTERS.some(chapter => chapter.id === selected) : ids.length === 48);
for (const chapter of EXPANSION_CHAPTERS) {
  const worlds = EXPANSION_LEVELS.filter(level => level.chapter === chapter.id);
  assert.equal(worlds.length, 6);
  assert.deepEqual(worlds.map(world => world.boss), [false, false, false, false, false, true]);
}
const search = { budget: 100000, timeoutMs: 4000 };
const emptyTopology = { x: 0, y: 0 };
function without(level, feature) {
  return { ...level, primaryGoalOnly: feature === "dual", boards: level.boards.map(world => {
    if (feature === "portal") return { ...world, portals: {} };
    if (feature === "switch") return { ...world, seamSwitches: [] };
    if (feature === "gravity") return { ...world, gravity: null, gravityTriggers: {} };
    if (feature.startsWith("gravity:")) return { ...world, gravityTriggers: Object.fromEntries(
      Object.entries(world.gravityTriggers).filter(([, direction]) => direction !== feature.slice(8))
    ) };
    if (feature === "seam") return { ...world, t: emptyTopology, phases: world.phases?.map(() => emptyTopology) };
    if (feature === "mirror") return { ...world, mirrorX: false };
    if (feature === "orientation") return { ...world, freezeFrame: true, portals: Object.fromEntries(
      Object.entries(world.portals).map(([key, link]) => [key, { ...link, flip: false }])
    ) };
    return world;
  }) };
}
const reports = EXPANSION_LEVELS.filter(level => !selected || selected === level.chapter).map(spec => {
  const level = prepareDemo(spec);
  assert.ok(level.hint && level.instruction && level.required.length);
  for (const world of level.boards) {
    const open = ({ x, y }) => world.grid[y]?.[x] !== undefined && world.grid[y][x] !== "#";
    assert.ok(world.W <= 12 && world.H <= 12);
    assert.ok(world.blocks.every(open));
    assert.equal(new Set(world.blocks.map(({ x, y }) => `${x},${y}`)).size, world.blocks.length);
    assert.ok(!world.blocks.some(({ x, y }) => world.start.x === x && world.start.y === y));
    assert.ok(!world.gravity || Object.hasOwn(DIRS, world.gravity));
    assert.ok(Object.values(world.gravityTriggers).every(direction => Object.hasOwn(DIRS, direction)));
    for (const [at, portal] of Object.entries(world.portals)) {
      const [x, y] = at.split(",").map(Number);
      assert.ok(open({ x, y }) && open(portal.to), spec.id);
    }
    for (const plate of world.seamSwitches) {
      const target = level.boards[plate.target ?? level.boards.indexOf(world)];
      assert.ok(open(plate) && target?.phases?.length > 1, spec.id);
      assert.ok((plate.phases ?? [plate.phase]).every(phase => Number.isInteger(phase) && phase >= 0 && phase < target.phases.length));
    }
  }
  const result = solveDemo(level, search);
  if (result.status !== "SOLVABLE") return { id: spec.id, ...result };
  const session = demoSession(level), original = session.state;
  result.trace.forEach(move => assert.equal(session.move(move).status, "moved"));
  assert.ok(session.state.won);
  const final = session.state;
  assert.equal(session.undo().won, false);
  assert.deepEqual(session.move(result.trace.at(-1)).state, final);
  assert.deepEqual(session.restart(), original);
  const ablations = Object.fromEntries(level.required.map(feature => {
    const altered = solveDemo(without(level, feature), search);
    const necessary = feature === "dual" ? altered.status === "SOLVABLE" && altered.minimumMoves < result.minimumMoves
      : altered.status === "UNSOLVABLE" || (feature === "mirror" && altered.status === "SOLVABLE" && altered.minimumMoves > result.minimumMoves);
    return [feature, { status: altered.status, minimumMoves: altered.minimumMoves, necessary }];
  }));
  return { id: spec.id, chapter: spec.chapter, title: spec.name, ...result, par: spec.par,
    threeStars: rate(result.minimumMoves, spec.par, false) === 3, ablations, fair: result.minimumMoves === spec.par };
});
let legacy;
if (!selected) {
  const result = spawnSync(process.execPath, [fileURLToPath(new URL("./validate-legacy.mjs", import.meta.url))], { encoding: "utf8" });
  if (result.status !== 0) throw Error(result.stderr || result.stdout || "Legacy validator failed");
  legacy = JSON.parse(result.stdout);
}
console.log(JSON.stringify({ legacy, expansion: reports }, null, 2));
if (reports.some(report => report.status !== "SOLVABLE" || !report.fair || !report.threeStars ||
    Object.values(report.ablations).some(entry => !entry.necessary))) process.exitCode = 1;
