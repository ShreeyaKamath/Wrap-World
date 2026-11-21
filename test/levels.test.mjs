import assert from "node:assert/strict";
import { LEVELS } from "../src/levels.js";
import { parse, solve } from "../src/engine.js";

for (const [index, level] of LEVELS.entries()) {
  const world = parse(level), result = solve(world);
  assert.ok(result, `${level.name} must be solvable`);
  assert.ok(result.dist > 0, `${level.name} needs a non-zero solution`);
  assert.ok(level.map.every(row => row.length === world.W), `${level.name} rows must be rectangular`);
  console.log(`PASS L${index + 1} ${level.name}: advanced par ${result.dist}`);
}
