const study = (id, name, t, map, objective, rules) => ({
  id: `study-${id}`, name, chapter: 1, t, map, objective, hint: objective, why: objective, ...rules
});

export const FIELD_STUDIES = [
  study("pin-x", "Pin the cylinder", { x: 1, y: 0 }, ["S.G"],
    "Pin the left and right edges while reaching the beacon.", { foldCharges: 1, goalRule: { pin: "x" } }),
  study("pin-y", "Pin the vertical seam", { x: 1, y: 1 }, ["S#", ".G"],
    "The beacon accepts a top and bottom pin.", { foldCharges: 2, goalRule: { pin: "y" } }),
  study("pin-flip", "Pin and reverse", { x: 2, y: 1 }, ["S..", "...", "..G"],
    "Keep the vertical seam pinned and cross the twist.", { foldCharges: 3, goalRule: { pin: "y", orientation: -1 } }),
  study("echo-one", "Leave a helper", { x: 1, y: 0 }, ["S..G"],
    "Wrap from the starting plate to leave an echo on it.", { echoPlates: [[0, 0]], goalRule: { echo: [0, 0] } }),
  study("echo-two", "Walk while the echo waits", { x: 1, y: 0 }, ["S...", "#..G"],
    "Wrap from the starting plate, then walk down to the beacon.", { echoPlates: [[0, 0]], goalRule: { echo: [0, 0] } }),
  study("echo-mirror", "An echo through the mirror", { x: 2, y: 0 }, ["S..", "..G"],
    "Leave an echo on the start and arrive mirrored.", { echoPlates: [[0, 0]], goalRule: { echo: [0, 0], orientation: -1 } }),
  study("loop-x", "Around the cylinder", { x: 1, y: 0 }, ["S.G."],
    "Travel once around the cylinder, return to the start, then reach the beacon.", { loopStudy: true, goalRule: { loop: true } }),
  study("loop-y", "Around the other way", { x: 0, y: 1 }, ["S", ".", "G", "."],
    "Return to the start after winding around the vertical seam.", { loopStudy: true, goalRule: { loop: true } }),
  study("loop-torus", "A second winding direction", { x: 1, y: 1 }, ["S...", "..G.", "...."],
    "Close a loop through the start and also wind vertically.", { loopStudy: true, goalRule: { loop: true, wind: { y: 1 } } }),
  study("identify-cylinder", "One joined pair", { x: 1, y: 0 }, ["S..G", "...."],
    "Probe a joined edge and an open edge, then name the surface.", { hidden: true, detective: true, probeLimit: 4, answer: "cylinder", goalRule: { detective: true } }),
  study("identify-torus", "Two joined pairs", { x: 1, y: 1 }, ["S..G", "....", "...."],
    "Probe both axes and notice that neither crossing reverses handedness.", { hidden: true, detective: true, probeLimit: 5, answer: "torus", goalRule: { detective: true } }),
  study("identify-mobius", "A one-sided strip", { x: 2, y: 0 }, ["S...", "...G"],
    "Look for a crossing that reverses handedness and a boundary that stays open.", { hidden: true, detective: true, probeLimit: 5, answer: "Möbius strip", goalRule: { detective: true } }),
];
