import assert from "node:assert/strict";
import { CAMPAIGN_CHAPTERS, CAMPAIGN_LEVELS, expansionAccess, LEGACY_LEVEL_IDS, recordExpansionClear } from "../src/campaign.js";
import { EXPANSION_LEVELS } from "../src/expansion.js";
import { migrateSave } from "../src/save.js";
import { demoSession, prepareDemo, solveDemo } from "../src/advanced.js";

assert.equal(CAMPAIGN_LEVELS.length, 48);
assert.deepEqual(CAMPAIGN_CHAPTERS.map(chapter => chapter.id), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
assert.deepEqual(CAMPAIGN_LEVELS.slice(0, 24).map(level => level.id), LEGACY_LEVEL_IDS);
const old = migrateSave({ stars: { "flat-land": 3 }, xp: 250, achievements: { first_world: true } });
const [first, second] = EXPANSION_LEVELS;
const firstWorld = prepareDemo(first), inProgress = demoSession(firstWorld);
inProgress.move("right");
assert.deepEqual(solveDemo(firstWorld, { start: inProgress.state }).trace, ["right"]);
assert.equal(expansionAccess(first.id, old.stars).unlocked, false);
assert.equal(recordExpansionClear(old, first.id, first.par, false), null);
old.stars["anomaly-core"] = 2;
assert.equal(expansionAccess(first.id, old.stars).unlocked, true);
assert.equal(expansionAccess(second.id, old.stars).unlocked, false);
assert.deepEqual(recordExpansionClear(old, first.id, first.par, true), { stars: 2, restored: false });
assert.equal(expansionAccess(second.id, old.stars).unlocked, true);
for (const level of EXPANSION_LEVELS) {
  const won = recordExpansionClear(old, level.id, level.par, false);
  assert.deepEqual(won, { stars: 3, restored: level.boss });
}
assert.equal(recordExpansionClear(old, first.id, first.par + 8, true).stars, 1);
assert.equal(old.stars[first.id], 3, "a lower replay score never overwrites a best score");
const reloaded = migrateSave(JSON.parse(JSON.stringify(old)));
assert.equal(reloaded.stars["flat-land"], 3);
assert.equal(reloaded.stars["anomaly-core"], 2);
assert.equal(reloaded.xp, 250);
assert.equal(reloaded.achievements.first_world, true);
assert.equal(reloaded.achievements.chapter_10, true);
assert.equal(reloaded.achievements.expansion, true);
for (const level of EXPANSION_LEVELS) assert.equal(reloaded.stars[level.id], 3);
console.log("PASS 48 campaign IDs, expansion gates, fair scoring, restoration, and compatible reload");
