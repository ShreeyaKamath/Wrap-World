import { initialState, parse, solve, step, DIRS } from "../src/engine.js";
import { LEGACY_LEVEL_IDS, legacyLevel, legacyPar } from "../src/campaign.js";
import { applyHypothesis, applyMove, advancePatrols, serializeState } from "../src/simulation.js";

function move(world, state, direction) {
  const landing = step(world, state.pos.x, state.pos.y, ...direction, state);
  return applyMove(world, state, direction, world.predict && landing?.wrapped ? landing : undefined);
}

function patrolPath(world, start, budget) {
  const enemies = world.enemies.map(enemy => ({ ...enemy, routeIndex: 0 }));
  const signature = (state, patrols) => JSON.stringify([
    serializeState(state), patrols.map(patrol => [patrol.x, patrol.y, patrol.routeIndex % patrol.route.length])
  ]);
  const seen = new Set([signature(start, enemies)]);
  const queue = [{ state: start, enemies, parent: -1 }];
  for (let i = 0; i < queue.length; i++) {
    const node = queue[i];
    for (const [name, direction] of Object.entries(DIRS)) {
      const outcome = move(world, node.state, direction);
      if (outcome.status !== "moved") continue;
      if (outcome.won) {
        const path = [name];
        for (let index = i; queue[index].parent >= 0; index = queue[index].parent) path.push(queue[index].action);
        return { status: "SOLVABLE", path: path.reverse(), visited: seen.size };
      }
      const patrol = advancePatrols(world, outcome.next, node.enemies);
      if (patrol.caught) continue;
      const key = signature(outcome.next, patrol.enemies);
      if (seen.has(key)) continue;
      if (seen.size >= budget) return { status: "UNKNOWN", visited: seen.size };
      seen.add(key);
      queue.push({ state: outcome.next, enemies: patrol.enemies, parent: i, action: name });
    }
  }
  return { status: "UNSOLVABLE", visited: seen.size };
}

const results = LEGACY_LEVEL_IDS.map(id => {
  const startTime = performance.now();
  const level = legacyLevel(id), world = parse(level), par = solve(world);
  // Surface hypotheses are explicit actions but are not counted as moves in legacy scoring.
  const initial = initialState(world);
  const start = level.detective ? applyHypothesis(world, initial, level.answer).next : initial;
  let verified = { status: "UNKNOWN", visited: 0 };
  if (par && level.enemies?.length) verified = patrolPath(world, start, 150000);
  else if (par) {
    let state = start, won = false;
    for (const [index, direction] of par.path.entries()) {
      const outcome = move(world, state, direction);
      if (outcome.status !== "moved") break;
      won = outcome.won;
      state = outcome.next;
      if (won || (world.race && index + 1 >= par.dist)) break;
    }
    // A ghost advances once per move, but reaching the goal on its final turn wins first.
    if (won) verified = { status: "SOLVABLE", path: par.path.map(direction => (
      Object.keys(DIRS).find(name => DIRS[name] === direction)
    )) };
  }
  return {
    id, par: legacyPar(id, par?.dist ?? null), staticPar: par?.dist ?? null, status: verified.status, moves: verified.path?.length ?? null,
    path: verified.path ?? null, visited: verified.visited ?? null,
    runtimeMs: Math.round((performance.now() - startTime) * 100) / 100,
    notes: [level.detective && "correct surface hypothesis", level.enemies?.length && "includes patrols", level.race && "includes ghost deadline"].filter(Boolean)
  };
});
console.log(JSON.stringify(results, null, 2));
if (results.some(level => level.status !== "SOLVABLE" || (level.par !== level.staticPar && level.par !== level.moves))) process.exitCode = 1;
