import { checkPuzzleShape, PUZZLE_VERSION } from "./creator-schema.js";

export const LIBRARY_KEY = "wrapworld.creator.v1";
const MAX_RECORDS = 100;
const kinds = ["draft", "imported"];

function checkRecord(entry) {
  if (!entry || entry.version !== PUZZLE_VERSION || typeof entry.id !== "string" || !/^[a-z0-9-]{6,64}$/i.test(entry.id) ||
      !kinds.includes(entry.kind) || !Number.isSafeInteger(entry.updated) ||
      typeof entry.favorite !== "boolean" || typeof entry.completed !== "boolean") throw Error("Invalid puzzle record.");
  checkPuzzleShape(entry.puzzle);
}

export function openLibrary(getStorage) {
  let storage, raw, records = [], warning = "";
  try {
    storage = getStorage();
    raw = storage.getItem(LIBRARY_KEY);
    if (raw) {
      if (raw.length > 2_000_000) throw Error("Library file is too large.");
      const saved = JSON.parse(raw);
      if (saved.version !== PUZZLE_VERSION || !Array.isArray(saved.records) || saved.records.length > MAX_RECORDS) throw Error("Unsupported library format.");
      const ids = new Set();
      for (const entry of saved.records) {
        checkRecord(entry);
        if (ids.has(entry.id)) throw Error("Duplicate puzzle ID.");
        ids.add(entry.id);
      }
      records = saved.records;
    }
  } catch (error) {
    warning = `${error.message} The original library was kept.`;
    storage = undefined;
  }
  function commit(next) {
    if (!storage) throw Error(warning || "Local storage is unavailable.");
    if (next.length > MAX_RECORDS) throw Error("The library holds up to 100 puzzles.");
    let stored;
    try { stored = storage.getItem(LIBRARY_KEY); }
    catch { throw Error("Local storage is unavailable."); }
    if (stored !== raw) throw Error("The library changed in another tab. Reload before saving.");
    const payload = JSON.stringify({ version: PUZZLE_VERSION, records: next });
    try { storage.setItem(LIBRARY_KEY, payload); }
    catch { throw Error("The library could not be saved. Check local storage space."); }
    raw = payload;
    records = next;
  }
  return {
    get warning() { return warning; },
    list() { return structuredClone(records); },
    save(puzzle, { id, kind, completed } = {}) {
      checkPuzzleShape(puzzle);
      const old = records.find(entry => entry.id === id);
      const entry = { version: PUZZLE_VERSION, id: old?.id ?? crypto.randomUUID(),
        kind: kind ?? old?.kind ?? "draft", updated: Date.now(), favorite: old?.favorite ?? false,
        completed: completed ?? old?.completed ?? false, puzzle: structuredClone(puzzle) };
      checkRecord(entry);
      commit([entry, ...records.filter(item => item.id !== entry.id)]);
      return structuredClone(entry);
    },
    favorite(id) {
      commit(records.map(item => item.id === id ? { ...item, favorite: !item.favorite } : item));
    },
    remove(id) { commit(records.filter(item => item.id !== id)); }
  };
}
