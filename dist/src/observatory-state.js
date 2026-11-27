import { CAMPAIGN_CHAPTERS, CAMPAIGN_LEVELS } from "./campaign.js";

export const OBSERVATORY_KEY = "wrapworld.observatory.v1";
const VERSION = 1;
export const STAR_NAMES = ["Edge Star", "Möbius Star", "Loop Star", "Detective Star", "Forged Star", "Anomaly Star",
  "Portal Star", "Gravity Star", "Mirror Star", "Paradox Star"];
export const STAR_COLORS = ["#88e9dd", "#c3a5f3", "#a7b9f6", "#78c9dc", "#efad9b", "#d8a2e7", "#67e6dc", "#ffd187", "#ff9ca9", "#c6a1ff"];
export const SECRETS = {
  planet: ["Pocket planet", "A tiny world was tucked behind the telescope."],
  trace: ["Restored signal", "A restored constellation answered the telescope."],
  meteor: ["Window wish", "A shooting star crossed the round window."],
  note: ["A note from Mochi", "“There’s always room for one more star.”"],
  portal: ["A room-sized fold", "A tiny portal opened in the observatory wall."],
  hat: ["The hat trick", "Mochi did a little turn in the wizard hat."]
};
export const ROOM_OPTIONS = {
  walls: [["lavender", "Lavender dusk"], ["teal", "Deep teal"], ["coral", "Warm coral"]],
  rug: [["dusk", "Dusty lavender"], ["moss", "Moon moss"], ["rose", "Rose orbit"]],
  lantern: [["gold", "Honey lantern"], ["moon", "Moon lantern"], ["ember", "Ember lantern"]],
  window: [["night", "Deep sky"], ["nebula", "Violet nebula"], ["dawn", "Blue dawn"]],
  decoration: [["chart", "Star chart"], ["moon", "Moon sketch", "meteor"], ["portal", "Portal plaque", 7], ["paradox", "Paradox halo", 10],
    ["banner", "Challenge banner", "weekly"], ["trophy", "Miniature constellation trophy", "golds"]]
};

const defaults = () => ({ version: VERSION, accessory: "scarf", walls: "lavender", rug: "dusk",
  lantern: "gold", window: "night", decoration: "chart", favorite: "", secrets: {} });

export function progressFor(save) {
  const stars = save.stars || {}, discoveries = save.magic?.discoveries || {};
  const chapters = CAMPAIGN_CHAPTERS.map(chapter => {
    const levels = CAMPAIGN_LEVELS.filter(level => level.chapter === chapter.id);
    const earned = levels.filter(level => Number.isInteger(stars[level.id]) && stars[level.id] >= 1 && stars[level.id] <= 3)
      .map(level => ({ id: level.id, title: level.name, rating: stars[level.id], chapter: chapter.id }));
    const index = chapter.id - 1;
    return { ...chapter, levels, earned, restored: earned.length === levels.length,
      keepsake: STAR_NAMES[index], color: STAR_COLORS[index] };
  });
  const earned = chapters.flatMap(chapter => chapter.earned);
  return { chapters, earned, discoveries, achievements: save.achievements || {},
    perfect: earned.filter(level => level.rating === 3).length,
    points: earned.reduce((total, level) => total + level.rating, 0),
    restored: chapters.filter(chapter => chapter.restored).map(chapter => chapter.id) };
}

export function accessoriesFor(progress, secrets) {
  const restored = id => progress.restored.includes(id);
  return [
    ["scarf", "Explorer scarf", true, "Available from the start"],
    ["hat", "Tiny wizard hat", restored(4) || Boolean(progress.discoveries.hat), "Restore Chapter 4 or earn the campaign hat"],
    ["backpack", "Star backpack", progress.earned.length >= 6, "Clear 6 levels"],
    ["crown", "Moon crown", progress.perfect >= 6 || Boolean(progress.discoveries.crown), "Earn 6 perfect clears or the campaign crown"],
    ["cape", "Cosmic cape", progress.restored.length >= 5, "Restore 5 chapters"],
    ["goggles", "Telescope goggles", Boolean(secrets.planet), "Discover a Pocket planet"],
    ["collar", "Portal collar", restored(7) || Boolean(progress.discoveries.portal), "Restore Chapter 7 or find the Pocket portal"],
    ["ribbon", "Golden constellation ribbon", progress.restored.length >= 10, "Restore all 10 chapters"],
    ["challenge-scarf", "Challenge scarf", Boolean(progress.challenge?.daily), "Complete a Daily Star"],
    ["silver-comet", "Silver comet", Boolean(progress.challenge?.weekly), "Restore a weekly constellation"],
    ["mastery-crown", "Golden mastery crown", Boolean(progress.challenge?.grandmaster), "Earn all 15 mastery Golds"]
  ];
}

