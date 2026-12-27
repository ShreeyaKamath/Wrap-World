import { adaptLegacySave } from "./fold-atlas.js";
import { openSave } from "../save.js";

const defaults = { muted: true, calm: false, largeText: false, leftHanded: false, quality: "auto", foldMode: "full" };

export function openAtlasProgress(storage) {
  const source = openSave(storage);
  const migrated = adaptLegacySave(source.save);
  const future = migrated.foldAtlas.version > 1 || migrated.saveVersion > 1;
  const initial = future ? { version: 1, stars: {} } : migrated.foldAtlas;
  const progress = {
    ...initial,
    preferences: { ...defaults, ...initial.preferences },
    onboarding: Number.isInteger(initial.onboarding) && initial.onboarding >= 0 && initial.onboarding <= 3 ? initial.onboarding : 0
  };
  function persist() {
    if (future) return false;
    source.save.foldAtlas = progress;
    return source.persist();
  }
  function complete(id, stars) {
    progress.stars[id] = Math.max(progress.stars[id] ?? 0, stars);
    return persist();
  }
  persist();
  return { progress, persist, complete };
}
