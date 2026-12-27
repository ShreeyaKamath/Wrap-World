import assert from "node:assert/strict";
import { DIRS, initialState, parse, pinSeam, solve } from "../src/engine.js";
import { FIELD_STUDIES } from "../src/field-studies.js";
import { applyHypothesis, applyMove, isVictory } from "../src/simulation.js";

assert.equal(new Set(FIELD_STUDIES.map(study => study.id)).size, 12);
for (const study of FIELD_STUDIES) {
  const world = parse(study);
  const solution = solve(world);
  assert.ok(solution, study.id);
  let state = initialState(world);
  if (world.detective) {
    for (let index = 0; index < world.probeLimit; index++) {
      const direction = index % 2 ? DIRS.left : DIRS.right;
      const result = applyMove(world, state, direction);
      assert.equal(result.status, "moved", study.id);
      state = result.next;
    }
    assert.equal(applyMove(world, state, DIRS.right).status, "probes-exhausted");
    assert.equal(applyHypothesis(world, state, "flat").status, "incorrect");
    state = applyHypothesis(world, initialState(world), world.answer).next;
  }
  for (const action of solution.path) {
    state = action.pin ? pinSeam(world, state, action.pin) : applyMove(world, state, action).next;
    assert.ok(state, study.id);
  }
  assert.ok(isVictory(world, state), study.id);
  console.log(`PASS ${study.id}: ${solution.dist} actions`);
}

const cylinder = parse(FIELD_STUDIES[0]);
const origin = initialState(cylinder);
const wall = pinSeam(cylinder, origin, "x");
assert.equal(applyMove(cylinder, wall, DIRS.left).status, "blocked");
const oneWay = pinSeam(cylinder, origin, "x", -1);
assert.equal(applyMove(cylinder, oneWay, DIRS.left).status, "moved");
const farEdge = { ...oneWay, pos: { ...cylinder.goal } };
assert.equal(applyMove(cylinder, farEdge, DIRS.right).status, "blocked");

const echoWorld = parse(FIELD_STUDIES[3]);
let echoState = applyMove(echoWorld, initialState(echoWorld), DIRS.left).next;
assert.deepEqual(echoState.fold.echo, { x: 0, y: 0, remaining: 3 });
for (let remaining = 2; remaining >= 0; remaining--) {
  echoState = applyMove(echoWorld, echoState, DIRS.left).next;
  assert.equal(echoState.fold.echo.remaining, remaining);
}
assert.equal(applyMove(echoWorld, echoState, DIRS.right).next.fold.echo, null);

const loopWorld = parse(FIELD_STUDIES[6]);
let loopState = initialState(loopWorld);
for (const direction of [DIRS.left, DIRS.right]) loopState = applyMove(loopWorld, loopState, direction).next;
assert.equal(loopState.fold.loop, false);
for (let index = 0; index < loopWorld.W; index++) loopState = applyMove(loopWorld, loopState, DIRS.left).next;
assert.equal(loopState.fold.loop, true);
