import { validateLevel } from "./schema.js";
import { solve } from "../engine/solver.js";

const dayMs = 86_400_000;
const fallback = [
  ["S##.", "###G"],
  ["S##.", "###.", "###G"],
  ["S###.", "####.", "###G."],
  ["S###.", "####.", "####.", "###G."],
  ["S###.", "####.", "####.", "##G.."],
  ["S####.", "#####.", "#####.", "#####.", "###G.."],
  ["S####.", "#####.", "#####.", "#####.", "##G..."]
];

export function dailyPuzzle(date = new Date(), { offline = false } = {}) {
  const day = Math.floor(new Date(date).getTime() / dayMs);
  if (!Number.isSafeInteger(day) || day < 0) throw new Error("Invalid UTC date");
  const weekday = (day + 3) % 7; // Monday = 0
  const seed = Math.imul(day ^ 0x92d68ca2, 0x45d9f3b) >>> 0;
  const width = 5 + seed % 4;
  const down = 1 + Math.floor(weekday / 2);
  const across = Math.ceil(weekday / 2);
  const generated = [`S${"#".repeat(width - 2)}.`,
    ...Array.from({ length: down - 1 }, () => `${"#".repeat(width - 1)}.`),
    `${"#".repeat(width - across - 1)}G${".".repeat(across)}`];
  const board = tiles => validateLevel({
    id: `daily-${day}`, name: "Daily chart", chapter: 2, domain: "square", word: ". a . a^-1",
    role: weekday < 2 ? "teach" : weekday < 5 ? "twist" : "master",
    idea: "wrap", lesson: "A single seam can connect two ends of a route that look distant on paper.",
    tiles: day % 2 ? tiles.map(row => [...row].reverse().join("")) : tiles, par: 1
  });
  let result = board(offline ? fallback[weekday] : generated);
  let proof = solve(result);
  if (!proof || proof.skippedShortRoutes) {
    result = board(fallback[weekday]);
    proof = solve(result);
  }
  if (!proof || proof.skippedShortRoutes) throw new Error("Daily fallback failed its proof");
  return { ...result, par: proof.par };
}
