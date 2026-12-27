export { compileGluing } from "./gluing.js";

export const DIRECTIONS = ["north", "east", "south", "west"];
const deltas = [[0, -1], [1, 0], [0, 1], [-1, 0]];
const sameCell = (a, b) => a.x === b.x && a.y === b.y;
const cellKey = ({ x, y }) => `${x},${y}`;
const offsetOn = (side, p, w, h) => [p.x, p.y, w - 1 - p.x, h - 1 - p.y][side];

export function edgeLength(side, width, height) {
  return side % 2 ? height : width;
}

function cellOn(side, offset, w, h) {
  return [
    { x: offset, y: 0 }, { x: w - 1, y: offset },
    { x: w - 1 - offset, y: h - 1 }, { x: 0, y: h - 1 - offset }
  ][side];
}

export function initialState(board) {
  return {
    board, position: { ...board.start }, orientation: 1, heading: null, crossed: null,
    topology: board.topology, stitches: board.stitches, items: [], echoTrail: [],
    anchor: { ...board.start }, anchorOrientation: 1, lift: [0, 0], laps: [0, 0], loop: null, previous: null
  };
}

function lookup(state, position, direction) {
  const side = DIRECTIONS.indexOf(direction);
  if (side < 0) throw new Error(`Unknown direction: ${direction}`);
  const { width, height, walls } = state.board;
  const [dx, dy] = deltas[side];
  let landing = { x: position.x + dx, y: position.y + dy };
  let crossed = null;
  let heading = direction;
  if (landing.x < 0 || landing.y < 0 || landing.x >= width || landing.y >= height) {
    const seam = state.topology.seams[side];
    if (!seam) return null;
    const offset = offsetOn(side, position, width, height);
    landing = cellOn(seam.to, seam.reverseOffset ? edgeLength(side, width, height) - 1 - offset : offset, width, height);
    crossed = { ...seam, from: side, sign: seam.flip ? (side < seam.to ? 1 : -1) : seam.sign };
    heading = DIRECTIONS[(seam.to + 2) % 4];
  }
  return walls.has(cellKey(landing)) ? null : { position: landing, heading, crossed };
}

function transportLift(topology, lift, crossing) {
  if (!crossing) return lift;
  const [x, y] = lift;
  if (topology.surface === "projective plane") return [1 - x, 0];
  if (topology.surface === "Klein bottle") {
    return crossing.flip ? [x, y + crossing.sign] : [x + (y % 2 ? -1 : 1) * crossing.sign, y];
  }
  const first = topology.seams.find(seam => seam !== null)?.label;
  return crossing.label === first ? [x + crossing.sign, y] : [x, y + crossing.sign];
}

export function loopResult(lift, flipped) {
  const contractible = lift.every(value => value === 0);
  return {
    flipped, contractible, lift,
    name: flipped ? "orientation-reversing loop" : contractible ? "contractible loop" : "non-contractible loop"
  };
}

function matchesLoop(rule, loop) {
  return (!rule.loop || loop?.[rule.loop]) &&
    (!rule.winding || rule.winding.every((value, index) => value === null || Math.abs(loop?.lift[index]) === value)) &&
    (!rule.laps || Math.abs(loop?.laps[rule.laps[0]]) === rule.laps[1]);
}

export function echoPosition(state) {
  return state.echoTrail.length === 3 ? state.echoTrail[0] : null;
}

function allows(state, rule = {}) {
  if (rule.orientation !== undefined && rule.orientation !== state.orientation) return false;
  if (rule.items?.some(item => !state.items.includes(item))) return false;
  const echo = echoPosition(state);
  if (rule.echo && (!echo || !sameCell(echo, rule.echo))) return false;
  if (rule.surface && state.topology.surface !== rule.surface) return false;
  if (!matchesLoop(rule, state.loop)) return false;
  return true;
}

export function step(state, direction) {
  const move = lookup(state, state.position, direction);
  if (!move) return null;
  const { board } = state;
  const orientation = move.crossed?.flip ? -state.orientation : state.orientation;
  const echoTrail = board.echo ? [...state.echoTrail, state.position].slice(-3) : [];
  const lift = transportLift(state.topology, state.lift, move.crossed);
  const laps = [...state.laps];
  if (board.goalRule.laps && move.crossed) laps[1 - move.crossed.from % 2] += move.crossed.sign;
  const closed = sameCell(move.position, state.anchor);
  const loop = closed ? loopResult(lift, orientation !== state.anchorOrientation) : null;
  if (loop) Object.assign(loop, { nonContractible: !loop.contractible, laps });
  const next = {
    ...state, ...move, orientation, echoTrail, lift, laps, previous: state,
    loop: loop && (!state.loop || matchesLoop(board.goalRule, loop) || !matchesLoop(board.goalRule, state.loop)) ? loop : state.loop
  };
  if (!allows(next, board.doors.get(cellKey(next.position)))) return null;
  const item = board.items.get(cellKey(next.position));
  if (item && !state.items.includes(item)) next.items = [...state.items, item].sort();
  return next;
}

export function restitch(state, editId) {
  const edit = state.board.edits.find(candidate => candidate.id === editId && candidate.from === state.topology.word);
  if (!edit || state.stitches <= 0) return null;
  return {
    ...state, topology: edit.topology, stitches: state.stitches - 1, crossed: null,
    anchor: state.position, anchorOrientation: state.orientation, lift: [0, 0], laps: [0, 0], loop: null, previous: state
  };
}

export function undo(state) {
  return state.previous;
}

export function traceBeam(state, origin, direction) {
  let position = origin;
  let heading = direction;
  let orientation = state.orientation;
  const points = [{ position, heading, crossed: null }];
  const seen = new Set([`${cellKey(position)}:${heading}:${orientation}`]);
  for (;;) {
    const move = lookup(state, position, heading);
    if (move?.crossed?.flip) orientation *= -1;
    if (!move || !allows({ ...state, orientation, position: move.position }, state.board.doors.get(cellKey(move.position)))) {
      return { points, closed: false };
    }
    points.push(move);
    ({ position, heading } = move);
    const key = `${cellKey(position)}:${heading}:${orientation}`;
    if (seen.has(key)) return { points, closed: true };
    seen.add(key);
  }
}

export function isGoal(state) {
  const { board } = state;
  if (!sameCell(state.position, board.goal) || !allows(state, board.goalRule)) return false;
  if (!board.beam) return true;
  return traceBeam(state, state.position, board.beam.direction).points.some((point, index) =>
    index > 0 && sameCell(point.position, board.beam.receiver)
  );
}
