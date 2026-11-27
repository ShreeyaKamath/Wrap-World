import { initialDemo, playDemo } from "./advanced.js";
import { DIRS } from "./engine.js";
import { CHALLENGE_VERSION, mastery, meetsObjective, resolveTrial } from "./challenge-catalog.js";

export const CHALLENGE_KEY = "wrapworld.challenges.v1";
export const MAX_TRACE = 256;
const maxTime = 86400000;
const blank = () => ({ version: 1, completed: {}, best: {}, history: [], achievements: {}, claims: {} });
const isRecord = value => value && typeof value === "object" && !Array.isArray(value);
export const weeklyUnlocked = (data, trial) => trial.index === 0 || Boolean(data.completed[`weekly-${trial.week}-${trial.index}`]);
export const medalName = ["", "Bronze", "Silver", "Gold"];
export function resultFor(trial, state, turns, met) {
  if (!state.won) return 0;
  if (trial.kind === "mastery") return !met ? 1 : turns <= trial.par ? 3 : turns <= trial.par + 3 ? 2 : 1;
  return !trial.template.category || met ? 1 : 0;
}
export function readReplay(run, trial = resolveTrial(run?.id)) {
  if (!trial || run?.id !== trial.id || run.version !== CHALLENGE_VERSION || run.hash !== trial.hash || run.initial !== "default" ||
      !Array.isArray(run.actions) || !run.actions.length || run.actions.length > MAX_TRACE ||
      !Number.isSafeInteger(run.elapsed) || run.elapsed < 0 || run.elapsed > maxTime) return null;
  const frames = [initialDemo(trial.demo)];
  let last = 0, met = false;
  for (const entry of run.actions) {
    if (!entry || !Object.hasOwn(DIRS, entry.action) || !Number.isSafeInteger(entry.at) || entry.at < last || entry.at > run.elapsed) return null;
    const result = playDemo(trial.demo, frames.at(-1), entry.action);
    if (result.status !== "moved") return null;
    last = entry.at;
    met ||= meetsObjective(trial.template, result, entry.action);
    frames.push(result.state);
  }
  const medal = resultFor(trial, frames.at(-1), run.actions.length, met);
  return medal && last === run.elapsed && run.medal === medal ? frames : null;
}
export function createClock(now = () => performance.now()) {
  let elapsed = 0, since = null;
  return {
    read: () => Math.floor(elapsed + (since === null ? 0 : Math.max(0, now() - since))),
    active(value) {
      if (value && since === null) since = now();
      else if (!value && since !== null) { elapsed += Math.max(0, now() - since); since = null; }
    },
    reset() { elapsed = 0; since = null; }
  };
}
export function frameAt(run, elapsed) {
  let lo = 0, hi = run.actions.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (run.actions[mid].at <= elapsed) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}
const completedMastery = (data, category, min = 1) => mastery().filter(trial =>
  (!category || trial.template.category === category) && (data.completed[trial.id]?.medal ?? 0) >= min).length;
