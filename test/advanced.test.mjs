import assert from "node:assert/strict";
import { DEMOS, demoSession, initialDemo, playDemo, prepareDemo, resolveChain, settleBlocks, solveDemo } from "../src/advanced.js";

const demo = prepareDemo(DEMOS[0]), world = demo.boards[0], start = initialDemo(demo);
const player = { ...start.players[0], pos: { x: 1, y: 0 } };
const exit = { x: 4, y: 0 };
assert.deepEqual(resolveChain(world, player, { "1,0": { to: exit } }).exits, [exit]);
assert.equal(resolveChain(world, player, world.portals).exits.length, 2);
assert.equal(resolveChain(world, player, world.portals).player.orientation, -1);
assert.equal(resolveChain(world, player, { "1,0": { to: player.pos } }).status, "portal-cycle");
assert.equal(resolveChain(world, player, { "1,0": { to: { x: 2, y: 0 } } }).status, "portal-blocked");
assert.equal(resolveChain(world, player, { "1,0": { to: exit, enabled: false } }).status, "portal-disabled");
const long = prepareDemo({ name: "Limit", boards: [{ map: ["S..................G"], t: { x: 0, y: 0 } }] }).boards[0];
const links = Object.fromEntries(Array.from({ length: 17 }, (_, i) => [`${i},0`, { to: { x: i + 1, y: 0 } }]));
assert.equal(resolveChain(long, { ...player, pos: long.start }, links).status, "portal-limit");
const failure = { ...demo, boards: [{ ...world, portals: { "1,0": { to: player.pos } } }] };
assert.equal(playDemo(failure, start, "right").state, start, "failed chains reject the entire action");
assert.equal(solveDemo(demo, { timeoutMs: 0 }).status, "UNKNOWN");
assert.equal(solveDemo(demo, { budget: 1 }).status, "UNKNOWN");
const gravityDemo = prepareDemo(DEMOS[1]), gravityStart = initialDemo(gravityDemo);
const lifted = playDemo(gravityDemo, gravityStart, "right");
assert.equal(lifted.state.boards[0].gravity, "up");
assert.deepEqual(lifted.state.boards[0].blocks, [{ id: "crate", x: 2, y: 1 }]);
assert.equal(solveDemo({ ...gravityDemo, boards: [{ ...gravityDemo.boards[0], gravityTriggers: {} }] }).status, "UNSOLVABLE");
const clear = prepareDemo({ name: "Settling", boards: [{ map: ["S..", "...", "..G"], t: { x: 0, y: 0 } }] }).boards[0];
for (const [direction, x, y] of [["left", 0, 1], ["right", 2, 1], ["up", 1, 0], ["down", 1, 2]]) {
  const resting = settleBlocks(clear, { pos: clear.start }, [{ id: "crate", x: 1, y: 1 }], direction);
  assert.deepEqual(resting, [{ id: "crate", x, y }]);
  assert.deepEqual(settleBlocks(clear, { pos: clear.start }, resting, direction), resting);
}
const stack = [{ id: "trailing", x: 0, y: 1 }, { id: "leading", x: 1, y: 1 }];
assert.deepEqual(settleBlocks(clear, { pos: clear.start }, stack, "right").map(block => block.x), [1, 2]);
assert.deepEqual(settleBlocks(clear, { pos: { x: 2, y: 1 } }, stack, "right"), stack);
const switchDemo = prepareDemo(DEMOS[2]), switches = demoSession(switchDemo);
assert.equal(switches.move("right").state.players[0].phase, 1);
assert.equal(switches.undo().players[0].phase, 0);
assert.equal(switches.move("right").state.players[0].phase, 1);
switches.move("left");
assert.equal(switches.move("right").state.players[0].phase, 0);
const switchFixture = type => prepareDemo({ name: type, boards: [{
  map: ["S..G"], t: { x: 0, y: 0 }, phases: [{ x: 0, y: 0 }, { x: 1, y: 0 }],
  seamSwitches: [{ x: 1, y: 0, type, phase: 1 }]
}] });
for (const type of ["once", "pressure"]) {
  const session = demoSession(switchFixture(type));
  assert.equal(session.move("right").state.players[0].phase, 1);
  assert.equal(session.move("left").state.players[0].phase, type === "once" ? 1 : 0);
  assert.equal(session.undo().players[0].phase, 1);
  assert.equal(session.restart().players[0].phase, 0);
}
const pressure = switchFixture("pressure");
assert.equal(initialDemo({ ...pressure, boards: [{ ...pressure.boards[0], blocks: [{ id: "weight", x: 1, y: 0 }] }] }).players[0].phase, 1);
const mirror = prepareDemo(DEMOS[3]), parallel = demoSession(mirror);
const mirrorFirst = parallel.move("right");
assert.deepEqual(mirrorFirst.state.players.map(player => player.pos.x), [1, 3]);
assert.equal(mirrorFirst.state.players[1].phase, 1);
parallel.move("right");
assert.equal(parallel.state.won, false, "one goal does not finish the puzzle");
parallel.move("left");
assert.deepEqual(parallel.state.players.map(player => player.pos.x), [1, 0]);
assert.equal(parallel.state.players[1].phase, 0);
assert.equal(parallel.state.players[1].facing, "right", "the right-hand world mirrors left into right");
assert.equal(parallel.move("right").state.won, true);
const orientation = prepareDemo(DEMOS[4]), facing = demoSession(orientation);
assert.equal(facing.move("left").state.players[0].orientation, -1);
const wrongFrame = { ...facing.state, players: [{ ...facing.state.players[0], orientation: 1 }] };
assert.equal(playDemo(orientation, wrongFrame, "left").status, "locked");
assert.equal(facing.move("left").state.players[0].facing, "left");
assert.equal(facing.move("left").state.won, true);
const chainLock = prepareDemo({ name: "Portal lock", boards: [{
  map: ["S.DG"], t: { x: 0, y: 0 }, portals: { "1,0": { to: { x: 2, y: 0 }, flip: true } },
  doorRules: { "2,0": { orientation: -1 } }, goalRule: { orientation: -1 }
}] });
assert.equal(solveDemo(chainLock).minimumMoves, 2);
const noFlip = { ...chainLock, boards: [{ ...chainLock.boards[0], portals: { "1,0": { to: { x: 2, y: 0 } } } }] };
assert.equal(playDemo(noFlip, initialDemo(noFlip), "right").status, "portal-blocked");
for (const spec of DEMOS) {
  const puzzle = prepareDemo(spec), run = demoSession(puzzle), solved = solveDemo(puzzle);
  assert.equal(solved.status, "SOLVABLE", spec.id);
  const before = run.state;
  assert.equal(run.move("diagonal").status, "invalid-action");
  assert.deepEqual(run.state, before);
  solved.trace.forEach(action => assert.equal(run.move(action).status, "moved"));
  assert.equal(run.state.won, true);
  const won = run.state;
  assert.equal(run.undo().won, false);
  assert.deepEqual(run.move(solved.trace.at(-1)).state, won);
  assert.deepEqual(run.restart(), before);
  solved.trace.forEach(action => run.move(action));
  assert.deepEqual(run.state, won);
  console.log(`PASS ${spec.id}: ${solved.minimumMoves} moves, undo, restart and replay`);
}
