export const WORDS = {
  cylinder: ". a . a^-1", torus: "a b a^-1 b^-1", mobius: ". a . a",
  klein: "a b a^-1 b", projective: "a b a b"
};

const point = (x, y) => ({ x, y });
const beam = (direction, x, y) => ({ idea: "beam", beam: { direction, receiver: point(x, y) } });
const loop = (name, winding) => ({ idea: "loop", goalRule: { loop: name, ...(winding ? { winding } : {}) } });
const glove = (x, y, orientation = -1) => ({ idea: "flip", doors: [{ x, y, rule: { orientation } }] });
const echo = (x, y, plateX, plateY) => ({
  idea: "echo", echo: true, doors: [{ x, y, rule: { echo: point(plateX, plateY) } }]
});

function chapter(prefix, number, surface, rows) {
  return rows.map(([name, tiles, par, lesson, rules], index) => ({
    id: `${prefix}-${String(index + 1).padStart(2, "0")}`, chapter: number, domain: "square", name,
    word: WORDS[surface], idea: "wrap", role: ["teach", "twist", "master"][index % 3],
    tiles, par, lesson, ...rules
  }));
}

export const TORUS_LEVELS = chapter("tor", 3, "torus", [
  ["The Second Seam", ["S#.", "###", "G#."], 1, "A torus joins the top and bottom as well as the left and right.",
    { cue: "Step off the top edge to cross the torus.", cueDirection: "north" }],
  ["Two Departures", ["S##", "###", ".#G"], 2, "A torus can wrap in either coordinate direction."],
  ["Corner Shortcut", ["S###", "####", "###G", ".##."], 3, "The better seam depends on your destination."],
  ["Return Thread", ["S..", "G##", "###"], 4, "A return to the same tile can carry a nonzero winding.", loop("nonContractible")],
  ["Latitude Lap", ["S...", "G###", "####"], 5, "A horizontal lap cannot be shrunk to a point.", loop("nonContractible", [0, 1])],
  ["Longitude Lap", ["SG#", ".##", ".##", ".##"], 5, "Vertical winding is independent of horizontal winding.", loop("nonContractible", [1, 0])],
  ["The Earlier Step", ["S#..G"], 3, "Your echo follows the tiles you left three steps ago.", echo(4, 0, 0, 0)],
  ["Plate Between Steps", ["S###.", "###..", "###G.", "#####"], 4, "A past position can hold a plate while you move.", echo(3, 2, 4, 0)],
  ["Wait Without Standing", ["S####.", "####..", "####..", "###G..", "######"], 6, "The plate releases when the echo moves on.", echo(3, 3, 5, 2)],
  ["Beam Around the Ring", ["S#...", "####.", ".##G."], 3, "The beam returns in the same row on an ordinary seam.", beam("east", 0, 2)],
  ["Light on the Fold", ["S##.", "###.", ".#G.", "##.."], 4, "A straight beam can cross a seam without changing direction.", beam("east", 0, 2)],
  ["Across Two Copies", ["S###.", "####.", "###..", ".##G.", "#####"], 5, "Unrolling the torus shows where a seam-crossing beam will go.", beam("east", 0, 3)]
]);