export const achievements = [
  ["daily", "✦", "First Daily Star", "Complete any Daily Star.", data => Object.keys(data.claims).some(id => id.startsWith("daily-"))],
  ["portal", "◎", "Portal Apprentice", "Complete a Portal Mastery trial.", data => completedMastery(data, "portal") > 0],
  ["gravity", "↓", "Gravity Navigator", "Complete a Gravity Mastery trial.", data => completedMastery(data, "gravity") > 0],
  ["seam", "◇", "Seam Specialist", "Complete a Seam Mastery trial.", data => completedMastery(data, "seam") > 0],
  ["mirror", "◐", "Mirror Thinker", "Complete a Mirror Mastery trial.", data => completedMastery(data, "mirror") > 0],
  ["orientation", "∞", "Orientation Expert", "Complete an Orientation Mastery trial.", data => completedMastery(data, "orientation") > 0],
  ["golds", "✷", "Five Mastery Golds", "Earn Gold on five different mastery trials.", data => completedMastery(data, null, 3) >= 5],
  ["weekly", "✧", "Constellation Restorer", "Complete all three trials in one ISO week.", data => Object.keys(data.claims).some(id => id.startsWith("weekly-"))],
  ["breaker", "◉", "Personal Best Breaker", "Beat a previously recorded time on the same course."],
  ["grandmaster", "✵", "Topology Grandmaster", "Earn Gold on all 15 mastery trials.", data => completedMastery(data, null, 3) === 15]
];
export function finishRun(data, trial, run) {
  if (!readReplay(run, trial) || (trial.kind === "weekly" && !weeklyUnlocked(data, trial))) return null;
  const previous = data.completed[trial.id], old = data.best[trial.id];
  const improved = trial.kind === "speed" && (!old || run.elapsed < old.fastest.elapsed);
  const next = { ...data, completed: { ...data.completed }, best: { ...data.best }, claims: { ...data.claims }, achievements: { ...data.achievements } };
  next.completed[trial.id] = { medal: Math.max(previous?.medal ?? 0, run.medal), hash: trial.hash, title: trial.template.name,
    moves: Math.min(previous?.moves ?? Infinity, run.actions.length) };
  if (trial.kind === "speed") {
    const fewer = !old || run.actions.length < old.fewest.actions.length ||
      (run.actions.length === old.fewest.actions.length && run.elapsed < old.fewest.elapsed);
    next.best[trial.id] = { fastest: improved ? run : old.fastest, fewest: fewer ? run : old.fewest };
    if (old && improved) next.achievements.breaker = true;
  }
  if (trial.kind === "daily") next.claims[trial.id] = true;
  if (trial.kind === "weekly" && trial.index === 2) next.claims[`weekly-${trial.week}`] = true;
  for (const [key, , , , qualifies] of achievements) if (qualifies?.(next)) next.achievements[key] = true;
  next.history = [run, ...data.history.filter(item => item.id !== run.id)].slice(0, 16);
  return { next, improved, reward: Object.keys(next.claims).some(key => !data.claims[key]),
    unlocked: Object.keys(next.achievements).some(key => !data.achievements[key]) };
}
export function openChallenges(getStorage) {
  let storage, raw, data = blank(), warning = "";
  try {
    storage = getStorage();
    raw = storage.getItem(CHALLENGE_KEY);
    if (raw != null) {
      if (raw.length > 2000000) throw Error();
      const parsed = JSON.parse(raw);
      if (!isRecord(parsed) || parsed.version !== 1 || !isRecord(parsed.completed) ||
          !isRecord(parsed.claims) || !isRecord(parsed.best) || !Array.isArray(parsed.history)) throw Error();
      for (const [id, record] of Object.entries(parsed.completed)) {
        if (/^(daily-\d{4}-\d\d-\d\d|weekly-\d{4}-W\d\d-[123]|mastery-[a-z]+|speed-[a-z-]+)$/.test(id) &&
            Number.isInteger(record?.medal) && record.medal >= 1 && record.medal <= 3 &&
            Number.isInteger(record.moves) && record.moves >= 1 && record.moves <= MAX_TRACE &&
            typeof record.hash === "string" && /^[a-z0-9]{1,12}$/.test(record.hash) &&
            typeof record.title === "string" && record.title.length < 120) {
          if (id.startsWith("mastery-") || id.startsWith("speed-")) {
            const trial = resolveTrial(id);
            if (!trial || (trial.kind === "speed" && record.medal !== 1)) continue;
          } else if (record.medal !== 1) continue;
          const { medal, hash, title, moves } = record;
          data.completed[id] = { medal, hash, title, moves };
        }
      }
      for (const [id, record] of Object.entries(parsed.best)) {
        if (!id.startsWith("speed-")) continue;
        const trial = resolveTrial(id);
        const runs = [record?.fastest, record?.fewest].filter(run => run && trial && readReplay(run, trial));
        if (runs.length) data.best[id] = {
          fastest: [...runs].sort((a, b) => a.elapsed - b.elapsed)[0],
          fewest: runs.sort((a, b) => a.actions.length - b.actions.length || a.elapsed - b.elapsed)[0]
        };
      }
      for (const [id, claimed] of Object.entries(parsed.claims)) if (claimed === true &&
          ((id.startsWith("daily-") && data.completed[id]) || (/^weekly-\d{4}-W\d{2}$/.test(id) &&
            [1, 2, 3].every(i => data.completed[`${id}-${i}`])))) data.claims[id] = true;
      if (parsed.achievements?.breaker === true && Object.keys(data.best).length) data.achievements.breaker = true;
      for (const [key, , , , qualifies] of achievements) if (qualifies?.(data)) data.achievements[key] = true;
      data.history = parsed.history.slice(0, 16).filter(run => readReplay(run));
    }
  } catch {
    storage = undefined;
    warning = "Challenge records could not be read. Changes will last until reload.";
  }
  return {
    get data() { return data; },
    get warning() { return warning; },
    write(next) {
      data = next;
      try {
        if (!storage || storage.getItem(CHALLENGE_KEY) !== raw) throw Error();
        const serialized = JSON.stringify(data);
        storage.setItem(CHALLENGE_KEY, serialized); raw = serialized;
        return true;
      } catch {
        warning = "Challenge records could not be saved on this device.";
        return false;
      }
    }
  };
}