const record = value => value && typeof value === "object" && !Array.isArray(value);
export function normalizeObservatory(raw) {
  const result = defaults();
  if (!record(raw)) return result;
  for (const [slot, options] of Object.entries(ROOM_OPTIONS)) {
    if (options.some(([id]) => id === raw[slot])) result[slot] = raw[slot];
  }
  if (accessoriesFor(progressFor({}), {}).some(([id]) => id === raw.accessory)) result.accessory = raw.accessory;
  if (typeof raw.favorite === "string" && (CAMPAIGN_LEVELS.some(level => level.id === raw.favorite) || /^chapter-(?:[1-9]|10)$/.test(raw.favorite))) result.favorite = raw.favorite;
  if (record(raw.secrets)) for (const id of Object.keys(SECRETS)) if (raw.secrets[id] === true) result.secrets[id] = true;
  return result;
}

export function roomChoices(slot, progress, secrets) {
  return (ROOM_OPTIONS[slot] || []).map(([id, title, needs]) => ({ id, title,
    unlocked: !needs || (typeof needs === "number" ? progress.restored.includes(needs) : Boolean(secrets[needs] || progress.challenge?.[needs])) }));
}

export function selectCosmetic(state, slot, value, progress) {
  const allowed = slot === "accessory" ? accessoriesFor(progress, state.secrets).some(([id, , unlocked]) => id === value && unlocked)
    : roomChoices(slot, progress, state.secrets).some(option => option.id === value && option.unlocked);
  return allowed ? { ...state, [slot]: value } : state;
}

export function discoverSecret(state, id) {
  return Object.hasOwn(SECRETS, id) && !state.secrets[id] ? { ...state, secrets: { ...state.secrets, [id]: true } } : state;
}

export function openObservatory(getStorage) {
  let storage, raw, state = defaults(), warning = "";
  try {
    storage = getStorage();
    raw = storage.getItem(OBSERVATORY_KEY);
    if (raw !== null && raw !== undefined) {
      if (raw.length > 4096) throw Error("Observatory preferences are too large.");
      const saved = JSON.parse(raw);
      if (!record(saved) || saved.version !== VERSION) throw Error("Unsupported observatory preferences.");
      state = normalizeObservatory(saved);
    }
  } catch {
    storage = undefined;
    warning = "Saved room preferences were left intact. Changes will last for this visit only.";
  }
  return {
    get state() { return state; },
    get warning() { return warning; },
    write(next) {
      if (next === state) return true;
      state = normalizeObservatory(next);
      if (!storage) return false;
      try {
        if (storage.getItem(OBSERVATORY_KEY) !== raw) throw Error("Preferences changed in another tab.");
        const data = JSON.stringify(state);
        storage.setItem(OBSERVATORY_KEY, data); raw = data;
        return true;
      } catch {
        warning = "Room changes could not be saved on this device.";
        return false;
      }
    }
  };
}

export function roomSequence(seed = 137) {
  const points = [
    { spot: .45, pose: "PEEK", label: "Mochi watches the window." },
    { spot: .24, pose: "SIT", label: "Mochi pages through a tiny book." },
    { spot: .32, pose: "CURIOUS", label: "Mochi checks the telescope." },
    { spot: .76, pose: "PEEK", label: "Mochi inspects the star shelf." },
    { spot: .58, pose: "JUMP", label: "Mochi hops after a firefly." },
    { spot: .61, pose: "SLEEP", label: "Mochi curls up on the cushion." },
    { spot: .51, pose: "STRETCH", label: "Mochi stretches on the rug." }
  ];
  let last = -1;
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    let index = (seed >>> 16) % points.length;
    if (index === last) index = (index + 1) % points.length;
    last = index;
    return { ...points[index], delay: 9000 + (seed % 5100) };
  };
}
