export const guidePages = [
  { id: "plane", title: "Plane", word: ". . . .", chi: 1, orientable: true, joins: [],
    why: "The chart is a flat disk with an open boundary. No edge takes you back into the map." },
  { id: "cylinder", title: "Cylinder", word: ". a . a^-1", chi: 0, orientable: true, joins: [[1, 3, false]],
    why: "Join left to right without a twist. The top and bottom edges stay open, like the ends of a tube." },
  { id: "torus", title: "Torus", word: "a b a^-1 b^-1", chi: 0, orientable: true, joins: [[0, 2, false], [1, 3, false]],
    why: "Both edge pairs are sewn without twists. You can make two independent laps and return with the same glove." },
  { id: "Möbius strip", title: "Möbius strip", word: ". a . a", chi: 0, orientable: false, joins: [[1, 3, true]],
    why: "Join one pair with a half twist. One lap along the middle brings you back with the opposite glove." },
  { id: "Klein bottle", title: "Klein bottle", word: "a b a^-1 b", chi: 0, orientable: false, joins: [[0, 2, false], [1, 3, true]],
    why: "Both pairs are joined, and one is twisted. A drawing in 3D must pass through itself. That intersection is not a seam." },
  { id: "projective plane", title: "Projective plane", word: "a b a b", chi: 1, orientable: false, joins: [[0, 2, true], [1, 3, true]],
    presentation: "Stitched diagram",
    why: "Both pairs reverse their edge coordinates on this chart. Two laps of the same kind cancel. This stitched diagram shows the joins without claiming a 3D embedding." },
  { id: "sphere", title: "Sphere", word: "a a^-1 (digon)", chi: 2, orientable: true, joins: [[1, 3, false]],
    why: "Join the two arcs of a two-sided chart, matching the poles at the tips. There is no boundary and no twist." }
];

export const glossary = {
  Seam: "An edge you cross to arrive at a matched edge.",
  "Gluing word": "A list of edge labels in order. Matching letters are sewn together, and their signs say how.",
  Handedness: "Which glove fits your traveller. Some seams swap left and right.",
  Loop: "A route that ends where it started. Some loops can shrink to a dot while staying on the surface.",
  Geodesic: "A route that keeps going as straight as it can on the surface.",
  "Euler characteristic": "Vertices minus edges plus faces, counting joined parts only once. The result helps identify a surface."
};

export function unlockedGuide(progress, campaign) {
  const unlocked = new Set(["plane", ...Object.keys(progress.seen ?? {}).filter(key => progress.seen[key])]);
  for (const board of campaign) if (progress.stars[board.id]) unlocked.add(board.topology.surface);
  return unlocked;
}

export function atlasProgress(campaign, progress, current) {
  const next = campaign.find(board => !progress.stars[board.id]);
  return campaign.map(board => ({
    id: board.id, stars: progress.stars[board.id] ?? 0, current: board.id === current,
    recommended: board.id === next?.id
  }));
}
