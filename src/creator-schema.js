import { DIRS } from "./engine.js";
import { prepareDemo, solveDemo } from "./advanced.js";
import { CREATOR_MIN, CREATOR_MAX, TILE_NAMES } from "./creator-model.js";

export const PUZZLE_VERSION = 1;
export const MAX_OBJECTS = 32;
const parity = value => value === -1 || value === 0 || value === 1;
const direction = value => typeof value === "string" && (value === "" || Object.hasOwn(DIRS, value));
const surface = value => Array.isArray(value) && value.length === 2 && value.every(mode => Number.isInteger(mode) && mode >= 0 && mode <= 2);
const record = value => value !== null && typeof value === "object" && !Array.isArray(value);
const keys = (value, expected) => record(value) && Object.keys(value).length === expected.length && expected.every(key => Object.hasOwn(value, key));
const limited = (value, max) => typeof value === "string" && value.length <= max && !/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/.test(value);
const portalId = value => typeof value === "string" && /^[A-Za-z][A-Za-z0-9_-]{0,11}$/.test(value);
const label = index => `World ${index === 0 ? "A" : "B"}`;

export class PuzzleError extends Error {
  constructor(message, board, cell) { super(message); this.board = board; this.cell = cell; }
}
function require(condition, message, board, cell) {
  if (!condition) throw new PuzzleError(message, board, cell);
}

// Structural validation is also used for incomplete drafts. All imported keys
// are checked before a puzzle is compiled or rendered.
export function checkPuzzleShape(puzzle) {
  require(keys(puzzle, ["title", "creator", "description", "difficulty", "par", "boards"]), "Unsupported puzzle fields.");
  require(limited(puzzle.title, 60) && limited(puzzle.creator, 48) && limited(puzzle.description, 240), "Title, creator, or description is too long or invalid.");
  require(["Explorer", "Advanced", "Expert"].includes(puzzle.difficulty), "Unsupported difficulty.");
  require(puzzle.par === null || Number.isInteger(puzzle.par) && puzzle.par >= 1 && puzzle.par <= 999, "Par must be blank or 1–999.");
  require(Array.isArray(puzzle.boards) && puzzle.boards.length >= 1 && puzzle.boards.length <= 2, "Use one or two boards.");
  puzzle.boards.forEach((world, index) => {
    const name = label(index);
    require(keys(world, ["rows", "seams", "alternate", "gravity", "mirror", "facing", "frame", "goalFrame", "predict", "objects"]), `${name}: unsupported board fields.`, index);
    require(Array.isArray(world.rows) && world.rows.length >= CREATOR_MIN && world.rows.length <= CREATOR_MAX, `${name}: use 3–10 rows.`, index);
    const width = world.rows[0]?.length;
    require(Number.isInteger(width) && width >= CREATOR_MIN && width <= CREATOR_MAX && world.rows.every(row =>
      typeof row === "string" && row.length === width && [...row].every(tile => Object.hasOwn(TILE_NAMES, tile))), `${name}: use equal-width rows with supported tiles.`, index);
    require(surface(world.seams) && (world.alternate === null || surface(world.alternate)), `${name}: invalid seam configuration.`, index);
    require(direction(world.gravity) && direction(world.facing) && world.facing && (world.frame === 1 || world.frame === -1) && parity(world.goalFrame) &&
      typeof world.mirror === "boolean" && typeof world.predict === "boolean", `${name}: invalid movement, gravity, or orientation settings.`, index);
    require(record(world.objects) && Object.keys(world.objects).length <= MAX_OBJECTS, `${name}: at most ${MAX_OBJECTS} configured tiles.`, index);
    for (const [at, item] of Object.entries(world.objects)) {
      require(/^\d,\d$/.test(at), `${name}: invalid tile coordinate.`, index, at);
      const [x, y] = at.split(",").map(Number), tile = world.rows[y]?.[x];
      const valid = tile === "P" ? keys(item, ["id", "to", "terminal", "flip", "enabled"]) && portalId(item.id) &&
        (item.to === "" || portalId(item.to)) && [item.terminal, item.flip, item.enabled].every(value => typeof value === "boolean")
        : tile === "D" ? keys(item, ["frame", "facing"]) && parity(item.frame) && direction(item.facing)
          : tile === "V" ? keys(item, ["direction"]) && direction(item.direction) && !!item.direction
            : tile === "T" && keys(item, ["type", "target", "phase"]) && ["toggle", "once", "pressure"].includes(item.type)
              && [-1, 0, 1].includes(item.target) && [0, 1].includes(item.phase);
      require(valid, `${name}: invalid settings for tile ${x + 1},${y + 1}.`, index, at);
    }
  });
  return puzzle;
}

