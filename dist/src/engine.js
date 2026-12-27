// Pure topology and puzzle rules. This module deliberately has no DOM access.
export const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };

export const SHAPES = {
  "00": "flat rectangle", "10": "cylinder", "01": "cylinder",
  "11": "torus", "20": "Möbius strip", "02": "Möbius strip",
  "12": "Klein bottle", "21": "Klein bottle", "22": "projective plane"
};

export const SURFACE_FACTS = {
  "flat rectangle": { symbol: "▭", orientable: true, boundary: true, euler: 1, fact: "A disk has a boundary. No edge crossing is possible." },
  cylinder: { symbol: "◫", orientable: true, boundary: true, euler: 0, fact: "One edge pair is glued without a twist." },
  torus: { symbol: "◎", orientable: true, boundary: false, euler: 0, fact: "Two ordinary edge pairs create two independent winding directions." },
  "Möbius strip": { symbol: "∞", orientable: false, boundary: true, euler: 0, fact: "A single flipped seam reverses left and right." },
  "Klein bottle": { symbol: "♧", orientable: false, boundary: false, euler: 0, fact: "One ordinary seam and one flipped seam make a closed, one-sided world." },
  "projective plane": { symbol: "◇", orientable: false, boundary: false, euler: 1, fact: "Both seam pairs flip; every loop has surprising intersections." }
};

export const shapeName = t => SHAPES[`${t.x}${t.y}`] || "experimental quotient";
export function topologyFor(w, state = {}) {
  const phase = state.phase || 0, topology = w.phases?.[phase % w.phases.length] || w.t;
  return { ...topology, shift: { ...(w.shift || {}), ...(topology.shift || {}) } };
}

export function parse(level) {
  const grid = level.map.map(row => [...row]);
  const items = [], doors = [], switches = [];
  let start, goal;
  grid.forEach((row, y) => row.forEach((cell, x) => {
    if (cell === "S") { start = { x, y }; row[x] = "."; }
    else if (cell === "G") { goal = { x, y }; row[x] = "."; }
    else if (cell === "K" || cell === "C") { items.push({ id: `${x},${y}`, kind: cell === "K" ? "key" : "crystal", x, y }); row[x] = "."; }
    else if (cell === "D") { doors.push({ id: `${x},${y}`, x, y, rule: level.doorRules?.[`${x},${y}`] || { keys: 1 } }); row[x] = "."; }
    else if (cell === "P") { switches.push({ id: `${x},${y}`, x, y }); row[x] = "."; }
  }));
  if (!start || !goal) throw new Error(`${level.name || "Level"} needs exactly one start and goal`);
  const W = grid[0].length;
  if (!grid.every(row => row.length === W)) throw new Error(`${level.name || "Level"} has uneven rows`);
  return { ...level, grid, items, doors, switches, H: grid.length, W, start, goal };
}

// Returns the landing cell for one geometric step, before stateful locks are checked.
export function step(w, x, y, dx, dy, state = {}) {
  const topology = topologyFor(w, state);
  let nx = x + dx, ny = y + dy, wrapped = false, flipped = false, axis = null, crossing = 0;
  if (nx < 0 || nx >= w.W) {
    if (!topology.x) return null;
    crossing = nx < 0 ? -1 : 1;
    nx = (nx + w.W) % w.W;
    if (topology.x === 2) { ny = w.H - 1 - ny; flipped = true; }
    ny = (ny + (topology.shift.x || 0) * crossing + w.H) % w.H;
    wrapped = true; axis = "x";
  } else if (ny < 0 || ny >= w.H) {
    if (!topology.y) return null;
    crossing = ny < 0 ? -1 : 1;
    ny = (ny + w.H) % w.H;
    if (topology.y === 2) { nx = w.W - 1 - nx; flipped = true; }
    nx = (nx + (topology.shift.y || 0) * crossing + w.W) % w.W;
    wrapped = true; axis = "y";
  }
  const pin = state.fold?.pin;
  if (wrapped && pin?.axis === axis && pin.remaining > 0 && pin.direction !== crossing) return null;
  return w.grid[ny]?.[nx] === "#" ? null : { x: nx, y: ny, wrapped, flipped, axis, crossing };
}

