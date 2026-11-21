import assert from "node:assert/strict";
import { parse, rate, solve, step } from "../src/engine.js";

const world = (t) => parse({ t, map: ["S..", "...", "..G"] });

assert.deepEqual(step(world({ x: 1, y: 0 }), 0, 1, -1, 0), { x: 2, y: 1, wrapped: true });
assert.deepEqual(step(world({ x: 2, y: 0 }), 0, 0, -1, 0), { x: 2, y: 2, wrapped: true });
assert.deepEqual(step(world({ x: 0, y: 2 }), 0, 0, 0, -1), { x: 2, y: 2, wrapped: true });
assert.equal(step(world({ x: 0, y: 0 }), 0, 0, -1, 0), null);
assert.equal(solve(world({ x: 1, y: 1 })).dist, 2);

assert.equal(rate(4, 4, false), 3);
assert.equal(rate(6, 4, false), 2);
assert.equal(rate(7, 4, false), 1);
assert.equal(rate(4, 4, true), 2);

console.log("PASS engine wrapping, solver, and star rules");
