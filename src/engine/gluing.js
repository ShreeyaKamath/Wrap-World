const sideToken = /^([a-z])(?:\^(-1))?$/;

export function compileGluing(word, sideCount = 4) {
  if (typeof word !== "string") throw new Error("A gluing word must be text");
  const tokens = word.trim().split(/\s+/).map(token => token === "·" ? "." : token);
  if (tokens.length !== sideCount) throw new Error(`Expected ${sideCount} sides, got ${tokens.length}`);
  const labels = new Map();
  tokens.forEach((token, side) => {
    if (token === ".") return;
    const match = sideToken.exec(token);
    if (!match) throw new Error(`Invalid side token "${token}" on side ${side + 1}`);
    if (!labels.has(match[1])) labels.set(match[1], []);
    labels.get(match[1]).push({ side, inverse: Boolean(match[2]) });
  });

  const vertex = Array.from({ length: sideCount }, (_, index) => index);
  function root(index) {
    while (vertex[index] !== index) index = vertex[index];
    return index;
  }
  const join = (a, b) => { vertex[root(a)] = root(b); };
  const end = side => (side + 1) % sideCount;
  const seams = Array(sideCount).fill(null);
  for (const [label, entries] of labels) {
    if (entries.length !== 2) throw new Error(`Label "${label}" must occur exactly twice, got ${entries.length}`);
    const [a, b] = entries;
    const flip = a.inverse === b.inverse;
    join(a.side, flip ? b.side : end(b.side));
    join(end(a.side), flip ? end(b.side) : b.side);
    for (const [from, to] of [[a, b], [b, a]]) {
      seams[from.side] = { to: to.side, label, flip, reverseOffset: !flip, sign: from.inverse ? -1 : 1 };
    }
  }
  const vertices = new Set(vertex.map((_, index) => root(index))).size;
  const edges = sideCount - labels.size;
  const boundary = new Map();
  function addBoundaryEdge(from, to) {
    if (!boundary.has(from)) boundary.set(from, []);
    boundary.get(from).push(to);
  }
  seams.forEach((seam, side) => {
    if (seam) return;
    addBoundaryEdge(root(side), root(end(side)));
    addBoundaryEdge(root(end(side)), root(side));
  });
  const seen = new Set();
  let boundaryCount = 0;
  for (const [start, neighbors] of boundary) {
    if (neighbors.length !== 2) throw new Error("Boundary vertex does not have a manifold link");
    if (seen.has(start)) continue;
    boundaryCount++;
    const queue = [start];
    seen.add(start);
    for (const current of queue) {
      for (const next of boundary.get(current)) {
        if (!seen.has(next)) { seen.add(next); queue.push(next); }
      }
    }
  }
  const orientable = !seams.some(seam => seam?.flip);
  const chi = vertices - edges + 1;
  const surface = {
    "true,1,1": "plane", "true,0,2": "cylinder", "true,0,0": "torus",
    "false,0,1": "Möbius strip", "false,0,0": "Klein bottle",
    "false,1,0": "projective plane", "true,2,0": "sphere"
  }[[orientable, chi, boundaryCount].join(",")];
  if (!surface) throw new Error("The gluing word does not describe a supported surface");
  return { word: tokens.join(" "), tokens, seams, surface, chi, orientable, boundaryCount, vertices, edges };
}
