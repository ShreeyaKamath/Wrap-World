import { advanceState, DIRS, goalSatisfied, step } from "./engine.js";

export function isVictory(world, state) {
  return state.pos.x === world.goal.x && state.pos.y === world.goal.y && goalSatisfied(world, state);
}

// The prediction is committed only when a move reaches a wrapped edge.
export function applyMove(world, state, direction, prediction) {
  if (!Array.isArray(direction) || direction.length !== 2 ||
      !Object.values(DIRS).some(([x, y]) => direction[0] === x && direction[1] === y)) {
    return { status: "invalid-action" };
  }
  if (world.probeLimit && !state.detectiveSolved && state.fold?.probes >= world.probeLimit) {
    return { status: "probes-exhausted" };
  }
  const transition = step(world, state.pos.x, state.pos.y, ...direction, state);
  if (!transition) return { status: "blocked" };
  if (transition.wrapped && world.predictionRequired && !prediction) return { status: "prediction-required" };
  const predictionResult = transition.wrapped && world.predict && prediction
    ? prediction.x === transition.x && prediction.y === transition.y ? "correct" : "missed"
    : null;
  const model = predictionResult === "correct" ? { ...state, insight: state.insight + 1 } : state;
  const next = advanceState(world, model, ...direction);
  if (!next) return { status: "locked", transition, predictionResult };
  return { status: "moved", next, transition, predictionResult, won: isVictory(world, next) };
}

export function getLegalActions(world, state, prediction) {
  return Object.entries(DIRS).filter(([, direction]) => (
    applyMove(world, state, direction, prediction).status === "moved"
  )).map(([name]) => name);
}

export function applyHypothesis(world, state, hypothesis) {
  if (!world.detective || state.detectiveSolved) return { status: "unavailable" };
  const guess = hypothesis.toLowerCase();
  if (!guess) return { status: "missing" };
  if (guess !== world.answer.toLowerCase()) return { status: "incorrect" };
  const next = { ...state, detectiveSolved: true };
  return { status: "correct", next, won: isVictory(world, next) };
}

export function advanceRace(world, positions, current) {
  const index = Math.min(current + 1, positions.length - 1);
  const position = positions[index];
  return { index, position, caught: position.x === world.goal.x && position.y === world.goal.y };
}

export function advancePatrols(world, state, enemies) {
  const occupied = enemy => enemy.x === state.pos.x && enemy.y === state.pos.y;
  if (enemies.some(occupied)) return { enemies, caught: true };
  const moved = enemies.map(enemy => {
    const direction = DIRS[enemy.route[enemy.routeIndex % enemy.route.length]];
    const landing = step(world, enemy.x, enemy.y, ...direction, state);
    return { ...enemy, x: landing?.x ?? enemy.x, y: landing?.y ?? enemy.y, routeIndex: enemy.routeIndex + 1 };
  });
  return { enemies: moved, caught: moved.some(occupied) };
}

export function serializeState(state) {
  return JSON.stringify({
    pos: [state.pos.x, state.pos.y], orientation: state.orientation, crystal: state.hasCrystal,
    keys: state.keys, collected: [...state.collected].sort(), wind: [state.wind.x, state.wind.y],
    word: state.word, insight: state.insight, detectiveSolved: state.detectiveSolved, phase: state.phase,
    ...(state.fold ? { fold: state.fold } : {})
  });
}
