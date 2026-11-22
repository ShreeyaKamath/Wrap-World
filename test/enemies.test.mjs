import assert from "node:assert/strict";
import { LEVELS } from "../src/levels.js";
import { advanceState, DIRS, goalSatisfied, initialState, parse, step } from "../src/engine.js";

function key(node) {
  const p = node.player, enemies = node.enemies.map(enemy => `${enemy.x},${enemy.y},${enemy.routeIndex}`).join(";");
  return `${p.pos.x},${p.pos.y}|${p.orientation}|${p.keys}|${p.collected.join(";")}|${p.wind.x},${p.wind.y}|${p.insight}|${p.phase}|${enemies}`;
}

function canBeatPatrols(level) {
  const world = parse(level), start = {
    player: initialState(world, { detectiveSolved: true }),
    enemies: level.enemies.map(enemy => ({ ...enemy, routeIndex: 0 }))
  };
  const queue = [start], seen = new Set([key(start)]);
  for (let index = 0; index < queue.length && index < 100000; index++) {
    const node = queue[index];
    for (const direction of Object.values(DIRS)) {
      const player = advanceState(world, node.player, ...direction, { autoInsight: true });
      if (!player || node.enemies.some(enemy => enemy.x === player.pos.x && enemy.y === player.pos.y)) continue;
      const enemies = node.enemies.map(enemy => {
        const move = DIRS[enemy.route[enemy.routeIndex % enemy.route.length]], landed = step(world, enemy.x, enemy.y, ...move, player);
        return { ...enemy, x: landed?.x ?? enemy.x, y: landed?.y ?? enemy.y, routeIndex: enemy.routeIndex + 1 };
      });
      if (enemies.some(enemy => enemy.x === player.pos.x && enemy.y === player.pos.y)) continue;
      if (player.pos.x === world.goal.x && player.pos.y === world.goal.y && goalSatisfied(world, player)) return true;
      const next = { player, enemies }, signature = key(next);
      if (!seen.has(signature)) { seen.add(signature); queue.push(next); }
    }
  }
  return false;
}

for (const level of LEVELS.filter(level => level.enemies?.length)) {
  assert.ok(canBeatPatrols(level), `${level.name} must remain solvable with moving patrols`);
  console.log(`PASS ${level.name}: patrol-safe solution exists`);
}
