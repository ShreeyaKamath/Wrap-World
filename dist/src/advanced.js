import { DIRS, initialState, parse, ruleSatisfied, step } from "./engine.js";
import { applyMove, isVictory, serializeState } from "./simulation.js";

const same = (a, b) => a.x === b.x && a.y === b.y;
const at = ({ x, y }) => `${x},${y}`;
const openTile = (world, pos) => Number.isInteger(pos?.x) && Number.isInteger(pos?.y)
  && pos.x >= 0 && pos.y >= 0 && pos.x < world.W && pos.y < world.H && world.grid[pos.y][pos.x] !== "#";
const MAX_PORTAL_HOPS = 16;

export function resolveChain(world, state, portals = {}, blocks = []) {
  const exits = [], visited = new Set();
  let player = state;
  while (Object.hasOwn(portals, at(player.pos))) {
    const key = at(player.pos), portal = portals[key];
    if (portal.enabled === false) return { status: "portal-disabled" };
    if (visited.has(key)) return { status: "portal-cycle" };
    if (visited.size >= MAX_PORTAL_HOPS) return { status: "portal-limit" };
    if (!openTile(world, portal.to) || blocks.some(block => same(block, portal.to))) return { status: "portal-blocked" };
    visited.add(key);
    player = { ...player, pos: { ...portal.to }, orientation: player.orientation * (portal.flip ? -1 : 1) };
    const door = world.doors.find(item => same(item, player.pos));
    if (door && (!ruleSatisfied(door.rule, player) || door.rule.facing && door.rule.facing !== player.facing)) return { status: "portal-blocked" };
    exits.push({ ...player.pos });
  }
  return { status: "moved", player, exits };
}

// Only objects fall. Gravity does not wrap, cross portals, or push the traveller.
export function settleBlocks(world, player, blocks, direction) {
  if (!Object.hasOwn(DIRS, direction)) return blocks;
  const [dx, dy] = DIRS[direction];
  const ordered = [...blocks].sort((a, b) => (b.x - a.x) * dx + (b.y - a.y) * dy || a.id.localeCompare(b.id));
  const occupied = new Set(blocks.map(at)), settled = new Map();
  for (const block of ordered) {
    occupied.delete(at(block));
    let rest = block;
    while (true) {
      const next = { x: rest.x + dx, y: rest.y + dy };
      if (!openTile(world, next) || same(next, player.pos) || occupied.has(at(next)) ||
          world.doors.some(door => same(door, next) && (!ruleSatisfied(door.rule, player) || door.rule.facing))) break;
      rest = { ...rest, ...next };
    }
    occupied.add(at(rest));
    settled.set(block.id, rest);
  }
  return blocks.map(block => settled.get(block.id));
}

export const DEMOS = [{
  id: "portal-relay", name: "Portal Relay", mechanics: ["Portal chains"],
  instruction: "Enter A to travel through B. A chain commits only if every exit is available.",
  boards: [{ map: ["S.##G", "#####", ".####"], t: { x: 0, y: 0 },
    portals: { "1,0": { to: { x: 0, y: 2 }, label: "A" }, "0,2": { to: { x: 4, y: 0 }, label: "B", flip: true } } }]
}, {
  id: "gravity-lift", name: "Gravity Lift", mechanics: ["Gravity shifts"],
  instruction: "Step onto the up-gravity plate. Only the crate falls; open the bottom corridor.",
  boards: [{ map: ["S.###", "...##", "...##", "....G"], t: { x: 0, y: 0 }, gravity: "down",
    gravityTriggers: { "1,0": "up" }, blocks: [{ id: "crate", x: 2, y: 3 }] }]
}, {
  id: "seam-switchyard", name: "Seam Switchyard", mechanics: ["Seam switches"],
  instruction: "Tap the switch to connect the side seams, then wrap to the beacon.",
  boards: [{ map: ["S.#G", "####"], t: { x: 0, y: 0 }, phases: [{ x: 0, y: 0 }, { x: 1, y: 0 }],
    seamSwitches: [{ x: 1, y: 0, type: "toggle", phases: [0, 1] }] }]
}, {
  id: "mirror-signal", name: "Mirror Signal", mechanics: ["Mirror worlds", "Shared seam switch"],
  instruction: "World 2 mirrors left and right. Its traveller can wait against a wall. World 1's switch changes World 2's seams; reach both stars on the same turn.",
  boards: [
    { map: ["S.G", "###"], t: { x: 0, y: 0 }, seamSwitches: [{ x: 1, y: 0, type: "toggle", phases: [0, 1], target: 1 }] },
    { map: ["G.#S", "####"], t: { x: 0, y: 0 }, phases: [{ x: 0, y: 0 }, { x: 1, y: 0 }], mirrorX: true }
  ]
}, {
  id: "reversed-key", name: "Reversed Key", mechanics: ["Orientation locks", "Twisted seam"],
  instruction: "Cross the twisted seam to reverse your local frame. Both the gate and the beacon require a reversed frame, regardless of which way you face.",
  boards: [{ map: ["S###", "#GD."], t: { x: 2, y: 0 },
    doorRules: { "2,1": { orientation: -1 } }, goalRule: { orientation: -1 } }]
}];

