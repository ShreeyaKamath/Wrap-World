import { adaptLegacySave } from "./fold-atlas.js";
import { openSave } from "../save.js";
import { emptyProgress, settingsFrom } from "./atlas-tools.js";

export function openAtlasProgress(storage) {
  const source = openSave(storage);
  const migrated = adaptLegacySave(source.save);
  const future = migrated.foldAtlas.version > 2 || migrated.saveVersion > 1;
  const initial = future ? { version: 2, stars: {}, stitchBest: {}, daily: { streak: 0 } } : migrated.foldAtlas;
  const progress = {
    ...initial,
    best: initial.best ?? {}, seen: initial.seen ?? {}, timeMs: initial.timeMs ?? 0,
    preferences: settingsFrom(initial.preferences),
    onboarding: Number.isInteger(initial.onboarding) && initial.onboarding >= 0 && initial.onboarding <= 3 ? initial.onboarding : 0
  };
  function persist() {
    if (future) return false;
    source.save.foldAtlas = progress;
    return source.persist();
  }
  function complete(id, stars, result) {
    progress.stars[id] = Math.max(progress.stars[id] ?? 0, stars);
    if (result) {
      const previous = progress.best[id];
      if (!previous || result.moves < previous.moves || (result.moves === previous.moves && stars > previous.stars)) {
        progress.best[id] = { moves: result.moves, stars };
      }
      if (result.stitches !== undefined) {
        const prior = progress.stitchBest[id];
        if (!prior || result.moves < prior.moves || (result.moves === prior.moves && result.stitches < prior.stitches)) {
          progress.stitchBest[id] = result;
        }
      }
    }
    return persist();
  }
  persist();
  function replace(next) {
    const previous = { ...progress };
    for (const key of Object.keys(progress)) delete progress[key];
    Object.assign(progress, next);
    if (persist()) return true;
    for (const key of Object.keys(progress)) delete progress[key];
    Object.assign(progress, previous);
    return false;
  }
  return { progress, persist, complete, replace, subscribe: source.subscribe, recover: source.recover,
    reset: () => replace(emptyProgress(progress.preferences)), completeDaily(day) {
    if (day > (progress.daily.lastDay ?? -1)) {
      const streak = (progress.daily.streak ?? 0) + 1;
      const { bestStreak } = progress.daily;
      progress.daily = { lastDay: day, streak,
        ...(bestStreak !== undefined ? { bestStreak: Math.max(bestStreak, streak) } : {}) };
    }
    return persist();
  } };
}
