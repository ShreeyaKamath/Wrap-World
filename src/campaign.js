import { CHAPTERS, LEVELS } from "./levels.js";
import { EXPANSION_CHAPTERS, EXPANSION_LEVELS } from "./expansion.js";
import { rate } from "./engine.js";

export const CAMPAIGN_CHAPTERS = [...CHAPTERS, ...EXPANSION_CHAPTERS];
export const CAMPAIGN_LEVELS = [...LEVELS, ...EXPANSION_LEVELS];

export const LEGACY_LEVEL_IDS = Object.freeze([
  "flat-land", "cylinder-shortcut", "torus-signal", "predictive-seam",
  "mobius-mirror", "orientation-lock", "crystal-courier", "klein-cover",
  "winding-gate", "loop-word", "patrol-paradox", "geodesic-race",
  "mystery-cylinder", "mystery-twist", "mystery-bottle", "projective-experiment",
  "projective-vault", "enemy-geometry", "grand-unified", "beacon-pings",
  "phase-gate", "twisted-toggle", "shifted-seam", "anomaly-core"
]);

const indexById = new Map(LEVELS.map((level, index) => [level.id, index]));
export function levelIndex(id) { return indexById.get(id) ?? -1; }
export function legacyLevel(id) {
  return LEGACY_LEVEL_IDS.includes(id) ? LEVELS[levelIndex(id)] : undefined;
}

const patrolPars = new Map([["enemy-geometry", 8], ["anomaly-core", 11]]);
export function legacyPar(id, staticPar) {
  return patrolPars.get(id) ?? staticPar;
}

export function recordLegacyBest(save, id, stars, medals) {
  const previousXp = save.levelXp[id] || 0;
  const levelXp = medals.reduce((total, medal) => total + medal.xp, 0);
  const gainedXp = Math.max(0, levelXp - previousXp);
  const previousMedals = Array.isArray(save.medals[id]) ? save.medals[id] : [];
  save.stars[id] = Math.max(save.stars[id] || 0, stars);
  save.levelXp[id] = Math.max(previousXp, levelXp);
  save.medals[id] = [...new Set([...previousMedals, ...medals.map(medal => medal.label)])];
  save.xp += gainedXp;
  return gainedXp;
}

export function expansionAccess(id, stars) {
  const index = EXPANSION_LEVELS.findIndex(level => level.id === id);
  if (index === -1) return { unlocked: false };
  const previous = index ? EXPANSION_LEVELS[index - 1] : LEVELS.at(-1);
  return { unlocked: Boolean(stars[id] || stars[previous.id]), previous };
}

export function recordExpansionClear(save, id, moves, hinted) {
  const level = EXPANSION_LEVELS.find(item => item.id === id);
  if (!level || !expansionAccess(id, save.stars).unlocked || !Number.isInteger(moves) || moves < level.par) return null;
  const stars = rate(moves, level.par, hinted);
  save.stars[id] = Math.max(save.stars[id] || 0, stars);
  const chapterLevels = EXPANSION_LEVELS.filter(item => item.chapter === level.chapter);
  const restored = chapterLevels.every(item => save.stars[item.id]) && !save.achievements[`chapter_${level.chapter}`];
  if (restored) save.achievements[`chapter_${level.chapter}`] = true;
  if (EXPANSION_LEVELS.every(item => save.stars[item.id])) save.achievements.expansion = true;
  return { stars, restored };
}