export function prepareDemo(demo) {
  return { ...demo, boards: demo.boards.map((board, index) => parse({ name: `${demo.name} ${index + 1}`, ...board })) };
}

export function initialDemo(demo) {
  const players = demo.boards.map(world => ({ ...initialState(world, { orientation: world.startingFrame ?? 1 }), facing: world.startingFacing || "right" }));
  const start = {
    players, boards: demo.boards.map((world, i) => ({
      gravity: world.gravity ?? null, blocks: settleBlocks(world, players[i], world.blocks || [], world.gravity), seamBase: 0
    })), used: [], won: false
  };
  return updateSeams(demo, start, start);
}

// Entry switches update the latched phase. Occupied pressure plates override it
// for the next move; the last configured occupied plate wins a tie.
function updateSeams(demo, previous, state) {
  const boards = state.boards.map(board => ({ ...board })), used = new Set(state.used);
  const pressure = new Map();
  demo.boards.forEach((world, index) => {
    for (const [number, plate] of (world.seamSwitches || []).entries()) {
      const target = plate.target ?? index, key = `${index}:${number}`;
      if (plate.type === "pressure") {
        if (same(plate, state.players[index].pos) || boards[index].blocks.some(block => same(plate, block))) pressure.set(target, plate.phase);
      } else if (same(plate, state.players[index].pos) && !same(plate, previous.players[index].pos)) {
        if (plate.type === "toggle") {
          const current = plate.phases.indexOf(boards[target].seamBase);
          boards[target].seamBase = plate.phases[(current + 1) % plate.phases.length];
        } else if (plate.type === "once" && !used.has(key)) {
          boards[target].seamBase = plate.phase;
          used.add(key);
        }
      }
    }
  });
  return {
    ...state, boards, used: [...used].sort(),
    players: state.players.map((player, index) => ({ ...player, phase: pressure.get(index) ?? boards[index].seamBase }))
  };
}

function moveBoard(world, previous, board, action, prediction, oracle) {
  const facing = world.mirrorX ? ({ left: "right", right: "left" }[action] || action) : action;
  const guess = oracle && world.predict ? step(world, previous.pos.x, previous.pos.y, ...DIRS[facing], previous) : prediction;
  const move = applyMove(world, previous, DIRS[facing], guess);
  if (move.status !== "moved") return { status: move.status };
  if (board.blocks.some(block => same(block, move.next.pos))) return { status: "blocked" };
  const door = world.doors.find(item => same(item, move.next.pos));
  if (door?.rule.facing && door.rule.facing !== facing) return { status: "locked" };
  const chain = resolveChain(world, { ...move.next, facing,
    orientation: world.freezeFrame ? previous.orientation : move.next.orientation,
    insight: world.predict ? Math.min(move.next.insight, Math.max(1, world.goalRule?.insight || 0)) : move.next.insight
  }, world.portals, board.blocks);
  if (chain.status !== "moved") return chain;
  const gravity = world.gravityTriggers?.[at(chain.player.pos)] ?? board.gravity;
  const blocks = settleBlocks(world, chain.player, board.blocks, gravity);
  return { status: "moved", player: chain.player, board: { ...board, gravity, blocks },
    exits: chain.exits, transition: move.transition, wrapped: move.transition.wrapped, flipped: chain.player.orientation !== previous.orientation,
    gravityChanged: gravity !== board.gravity, predictionResult: move.predictionResult };
}

