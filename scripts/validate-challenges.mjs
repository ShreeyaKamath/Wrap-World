import assert from "node:assert/strict";
import { initialDemo, playDemo } from "../src/advanced.js";
import { DIRS } from "../src/engine.js";
import { serializeState } from "../src/simulation.js";
import { certify, CHALLENGE_VERSION, daily, mastery, meetsObjective, speedTrials, templates, weekly } from "../src/challenge-catalog.js";
import { readReplay, resultFor } from "../src/challenge-records.js";

function medalWitnesses(trial) {
  const found = new Map();
  let frontier = [{ state: initialDemo(trial.demo), met: false, trace: [] }];
  for (let depth = 1; depth <= trial.par + 7 && found.size < 3; depth++) {
    const next = new Map();
    for (const { state, met, trace } of frontier) for (const action of Object.keys(DIRS)) {
      const result = playDemo(trial.demo, state, action);
      if (result.status !== "moved") continue;
      const fulfilled = met || meetsObjective(trial.template, result, action);
      const path = [...trace, action];
      if (result.state.won) {
        const medal = resultFor(trial, result.state, depth, fulfilled);
        if (!found.has(medal)) found.set(medal, path);
        continue;
      }
      const key = JSON.stringify([result.state.players.map(player => [serializeState(player), player.facing]),
        result.state.boards, result.state.used, fulfilled]);
      if (!next.has(key)) next.set(key, { state: result.state, met: fulfilled, trace: path });
    }
    frontier = [...next.values()];
  }
  return found;
}

for (const template of templates) {
  const item = certify(template);
  assert(item, `Missing verified route for ${template.id}`);
  const { demo, objective, normal, par } = item;
  assert(par >= normal.minimumMoves);
  const follow = () => objective.trace.reduce((state, action) => {
    const step = playDemo(demo, state, action);
    assert.equal(step.status, "moved");
    return step.state;
  }, initialDemo(demo));
  const result = follow();
  assert(result.won);
  assert.deepEqual(result, follow());
  console.log(`${template.name}: shortest clear ${normal.minimumMoves}, shortest objective ${par}, ${objective.visited} states checked`);
}
for (const trial of [...mastery(), ...speedTrials()]) {
  const actions = trial.objective.trace.map((action, index) => ({ action, at: (index + 1) * 100 }));
  assert(readReplay({ id: trial.id, hash: trial.hash, version: CHALLENGE_VERSION, initial: "default",
    actions, elapsed: actions.at(-1).at, medal: trial.kind === "mastery" ? 3 : 1 }, trial));
  if (trial.kind === "mastery") {
    const witnesses = medalWitnesses(trial);
    assert.equal(witnesses.size, 3, `${trial.template.name} cannot award every medal`);
    for (const [medal, trace] of witnesses) {
      const steps = trace.map((action, i) => ({ action, at: i + 1 }));
      assert(readReplay({ id: trial.id, hash: trial.hash, version: CHALLENGE_VERSION, initial: "default",
        actions: steps, elapsed: steps.length, medal }, trial));
    }
    console.log(`  ${trial.template.name} medal witnesses: Bronze ${witnesses.get(1).length}, Silver ${witnesses.get(2).length}, Gold ${witnesses.get(3).length}`);
  }
}
const seen = new Set();
for (let offset = 0; offset < 7 * 24; offset++) {
  const ms = Date.UTC(2026, 0, 1 + offset), trial = daily(ms);
  assert(trial.demo && trial.par > 0);
  seen.add(trial.template.id);
  assert(weekly(ms).every(entry => entry.demo && entry.par > 0));
}
assert(seen.size >= 15, "Daily schedule should draw from a diverse bank");
assert.equal(mastery().length, 15);
assert.equal(speedTrials().length, 6);
console.log("Verified 19 authored templates, all 45 mastery medals, and six campaign speedrun routes.");
