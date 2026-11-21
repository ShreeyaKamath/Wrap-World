import assert from "node:assert/strict";
import { CHAPTERS, LEVELS } from "../src/levels.js";

assert.equal(CHAPTERS.length, 5, "the advanced campaign must have five chapters");
assert.equal(LEVELS.length, 20, "the advanced campaign must have twenty levels");
assert.deepEqual([...new Set(LEVELS.map(level => level.chapter))], [1, 2, 3, 4, 5]);
assert.ok(LEVELS.some(level => level.predict && level.predictionRequired), "Predict & Commit is required");
assert.ok(LEVELS.some(level => level.goalRule?.wind), "winding locks are required");
assert.ok(LEVELS.some(level => level.goalRule?.word), "loop-word locks are required");
assert.ok(LEVELS.some(level => level.goalRule?.orientation), "orientation locks are required");
assert.ok(LEVELS.some(level => level.enemies?.length), "topology-aware enemies are required");
assert.ok(LEVELS.some(level => level.race), "a geodesic race is required");
assert.ok(LEVELS.some(level => level.doubleCover), "double-cover visualization is required");
assert.ok(LEVELS.filter(level => level.detective).length >= 4, "surface detective levels are required");
assert.ok(LEVELS.every(level => level.hint && level.why && level.objective), "every level needs guidance and mathematical meaning");

console.log("PASS complete advanced campaign specification");
