export const SAVE_KEY = "wrapworld.v2";
export const SAVE_BACKUP_KEY = "wrapworld.v2.pre-migration";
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
  let storage, raw, source, backup = false;
  try {
    storage = getStorage();
    raw = storage.getItem(SAVE_KEY);
    if (raw !== null) {
      backup = true;
      source = JSON.parse(raw);
      backup = !isRecord(source) || source.saveVersion !== SAVE_VERSION;
    }
  } catch {
    if (raw === undefined) storage = undefined;
  }
  const save = migrateSave(source);
  const persist = () => {
    if (!storage || save.saveVersion > SAVE_VERSION) return false;
    try {
      if (storage.getItem(SAVE_KEY) !== raw) return false;
      const serialized = JSON.stringify(save);
      if (backup) {
        if (storage.getItem(SAVE_BACKUP_KEY) === null) storage.setItem(SAVE_BACKUP_KEY, raw);
        backup = false;
      }
      storage.setItem(SAVE_KEY, serialized);
      raw = serialized;
      return true;
    } catch {
      return false;
    }
  };
  return { save, persist };
}
