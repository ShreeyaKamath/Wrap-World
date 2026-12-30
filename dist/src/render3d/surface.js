const TAU = Math.PI * 2;
export const MATERIALS = {
  plane: { name: "Vellum", tone: "vellum", roughness: .92 },
  cylinder: { name: "Blue-grey wax paper", tone: "paper-wax", roughness: .77 },
  torus: { name: "Celestial paper", tone: "paper-copper", roughness: .72 },
  "Möbius strip": { name: "Pearl paper", tone: "paper-pearl", roughness: .75 },
  "projective plane": { name: "Pearl chart", tone: "paper-pearl", roughness: .88,
    note: "This stitched diagram shows the two twisted seams of the projective plane." },
  "Klein bottle": { name: "Green glass", tone: "paper-glass", roughness: .52,
    note: "An immersion in 3D. Where the surface passes through itself, the crossing is not a seam." }
};
export const chapterPapers = ["paper-meadow", "paper-wax", "paper-copper", "paper-pearl", "paper-glass", "paper-stitch", "paper-exam"];

export function surfaceSpec(topology) {
  const kind = topology.surface;
  if (!Object.hasOwn(MATERIALS, kind) || topology.seams.length !== 4) return null;
  if (topology.seams.some((seam, side) => seam && seam.to !== (side + 2) % 4)) return null;
  const primary = kind === "Klein bottle" ? topology.seams.findIndex(seam => seam?.flip) : topology.seams.findIndex(Boolean);
  return { kind, swap: primary >= 0 && primary % 2 === 0 && kind !== "torus" };
}

export function surfacePoint(spec, u, v, fold = 1) {
  const x = spec.swap ? v : u;
  const y = spec.swap ? u : v;
  const flat = [(u - .5) * 3.8, (.5 - v) * 2.65, 0];
  if (spec.kind === "plane" || spec.kind === "projective plane" || fold === 0) return flat;
  const angle = TAU * x;
  const transverse = y - .5;
  let curved;
  if (spec.kind === "cylinder") {
    const radius = (3.8 * (1 - fold) + TAU * 1.08 * fold) / (TAU * fold);
    const sweep = TAU * (x - .5) * fold;
    const rolling = [radius * Math.sin(sweep), -2.45 * transverse, radius * (1 - Math.cos(sweep)) - 1.08 * fold];
    if (!spec.swap) return rolling;
    curved = [1.08 * Math.sin(angle), -2.45 * transverse, 1.08 * Math.cos(angle)];
  } else if (spec.kind === "torus") {
    const ring = TAU * y;
    const radius = 1.24 + .51 * Math.cos(ring);
    curved = [radius * Math.sin(angle), -.51 * Math.sin(ring), radius * Math.cos(angle)];
  } else if (spec.kind === "Möbius strip") {
    const half = Math.PI * x;
    const radius = 1.3 + 1.27 * transverse * Math.cos(half);
    curved = [radius * Math.sin(angle), 1.27 * transverse * Math.sin(half), radius * Math.cos(angle)];
  } else {
    const half = Math.PI * x;
    const ring = TAU * y;
    const radial = Math.cos(half) * Math.sin(ring) - Math.sin(half) * Math.sin(2 * ring);
    const height = Math.sin(half) * Math.sin(ring) + Math.cos(half) * Math.sin(2 * ring);
    const radius = 1.35 + .43 * radial;
    curved = [radius * Math.sin(angle), .65 * height, radius * Math.cos(angle)];
  }
  return curved.map((coordinate, axis) => flat[axis] + (coordinate - flat[axis]) * fold);
}

export const cellUV = (board, cell) => [(cell.x + .5) / board.width, (cell.y + .5) / board.height];

export function edgeUV(side, offset) {
  return [[offset, 0], [1, offset], [1 - offset, 1], [0, 1 - offset]][side];
}

export function alongMove(board, move, t) {
  const start = cellUV(board, move.from);
  const end = cellUV(board, move.to);
  if (!move.crossed) return start.map((value, axis) => value + (end[axis] - value) * t);
  const { from, to } = move.crossed;
  const offset = [start[0], start[1], 1 - start[0], 1 - start[1]][from];
  const exit = edgeUV(from, offset);
  const entry = edgeUV(to, move.crossed.reverseOffset ? 1 - offset : offset);
  const [a, b, progress] = t < .5 ? [start, exit, t * 2] : [entry, end, t * 2 - 1];
  return a.map((value, axis) => value + (b[axis] - value) * progress);
}

export function qualityFor(mode, previous, frameMs) {
  if (mode === "low") return "low";
  if (mode === "high") return "high";
  if (frameMs > 31) return "low";
  if (frameMs < 20) return "high";
  return previous;
}
