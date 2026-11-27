const point = (map, marker) => {
  const matches = map.flatMap((row, y) => [...row].flatMap((cell, x) => cell === marker ? [{ x, y }] : []));
  if (matches.length !== 1) throw Error(`Expected exactly one ${marker} in ${map.join("/")}`);
  return matches[0];
};
const key = ({ x, y }) => `${x},${y}`;
const flat = { x: 0, y: 0 };
const cylinder = { x: 1, y: 0 };
const twist = { x: 2, y: 0 };
const closed = [flat, cylinder];
const twistable = [flat, twist];
const stages = ["Discovery", "Practice", "Combination", "Misdirection", "Mastery", "Boss"];

function board(map, spec = {}) {
  if (map.some(row => row.length !== map[0].length)) throw Error(`Uneven map: ${map.join("/")}`);
  point(map, "S"); point(map, "G");
  const { links = {}, plates = {}, drops = {}, crates = "", crateGoal, gate, ...world } = spec;
  const known = new Set("#.SGD".split(""));
  const locate = marker => { known.add(marker); return point(map, marker); };
  const portals = Object.fromEntries(Object.entries(links).map(([marker, link]) => {
    const [to, flip = false] = Array.isArray(link) ? link : [link];
    return [key(locate(marker)), { to: locate(to), label: marker.toUpperCase(), flip }];
  }));
  const seamSwitches = Object.entries(plates).map(([marker, plate]) => ({ ...plate, ...locate(marker) }));
  const gravityTriggers = Object.fromEntries(Object.entries(drops).map(([marker, direction]) => [key(locate(marker)), direction]));
  const blocks = [...crates].map(id => ({ id, ...locate(id) }));
  const blockGoal = crateGoal ? locate(crateGoal) : undefined;
  const doorRules = gate ? { [key(point(map, "D"))]: { orientation: gate } } : undefined;
  for (const cell of map.join("")) if (!known.has(cell)) throw Error(`Unreferenced marker ${cell}`);
  return { t: flat, ...world, portals, seamSwitches, gravityTriggers, blocks, blockGoal, doorRules,
    map: map.map(row => row.replace(/[^#.SGD]/g, ".")) };
}

const once = (phase = 1, target) => ({ type: "once", phase, target });
const toggle = (target) => ({ type: "toggle", phases: [0, 1], target });
const pressure = (target) => ({ type: "pressure", phase: 1, target });
const reversed = { orientation: -1 };

const portalArchitect = [
  ["first-relay", "First Relay", 2, "Cross the gap using A.", "The letter A is an entry tile. Walk onto it.", ["portal"],
    board(["Sa##bG"], { links: { a: "b" } })],
  ["linked-destinations", "Linked Destinations", 3, "Travel through three linked entrances.", "A carries you through B and C in a single move.", ["portal"],
    board(["S.a##dG", "#######", "b####c#"], { links: { a: "b", b: "c", c: "d" } })],
  ["switch-the-network", "Switch the Network", 4, "Use the relay and reconnect the side boundaries.", "Activate the switch after the jump, then return to the left boundary.", ["portal", "switch"],
    board(["Sa####", "######", "bq###G"], { links: { a: "b" }, phases: closed, plates: { q: once() } })],
  ["false-exit", "False Exit", 3, "Pick the branch that reaches the beacon.", "Portal A ends in a sealed pocket. C is across the starting corridor.", ["portal"],
    board(["aS.c##", "######", "b###dG"], { links: { a: "b", c: "d" } })],
  ["relay-master", "Relay Master", 8, "Cross three islands in the correct order.", "Reach D from the landing ledge before heading for the last stretch.", ["portal"],
    board(["S.a#####", ".#######", ".c.d####", "####e...", "####.##G"], { links: { a: "c", d: "e" } })],
  ["portal-architect", "The Portal Architect", 6, "Open the seam and chain the far-end relay.", "Switch on the middle ledge, then use its left edge to reach C.", ["portal", "switch", "seam"],
    board(["Sa#####", "#######", "bq####c", "####d.G"], { phases: closed, plates: { q: toggle() }, links: { a: "b", c: "d" } })]
];

const gravityGarden = [
  ["falling-star", "Falling Star", 10, "Lift the crate out of the garden path.", "Use the up plate, then descend beside the crate through the lower corridor.", ["gravity"],
    board(["S..q##", "....##", "....##", "...o.G"], { gravity: "down", crates: "o", drops: { q: "up" } })],
  ["weight-of-the-world", "Weight of the World", 6, "Settle the crate on the socket, then reach the star.", "The crate is already in the correct row. Change the direction of pull.", ["gravity"],
    board(["S..q.", ".....", "*.o.G"], { gravity: "down", crates: "o", crateGoal: "*", drops: { q: "left" } })],
  ["gravity-crossing", "Gravity Crossing", 7, "Clear the boundary and wrap to the isolated garden.", "Lift the crate, then use the left edge of the bottom row.", ["gravity", "seam"],
    board(["S.q###", "...###", "o####G"], { t: cylinder, gravity: "down", crates: "o", drops: { q: "up" } })],
  ["upside-down", "Upside Down", 5, "Seat the crate against the ceiling before exiting.", "The socket is directly above the crate, not near your beacon.", ["gravity"],
    board(["S.q*##", "....G#", "...o##"], { gravity: "down", crates: "o", crateGoal: "*", drops: { q: "up" } })],
  ["orbital-machinery", "Orbital Machinery", 8, "Move the crate onto the far ceiling socket.", "Lift the crate above the corner wall before pulling it left.", ["gravity:up", "gravity:left"],
    board(["*....G", "..uq..", "#.o..S"], { gravity: "down", crates: "o", crateGoal: "*", drops: { u: "up", q: "left" } })],
  ["gravity-keeper", "The Gravity Keeper", 9, "Clear the lower edge and bring a reversed frame through the gate.", "Lift the crate, then cross left from the lowest row.", ["gravity", "orientation", "seam"],
    board(["S.q##GD", "...####", "...####", "o######"], { t: twist, gravity: "down", crates: "o", drops: { q: "up" }, gate: -1, goalRule: reversed })]
];

const mirrorverse = [
  ["twin-steps", "Twin Steps", 3, "Bring both travellers onto their stars.", "One traveller can wait against the wall while the other takes its last step.", ["dual"],
    board(["S.G#", "####"]), board(["S..G", "####"])],
  ["opposite-directions", "Opposite Directions", 3, "Guide the two travellers in opposite directions.", "World 2 turns right into left. Up and down stay the same.", ["mirror"],
    board(["S..G", "####"]), board(["G..S", "####"], { mirrorX: true })],
  ["shared-signal", "Shared Signal", 5, "Use World 1's switch to send World 2 around its seam.", "Let the switch reconnect the far board, then cross before the next toggle takes effect.", ["switch", "seam", "dual"],
    board(["Sq.G", "####"], { plates: { q: toggle(1) } }),
    board(["G.##S", "#####"], { mirrorX: true, phases: closed })],
  ["broken-symmetry", "Broken Symmetry", 4, "Find the command sequence that works in both corridors.", "Both travellers can move down after two horizontal steps.", ["mirror"],
    board(["S..#", "##.G"]), board(["..S.", "G.##"], { mirrorX: true })],
  ["dual-destiny", "Dual Destiny", 4, "Time the final right command so both travellers finish together.", "Send World 2 down its one open column before using the last horizontal move.", ["dual", "mirror"],
    board(["S.G#", "####", "####"]), board(["..S.", "#.##", "G..."], { mirrorX: true })],
  ["mirror-guardian", "The Mirror Guardian", 4, "Open the other board's twisted seam and pass its reversed-frame gate.", "Start at World 1's switch. Then move left while World 2 wraps to its gate.", ["switch", "seam", "orientation", "mirror", "dual"],
    board(["G.Sq", "####", "####"], { plates: { q: once(1, 1) } }),
    board(["####S", "#####", "DG###"], { mirrorX: true, phases: twistable, gate: -1, goalRule: reversed })]
];

const paradoxCore = [
  ["first-paradox", "The First Paradox", 3, "Take the frame-reversing relay and pass the gate.", "The portal flips your frame even though your movement arrow still points right.", ["portal", "orientation"],
    board(["Sa###", "#####", "##bDG"], { links: { a: ["b", true] }, gate: -1, goalRule: reversed })],
  ["shifting-boundaries", "Shifting Boundaries", 5, "Let the crate hold a seam plate while you use its connection.", "The up plate pulls the crate onto the pressure switch in the upper-left corner.", ["gravity", "switch", "seam"],
    board(["pqS###", "...###", "o####G"], { phases: closed, gravity: "down", crates: "o", drops: { q: "up" }, plates: { p: pressure() } })],
  ["echoes-across-worlds", "Echoes Across Worlds", 3, "Relay both travellers across their gaps.", "Each board has its own portal. Keep issuing right after one has reached its star.", ["portal", "mirror", "dual"],
    board(["Sa##bG", "######"], { links: { a: "b" } }),
    board(["G.d##cS", "#######"], { links: { c: "d" }, mirrorX: true })],
  ["impossible-route", "The Impossible Route", 8, "Prepare the seam before committing to the middle island.", "The relay below the switch is one-way. Change the seam before you enter it.", ["switch", "portal", "seam"],
    board(["aS.q###", "###b###", "#######", "c.####d", "##f...G", "e######"], {
      phases: closed, plates: { q: once() }, links: { a: "e", b: "c", d: "f" }
    })],
  ["before-the-singularity", "Before the Singularity", 9, "Keep the reversed frame and move the crate out of the gate's approach.", "Use the first relay, then clear the crate from the lower passage.", ["portal", "gravity", "orientation"],
    board(["Sa#####", "#######", "bq...##", "...####", "..o.D.G"], {
      links: { a: ["b", true] }, gravity: "down", crates: "o", drops: { q: "up" }, gate: -1, goalRule: reversed
    })],
  ["paradox-core", "The Paradox Core", 10, "Relay into the machine room, clear the crate, and open the mirrored twisted seam.", "In World 1, lift the crate and reach the far switch. Move left twice from the switch so World 2 wraps through its gate as you return to your star.", ["portal", "gravity", "switch", "mirror", "dual", "orientation", "seam"],
    board(["Sa#####", "#######", "bq...##", "...####", "..oG.p#"], {
      links: { a: "b" }, gravity: "down", crates: "o", drops: { q: "up" }, plates: { p: pressure(1) }
    }),
    board(["#####S", "######", "DG####"], { mirrorX: true, phases: twistable, gate: -1, goalRule: reversed })]
];

export const EXPANSION_CHAPTERS = [
  { id: 7, name: "Portal Architect", concept: "Directed networks and atomic relays", accent: "#67e6dc", circuit: [0, 6, -4, 8, -3, 0], motif: [392, 587.33, 659.25, 880] },
  { id: 8, name: "Gravity Garden", concept: "Directional gravity and resting states", accent: "#ffd187", circuit: [4, -5, -8, 4, 9, 0], motif: [293.66, 440, 554.37, 739.99] },
  { id: 9, name: "Mirrorverse", concept: "Synchronized worlds and mirrored decisions", accent: "#ff9ca9", circuit: [-5, 6, -5, -5, 6, -5], motif: [329.63, 493.88, 392, 783.99] },
  { id: 10, name: "The Paradox Core", concept: "A coupled network of all five mechanics", accent: "#c6a1ff", circuit: [7, 1, -8, 8, -2, -7], motif: [261.63, 392, 523.25, 783.99] }
];
const groups = [portalArchitect, gravityGarden, mirrorverse, paradoxCore];
export const EXPANSION_LEVELS = groups.flatMap((entries, group) => entries.map(
  ([slug, name, par, instruction, hint, required, ...boards], index) => ({
    id: `exp-${slug}`, name, par, instruction, objective: instruction, hint, required, boards,
    chapter: EXPANSION_CHAPTERS[group].id, difficulty: stages[index], boss: index === 5
  })
));