export function pinSeam(world, state, axis, direction = 0) {
  if (!["x", "y"].includes(axis) || ![0, -1, 1].includes(direction) ||
      !world.foldCharges || !state.fold?.charges || !topologyFor(world, state)[axis]) return null;
  return { ...state, fold: { ...state.fold, charges: state.fold.charges - 1,
    pin: { axis, direction, remaining: world.pinDuration ?? 3 } } };
}

export function initialState(w, overrides = {}) {
  return {
    pos: { ...w.start }, orientation: 1, hasCrystal: false, keys: 0,
    collected: [], wind: { x: 0, y: 0 }, word: "", insight: 0,
    detectiveSolved: !w.detective, phase: 0,
    ...(w.foldCharges || w.echoPlates || w.loopStudy || w.probeLimit ? {
      fold: { charges: w.foldCharges ?? 0, pin: null, echo: null, loop: false, probes: 0 }
    } : {}), ...overrides
  };
}

const wordLetter = transition => transition.axis === "x"
  ? (transition.crossing > 0 ? "a" : "A")
  : (transition.crossing > 0 ? "b" : "B");

function capsFor(w) {
  const rule = w.goalRule || {};
  return {
    wind: Math.max(2, ...Object.values(rule.wind || {}).map(Math.abs)) + 1,
    insight: Math.max(2, rule.insight || 0),
    word: Math.max(8, rule.word?.length || 0)
  };
}

// Applies collectibles, orientation reversal, winding, loop words, and doors.
export function advanceState(w, state, dx, dy, { autoInsight = false } = {}) {
  if (w.probeLimit && !state.detectiveSolved && state.fold.probes >= w.probeLimit) return null;
  const transition = step(w, state.pos.x, state.pos.y, dx, dy, state);
  if (!transition) return null;
  const caps = capsFor(w);
  const next = {
    ...state,
    pos: { x: transition.x, y: transition.y },
    collected: [...(state.collected || [])],
    wind: { ...(state.wind || { x: 0, y: 0 }) },
    transition, phaseChanged: false
  };
  if (transition.flipped) next.orientation *= -1;
  if (transition.wrapped) {
    const winding = next.wind[transition.axis] + transition.crossing;
    next.wind[transition.axis] = w.loopStudy ? winding : Math.max(-caps.wind, Math.min(caps.wind, winding));
    next.word = ((state.word || "") + wordLetter(transition)).slice(-caps.word);
    if (autoInsight) next.insight = Math.min(caps.insight, (state.insight || 0) + 1);
  }
  if (state.fold) {
    const { pin, echo } = state.fold;
    next.fold = {
      ...state.fold,
      pin: pin?.remaining > 1 ? { ...pin, remaining: pin.remaining - 1 } : null,
      echo: w.echoPlates && transition.wrapped ? { ...state.pos, remaining: 3 }
        : echo?.remaining > 0 ? { ...echo, remaining: echo.remaining - 1 } : null,
      probes: w.probeLimit && !state.detectiveSolved ? state.fold.probes + 1 : state.fold.probes,
      loop: state.fold.loop || Boolean(w.loopStudy && next.pos.x === w.start.x && next.pos.y === w.start.y &&
        (next.wind.x || next.wind.y))
    };
  }
  const item = w.items.find(candidate => candidate.x === next.pos.x && candidate.y === next.pos.y && !next.collected.includes(candidate.id));
  if (item) {
    next.collected.push(item.id);
    if (item.kind === "key") next.keys++;
    else next.hasCrystal = true;
  }
  const door = w.doors.find(candidate => candidate.x === next.pos.x && candidate.y === next.pos.y);
  if (door && !ruleSatisfied(door.rule, next)) return null;
  const phaseSwitch = w.switches.find(candidate => candidate.x === next.pos.x && candidate.y === next.pos.y);
  if (phaseSwitch && w.phases?.length) { next.phase = ((state.phase || 0) + 1) % w.phases.length; next.phaseChanged = true; }
  return next;
}

