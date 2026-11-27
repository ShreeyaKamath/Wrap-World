import { prepareDemo, solveDemo } from "./advanced.js";
import { CAMPAIGN_LEVELS } from "./campaign.js";

export const CHALLENGE_VERSION = 1;
const dayMs = 86400000;
const dateKey = ms => new Date(ms).toISOString().slice(0, 10);
const flat = { x: 0, y: 0 };
const cylinder = { x: 1, y: 0 };
const board = (map, options) => ({ map, t: flat, ...options });
const portal = (x, y, label) => ({ to: { x, y }, label });
const switchBoard = (map, x, y) => board(map, { phases: [flat, cylinder], seamSwitches: [{ x, y, type: "once", phase: 1 }] });
const reverse = (map, lock) => board(map, { t: { x: 2, y: 0 }, goalRule: { orientation: -1 }, doorRules: { [lock]: { orientation: -1 } } });
const gravity = (map, trigger, direction, x, y) => board(map, {
  gravity: direction === "up" ? "down" : "up", gravityTriggers: { [trigger]: direction }, blocks: [{ id: "crate", x, y }]
});
export const categories = {
  portal: ["Portal", "Traverse a portal chain", result => result.exits.some(path => path.length >= 2)],
  gravity: ["Gravity", "Shift gravity", result => result.gravityChanged],
  seam: ["Seam", "Activate the switch and cross the horizontal seam", result => result.transitions.some(t => t?.wrapped && t.axis === "x") && result.state.used.length > 0],
  mirror: ["Mirror", "Advance the mirrored traveller with a horizontal input", result => result.mirrorMoved],
  orientation: ["Orientation", "Finish in a reversed frame", result => result.state.won && result.state.players[0].orientation === -1]
};
const make = (id, name, boards, category, instruction) => ({
  id, name, boards, category, instruction: instruction || categories[category]?.[1]
});
const portals = [
  make("relay", "Lantern Relay", [board(["S..##", "##.##", ".##.G"], { portals: { "2,1": portal(0, 2, "A"), "0,2": portal(3, 2, "B") } })], "portal"),
  make("junction", "Comet Junction", [board(["S...#", ".#..#", ".#.#.", "G###."], { portals: { "2,2": portal(4, 2, "A"), "4,2": portal(4, 3, "B"), "4,3": portal(0, 3, "C") } })], "portal"),
  make("return", "Far-Side Relay", [board(["S...#G", ".#.#..", "...#.#", ".###.."], { portals: { "0,3": portal(4, 3, "A"), "4,3": portal(5, 3, "B"), "5,3": portal(4, 2, "C") } })], "portal")
];
const gravityTrials = [
  make("current", "Updraft Garden", [gravity(["S.###", "...##", "...##", "....G"], "1,0", "up", 2, 3)], "gravity"),
  make("orchard", "Suspended Orchard", [gravity(["S..###", "...###", ".#.###", ".....G"], "2,0", "up", 2, 3)], "gravity"),
  make("rain", "Falling Lanterns", [gravity([".....G", ".#.###", "...###", "S..###"], "2,3", "down", 2, 0)], "gravity")
];
const seams = [
  make("latch", "Latchlight", [switchBoard(["S..#G", ".#.#.", "....."], 2, 0)], "seam"),
  make("gate", "Edgekeeper", [switchBoard(["S.#G.", ".##..", "...#."], 2, 2)], "seam"),
  make("weave", "Silk Circuit", [switchBoard(["..#..G", ".##.#.", "S...#.", ".#...."], 3, 3)], "seam")
];
const mirrors = [
  make("pair", "Paired Lanterns", [board(["S..G", "...."]), board(["G..S", "...."], { mirrorX: true })], "mirror", "Move both travellers to their beacons on the same turn. The second reverses horizontal inputs."),
  make("echo", "Echo Alcove", [board(["S...G", ".##.."]), board(["G...#", ".##.S"], { mirrorX: true })], "mirror", "Use blocked moves to stagger the mirrored travellers and align both beacons."),
  make("duet", "Glass Duet", [board(["S....", ".##.G", "....."]), board(["#...S", "G.#..", "....."], { mirrorX: true })], "mirror", "Find one input sequence that ends at both beacons. Walls can hold one traveller in place.")
];
const orientations = [
  make("key", "Reversed Lantern", [reverse(["S####", "#GD.."], "2,1")], "orientation"),
  make("fold", "Folded Cloister", [reverse(["S...#", ".##.#", "#GD.."], "2,2")], "orientation"),
  make("horizon", "Backwards Horizon", [reverse([".S...#", ".##..#", "##G###", ".#D..."], "2,3")], "orientation")
];
export const masteryPaths = { portal: portals, gravity: gravityTrials, seam: seams, mirror: mirrors, orientation: orientations };
const easy = [
  make("dawn", "Dawn Passage", [board(["S....", ".###.", "...#.", ".#..G"])], null, "Find a route around the walls."),
  make("dust", "Stardust Lane", [board(["S.#..", "..#..", ".#...", "....G"])], null, "Follow a connected route to the beacon.")
];
const moderate = [
  make("keygarden", "Key Garden", [board(["S....", ".###.", "K#.DG", "....."], { goalRule: { keys: 1 } })], null, "Collect the key before reaching the beacon."),
  make("orbit", "Broken Orbit", [board(["S.###", ".##G.", "....."], { t: cylinder, goalRule: { wind: { x: 1 } } })], null, "Reach the beacon after crossing a side seam.")
];
const rotation = [
  ["Master", "Reversed frames", orientations.slice(1)], ["Easy", "Route finding", easy],
  ["Moderate", "Keys or wrapping", moderate], ["Portal", "Portal chains", portals],
  ["Gravity", "Directional gravity", gravityTrials], ["Mirror", "Synchronized worlds", mirrors],
  ["Advanced", "Seam switches", seams]
];
export const templates = [...easy, ...moderate, ...Object.values(masteryPaths).flat()];
const certified = new Map();
const digest = value => {
  let hash = 2166136261;
  for (const char of JSON.stringify(value)) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
  return (hash >>> 0).toString(36);
};
export function meetsObjective(template, result, action) {
  return Boolean(categories[template.category]?.[2]({
    ...result, mirrorMoved: (action === "left" || action === "right") && Boolean(result.transitions[1])
  }));
}
export function certify(template) {
  if (certified.has(template)) return certified.get(template);
  let result = null;
  try {
    if (!template.boards.every(({ map }) => ["S", "G"].every(marker => map.join("").split(marker).length === 2))) {
      certified.set(template, null);
      return null;
    }
    const demo = prepareDemo(template);
    const normal = solveDemo(demo);
    const objective = template.category ? solveDemo(demo, { objective: (r, a) => meetsObjective(template, r, a) }) : normal;
    if (normal.status === "SOLVABLE" && objective.status === "SOLVABLE") {
      result = { template, demo, normal, objective, par: objective.minimumMoves, hash: digest([CHALLENGE_VERSION, template]) };
    }
  } catch {}
  certified.set(template, result);
  return result;
}
function pick(pool, seed) {
  for (let i = 0; i < pool.length; i++) {
    const candidate = certify(pool[((seed + i) % pool.length + pool.length) % pool.length]);
    if (candidate) return candidate;
  }
  return certify(easy[0]);
}
export function isoWeek(ms) {
  const day = Math.floor(ms / dayMs), weekday = (new Date(day * dayMs).getUTCDay() + 6) % 7;
  const monday = day - weekday, thursday = new Date((monday + 3) * dayMs);
  const year = thursday.getUTCFullYear();
  const week = 1 + Math.floor((thursday.getTime() - Date.UTC(year, 0, 1)) / (7 * dayMs));
  return { key: `${year}-W${String(week).padStart(2, "0")}`, seed: Math.floor(monday / 7), reset: (monday + 7) * dayMs };
}
export function daily(ms = Date.now()) {
  const day = Math.floor(ms / dayMs), [difficulty, mechanic, pool] = rotation[new Date(day * dayMs).getUTCDay()];
  const selected = pick(pool, Math.floor(day / 7));
  const fallback = !pool.includes(selected.template);
  return { ...selected, id: `daily-${dateKey(ms)}`, kind: "daily", date: dateKey(ms),
    difficulty: fallback ? "Easy" : difficulty, mechanic: fallback ? "Route finding" : mechanic, reset: (day + 1) * dayMs };
}
export function weekly(ms = Date.now()) {
  const week = isoWeek(ms);
  const pools = [easy, [...portals, ...seams], [...mirrors.slice(1), ...orientations.slice(1)]];
  return pools.map((pool, index) => ({
    ...pick(pool, week.seed), id: `weekly-${week.key}-${index + 1}`, kind: "weekly", index, week: week.key, reset: week.reset,
    stage: ["Opening Trial", "Twisted Trial", "Final Trial"][index]
  }));
}
export const mastery = () => Object.values(masteryPaths).flat().map(template => ({
  ...certify(template), id: `mastery-${template.id}`, kind: "mastery"
})).filter(item => item.demo);
const eligible = new Set(["flat-land", "cylinder-shortcut", "torus-signal", "mobius-mirror", "orientation-lock", "crystal-courier"]);
const speedruns = CAMPAIGN_LEVELS.filter(level => eligible.has(level.id)).map(level =>
  make(level.id, level.name, [level], null, level.objective || "Reach the beacon. Undo is disabled for recorded runs."));
export const speedTrials = () => speedruns.map(template => ({ ...certify(template), id: `speed-${template.id}`, kind: "speed" })).filter(item => item.demo);
export function resolveTrial(id) {
  if (/^daily-\d{4}-\d{2}-\d{2}$/.test(id)) {
    const ms = Date.parse(id.slice(6) + "T00:00:00Z");
    return Number.isFinite(ms) && daily(ms).id === id ? daily(ms) : null;
  }
  const week = /^weekly-(\d{4})-W(\d{2})-([1-3])$/.exec(id);
  if (week) {
    const jan4 = Date.UTC(Number(week[1]), 0, 4);
    const utcDay = (new Date(jan4).getUTCDay() + 6) % 7;
    const trial = weekly(jan4 + (7 * (Number(week[2]) - 1) - utcDay) * dayMs)[Number(week[3]) - 1];
    return trial.id === id ? trial : null;
  }
  return [...mastery(), ...speedTrials()].find(item => item.id === id);
}
