export const SAVE_KEY = "wrapworld.v2";
export const SAVE_BACKUP_KEY = "wrapworld.v2.pre-migration";
export const SAVE_STAGE_KEY = "wrapworld.v2.pending";
export const SAVE_VERSION = 1;

const isRecord = value => value !== null && typeof value === "object" && !Array.isArray(value);
const count = value => Number.isSafeInteger(value) && value >= 0 ? value : 0;

export function migrateSave(source) {
  const save = isRecord(source) ? { ...source } : {};
  for (const key of ["stars", "journal", "levelXp", "medals", "achievements"]) {
    save[key] = isRecord(save[key]) ? { ...save[key] } : {};
  }
  for (const [id, stars] of Object.entries(save.stars)) {
    if (!Number.isInteger(stars) || stars < 1 || stars > 3) delete save.stars[id];
  }
  for (const [id, xp] of Object.entries(save.levelXp)) save.levelXp[id] = count(xp);
  save.xp = count(save.xp);
  save.eulerWins = count(save.eulerWins);
  save.muted = save.muted !== false;
  save.tutorialSeen = save.tutorialSeen === true;
  if (!isRecord(save.audio)) delete save.audio;
  if (isRecord(save.magic)) {
    save.magic = { ...save.magic };
    for (const key of ["preferences", "discoveries"]) {
      if (!isRecord(save.magic[key])) delete save.magic[key];
    }
  } else delete save.magic;
  save.saveVersion = Number.isSafeInteger(save.saveVersion) && save.saveVersion > SAVE_VERSION ? save.saveVersion : SAVE_VERSION;
  return save;
}

export function openSave(getStorage) {
  let storage, raw, source, backup, status = "ready";
  const listeners = new Set();
  function notify(value) {
    if (status === value) return;
    status = value;
    for (const listener of listeners) listener(status);
  }
  function decode(text) {
    const parsed = JSON.parse(text);
    if (!isRecord(parsed)) throw Error("Invalid save record");
    if (parsed.stars !== undefined && !isRecord(parsed.stars)) throw Error("Invalid star records");
    if (parsed.foldAtlas !== undefined && !isRecord(parsed.foldAtlas)) throw Error("Invalid Fold Atlas progress");
    return parsed;
  }
  try {
    storage = getStorage();
    raw = storage.getItem(SAVE_KEY);
    if (raw !== null) source = decode(raw);
  } catch {
    if (raw === undefined) { storage = undefined; notify("session"); }
    else {
      try {
        backup = storage.getItem(SAVE_BACKUP_KEY);
        if (decode(backup).saveVersion > SAVE_VERSION) backup = null;
      } catch { backup = null; }
      notify(backup ? "recoverable" : "corrupt");
    }
  }
  const save = migrateSave(source);
  function swap(serialized, restoring = false) {
    if (!storage) { notify("session"); return false; }
    try {
      if (storage.getItem(SAVE_KEY) !== raw) { notify("conflict"); return false; }
      if (serialized !== raw) {
        storage.setItem(SAVE_STAGE_KEY, serialized);
        const staged = storage.getItem(SAVE_STAGE_KEY);
        if (staged !== serialized) throw Error("Save verification failed");
        decode(staged);
        if (storage.getItem(SAVE_KEY) !== raw) { notify("conflict"); return false; }
        if (!restoring) storage.setItem(SAVE_BACKUP_KEY, raw ?? staged);
        storage.setItem(SAVE_KEY, staged);
        raw = staged;
      }
      notify("ready");
      return true;
    } catch {
      if (!restoring) notify("session");
      return false;
    } finally {
      try {
        if (storage.getItem(SAVE_STAGE_KEY) === serialized) storage.removeItem?.(SAVE_STAGE_KEY);
      } catch { /* The primary remains authoritative. */ }
    }
  }
  const persist = () => {
    if (status === "recoverable" || status === "corrupt") return false;
    if (save.saveVersion > SAVE_VERSION) { notify("future"); return false; }
    return swap(JSON.stringify(save));
  };
  return { save, persist, get status() { return status; },
    subscribe(listener) { listeners.add(listener); listener(status); },
    recover: () => status === "recoverable" && swap(backup, true)
  };
}