export function ruleSatisfied(rule = {}, state) {
  if (rule.echo && (!state.fold?.echo || rule.echo[0] !== state.fold.echo.x || rule.echo[1] !== state.fold.echo.y)) return false;
  if (rule.loop && !state.fold?.loop) return false;
  if (rule.pin && state.fold?.pin?.axis !== rule.pin) return false;
  if ((rule.keys || 0) > (state.keys || 0)) return false;
  if (rule.crystal && !state.hasCrystal) return false;
  if (rule.orientation && rule.orientation !== state.orientation) return false;
  if ((rule.insight || 0) > (state.insight || 0)) return false;
  if (rule.detective && !state.detectiveSolved) return false;
  if (rule.phase !== undefined && rule.phase !== state.phase) return false;
  if (rule.word && !(state.word || "").endsWith(rule.word)) return false;
  for (const [axis, amount] of Object.entries(rule.wind || {})) {
    if (Math.abs(state.wind?.[axis] || 0) < Math.abs(amount)) return false;
  }
  for (const [axis, amount] of Object.entries(rule.windSigned || {})) {
    if ((state.wind?.[axis] || 0) !== amount) return false;
  }
  return true;
}

export const goalSatisfied = (w, state) => ruleSatisfied(w.goalRule, state);

function stateKey(state) {
  return [state.pos.x, state.pos.y, state.orientation, Number(state.hasCrystal), state.keys,
    [...state.collected].sort().join(";"), state.wind.x, state.wind.y, state.word, state.insight, state.phase || 0, JSON.stringify(state.fold ?? null)].join("|");
}

// Breadth-first search over position and puzzle state. Dynamic enemies are excluded,
// while prediction is treated as correct so par remains the best possible route.
export function solve(w, from = w.start, seed = {}) {
  const base = initialState(w, { ...seed, pos: { ...from }, detectiveSolved: true });
  const firstKey = stateKey(base), seen = new Map([[firstKey, { d: 0, first: null, path: [] }]]), queue = [base];
  for (let i = 0; i < queue.length; i++) {
    const current = queue[i], record = seen.get(stateKey(current));
    if (current.pos.x === w.goal.x && current.pos.y === w.goal.y && goalSatisfied(w, current)) {
      return { dist: record.d, first: record.first, path: record.path, state: current };
    }
    const actions = [...Object.values(DIRS), ...(w.foldCharges && current.fold?.charges
      ? ["x", "y"].map(pin => ({ pin })) : [])];
    for (const direction of actions) {
      const next = Array.isArray(direction) ? advanceState(w, current, ...direction, { autoInsight: true })
        : pinSeam(w, current, direction.pin);
      if (!next || (w.loopStudy && Math.max(Math.abs(next.wind.x), Math.abs(next.wind.y)) > w.W * w.H)) continue;
      const key = stateKey(next);
      if (!seen.has(key)) {
        const path = [...record.path, direction];
        seen.set(key, { d: record.d + 1, first: record.first || direction, path });
        queue.push(next);
      }
    }
  }
  return null;
}

export function requirementText(rule = {}) {
  const parts = [];
  if (rule.pin) parts.push(`active ${rule.pin.toUpperCase()} pin`);
  if (rule.echo) parts.push(`echo on column ${rule.echo[0] + 1}, row ${rule.echo[1] + 1}`);
  if (rule.loop) parts.push("close a winding loop through the start");
  if (rule.keys) parts.push(`${rule.keys} key${rule.keys === 1 ? "" : "s"}`);
  if (rule.crystal) parts.push("orientation crystal");
  if (rule.orientation) parts.push(rule.orientation < 0 ? "reversed orientation" : "original orientation");
  if (rule.insight) parts.push(`${rule.insight} correct prediction${rule.insight === 1 ? "" : "s"}`);
  if (rule.detective) parts.push("correct surface hypothesis");
  if (rule.phase !== undefined) parts.push(`topology phase ${rule.phase + 1}`);
  if (rule.wind) for (const [axis, n] of Object.entries(rule.wind)) parts.push(`wind ${Math.abs(n)}× around ${axis}`);
  if (rule.word) parts.push(`loop word ${rule.word}`);
  return parts.join(" · ") || "reach the beacon";
}

export const rate = (steps, par, hinted, mistakes = 0) => Math.min(hinted ? 2 : 3,
  mistakes ? 2 : steps <= par ? 3 : steps <= par + 2 ? 2 : 1);
