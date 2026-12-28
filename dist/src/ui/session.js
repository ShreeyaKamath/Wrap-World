import { DIRECTIONS, initialState, isGoal, restitch, step, undo } from "../engine/index.js";
import { solve } from "../engine/solver.js";

export function createRun(board) {
  let state = initialState(board);
  let moves = 0;
  let hints = 0;
  let usedHint = false;
  return {
    get state() { return state; },
    get moves() { return moves; },
    get hints() { return hints; },
    get stars() {
      const par = moves <= board.par;
      return 1 + Number(par) + Number(!usedHint && (par || moves <= board.par + 2));
    },
    move(direction) {
      if (isGoal(state)) return null;
      const next = step(state, direction);
      if (!next) return null;
      state = next;
      moves++;
      hints = 0;
      return state;
    },
    stitch(id) {
      const next = restitch(state, id);
      if (!next || isGoal(state)) return null;
      state = next;
      moves++;
      hints = 0;
      return state;
    },
    undo() {
      const previous = undo(state);
      if (!previous) return false;
      state = previous;
      moves--;
      hints = 0;
      return true;
    },
    hint(minimum = 1) {
      hints = Math.min(3, Math.max(minimum, hints + 1));
      usedHint = true;
      if (hints === 1) return { stage: 1 };
      const route = solve(board, { start: state });
      return { stage: hints, path: route?.path ?? [] };
    }
  };
}

export function foldTiming(mode, calm, full = 320) {
  if (calm || mode === "off") return { map: 0, surface: 0 };
  if (mode === "short") return { map: 150, surface: 150 };
  return { map: full, surface: 430 };
}

export function previewRoute(state, target) {
  const same = position => position.x === target.x && position.y === target.y;
  if (same(state.position)) return [];
  const queue = [{ state, path: [] }];
  const seen = new Set();
  const { board } = state;
  for (const node of queue) {
    if (node.path.length >= Math.min(board.width * board.height * 2, 32)) continue;
    for (const direction of DIRECTIONS) {
      const next = step(node.state, direction);
      if (!next) continue;
      const path = [...node.path, { direction, position: next.position, crossed: next.crossed }];
      if (same(next.position)) return path;
      if (isGoal(next)) continue;
      const key = JSON.stringify([next.position, next.orientation, next.items, next.echoTrail,
        board.goalRule.loop ? [next.lift, next.loop?.name] : null]);
      if (seen.has(key)) continue;
      seen.add(key);
      queue.push({ state: next, path });
    }
  }
  return [];
}

export function describeRun(state) {
  const { board } = state;
  const rows = board.tiles.map((row, y) => `Row ${y + 1}: ${[...row].map((tile, x) => {
    if (x === state.position.x && y === state.position.y) return "Mochi";
    if (x === board.goal.x && y === board.goal.y) return "beacon";
    if (tile === "#") return "wall";
    return board.items.has(`${x},${y}`) && !state.items.includes(board.items.get(`${x},${y}`)) ? "item" : "open";
  }).join(", ")}.`);
  const seams = state.topology.seams.map((seam, index) => seam && index < seam.to
    ? `${DIRECTIONS[index]} joins ${DIRECTIONS[seam.to]} via thread ${seam.label}${seam.flip ? ", twisted" : ""}.` : "")
    .filter(Boolean);
  const locks = [...board.doors].map(([key, rule]) => {
    const [x, y] = key.split(",").map(Number);
    if (rule.echo) return `Lock at column ${x + 1}, row ${y + 1} requires an echo at column ${rule.echo.x + 1}, row ${rule.echo.y + 1}.`;
    if (rule.orientation) return `Lock at column ${x + 1}, row ${y + 1} requires the ${rule.orientation < 0 ? "mirrored" : "original"} glove.`;
    return `Locked tile at column ${x + 1}, row ${y + 1}.`;
  });
  if (board.goalRule.echo) locks.push(`The beacon needs an echo at column ${board.goalRule.echo.x + 1}, row ${board.goalRule.echo.y + 1}.`);
  return [`${state.topology.surface}, ${board.width} columns and ${board.height} rows.`, ...rows, ...seams, ...locks].join(" ");
}
