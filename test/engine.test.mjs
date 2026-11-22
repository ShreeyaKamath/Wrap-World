import assert from "node:assert/strict";
import { advanceState, goalSatisfied, initialState, parse, rate, solve, step } from "../src/engine.js";

const world = (t, extra = {}) => parse({ name: "test", t, map: ["S..", "...", "..G"], ...extra });

const ordinary = step(world({ x: 1, y: 0 }), 0, 1, -1, 0);
assert.deepEqual({ x: ordinary.x, y: ordinary.y, wrapped: ordinary.wrapped, flipped: ordinary.flipped }, { x: 2, y: 1, wrapped: true, flipped: false });
const flipped = step(world({ x: 2, y: 0 }), 0, 0, -1, 0);
assert.deepEqual({ x: flipped.x, y: flipped.y, axis: flipped.axis, crossing: flipped.crossing, flipped: flipped.flipped }, { x: 2, y: 2, axis: "x", crossing: -1, flipped: true });
assert.equal(step(world({ x: 0, y: 0 }), 0, 0, -1, 0), null);

const twist = world({ x: 2, y: 0 }, { goalRule: { orientation: -1 } });
const crossed = advanceState(twist, initialState(twist), -1, 0);
assert.equal(crossed.orientation, -1);
assert.equal(crossed.wind.x, -1);

const locked = parse({ name: "compound", t: { x: 2, y: 0 }, goalRule: { crystal: true, orientation: -1 }, map: ["...", "CSG", "..."] });
const withCrystal = advanceState(locked, initialState(locked), -1, 0);
assert.equal(withCrystal.hasCrystal, true);
const solvedState = advanceState(locked, withCrystal, -1, 0);
assert.equal(goalSatisfied(locked, solvedState), true);
assert.equal(solve(locked).dist, 2);

const phased = parse({ name: "phase", t: { x: 0, y: 0 }, phases: [{ x: 0, y: 0 }, { x: 1, y: 0 }], goalRule: { phase: 1 }, map: ["...", "SPG", "..."] });
const switched = advanceState(phased, initialState(phased), 1, 0);
assert.equal(switched.phase, 1);
assert.equal(switched.phaseChanged, true);
assert.equal(solve(phased).dist, 2);

const shifted = world({ x: 1, y: 0 }, { shift: { x: 1 }, map: ["S..", "...", "..G"] });
const shiftedLanding = step(shifted, 0, 0, -1, 0);
assert.deepEqual({ x: shiftedLanding.x, y: shiftedLanding.y }, { x: 2, y: 2 });

assert.equal(solve(world({ x: 1, y: 1 })).dist, 2);
assert.equal(rate(4, 4, false), 3);
assert.equal(rate(6, 4, false), 2);
assert.equal(rate(7, 4, false), 1);
assert.equal(rate(4, 4, true), 2);
assert.equal(rate(4, 4, false, 1), 2);

console.log("PASS advanced engine, dynamic topology, shifted seams, solver, and scoring");