export const TWIST_LEVELS = chapter("twist", 4, "mobius", [
  ["Meet the Mirror", ["S...", "###G"], 1, "A twisted seam reverses your handedness.", { idea: "flip" }],
  ["Glove Check", ["S###", "##G."], 2, "A mirrored glove opens a door marked for that hand.", glove(2, 1)],
  ["Mirrored Row", ["S###.", "#####", "###G."], 2, "A half twist reverses the order of landing tiles.", glove(3, 2)],
  ["The Way Back", ["S####", ".####", "G...."], 4, "Crossing back through a twisted seam restores your handedness.",
    { idea: "flip", goalRule: { orientation: 1 }, doors: [{ x: 0, y: 1, rule: { items: ["thread"] } }], items: [{ x: 4, y: 2, id: "thread" }],
      }],
  ["Door on the Far Side", ["S####", "#####", "##G.."], 3, "A handedness lock checks which way your glove faces.", glove(2, 2)],
  ["From the Other Edge", ["####S", "#####", "...G#"], 4, "Either direction through the same twisted seam flips the glove.", glove(3, 2)],
  ["Twice Around", ["S####", ".###.", ".G##."], 5, "Two reversals restore your original handedness.",
    { idea: "flip", goalRule: { orientation: 1, items: ["thread"] }, items: [{ x: 4, y: 1, id: "thread" }] }],
  ["Reversed Light", ["S#####.", "#######", ".##G..."], 4, "The beam arrives in the mirrored row after a twisted crossing.", beam("east", 0, 0)],
  ["Echo in the Mirror", ["S###", "###.", "#G.."], 3, "A plate reads occupancy even when its traveller is mirrored.", echo(1, 2, 0, 0)],
  ["The One-Sided Lap", ["####", "S...", "G###"], 5, "A lap can return you to the same tile with a flipped glove.", loop("flipped")],
  ["Two Laps", ["####", "S...", "G###"], 9, "Two laps restore the glove while still winding around the strip.", loop("nonContractible", [2, 0])],
  ["Glove Restored", ["#####", "S....", "G####"], 11, "Handedness and winding measure different facts about a path.", { ...loop("nonContractible", [2, 0]), goalRule: { loop: "nonContractible", winding: [2, 0], orientation: 1 } }]
]);

export const BOTTLE_LEVELS = chapter("bottle", 5, "klein", [
  ["Joined Differently", ["S###", "##G."], 2, "A Klein bottle joins both pairs of edges and twists one.", { idea: "flip" }],
  ["The Reversing Thread", ["S###", "####", "##G."], 2, "One of the Klein bottle's two seam pairs flips the traveller.", glove(2, 2)],
  ["Order of Travel", ["S###", "##G.", "###."], 3, "A route on a closed surface can use an ordinary seam and a reversing seam.", glove(2, 1)],
  ["Light Through a Twist", ["S###.", "#####", ".#G.."], 3, "A beam carries its heading through a seam.", beam("east", 0, 0)],
  ["A Reversing Lap", ["####", "S...", "G###"], 5, "A closed path with flipped handedness cannot shrink to a point.", loop("flipped")],
  ["Two Klein Laps", ["####", "S...", "G###"], 9, "Two reversing laps on a Klein bottle keep a nonzero winding.", loop("nonContractible", [0, 2])],
  ["Bottle Echo", ["S#####", "##G...", "#####."], 5, "An echo can occupy a tile on either side of a twisted seam.", echo(2, 1, 5, 1)],
  ["Two Twisted Pairs", ["S####", "#####", "##G.."], 3, "The projective plane pairs both axes with a twist.", { word: WORDS.projective, idea: "flip" }],
  ["Twist the Beam", ["S###.", "#####", ".#G.."], 3, "A beam on the projective plane lands at the reversed edge coordinate.", { word: WORDS.projective, ...beam("east", 0, 0) }],
  ["Parity Lap", ["####", "S...", "G###"], 5, "A single projective-plane lap reverses handedness.", { word: WORDS.projective, ...loop("flipped") }],
  ["Two Projective Laps", ["####", "S...", "G###"], 9, "Two laps around the projective generator cancel in its winding parity.",
    { word: WORDS.projective, ...loop("contractible"), goalRule: { loop: "contractible", laps: [0, 2] } }],
  ["Closing the Proof", ["S######.", "#######.", "...G...."], 5, "A projective seam can return a straight beam to the opposite side of the chart.",
    { word: WORDS.projective, ...beam("east", 0, 0) }]
]);

const join = { id: "Join top and bottom", from: WORDS.cylinder, to: "b a b^-1 a^-1", sides: [0, 2] };
const twist = { id: "Twist the side seam", from: WORDS.torus, to: WORDS.klein, sides: [1, 3] };
const second = { id: "Twist the top seam", from: WORDS.klein, to: WORDS.projective, sides: [0, 2] };
const flipJoined = { id: "Twist the side seam", from: join.to, to: "b a b^-1 a", sides: [1, 3] };
const stitch = (edits, surface, more = {}) => ({ idea: "stitch", stitches: edits.length, edits, ...more,
  goalRule: { ...more.goalRule, surface } });
