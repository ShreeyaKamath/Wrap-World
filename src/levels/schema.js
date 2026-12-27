import { compileGluing, DIRECTIONS, edgeLength } from "../engine/index.js";

function check(condition, message) {
  if (!condition) throw new Error(message);
}

function checkedTopology(word, width, height) {
  const topology = compileGluing(word);
  if (topology.surface === "Klein bottle") {
    const twisted = topology.seams.findIndex(seam => seam?.flip);
    check((twisted + 2) % 4 === topology.seams[twisted].to, "Klein movement requires opposite side pairs");
  }
  topology.seams.forEach((seam, side) => {
    check(!seam || edgeLength(side, width, height) === edgeLength(seam.to, width, height), "Paired sides have unequal lengths");
  });
  return topology;
}

function parseEdits(edits, topology, budget, width, height) {
  const reachable = new Map([[topology.word, 0]]);
  const ids = new Set();
  const result = edits.map(edit => {
    check(typeof edit.id === "string" && edit.id && !ids.has(edit.id), "Stitch edits need unique IDs");
    ids.add(edit.id);
    const from = checkedTopology(edit.from, width, height);
    const to = checkedTopology(edit.to, width, height);
    const [first, second] = edit.sides ?? [];
    check(edit.sides?.length === 2 && [first, second].every(side => Number.isInteger(side) && side >= 0 && side < 4) &&
      first !== second, "Stitch edits need two different side indices");
    check(from.tokens.every((token, side) => side === first || side === second || token === to.tokens[side]), "Stitch changes an undeclared side");
    check(to.seams[first]?.to === second, "Stitch must join the declared sides");
    const oldPair = from.seams[first];
    if (oldPair) {
      check(oldPair.to === second && oldPair.label === to.seams[first].label &&
        Number(from.tokens[first] !== to.tokens[first]) + Number(from.tokens[second] !== to.tokens[second]) === 1,
      "Reversing a pair must change exactly one sign");
    } else {
      check(!from.seams[second], "New stitching requires two open sides");
    }
    return { id: edit.id, from: from.word, topology: to };
  });
  for (let used = 0; used < budget; used++) {
    for (const edit of result) {
      if (reachable.get(edit.from) === used && !reachable.has(edit.topology.word)) reachable.set(edit.topology.word, used + 1);
    }
  }
  check(result.every(edit => reachable.has(edit.from) && reachable.get(edit.from) < budget), "Stitch edit cannot be reached within the budget");
  return result;
}

export function validateLevel(level) {
  check(typeof level.id === "string" && /^[a-z]+-\d+$/.test(level.id), "Expected a stable level ID");
  check(Number.isInteger(level.chapter) && level.chapter >= 1 && level.chapter <= 7, "Expected a chapter from 1 to 7");
  check(level.domain === "square", "M2 gameplay supports the four-sided square domain");
  check(["teach", "twist", "master"].includes(level.role), "Expected a teaching role");
  check(typeof level.lesson === "string" && level.lesson.trim(), "Expected a lesson");
  check(Number.isSafeInteger(level.par) && level.par >= 1, "Expected a positive par target");
  check(["movement", "wrap", "loop", "beam", "stitch", "flip", "echo"].includes(level.idea), "Unknown lesson event");
  const { tiles } = level;
  check(Array.isArray(tiles) && tiles.length > 0 && typeof tiles[0] === "string" && tiles[0].length > 0, "Missing tile grid");
  const width = tiles[0].length;
  const height = tiles.length;
  check(tiles.every(row => typeof row === "string" && row.length === width && /^[SG.#]+$/.test(row)), "Tile grid is ragged or contains unknown tiles");
  const walls = new Set();
  const starts = [];
  const goals = [];
  tiles.forEach((row, y) => [...row].forEach((tile, x) => {
    if (tile === "#") walls.add(`${x},${y}`);
    if (tile === "S") starts.push({ x, y });
    if (tile === "G") goals.push({ x, y });
  }));
  check(starts.length === 1 && goals.length === 1, "Expected exactly one start and one goal");
  const topology = checkedTopology(level.word, width, height);
  const stitches = level.stitches ?? 0;
  check(Number.isInteger(stitches) && stitches >= 0 && stitches <= 2, "Expected zero to two stitches");
  const edits = parseEdits(level.edits ?? [], topology, stitches, width, height);
  check(Boolean(stitches) === Boolean(edits.length), "Stitch budget and edit list must be supplied together");
  const onBoard = point => Number.isInteger(point?.x) && Number.isInteger(point?.y) && point.x >= 0 && point.x < width &&
    point.y >= 0 && point.y < height && !walls.has(`${point.x},${point.y}`);
  const itemIds = new Set();
  const items = new Map();
  for (const item of level.items ?? []) {
    const key = `${item.x},${item.y}`;
    check(onBoard(item) && typeof item.id === "string" && item.id && !itemIds.has(item.id) && !items.has(key), "Invalid or duplicate item");
    items.set(key, item.id);
    itemIds.add(item.id);
  }
  function rule(input = {}, door = false) {
    check(Object.keys(input).every(key => ["orientation", "items", "echo", "surface", "loop", "winding", "laps"].includes(key)), "Unknown rule property");
    check(input.orientation === undefined || [1, -1].includes(input.orientation), "Invalid required orientation");
    check(input.items === undefined || (Array.isArray(input.items) && input.items.every(id => itemIds.has(id))), "Rule refers to an unknown item");
    check(input.echo === undefined || (level.echo && onBoard(input.echo)), "Echo rule needs an enabled echo and a reachable tile");
    check(input.surface === undefined || [topology, ...edits.map(edit => edit.topology)].some(candidate => candidate.surface === input.surface),
      "Rule names a surface absent from the level");
    check(input.loop === undefined || (!door && ["flipped", "nonContractible", "contractible"].includes(input.loop)), "Invalid loop goal");
    check(input.winding === undefined || (!door && input.loop && Array.isArray(input.winding) && input.winding.length === 2 &&
      input.winding.every(value => value === null || (Number.isInteger(value) && value >= 0))), "Invalid winding requirement");
    check(input.laps === undefined || (!door && input.loop && Array.isArray(input.laps) && input.laps.length === 2 &&
      [0, 1].includes(input.laps[0]) && Number.isInteger(input.laps[1]) && input.laps[1] > 0), "Invalid lap requirement");
    return input;
  }
  const doors = new Map();
  for (const door of level.doors ?? []) {
    const key = `${door.x},${door.y}`;
    check(onBoard(door) && !doors.has(key), "Invalid or duplicate door");
    doors.set(key, rule(door.rule, true));
  }
  if (level.beam) {
    check(DIRECTIONS.includes(level.beam.direction) && onBoard(level.beam.receiver), "Invalid light-beam receiver or heading");
  }
  return { ...level, width, height, walls, start: starts[0], goal: goals[0], topology, stitches, edits, items, doors, goalRule: rule(level.goalRule) };
}
