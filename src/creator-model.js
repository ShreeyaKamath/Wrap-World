export const CREATOR_MIN = 3;
export const CREATOR_MAX = 10;
export const TILE_NAMES = { ".": "Floor", "#": "Wall", S: "Player start", G: "Goal",
  P: "Portal", T: "Seam switch", D: "Gate", C: "Crate", V: "Gravity control" };

export function newBoard(mirror = false) {
  return { rows: [".....", "S...G", ".....", "....."], seams: [0, 0], alternate: null,
    gravity: "", mirror, facing: "right", frame: 1, goalFrame: 0, predict: false, objects: {} };
}
export const newPuzzle = () => ({ title: "Untitled world", creator: "", description: "", difficulty: "Explorer", par: null, boards: [newBoard()] });
export const tileKey = (x, y) => `${x},${y}`;
const replaceAt = (row, x, value) => row.slice(0, x) + value + row.slice(x + 1);

export function paintTile(board, x, y, value) {
  if (!Object.hasOwn(TILE_NAMES, value) || !Number.isInteger(x) || board.rows[y]?.[x] === undefined || board.rows[y][x] === value) return false;
  if (value === "S" || value === "G") board.rows = board.rows.map(row => row.replaceAll(value, "."));
  board.rows[y] = replaceAt(board.rows[y], x, value);
  const key = tileKey(x, y);
  delete board.objects[key];
  if (value === "P") {
    const ids = new Set(Object.values(board.objects).map(object => object.id));
    let n = 1;
    while (ids.has(`P${n}`)) n++;
    board.objects[key] = { id: `P${n}`, to: "", terminal: true, flip: false, enabled: true };
  }
  if (value === "T") board.objects[key] = { type: "toggle", target: -1, phase: 1 };
  if (value === "D") board.objects[key] = { frame: -1, facing: "" };
  if (value === "V") board.objects[key] = { direction: "up" };
  return true;
}

export function resizeBoard(board, width, height) {
  if (![width, height].every(value => Number.isInteger(value) && value >= CREATOR_MIN && value <= CREATOR_MAX)) return false;
  if (width === board.rows[0].length && height === board.rows.length) return false;
  board.rows = Array.from({ length: height }, (_, y) => (board.rows[y] || "").slice(0, width).padEnd(width, "."));
  for (const key of Object.keys(board.objects)) {
    const [x, y] = key.split(",").map(Number);
    if (x >= width || y >= height) delete board.objects[key];
  }
  return true;
}

export function createEditor(initial = newPuzzle()) {
  let current = structuredClone(initial), before;
  let undo = [], redo = [];
  return {
    get puzzle() { return current; },
    get canUndo() { return undo.length > 0; },
    get canRedo() { return redo.length > 0; },
    begin() { before ??= structuredClone(current); },
    commit() {
      if (!before) return false;
      const changed = JSON.stringify(before) !== JSON.stringify(current);
      if (changed) {
        undo.push(before);
        if (undo.length > 60) undo.shift();
        redo = [];
      }
      before = undefined;
      return changed;
    },
    edit(operation) { this.begin(); operation(current); return this.commit(); },
    undo() {
      this.commit();
      if (!undo.length) return false;
      redo.push(current); current = undo.pop(); return true;
    },
    redo() {
      this.commit();
      if (!redo.length) return false;
      undo.push(current); current = redo.pop(); return true;
    },
    load(puzzle) { current = structuredClone(puzzle); before = undefined; undo = []; redo = []; }
  };
}
