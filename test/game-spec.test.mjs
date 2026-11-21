import assert from "node:assert/strict";
import { LEVELS } from "../src/levels.js";

assert.equal(LEVELS.length, 9, "the complete game must contain nine levels");
assert.deepEqual(
  LEVELS.map(level => level.name),
  ["Flat Land", "Cylinder", "Donut", "Twist", "Twisted Wall", "Klein Bottle", "Double Twist", "Mystery I", "Mystery II"]
);
assert.deepEqual(LEVELS.filter(level => level.hidden).map(level => level.name), ["Mystery I", "Mystery II"]);
assert.ok(LEVELS.every(level => level.hint && level.why), "every level needs a hint and a math explanation");
assert.deepEqual(LEVELS.find(level => level.name === "Double Twist").t, { x: 2, y: 2 });
assert.deepEqual(LEVELS.find(level => level.name === "Mystery II").t, { x: 1, y: 2 });

console.log("PASS complete nine-level game specification");
