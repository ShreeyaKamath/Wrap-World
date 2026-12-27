import { DIRECTIONS, initialState, step } from "./index.js";
import { compileGluing } from "./gluing.js";

const words = [". . . .", ". a . a^-1", "a b a^-1 b^-1", ". a . a", "a b a^-1 b", "a b a b"];
export const suspects = words.map(word => compileGluing(word));

export function observe(board, probe, topology = board.topology) {
  const start = { ...initialState(board), position: probe.at, topology };
  const result = step(start, probe.direction);
  if (!result) return "No landing";
  return `Column ${result.position.x + 1}, row ${result.position.y + 1}; ${result.orientation < 0 ? "mirrored" : "unchanged"} glove`;
}

export function possibleSurfaces(board, observations) {
  return suspects.filter(topology => observations.every(({ probe, result }) => observe(board, probe, topology) === result))
    .map(topology => topology.surface);
}

export function proveMystery(board) {
  const { probes, budget } = board.mystery;
  if (!Array.isArray(probes) || !Number.isInteger(budget) || budget < 1 || probes.length !== budget) {
    throw new Error("Mystery needs a finite set of probes matching its budget");
  }
  for (const { at, direction } of probes) {
    if (!DIRECTIONS.includes(direction) || !Number.isInteger(at?.x) || !Number.isInteger(at?.y) ||
        at.x < 0 || at.y < 0 || at.x >= board.width || at.y >= board.height ||
        board.walls.has(`${at.x},${at.y}`)) throw new Error("Invalid mystery probe");
  }
  const evidence = probes.map(probe => ({ probe, result: observe(board, probe) }));
  const possible = possibleSurfaces(board, evidence);
  if (possible.length !== 1 || possible[0] !== board.topology.surface) throw new Error("Mystery clues do not uniquely identify the surface");
  return evidence;
}
