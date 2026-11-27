import assert from "node:assert/strict";
import { CAMPAIGN_LEVELS } from "../src/campaign.js";
import {
  OBSERVATORY_KEY, accessoriesFor, discoverSecret, openObservatory, progressFor, roomSequence, selectCosmetic
} from "../src/observatory-state.js";

const campaign = { stars: Object.fromEntries(CAMPAIGN_LEVELS.map((level, index) => [level.id, index % 3 + 1])) };
const original = JSON.stringify(campaign);
const rewards = progressFor(campaign);
assert.equal(rewards.points, 96);
assert.equal(rewards.perfect, 16);
assert.equal(new Set(rewards.earned.map(item => item.id)).size, 48);
assert.equal(new Set(rewards.chapters.map(chapter => chapter.keepsake)).size, 10);
assert.equal(rewards.restored.length, 10);
assert.deepEqual(progressFor(campaign), rewards);
assert.equal(JSON.stringify(campaign), original);
assert.equal(progressFor({ stars: { [CAMPAIGN_LEVELS[0].id]: 4 } }).earned.length, 0);

const records = new Map([["wrapworld.v2", original], ["wrapworld.creator.v1", "{}"]]);
const storage = { getItem: key => records.get(key) ?? null, setItem: (key, value) => records.set(key, value) };
const open = () => openObservatory(() => storage);
const room = open();
const empty = progressFor({});
assert.equal(selectCosmetic(room.state, "accessory", "ribbon", empty), room.state);
assert.equal(selectCosmetic(room.state, "decoration", "portal", empty), room.state);
assert.deepEqual(accessoriesFor(rewards, {}).filter(([, , allowed]) => !allowed).map(([id]) => id),
  ["goggles", "challenge-scarf", "silver-comet", "mastery-crown"]);
const challengeRewards = { ...rewards, challenge: { daily: true, weekly: true, golds: true, grandmaster: true } };
assert.deepEqual(accessoriesFor(challengeRewards, {}).filter(([, , allowed]) => !allowed).map(([id]) => id), ["goggles"]);
assert.equal(selectCosmetic(room.state, "decoration", "trophy", empty), room.state);
assert.equal(selectCosmetic(room.state, "decoration", "trophy", challengeRewards).decoration, "trophy");
const secret = discoverSecret(room.state, "planet");
assert.equal(discoverSecret(secret, "planet"), secret);
assert.equal(discoverSecret(secret, "__proto__"), secret);
assert(room.write(selectCosmetic(secret, "accessory", "goggles", empty)));
assert(room.write(selectCosmetic(room.state, "rug", "rose", empty)));
assert(room.write(selectCosmetic(room.state, "decoration", "portal", rewards)));
assert.deepEqual(open().state, room.state);
assert.equal(records.get("wrapworld.v2"), original);
assert.equal(records.get("wrapworld.creator.v1"), "{}");
const other = open();
assert(other.write({ ...other.state, rug: "moss" }));
assert.equal(room.write({ ...room.state, rug: "dusk" }), false);
assert.equal(open().state.rug, "moss");
for (const invalid of ["{", '{"version":4,"rug":"future"}']) {
  records.set(OBSERVATORY_KEY, invalid);
  const readonly = open();
  assert(readonly.warning);
  assert.equal(readonly.write({ ...readonly.state, rug: "rose" }), false);
  assert.equal(records.get(OBSERVATORY_KEY), invalid);
}

const next = roomSequence(23), replay = roomSequence(23);
let previous;
const poses = new Set();
for (let i = 0; i < 80; i++) {
  const event = next();
  assert.deepEqual(event, replay());
  assert(event.spot > 0 && event.spot < 1);
  assert(event.delay >= 9000 && event.delay <= 14100);
  assert.notEqual(previous, event.spot);
  previous = event.spot;
  poses.add(event.pose);
}
for (const pose of ["SIT", "PEEK", "CURIOUS", "JUMP", "SLEEP", "STRETCH"]) assert(poses.has(pose));
console.log("PASS observatory retroactive rewards, cosmetic gates, discoveries, isolated saves, and seeded behavior");
