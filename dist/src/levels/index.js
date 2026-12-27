const flat = ". . . .";
const cylinder = ". a . a^-1";
const roles = ["teach", "twist", "master"];

function level(prefix, chapter, number, tiles, par, lesson, rules = {}) {
  return {
    id: `${prefix}-${String(number).padStart(2, "0")}`,
    chapter, domain: "square", word: chapter === 1 ? flat : cylinder, tiles, par, lesson,
    role: number === (chapter === 1 ? 8 : 10) ? "master" : roles[(number - 1) % 3],
    idea: chapter === 1 ? "movement" : "wrap", ...rules
  };
}

export const LEVELS = [
  level("flat", 1, 1, ["SG"], 1, "A step moves between neighboring tiles."),
  level("flat", 1, 2, ["S.", "#G"], 2, "An open edge ends the map."),
  level("flat", 1, 3, ["S#G", "..."], 4, "A wall changes the shortest available route."),
  level("flat", 1, 4, ["S#.", "..G"], 3, "Two nearby tiles can be separated by a wall."),
  level("flat", 1, 5, ["S..", "##.", "##G"], 4, "A route can turn while staying on a flat map."),
  level("flat", 1, 6, ["...", "S#G", ".#.", "..."], 4, "Counting steps distinguishes routes that look equally long."),
  level("flat", 1, 7, ["S..#", "##..", "...G"], 5, "A doorway connects parts of the same map."),
  level("flat", 1, 8, ["S..", "##.", "G.."], 6, "An open boundary never provides a shortcut."),
  level("cyl", 2, 1, ["S#G"], 1, "The right and left edges meet on a cylinder."),
  level("cyl", 2, 2, ["S##.", "###G"], 2, "A seam crossing can replace several ordinary steps."),
  level("cyl", 2, 3, [".##S", "G###"], 2, "The two directions through a seam undo each other."),
  level("cyl", 2, 4, ["S###", ".##.", "###G"], 3, "An ordinary seam returns you in the same row."),
  level("cyl", 2, 5, ["S##.", "##G."], 3, "A wall beside one landing can send you to another row."),
  level("cyl", 2, 6, ["S###", ".##.", "###.", "###G"], 4, "A cylinder has two open boundary circles."),
  level("cyl", 2, 7, ["S###.", "####.", "G###."], 4, "Crossing back through the seam returns you to the original side."),
  level("cyl", 2, 8, ["S###.", "####.", ".##G."], 4, "A straight beam keeps heading after crossing an ordinary seam.",
    { idea: "beam", beam: { direction: "east", receiver: { x: 0, y: 2 } } }),
  level("cyl", 2, 9, ["SG.."], 5, "A loop around a cylinder cannot shrink to a point.",
    { idea: "loop", goalRule: { loop: "nonContractible" } }),
  level("cyl", 2, 10, ["S####.", "#####.", "#####.", "#####.", "G####."], 6,
    "A cylinder route can be traced across copies of the flat map.")
];

export const ONBOARDING = [
  { ...LEVELS[0], cue: "Move right onto the beacon.", cueDirection: "east" },
  { ...LEVELS[8], cue: "Step off the left edge to reach the beacon on the right.", cueDirection: "west" },
  level("tor", 3, 1, ["S#.", "###", "G#."], 1,
    "A torus joins the top and bottom as well as the left and right.",
    { word: "a b a^-1 b^-1", idea: "wrap", cue: "Step off the top edge to cross the torus.", cueDirection: "north" })
];