export function playDemo(demo, state, action, { predictions = [], oracle = false } = {}) {
  if (state.won || !Object.hasOwn(DIRS, action)) return { status: "invalid-action", state };
  const results = demo.boards.map((world, i) => moveBoard(world, state.players[i], state.boards[i], action, predictions[i], oracle));
  const missing = results.flatMap((result, i) => result.status === "prediction-required" ? [i] : []);
  if (missing.length) return { status: "prediction-required", state, missing };
  const failedChain = results.find(result => result.status.startsWith("portal-"));
  if (failedChain) return { status: failedChain.status, state };
  if (!results.some(result => result.status === "moved")) return { status: results[0].status, state };
  const next = updateSeams(demo, state, { ...state,
    players: results.map((result, i) => result.player ?? state.players[i]),
    boards: results.map((result, i) => result.board ?? state.boards[i])
  });
  next.won = demo.boards.every((world, i) => (demo.primaryGoalOnly && i > 0) ||
    (isVictory(world, next.players[i]) && (!world.blockGoal || next.boards[i].blocks.some(block => same(block, world.blockGoal)))));
  return { status: "moved", state: next, exits: results.map(result => result.exits ?? []),
    transitions: results.map(result => result.transition),
    predictions: results.map(result => result.predictionResult),
    wrapped: results.some(result => result.wrapped), flipped: results.some(result => result.flipped),
    gravityChanged: results.some(result => result.gravityChanged),
    seamsChanged: next.players.some((player, i) => player.phase !== state.players[i].phase) };
}

export function demoSession(demo) {
  let states = [], actions = [], log = [];
  return {
    get state() { return states.at(-1) || initialDemo(demo); },
    get actions() { return [...actions]; },
    get replayLog() { return structuredClone(log); },
    move(action, options) {
      const result = playDemo(demo, this.state, action, options);
      if (result.status === "moved") { states.push(result.state); actions.push(action); log.push({ action, options: structuredClone(options) }); }
      return result;
    },
    undo() { states.pop(); actions.pop(); log.pop(); return this.state; },
    restart() { states = []; actions = []; log = []; return this.state; }
  };
}

export function solveDemo(demo, { budget = 25000, timeoutMs = 1000, now = () => performance.now(), start = initialDemo(demo), objective } = {}) {
  const began = now();
  const key = state => JSON.stringify([state.players.map(player => [serializeState(player), player.facing]), state.boards, state.used]);
  const queue = [{ state: start, parent: -1, met: false }], seen = new Set([key(start) + ":false"]);
  const stats = i => ({ visited: seen.size, expanded: i, elapsedMs: Math.round((now() - began) * 100) / 100 });
  for (let i = 0; i < queue.length; i++) {
    if (now() - began >= timeoutMs) return { status: "UNKNOWN", ...stats(i) };
    const { state, met } = queue[i];
    if (state.won && (!objective || met)) {
      const trace = [];
      for (let node = i; queue[node].parent >= 0; node = queue[node].parent) trace.push(queue[node].action);
      return { status: "SOLVABLE", trace: trace.reverse(), minimumMoves: trace.length, ...stats(i) };
    }
    for (const action of Object.keys(DIRS)) {
      const result = playDemo(demo, state, action, { oracle: true });
      if (result.status !== "moved") continue;
      const fulfilled = met || Boolean(objective?.(result, action));
      const signature = key(result.state) + ":" + fulfilled;
      if (seen.has(signature)) continue;
      if (seen.size >= budget) return { status: "UNKNOWN", ...stats(i) };
      seen.add(signature);
      queue.push({ state: result.state, action, parent: i, met: fulfilled });
    }
  }
  return { status: "UNSOLVABLE", ...stats(queue.length) };
}
