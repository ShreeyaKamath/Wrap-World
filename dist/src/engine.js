// Pure game logic: no DOM, so it can be unit-tested in Node.
// Edge modes: 0 = solid wall, 1 = glued, 2 = glued with a flip.
export const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
export const SHAPES = { "00": "flat rectangle", "10": "cylinder", "11": "torus", "20": "Möbius strip", "12": "Klein bottle", "22": "projective plane" };

export function parse(level) {
  const grid = level.map.map(r => [...r]);
  let start, goal;
  grid.forEach((row, y) => row.forEach((c, x) => {
    if (c === "S") { start = { x, y }; row[x] = "."; }
    else if (c === "G") { goal = { x, y }; row[x] = "."; }
  }));
  return { ...level, grid, H: grid.length, W: grid[0].length, start, goal };
}

// Returns the landing cell for one step, or null if blocked.
export function step(w, x, y, dx, dy) {
  let nx = x + dx, ny = y + dy, wrapped = false;
  if (nx < 0 || nx >= w.W) {
    if (!w.t.x) return null;
    nx = (nx + w.W) % w.W; if (w.t.x === 2) ny = w.H - 1 - ny; wrapped = true;
  } else if (ny < 0 || ny >= w.H) {
    if (!w.t.y) return null;
    ny = (ny + w.H) % w.H; if (w.t.y === 2) nx = w.W - 1 - nx; wrapped = true;
  }
  return w.grid[ny][nx] === "#" ? null : { x: nx, y: ny, wrapped };
}

// Breadth-first search. Returns { dist, first } (first = best first move) or null.
export function solve(w, from = w.start) {
  const key = p => p.x + "," + p.y;
  const seen = new Map([[key(from), { d: 0, first: null }]]);
  const q = [from];
  for (let i = 0; i < q.length; i++) {
    const p = q[i], s = seen.get(key(p));
    if (p.x === w.goal.x && p.y === w.goal.y) return { dist: s.d, first: s.first };
    for (const d of Object.values(DIRS)) {
      const r = step(w, p.x, p.y, ...d);
      if (r && !seen.has(key(r))) { seen.set(key(r), { d: s.d + 1, first: s.first || d }); q.push(r); }
    }
  }
  return null;
}
export const rate = (steps, par, hinted) => Math.min(hinted ? 2 : 3, steps <= par ? 3 : steps <= par + 2 ? 2 : 1);
