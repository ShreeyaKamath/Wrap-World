export const audioDefaults = Object.freeze({ master: 72, effects: 70, ambient: 22, music: 26, mochi: 35, ambience: false, playMusic: false, gentle: false });

export function normalizeAudio(saved) {
  const result = { ...audioDefaults };
  for (const key of ["master", "effects", "ambient", "music", "mochi"]) {
    if (Number.isFinite(saved?.[key])) result[key] = Math.max(0, Math.min(100, Math.round(saved[key])));
  }
  for (const key of ["ambience", "playMusic", "gentle"]) result[key] = saved?.[key] === true;
  return result;
}
