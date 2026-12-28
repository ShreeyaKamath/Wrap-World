import { migrateSave } from "../save.js";

// Import the closest matching lesson. Campaign results for other mechanics
// remain available under their original IDs in the archive.
export const LEGACY_TO_ATLAS = Object.freeze({
  "flat-land": "flat-01",
  "cylinder-shortcut": "cyl-01",
  "torus-signal": "tor-01",
  "predictive-seam": "cyl-04",
  "mobius-mirror": "twist-01",
  "orientation-lock": "twist-05",
  "crystal-courier": "twist-07",
  "klein-cover": "bottle-01",
  "winding-gate": "tor-05",
  "loop-word": "bottle-06",
  "patrol-paradox": "cyl-07",
  "geodesic-race": "cyl-08",
  "mystery-cylinder": "exam-01",
  "mystery-twist": "exam-03",
  "mystery-bottle": "exam-04",
  "projective-experiment": "exam-05",
  "projective-vault": "bottle-08",
  "enemy-geometry": "twist-04",
  "grand-unified": "bottle-12",
  "beacon-pings": "cyl-09",
  "phase-gate": "stitch-02",
  "twisted-toggle": "stitch-03",
  "shifted-seam": "cyl-10",
  "anomaly-core": "stitch-12"
});

const isRecord = value => value !== null && typeof value === "object" && !Array.isArray(value);

export function adaptLegacySave(source) {
  const save = migrateSave(source);
  if (isRecord(save.foldAtlas) && save.foldAtlas.version > 2) return save;
  const atlas = isRecord(save.foldAtlas) ? save.foldAtlas : {};
  const stars = isRecord(atlas.stars) ? { ...atlas.stars } : {};
  for (const [oldId, newId] of (atlas.legacyImported ? [] : Object.entries(LEGACY_TO_ATLAS))) {
    if (save.stars[oldId]) {
      const current = Number.isInteger(stars[newId]) && stars[newId] <= 3 ? stars[newId] : 0;
      stars[newId] = Math.max(current, save.stars[oldId]);
    }
  }
  return { ...save, foldAtlas: { ...atlas, version: 2, stars,
    stitchBest: isRecord(atlas.stitchBest) ? { ...atlas.stitchBest } : {},
    daily: isRecord(atlas.daily) ? { ...atlas.daily } : { streak: 0 }
  } };
}