export const STITCH_LEVELS = chapter("stitch", 6, "cylinder", [
  ["Sew the Ends", ["S..", "...", "G.."], 2, "Sewing the open sides of a cylinder can make a closed surface.", stitch([join], "torus")],
  ["Close the Tube", ["S...", "....", ".G.."], 3, "An ordinary second join makes a torus.", stitch([join], "torus")],
  ["Reverse the Thread", ["S...", "....", "...G"], 2, "Reversing a seam changes its effect on handedness.", stitch([twist], "Klein bottle", { word: WORDS.torus })],
  ["A Bottle from a Torus", ["S....", ".....", "...G."], 3, "One twisted pair and one ordinary pair make a Klein bottle.", stitch([twist], "Klein bottle", { word: WORDS.torus })],
  ["Pull the Stitch Back", ["S..", ".#.", "..G"], 3, "Undo can restore the previous quotient and return the stitch.", stitch([join], "torus")],
  ["One Stitch Left", ["S....", "....G", "....."], 3, "You can walk before or after spending a stitch.", stitch([join], "torus")],
  ["Sew Around the Wall", ["S#..", "....", ".#G."], 4, "Changing a seam changes which tiles become neighbors.", stitch([join], "torus")],
  ["Redirect the Ray", ["S...", "....", ".G.."], 3, "A ray follows the new identifications after a stitch.",
    stitch([join], "torus", { beam: { direction: "south", receiver: point(1, 0) } })],
  ["Past Self on the Plate", ["S..", "...", "..G"], 5, "A new connection gives your echo a route across the map.",
    stitch([join, flipJoined], "Klein bottle", { echo: true, goalRule: { echo: point(0, 0) } })],
  ["Read Two Edits", ["S...", "....", "...G"], 3, "Closing and twisting a pair are different edits.", stitch([join, flipJoined], "Klein bottle")],
  ["One Closure, One Twist", ["S....", ".....", "...G."], 4, "Two edits can turn a cylinder into a Klein bottle.", stitch([join, flipJoined], "Klein bottle")],
  ["Change the Quotient", ["S...", "....", "..G."], 4, "Twisting both pairs of a closed chart changes the quotient again.",
    stitch([twist, second], "projective plane", { word: WORDS.torus })]
]);

const probes = (width = 4, height = 3, far = false) => ({ budget: 2, probes: [
  { direction: far ? "east" : "west", at: point(far ? width - 1 : 0, 0) },
  { direction: far ? "south" : "north", at: point(0, far ? height - 1 : 0) }
] });
export const EXAM_LEVELS = chapter("exam", 7, "cylinder", [
  ["One Joined Pair", ["S...", "....", "...G"], 3, "A cylinder has one joined pair of edges and one open pair.", { mystery: probes() }],
  ["Two Unchanged Landings", ["S...", "....", "..G."], 3, "A torus has two ordinary joins.", { word: WORDS.torus, mystery: probes(), idea: "movement" }],
  ["One Reversal", ["S...", "....", "..G."], 2, "A Möbius strip has one twisted join and an open boundary.", { word: WORDS.mobius, mystery: probes() }],
  ["Mixed Evidence", ["S...", "....", "..G."], 2, "A Klein bottle has one ordinary join and one twisted join.", { word: WORDS.klein, mystery: probes(4, 3, true) }],
  ["Two Reversals", ["S...", "....", "..G."], 2, "Two twisted joins distinguish the projective plane in this atlas.", { word: WORDS.projective, mystery: probes(4, 3, true) }],
  ["The Distinguishing Clue", ["S....", ".##..", "G....", "....."], 2,
    "A useful probe separates surfaces that agree on other crossings.", { word: WORDS.klein, mystery: probes(5, 4, true), idea: "movement" }]
]);
