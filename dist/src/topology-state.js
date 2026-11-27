import { step, topologyFor } from "./engine.js";
import { surfaceSpec } from "./surfaces.js";

export const connectionId = ({ from, to, axis, flip }) => `${axis || "portal"}:${from.x},${from.y}:${to.x},${to.y}:${Number(Boolean(flip))}`;

export function viewBoard(world, player, { restricted = false, blocks = [], gravity, motion, phaseKey, facing = player.facing } = {}) {
  const topology = restricted ? {} : topologyFor(world, player);
  const portals = restricted ? [] : Object.entries(world.portals || {}).map(([key, link]) => {
    const [x, y] = key.split(",").map(Number);
    return { from: { x, y }, ...link };
  });
  const spec = surfaceSpec(topology, restricted, portals.length > 0);
  const edges = [];
  if (spec.kind === "graph") {
    for (const [axis, mode, length, size] of [["x", topology.x, world.H, world.W], ["y", topology.y, world.W, world.H]]) {
      if (!mode) continue;
      for (let i = 0; i < length; i++) {
        const from = axis === "x" ? { x: size - 1, y: i } : { x: i, y: size - 1 };
        if (world.grid[from.y][from.x] === "#") continue;
        const landing = step(world, from.x, from.y, Number(axis === "x"), Number(axis === "y"), player);
        if (landing?.wrapped) edges.push({ from, to: { x: landing.x, y: landing.y }, flip: landing.flipped, axis });
      }
    }
  }
  return {
    W: world.W, H: world.H, grid: world.grid, goal: world.goal, pos: player.pos,
    orientation: player.orientation, facing, spec, topology, portals, edges, blocks, gravity,
    switches: restricted ? [] : (world.seamSwitches || world.switches || []),
    goalOrientation: restricted ? undefined : world.goalRule?.orientation,
    motion, phaseKey: phaseKey ?? player.phase
  };
}

export function legacyBoard(run, duration) {
  const a = run.anim;
  const restricted = (run.w.hidden && !run.revealed) || (run.w.predictionRequired && !run.won);
  return viewBoard(run.w, run, {
    restricted, facing: run.viewFacing,
    motion: a && { from: { x: a.fx, y: a.fy }, to: { x: a.tx, y: a.ty }, dx: a.dx, dy: a.dy,
      wrapped: a.wrapped, flipped: a.flipped, start: a.t, duration },
  });
}
