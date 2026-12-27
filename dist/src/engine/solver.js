import { DIRECTIONS, echoPosition, initialState, isGoal, restitch, step, traceBeam } from "./index.js";

const cell = point => [point.x, point.y];

function stateKey(state, trackLoop) {
  return JSON.stringify([
    cell(state.position), state.orientation, state.topology.word, state.stitches, state.items,
    state.echoTrail.map(cell),
    trackLoop ? [cell(state.anchor), state.anchorOrientation, state.lift, state.laps, state.loop?.name, state.loop?.lift, state.loop?.laps] : null
  ]);
}

function transitions(state) {
  const actions = DIRECTIONS.map(direction => ({ move: direction }));
  for (const edit of state.board.edits) actions.push({ stitch: edit.id });
  return actions.flatMap(action => {
    const next = action.move ? step(state, action.move) : restitch(state, action.stitch);
    return next ? [{ action, next }] : [];
  });
}

function teaches(state, action, next) {
  switch (state.board.idea) {
    case "movement": return Boolean(action.move);
    case "wrap": return Boolean(next.crossed);
    case "flip": return Boolean(next.crossed?.flip);
    case "echo": {
      const key = next.position;
      const plate = next.board.doors.get(`${key.x},${key.y}`)?.echo ?? (isGoal(next) && next.board.goalRule.echo);
      const ghost = echoPosition(next);
      return Boolean(plate && ghost && plate.x === ghost.x && plate.y === ghost.y);
    }
    case "loop": return Boolean(next.loop && (next.board.goalRule.loop ? isGoal(next) : next.loop.nonContractible));
    case "beam": {
      const beam = state.board.beam;
      if (!beam || !isGoal(next)) return false;
      const points = traceBeam(next, next.position, beam.direction).points;
      const receiver = points.findIndex(({ position }, index) =>
        index > 0 && position.x === beam.receiver.x && position.y === beam.receiver.y);
      return points.slice(1, receiver + 1).some(point => point.crossed);
    }
    case "stitch": return Boolean(action.stitch);
    default: return false;
  }
}

export function solve(board, { start = initialState(board), maxStates = 100_000 } = {}) {
  const trackLoop = Boolean(board.goalRule.loop || board.idea === "loop");
  const first = { state: start, depth: 0, taught: false, ways: 1, parent: null };
  const key = (state, taught) => `${stateKey(state, trackLoop)}:${Number(taught)}`;
  const queue = [first];
  const seen = new Map([[key(start, false), first]]);
  let winner;
  let skippedShortRoutes = 0;
  for (const node of queue) {
    if (winner && node.depth > winner.depth + 1) break;
    if (isGoal(node.state)) {
      winner ??= node;
      if (!node.taught) skippedShortRoutes = Math.min(2, skippedShortRoutes + node.ways);
      continue;
    }
    if (winner && node.depth >= winner.depth + 1) continue;
    for (const { action, next } of transitions(node.state)) {
      const taught = node.taught || teaches(node.state, action, next);
      const id = key(next, taught);
      const existing = seen.get(id);
      if (existing) {
        if (existing.depth === node.depth + 1) existing.ways = Math.min(2, existing.ways + node.ways);
        continue;
      }
      if (seen.size >= maxStates) throw new Error(`Solver exceeded ${maxStates} states for ${board.id}`);
      const child = { state: { ...next, previous: null }, taught, depth: node.depth + 1, ways: node.ways, parent: node, action };
      seen.set(id, child);
      queue.push(child);
    }
  }
  if (!winner) return null;
  const path = [];
  for (let cursor = winner; cursor.parent; cursor = cursor.parent) path.push(cursor.action);
  return { par: winner.depth, explored: seen.size, path: path.reverse(), skippedShortRoutes, lessonOnRoute: winner.taught };
}

export function verifyStitches(board, { maxStates = 100_000 } = {}) {
  const start = initialState(board);
  const trackLoop = Boolean(board.goalRule.loop);
  const firstKey = stateKey(start, trackLoop);
  const queue = [{ state: start, id: firstKey }];
  const predecessors = new Map([[firstKey, new Set()]]);
  const winning = [];
  const stitchedEdges = [];
  for (const { state, id } of queue) {
    if (isGoal(state)) { winning.push(id); continue; }
    for (const { action, next } of transitions(state)) {
      const nextId = stateKey(next, trackLoop);
      if (!predecessors.has(nextId)) {
        if (predecessors.size >= maxStates) throw new Error(`Cannot exhaustively verify stitches for ${board.id}`);
        predecessors.set(nextId, new Set());
        queue.push({ state: { ...next, previous: null }, id: nextId });
      }
      predecessors.get(nextId).add(id);
      if (next.stitches < board.stitches) stitchedEdges.push({ from: id, to: nextId, action });
    }
  }
  const live = new Set(winning);
  for (const id of winning) {
    for (const previous of predecessors.get(id)) {
      if (!live.has(previous)) { live.add(previous); winning.push(previous); }
    }
  }
  return {
    checked: stitchedEdges.length,
    unsafe: stitchedEdges.filter(({ from, to }) => !live.has(from) && !live.has(to))
  };
}
