import assert from "node:assert/strict";
import { cellUV, markerUV, surfacePoint, surfaceSpec } from "../src/surfaces.js";
import { legacyBoard, viewBoard } from "../src/topology-state.js";
import { initialState, parse } from "../src/engine.js";
import { LEVELS } from "../src/levels.js";

const near = (a, b) => assert.ok(Math.hypot(...a.map((value, i) => value - b[i])) < 1e-8, `${a} != ${b}`);
const cylinder = surfaceSpec({ x: 1 }), vertical = surfaceSpec({ y: 1 });
const torus = surfaceSpec({ x: 1, y: 1 }), mobius = surfaceSpec({ x: 2 });
for (const amount of [0, .25, .5, .75, 1]) {
  near(surfacePoint(cylinder, .33, .17, amount).map((v, i) => i === 2 ? 0 : v),
    surfacePoint(cylinder, .33, .88, amount).map((v, i) => i === 2 ? 0 : v));
}
for (const t of [0, .1, .5, .99, 1]) {
  near(surfacePoint(cylinder, 0, t), surfacePoint(cylinder, 1, t));
  near(surfacePoint(vertical, t, 0), surfacePoint(vertical, t, 1));
  near(surfacePoint(torus, 0, t), surfacePoint(torus, 1, t));
  near(surfacePoint(torus, t, 0), surfacePoint(torus, t, 1));
  near(surfacePoint(mobius, 0, t), surfacePoint(mobius, 1, 1 - t));
}
const world = { W: 7, H: 5 };
assert.deepEqual(cellUV(world, { x: 3, y: 2 }), [.5, .5]);
const crossing = { from: { x: 6, y: 0 }, to: { x: 0, y: 4 }, dx: 1, dy: 0, wrapped: true };
near(surfacePoint(mobius, ...markerUV(world, crossing, 1 - 1e-9, true)), surfacePoint(mobius, ...cellUV(world, crossing.to)));
assert.equal(surfaceSpec({ x: 2, y: 1 }).kind, "graph");
assert.equal(surfaceSpec({ x: 1, shift: { x: 2 } }).kind, "graph");
assert.deepEqual(surfaceSpec({ x: 2 }, true, true), { kind: "plane", restricted: true });
const guarded = parse(LEVELS.find(level => level.id === "predictive-seam"));
const privateView = legacyBoard({ ...initialState(guarded), w: guarded, revealed: true, won: false }, 480);
assert.equal(privateView.spec.restricted, true);
assert.deepEqual(privateView.topology, {});
assert.deepEqual(privateView.edges, []);
assert.deepEqual(privateView.portals, []);
assert.equal(privateView.motion, undefined);
assert.equal(legacyBoard({ ...initialState(guarded), w: guarded, revealed: true, won: true }, 480).spec.kind, "cylinder");
const graph = parse({ map: ["S..G", "...."], t: { x: 2, y: 1 }, portals: {
  "1,0": { to: { x: 3, y: 1 }, enabled: false }
} });
const graphView = viewBoard(graph, initialState(graph));
assert.equal(graphView.spec.kind, "graph");
assert.equal(graphView.portals[0].enabled, false);
assert.deepEqual(graphView.edges.find(edge => edge.axis === "x" && edge.from.y === 0).to, { x: 0, y: 1 });
console.log("PASS parametric surfaces, quotient identifications, marker continuity, and restricted fallback");
