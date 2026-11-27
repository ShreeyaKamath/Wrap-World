import assert from "node:assert/strict";
import { initialDemo, playDemo, solveDemo } from "../src/advanced.js";
import { CHALLENGE_VERSION, certify, daily, isoWeek, mastery, meetsObjective, resolveTrial, speedTrials, weekly } from "../src/challenge-catalog.js";
import { CHALLENGE_KEY, MAX_TRACE, createClock, finishRun, frameAt, openChallenges, readReplay, resultFor, weeklyUnlocked } from "../src/challenge-records.js";

const base = Date.parse("2027-01-01T00:00:00Z");
assert.equal(daily(base - 1).id, "daily-2026-12-31");
assert.equal(daily(base).id, "daily-2027-01-01");
assert.equal(daily(base).hash, daily(base + 5000).hash);
assert.equal(daily(base).difficulty, "Mirror");
assert.equal(isoWeek(base).key, "2026-W53");
assert.equal(isoWeek(base + 3 * 86400000).key, "2027-W01");
assert.equal(resolveTrial("weekly-2026-W53-2").hash, weekly(base)[1].hash);
assert.equal(resolveTrial("weekly-2027-W53-1"), null);
assert.equal(resolveTrial("daily-2026-02-30"), null);
assert.equal(certify({ boards: [{ map: ["SSG"] }] }), null);

const records = new Map([["wrapworld.v2", "campaign"], ["wrapworld.creator.v1", "library"], ["wrapworld.observatory.v1", "room"]]);
const storage = { getItem: key => records.get(key) ?? null, setItem: (key, value) => records.set(key, value) };
const open = () => openChallenges(() => storage);
const session = open();
const runFor = (trial, trace = trial.objective.trace, timeStep = 20, medal = trial.kind === "mastery" ? 3 : 1) => ({
  id: trial.id, hash: trial.hash, version: CHALLENGE_VERSION, initial: "default",
  actions: trace.map((action, index) => ({ action, at: (index + 1) * timeStep })), elapsed: trace.length * timeStep, medal
});
const finish = (trial, run = runFor(trial)) => {
  const result = finishRun(session.data, trial, run);
  assert(result);
  assert(session.write(result.next));
  return result;
};
assert(finish(daily(base)).reward);
assert(!finish(daily(base)).reward);
assert(session.data.achievements.daily);
const trials = weekly(base);
assert(!weeklyUnlocked(session.data, trials[1]));
assert.equal(finishRun(session.data, trials[1], runFor(trials[1])), null);
for (const trial of trials) assert.equal(finish(trial).reward, trial.index === 2);
assert(!finish(trials[2]).reward);
assert(session.data.achievements.weekly);

const masteryTrials = mastery();
for (const trial of masteryTrials) finish(trial);
assert(session.data.achievements.grandmaster);
const junction = masteryTrials.find(item => item.template.id === "junction");
assert(solveDemo(junction.demo, { objective: () => false }).status === "UNSOLVABLE");
const ordinary = runFor(junction, junction.normal.trace, 20, 1);
assert(readReplay(ordinary, junction));
assert(!readReplay({ ...ordinary, medal: 3 }, junction));
finish(junction, ordinary);
assert.equal(session.data.completed[junction.id].medal, 3);
const frames = readReplay(runFor(junction), junction);
assert.equal(resultFor(junction, frames.at(-1), junction.par + 3, true), 2);
assert.equal(resultFor(junction, frames.at(-1), junction.par + 4, true), 1);
assert.equal(resultFor(junction, frames[0], 0, true), 0);

const speed = speedTrials()[0];
assert(finish(speed, runFor(speed, speed.normal.trace, 100)).improved);
assert(!session.data.achievements.breaker);
assert(finish(speed, runFor(speed, speed.normal.trace, 50)).improved);
assert(!finish(speed, runFor(speed, speed.normal.trace, 75)).improved);
assert(session.data.achievements.breaker);
const best = session.data.best[speed.id].fastest;
assert.equal(frameAt(best, 0), 0);
assert.equal(frameAt(best, best.actions[3].at), 4);
assert.equal(frameAt(best, best.elapsed + 1), best.actions.length);
const untouched = initialDemo(speed.demo);
const ghost = readReplay(best, speed);
assert.equal(ghost.length, best.actions.length + 1);
assert.deepEqual(untouched, initialDemo(speed.demo));
assert(!untouched.won);
assert.equal(readReplay({ ...best, version: CHALLENGE_VERSION + 1 }, speed), null);
assert.equal(readReplay({ ...best, hash: "bad" }, speed), null);
assert.equal(readReplay({ ...best, elapsed: best.elapsed + 1 }, speed), null);
assert.equal(readReplay({ ...best, actions: Array(MAX_TRACE + 1).fill(best.actions[0]) }, speed), null);
assert.equal(readReplay({ ...best, actions: [{ action: "teleport", at: 0 }] }, speed), null);
assert.equal(session.data.history.length, 16);
assert.equal(open().data.best[speed.id].fastest.elapsed, best.elapsed);
assert.deepEqual([...records].slice(0, 3).map(([, value]) => value), ["campaign", "library", "room"]);

let now = 100;
const timer = createClock(() => now);
assert.equal(timer.read(), 0);
timer.active(true); now = 145; timer.active(false); now = 200;
assert.equal(timer.read(), 45);
timer.active(true); timer.active(true); now = 299;
assert.equal(timer.read(), 144);
timer.reset(); now = 340;
assert.equal(timer.read(), 0);

for (const malformed of ["{", '{"version":2}']) {
  records.set(CHALLENGE_KEY, malformed);
  const recovery = open();
  assert(recovery.warning);
  assert(!recovery.write(recovery.data));
  assert.equal(records.get(CHALLENGE_KEY), malformed);
}
const failing = openChallenges(() => ({ getItem: () => null, setItem() { throw Error("quota"); } }));
assert(!failing.write(session.data));
assert.equal(failing.data.best[speed.id].fastest.elapsed, best.elapsed);
console.log("PASS challenge dates, weekly unlocks, mastery objectives, medals, replay validation, timing, records, and save isolation");
