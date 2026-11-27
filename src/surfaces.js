const TAU = 2 * Math.PI;
const mix = (a, b, t) => a + (b - a) * t;
export const SURFACE_INFO = {
  plane: ["Plane", "The rectangle has open boundaries. There are no identified edges."],
  cylinder: ["Cylinder", "One pair of opposite edges is identified point for point."],
  torus: ["Torus", "Both pairs of opposite edges are identified. The folding is illustrative, not distance-preserving."],
  mobius: ["Möbius strip", "The ends meet after a half twist. The transverse coordinate reverses across that seam."],
  graph: ["Connectivity diagram", "Raised arcs show discrete connections. An intersection in this view is not a passage."]
};

export function surfaceSpec(topology = {}, restricted = false, arbitrary = false) {
  if (restricted) return { kind: "plane", restricted: true };
  const { x = 0, y = 0, shift } = topology;
  if (arbitrary || shift?.x || shift?.y || (x && y && (x === 2 || y === 2))) return { kind: "graph" };
  if (x === 1 && y === 1) return { kind: "torus" };
  const wrap = x || y;
  return { kind: wrap === 2 ? "mobius" : wrap ? "cylinder" : "plane", axis: x ? "x" : "y" };
}

export function cellUV(world, cell) {
  return [(cell.x + .5) / world.W, (cell.y + .5) / world.H];
}

function rolled(u, v, amount, twisted) {
  const radius = 1.12;
  const length = mix(3.65, TAU * radius, amount);
  const angle = TAU * amount * (u - .5);
  const bend = amount > 1e-7 ? length / (TAU * amount) : 0;
  const x = amount > 1e-7 ? 2 * bend * Math.sin(angle / 2) ** 2 - radius * amount : 0;
  const y = amount > 1e-7 ? -bend * Math.sin(angle) : -length * (u - .5);
  if (!twisted) return [x, y, 2.2 * (v - .5)];
  const tilt = mix(Math.PI / 2, Math.PI * u, amount), width = 1.32 * (v - .5);
  return [x - Math.cos(angle) * width * Math.cos(tilt),
    y - Math.sin(angle) * width * Math.cos(tilt), width * Math.sin(tilt)];
}

export function surfacePoint(spec, gridU, gridV, fold = 1) {
  const u = spec.axis === "y" ? gridV : gridU, v = spec.axis === "y" ? gridU : gridV;
  if (spec.kind === "cylinder" || spec.kind === "mobius") return rolled(u, v, fold, spec.kind === "mobius");
  if (spec.kind === "torus") {
    const angle = TAU * u, ring = TAU * v, radius = 1.27 + .46 * Math.cos(ring);
    const target = [radius * Math.cos(angle), radius * Math.sin(angle), .46 * Math.sin(ring)];
    const curve = rolled(u, v, Math.min(1, fold * 1.6), false);
    return curve.map((value, index) => mix(value, target[index], fold ** 2.1));
  }
  return [3.4 * (gridU - .5), 2.25 * (.5 - gridV), 0];
}

// The lifted path stays on the source sheet. A twisted crossing matches the
// destination by the quotient identification, with no interpolation across a chord.
export function markerUV(world, motion, t, continuous) {
  if (t >= 1) return cellUV(world, motion.to);
  const from = cellUV(world, motion.from), to = cellUV(world, motion.to);
  if (!motion.wrapped) return from.map((value, i) => mix(value, to[i], t));
  const axis = motion.dx ? 0 : 1;
  const delta = (motion.dx || motion.dy) / (axis === 0 ? world.W : world.H);
  const uv = continuous || t < .5 ? [...from] : [...to];
  uv[axis] += delta * (continuous || t < .5 ? t : t - 1);
  return uv;
}
