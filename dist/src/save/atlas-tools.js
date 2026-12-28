const record = value => value !== null && typeof value === "object" && !Array.isArray(value);
const natural = value => Number.isSafeInteger(value) && value >= 0;
const stars = value => Number.isInteger(value) && value >= 1 && value <= 3;
const level = key => /^(flat|cyl|tor|twist|bottle|stitch|exam)-\d\d$/.test(key);
const count = value => natural(value) && value <= 1_000_000_000;

export const atlasDefaults = {
  muted: true, calm: false, largeText: false, leftHanded: false, quality: "auto", foldMode: "full",
  master: 72, effects: 70, music: 26, ambience: false, musicOn: false, followMotion: true, palette: "atlas", hintStyle: "gradual"
};

const allowed = {
  quality: ["auto", "low", "high"], foldMode: ["full", "short", "off"],
  palette: ["atlas", "high-contrast"], hintStyle: ["gradual", "direct"]
};

function setting(key, value) {
  if (allowed[key]) return allowed[key].includes(value);
  if (typeof atlasDefaults[key] === "boolean") return typeof value === "boolean";
  return natural(value) && value <= 100;
}

export function settingsFrom(values = {}) {
  return Object.fromEntries(Object.entries(atlasDefaults).map(([key, fallback]) =>
    [key, setting(key, values?.[key]) ? values[key] : fallback]));
}

export function emptyProgress(preferences) {
  return { version: 2, stars: {}, stitchBest: {}, best: {}, seen: {}, timeMs: 0, onboarding: 0, guideNudged: false,
    daily: { streak: 0, bestStreak: 0 }, preferences: settingsFrom(preferences), legacyImported: true };
}

export function exportAtlas(progress) {
  return JSON.stringify({ format: "wrap-world-fold-atlas", progress }, null, 2);
}

export function importAtlas(text) {
  if (typeof text !== "string" || text.length > 512_000) throw Error("Choose a Fold Atlas JSON save under 512 KB.");
  let file;
  try { file = JSON.parse(text); } catch { throw Error("This file is not valid JSON."); }
  const data = file?.progress;
  if (file?.format !== "wrap-world-fold-atlas" || !record(data) || ![1, 2].includes(data.version)) {
    throw Error("This is not a supported Fold Atlas save.");
  }
  function map(value, validKey, validValue) {
    if (value === undefined) return {};
    if (!record(value) || !Object.entries(value).every(([key, item]) => validKey(key) && validValue(item))) {
      throw Error("The save contains invalid progress records.");
    }
    return Object.fromEntries(Object.entries(value));
  }
  const result = emptyProgress(data.preferences);
  if (data.preferences !== undefined && (!record(data.preferences) ||
    Object.keys(atlasDefaults).some(key => Object.hasOwn(data.preferences, key) && !setting(key, data.preferences[key])))) {
    throw Error("The save contains an invalid setting.");
  }
  if ((data.onboarding !== undefined && ![0, 1, 2, 3].includes(data.onboarding)) ||
      (data.timeMs !== undefined && !natural(data.timeMs))) throw Error("The save contains invalid play history.");
  const daily = data.daily ?? { streak: 0 };
  if (!record(daily) || !count(daily.streak) || (daily.lastDay !== undefined && !count(daily.lastDay)) ||
      (daily.bestStreak !== undefined && !count(daily.bestStreak))) throw Error("The save contains an invalid daily streak.");
  return { ...result,
    stars: map(data.stars, level, stars),
    stitchBest: map(data.stitchBest, level, value => record(value) && count(value.moves) && count(value.stitches)),
    best: map(data.best, level, value => record(value) && count(value.moves) && stars(value.stars)),
    seen: map(data.seen, key => ["plane", "cylinder", "torus", "Möbius strip", "Klein bottle", "projective plane", "sphere"].includes(key), value => value === true),
    onboarding: data.onboarding ?? 0, timeMs: data.timeMs ?? 0, guideNudged: data.guideNudged === true,
    ...(level(data.lastLevel) ? { lastLevel: data.lastLevel } : {}),
    daily: { streak: daily.streak, bestStreak: Math.max(daily.streak, daily.bestStreak ?? 0),
      ...(daily.lastDay !== undefined ? { lastDay: daily.lastDay } : {}) }
  };
}
