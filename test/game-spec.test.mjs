import assert from "node:assert/strict";
import { CHAPTERS, LEVELS } from "../src/levels.js";

assert.equal(CHAPTERS.length, 6, "the advanced campaign must have six chapters");
assert.equal(LEVELS.length, 24, "the advanced campaign must have twenty-four levels");
assert.deepEqual([...new Set(LEVELS.map(level => level.chapter))], [1, 2, 3, 4, 5, 6]);
assert.ok(LEVELS.some(level => level.predict && level.predictionRequired), "Predict & Commit is required");
assert.ok(LEVELS.some(level => level.goalRule?.wind), "winding locks are required");
assert.ok(LEVELS.some(level => level.goalRule?.word), "loop-word locks are required");
assert.ok(LEVELS.some(level => level.goalRule?.orientation), "orientation locks are required");
assert.ok(LEVELS.some(level => level.enemies?.length), "topology-aware enemies are required");
assert.ok(LEVELS.some(level => level.race), "a geodesic race is required");
assert.ok(LEVELS.some(level => level.doubleCover), "double-cover visualization is required");
assert.ok(LEVELS.some(level => level.phases?.length), "dynamic topology phases are required");
assert.ok(LEVELS.some(level => level.shift), "shifted seams are required");
assert.ok(LEVELS.filter(level => level.detective).length >= 4, "surface detective levels are required");
assert.ok(LEVELS.every(level => level.hint && level.why && level.objective), "every level needs guidance and mathematical meaning");

console.log("PASS complete advanced campaign specification");
