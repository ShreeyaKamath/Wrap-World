import assert from "node:assert/strict";
import {
  compileGluing, DIRECTIONS, echoPosition, initialState, isGoal, restitch, step, traceBeam, undo
} from "../src/engine/index.js";
import { solve, verifyStitches } from "../src/engine/solver.js";
import { proveCampaign } from "../src/levels/validate.js";
import { validateLevel } from "../src/levels/schema.js";
import { ONBOARDING } from "../src/levels/index.js";

const topologies = [
  [". . . .", "plane", 1, 1], [". a . a^-1", "cylinder", 0, 2],
  ["a b a^-1 b^-1", "torus", 0, 0], [". a . a", "Möbius strip", 0, 1],
  ["a b a^-1 b", "Klein bottle", 0, 0], ["a b a b", "projective plane", 1, 0],
  ["a a^-1", "sphere", 2, 0]
];
for (const [word, name, chi, boundaries] of topologies) {
  const domain = compileGluing(word, word.split(" ").length);
  assert.deepEqual([domain.surface, domain.chi, domain.boundaryCount], [name, chi, boundaries]);
}
assert.throws(() => compileGluing("a b a^-1"), /Expected 4 sides/);
assert.throws(() => compileGluing("a b a^1 b"), /Invalid side token/);
assert.throws(() => compileGluing("a b a^-1 ."), /Label "b".*got 1/);
assert.throws(() => compileGluing("a a^-1 a a^-1"), /Label "a".*got 4/);
assert.equal(compileGluing("a b a^-1 b").seams[1].flip, true);
assert.equal(compileGluing("a b a^-1 b^-1").seams[1].flip, false);

const fixture = overrides => validateLevel({
  id: "fixture-01", chapter: 6, domain: "square", idea: "movement", role: "teach",
  lesson: "Test topology actions.", word: ". a . a^-1", tiles: [".....", "S...G", "....."], par: 1,
  ...overrides
});
let seed = 872314;
function randomIndex(size) {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return Math.floor(seed / 2 ** 32 * size);
}
for (const [word, flipped] of [["a b a^-1 b^-1", false], [". a . a", true], ["a b a^-1 b", true]]) {
  const board = fixture({ word });
  for (let sample = 0; sample < 50; sample++) {
    const start = initialState(board);
    let state = start;
    const returns = [];
    for (let index = 0; index < 7; index++) {
      const next = step(state, DIRECTIONS[randomIndex(4)]);
      if (!next) continue;
      returns.push(DIRECTIONS[(DIRECTIONS.indexOf(next.heading) + 2) % 4]);
      state = next;
    }
    for (const direction of returns.reverse()) state = step(state, direction);
    assert.deepEqual(state.position, start.position);
    assert.equal(state.orientation, 1);
    assert.deepEqual(state.lift, [0, 0]);
    for (let index = 0; index < board.width; index++) state = step(state, "east");
    assert.deepEqual(state.position, start.position);
    assert.equal(state.orientation, flipped ? -1 : 1);
    assert.equal(state.loop.flipped, flipped);
    assert.equal(state.loop.contractible, false);
    assert.equal(state.loop.name, flipped ? "orientation-reversing loop" : "non-contractible loop");
  }
}

const projective = fixture({ word: "a b a b" });
let lap = initialState(projective);
for (let count = 0; count < projective.width * 2; count++) lap = step(lap, "east");
assert.equal(lap.loop.name, "contractible loop");
assert.equal(lap.orientation, 1);

const torusEdit = { id: "join", from: ". a . a^-1", to: "b a b^-1 a^-1", sides: [0, 2] };
const twistEdit = { id: "twist", from: torusEdit.to, to: "b a b^-1 a", sides: [1, 3] };
const stitched = fixture({
  stitches: 2, edits: [torusEdit, twistEdit], idea: "stitch", goalRule: { surface: "Klein bottle" }
});
const start = initialState(stitched);
const joined = restitch(start, "join");
const twisted = restitch(joined, "twist");
assert.equal(joined.topology.surface, "torus");
assert.equal(twisted.topology.surface, "Klein bottle");
assert.equal(twisted.stitches, 0);
assert.equal(restitch(start, "twist"), null);
assert.equal(restitch(twisted, "join"), null);
assert.strictEqual(undo(twisted), joined);
assert.strictEqual(undo(joined), start);
const safe = verifyStitches(stitched);
assert.ok(safe.checked > 2);
assert.deepEqual(safe.unsafe, []);
const trapped = fixture({ stitches: 2, edits: [torusEdit, twistEdit], goalRule: { surface: "cylinder" } });
assert.ok(verifyStitches(trapped).unsafe.some(edge => edge.action.stitch === "twist"));
assert.throws(() => fixture({ stitches: 1, edits: [torusEdit, twistEdit] }), /within the budget/);
assert.throws(() => fixture({ stitches: 1, edits: [{ ...torusEdit, sides: [0, 1] }] }), /undeclared side/);

const echo = fixture({ tiles: ["S##.G"], echo: true, goalRule: { echo: { x: 0, y: 0 } } });
const echoStart = initialState(echo);
const wrap = step(echoStart, "west");
assert.equal(isGoal(wrap), false);
const away = step(wrap, "west");
assert.equal(echoPosition(away), null);
const returned = step(away, "east");
assert.deepEqual(echoPosition(returned), echoStart.position);
assert.equal(isGoal(returned), true);
assert.strictEqual(undo(returned), away);
assert.equal(solve(echo).par, 3);

const keyed = fixture({
  tiles: ["S..G"], items: [{ x: 1, y: 0, id: "key" }],
  doors: [{ x: 3, y: 0, rule: { items: ["key"], orientation: 1 } }]
});
assert.equal(step(initialState(keyed), "west"), null);
assert.equal(solve(keyed).par, 3);

const beam = initialState(fixture({ word: ". a . a", tiles: ["S....", ".....", "....G"] }));
const ray = traceBeam(beam, beam.position, "west");
assert.deepEqual(ray.points[1].position, { x: 4, y: 2 });
assert.equal(ray.points[1].heading, "west");
assert.equal(ray.points[1].crossed.flip, true);
assert.equal(ray.closed, true);
assert.equal(ray.points.length, 11);
const flatBeam = initialState(fixture({ word: ". . . ." }));
assert.equal(traceBeam(flatBeam, flatBeam.position, "west").closed, false);

const bypass = fixture({ word: ". . . .", tiles: ["...", "S#G", "..."], idea: "wrap" });
assert.equal(solve(bypass).skippedShortRoutes, 2);
assert.throws(() => proveCampaign([{ ...bypass, par: 4 }]), /bypasses the lesson/);
const proofs = proveCampaign();
assert.equal(proofs.length, 72);
assert.deepEqual(proveCampaign(ONBOARDING).map(result => [result.id, result.par, result.path[0].move]),
  [["flat-01", 1, "east"], ["cyl-01", 1, "west"], ["tor-01", 1, "north"]]);
assert.deepEqual(proofs.map(proof => proof.skippedShortRoutes), proofs.map(() => 0));
console.log("PASS Fold Atlas topology, seeded loops, stitches, echoes, beams, and all campaign/onboarding proofs");
