import assert from "node:assert/strict";
import { compileGluing, initialState, step } from "../src/engine/index.js";
import { validateLevel } from "../src/levels/schema.js";
import { alongMove, edgeUV, qualityFor, surfacePoint, surfaceSpec } from "../src/render3d/surface.js";

const distance = (a, b) => Math.hypot(...a.map((value, index) => value - b[index]));
const cases = [
  [". . . .", "plane"], [". a . a^-1", "cylinder"], ["a . a^-1 .", "cylinder"],
  ["a b a^-1 b^-1", "torus"], [". a . a", "Möbius strip"], ["a . a .", "Möbius strip"],
  ["a b a^-1 b", "Klein bottle"], ["a b a b^-1", "Klein bottle"]
];

for (const [word, name] of cases) {
  const topology = compileGluing(word);
  const spec = surfaceSpec(topology);
  assert.equal(spec.kind, name);
  for (const [side, seam] of topology.seams.entries()) {
    if (!seam) continue;
    for (const offset of [0, .08, .31, .5, .79, 1]) {
      const reverse = seam.reverseOffset ? 1 - offset : offset;
      const departure = edgeUV(side, offset);
      const arrival = edgeUV(seam.to, reverse);
      const surface = uv => surfacePoint(spec, ...uv);
      assert.ok(distance(surface(departure), surface(arrival)) < 1e-9, `${word}: edge ${side} at ${offset}`);
      const interior = uv => uv.map(coord => coord + (.5 - coord) * .0001);
      assert.ok(distance(surface(interior(departure)), surface(interior(arrival))) < .002);
      if (seam.flip && offset > 0 && offset < 1 && offset !== .5) {
        assert.ok(distance(surface(departure), surface(edgeUV(seam.to, 1 - reverse))) > .02);
      }
    }
  }
  for (const [u, v] of [[0, 0], [.25, .9], [1, 1]]) {
    assert.deepEqual(surfacePoint(spec, u, v, 0), [(u - .5) * 3.8, (.5 - v) * 2.65, 0]);
  }
}

for (const word of [". a . a", "a b a^-1 b"]) {
  const board = validateLevel({ id: "demo-01", chapter: 4, domain: "square", role: "teach",
    word, idea: "wrap", lesson: "Test the reversed crossing.", par: 1, tiles: ["S....", ".....", "....G"] });
  const start = initialState(board);
  const stepState = step(start, "west");
  assert.equal(stepState.orientation, -1);
  assert.deepEqual(stepState.position, { x: 4, y: 2 });
  const move = { from: start.position, to: stepState.position, crossed: stepState.crossed };
  const spec = surfaceSpec(start.topology);
  assert.ok(distance(surfacePoint(spec, ...alongMove(board, move, .499999)),
    surfacePoint(spec, ...alongMove(board, move, .500001))) < .0001);
}
assert.equal(qualityFor("auto", "high", 32), "low");
assert.equal(qualityFor("auto", "low", 25), "low");
assert.equal(qualityFor("auto", "low", 18), "high");
assert.equal(qualityFor("low", "high", 16), "low");
const projective = surfaceSpec(compileGluing("a b a b"));
assert.equal(projective.kind, "projective plane");
assert.deepEqual(surfacePoint(projective, .2, .4, 1), surfacePoint(projective, .2, .4, 0));
console.log("PASS Fold Atlas surface meshes, seam and trail continuity, handedness, and quality hysteresis");
