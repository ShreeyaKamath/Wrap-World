export { normalizeAudio } from "./audio-preferences.js";

let engine;
let loading;
const settings = new Map();

export function isAudioIntent(event, muted) {
  return event?.isTrusted === true && !muted;
}

function configure(method, args) {
  settings.set(method, args);
  engine?.[method](...args);
}

export const setMuted = (...args) => configure("setMuted", args);
export const setAudioPreferences = (...args) => configure("setAudioPreferences", args);
export const setSoundScene = (...args) => configure("setSoundScene", args);
export const setChapterAudio = (...args) => configure("setChapterAudio", args);
export const setBossAudio = (...args) => configure("setBossAudio", args);
export const setObservatoryAudio = (...args) => configure("setObservatoryAudio", args);
export function pauseAudio() { engine?.pauseAudio(); }
export function duckFastPlay() { engine?.duckFastPlay(); }

export function activateAudio() {
  if (settings.get("setMuted")?.[0]) return;
  if (engine) return engine.activateAudio();
  loading ??= import("./audio.js").then(module => {
    engine = module;
    for (const [method, args] of settings) engine[method](...args);
    engine.activateAudio();
  }).catch(error => {
    loading = undefined;
    if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent("atlas-error", { detail: error }));
  });
}

export const sfx = new Proxy({}, {
  get: (_, cue) => (...args) => engine?.sfx[cue]?.(...args)
});