export function compilePuzzle(puzzle) {
  checkPuzzleShape(puzzle);
  require(puzzle.title.trim(), "Enter a puzzle title.");
  const mechanics = new Set(), warnings = [];
  const boards = puzzle.boards.map((board, index) => {
    const name = label(index), portals = {}, doorRules = {}, seamSwitches = [], blocks = [], gravityTriggers = {}, portalMarkers = {};
    const flat = board.rows.join("");
    require(flat.split("S").length === 2, `${name} needs exactly one player start.`, index);
    require(flat.split("G").length === 2, `${name} needs exactly one goal.`, index);
    require(flat.split("C").length <= 9, `${name} can contain up to eight crates.`, index);
    require(flat.split("P").length <= 13, `${name} can contain up to twelve portal endpoints.`, index);
    const toPoint = key => { const [x, y] = key.split(",").map(Number); return { x, y }; };
    const endpoints = new Map();
    for (const [at, config] of Object.entries(board.objects)) {
      const { x, y } = toPoint(at);
      if (board.rows[y][x] !== "P") continue;
      require(!endpoints.has(config.id), `${name}: portal ID ${config.id} is duplicated.`, index, at);
      endpoints.set(config.id, at);
    }
    board.rows.forEach((row, y) => [...row].forEach((tile, x) => {
      const at = `${x},${y}`, config = board.objects[at];
      if ("PTDV".includes(tile)) require(config, `${name}: configure the ${TILE_NAMES[tile].toLowerCase()} at ${x + 1},${y + 1}.`, index, at);
      if (tile === "P") {
        mechanics.add("Portal chains");
        portalMarkers[at] = config.id;
        if (!config.terminal) {
          require(endpoints.has(config.to), `Portal ${config.id} has no valid destination.`, index, at);
          portals[at] = { to: toPoint(endpoints.get(config.to)), label: config.id, flip: config.flip, enabled: config.enabled };
        } else if (!config.enabled) portals[at] = { to: { x, y }, label: config.id, enabled: false };
      }
      if (tile === "T") {
        const target = config.target === -1 ? index : config.target;
        require(puzzle.boards[target]?.alternate, `${name}: the seam switch targets a world without an alternate seam state.`, index, at);
        mechanics.add("Seam switches");
        seamSwitches.push({ x, y, type: config.type, target, phase: config.phase, phases: [0, 1] });
      }
      if (tile === "D") {
        require(config.frame || config.facing, `${name}: a gate must require a frame or facing direction.`, index, at);
        mechanics.add("Orientation locks");
        doorRules[at] = { orientation: config.frame || undefined, facing: config.facing || undefined };
      }
      if (tile === "C") { mechanics.add("Gravity"); blocks.push({ x, y, id: at }); }
      if (tile === "V") { mechanics.add("Gravity"); gravityTriggers[at] = config.direction; }
    }));
    for (const origin of Object.keys(portals)) {
      const seen = new Set();
      let cursor = origin;
      while (portals[cursor]?.enabled) {
        if (seen.has(cursor)) { warnings.push(`${name}: portal ${portals[origin].label} reaches a cycle; the engine rejects that move.`); break; }
        seen.add(cursor);
        const next = portals[cursor].to; cursor = `${next.x},${next.y}`;
      }
    }
    if (board.goalFrame) mechanics.add("Orientation locks");
    if (board.seams.some(Boolean) || board.alternate?.some(Boolean)) mechanics.add("Boundary identifications");
    if (board.predict) {
      require(board.seams.some(Boolean) || board.alternate?.some(Boolean), `${name}: predictions need an identified boundary.`, index);
      mechanics.add("Predictions");
    }
    const topology = ([x, y]) => ({ x, y });
    return { map: board.rows.map(row => row.replace(/[PTCV]/g, ".")), t: topology(board.seams),
      phases: board.alternate ? [topology(board.seams), topology(board.alternate)] : undefined,
      portals, portalMarkers, gravity: board.gravity || undefined, gravityTriggers, blocks, seamSwitches, doorRules,
      mirrorX: board.mirror, startingFacing: board.facing, startingFrame: board.frame,
      goalRule: { orientation: board.goalFrame || undefined, insight: board.predict ? 1 : undefined },
      predict: board.predict, predictionRequired: board.predict };
  });
  if (boards.length === 2) mechanics.add("Mirror worlds");
  const demo = { id: "custom-creator", name: puzzle.title, instruction: puzzle.description || "Reach the goal on each board.",
    par: puzzle.par, difficulty: puzzle.difficulty, boards };
  return { demo, mechanics: [...mechanics], warnings: [...new Set(warnings)] };
}

export function validatePuzzle(puzzle, limits = { budget: 16000, timeoutMs: 1200 }) {
  try {
    const info = compilePuzzle(puzzle);
    const result = solveDemo(prepareDemo(info.demo), limits);
    if (result.status === "SOLVABLE" && puzzle.par !== null && puzzle.par < result.minimumMoves) {
      info.warnings.push(`The par target is below the proven minimum of ${result.minimumMoves} moves.`);
    }
    return { ...info, ...result, status: result.status === "SOLVABLE" ? "VALID" : result.status };
  } catch (error) {
    if (!(error instanceof PuzzleError)) throw error;
    return { status: "INVALID", issue: { message: error.message, board: error.board, cell: error.cell } };
  }
}
