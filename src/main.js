import { CHAPTERS, LEVELS } from "./levels.js";
import { advanceState, DIRS, initialState, parse, pinSeam, rate, requirementText, shapeName, solve, step, SURFACE_FACTS, topologyFor } from "./engine.js";
import { FIELD_STUDIES } from "./field-studies.js";
import { CAMPAIGN_CHAPTERS, CAMPAIGN_LEVELS, expansionAccess, legacyPar, levelIndex, recordExpansionClear, recordLegacyBest } from "./campaign.js";
import { setChapterAudio, setSoundScene } from "./audio-session.js";
import { EXPANSION_LEVELS } from "./expansion.js";
import { openSave } from "./save.js";
import { showGameDialog } from "./dialogs.js";
import { advancePatrols, advanceRace, applyHypothesis, applyMove, isVictory } from "./simulation.js";
import { initAdvancedLab } from "./advanced-ui.js";
import { Renderer } from "./render.js";
import { initLabs } from "./labs.js";
import { activateAudio, normalizeAudio, pauseAudio, setAudioPreferences, setBossAudio, setObservatoryAudio, sfx, setMuted } from "./audio-session.js";
import { createMagic } from "./magic.js";
import { setupSky, drawLinks, showRestoration } from "./sky.js";
import { applyChapterArt } from "./chapter-art.js";
import { applyBiome } from "./diorama-biomes.js";
import { deliverAtlasStar, foldNavigation, installDioramaMotion } from "./diorama-motion.js";
import { QUALITY, resolveQuality } from "./vfx.js";

const $ = id => document.getElementById(id);
installDioramaMotion();
const { save, persist: writeSave } = openSave(() => localStorage);
const persist = () => {
  const written = writeSave();
  $("saveNotice").hidden = written;
  return written;
};
setMuted(save.muted);
save.audio = normalizeAudio(save.audio);
setAudioPreferences(save.audio);

function syncMute() {
  $("atlasSound").textContent = save.muted ? "Sound off" : "Sound on";
  $("atlasSound").setAttribute("aria-pressed", String(save.muted));
  $("homeSound").textContent = $("atlasSound").textContent;
  $("homeSound").setAttribute("aria-pressed", String(save.muted));
  $("mute").textContent = save.muted ? "Unmute audio" : "Mute all audio";
  $("mute").setAttribute("aria-pressed", String(save.muted));
}
for (const key of ["master", "effects", "ambient", "music", "mochi"]) {
  const slider = $("vol-" + key);
  const readout = slider.nextElementSibling;
  slider.value = save.audio[key];
  readout.textContent = slider.value + "%";
  slider.addEventListener("input", () => {
    save.audio[key] = slider.valueAsNumber;
    readout.textContent = slider.value + "%";
    setAudioPreferences(save.audio);
  });
  slider.addEventListener("change", persist);
}
for (const [id, key] of [["playAmbience", "ambience"], ["playMusic", "playMusic"], ["gentleAudio", "gentle"]]) {
  const control = $(id);
  control.checked = save.audio[key];
  control.addEventListener("change", () => {
    save.audio[key] = control.checked;
    setAudioPreferences(save.audio);
    persist();
  });
}
for (const type of ["keydown", "mousedown", "touchend", "click"]) {
  document.addEventListener(type, event => { if (event.isTrusted && !save.muted) activateAudio(); }, { capture: true, passive: true });
}
document.addEventListener("visibilitychange", () => { if (document.hidden) pauseAudio(); });
document.addEventListener("pointerover", event => {
  const option = event.target.closest?.(".home-destinations button, #continueBtn, .action-row > button");
  if (event.pointerType === "mouse" && option && !option.disabled && !option.contains(event.relatedTarget)) sfx.hover();
});
addEventListener("pagehide", pauseAudio);
$("soundPreview").addEventListener("click", sfx.preview);
document.addEventListener("click", event => {
  const button = event.target.closest?.("button:not(:disabled)");
  if (button && !button.matches("[data-d], #mute, #worldPulse, #next, #scanBtn, #continueBtn, #chooseBtn, #levelsBtn, #settingsBtn, #closeSettings, #howBtn, #closeHow, #closeResult, #resultLevels, #discoveriesBtn, #closeDiscoveries, .map-node")) sfx.button();
});
const menuObserver = new MutationObserver(records => {
  const recent = records.at(-1)?.target;
  if (recent) sfx.menu(recent.open);
});
for (const dialog of document.querySelectorAll("dialog:not(#ov)")) {
  menuObserver.observe(dialog, { attributes: true, attributeFilter: ["open"] });
}

const RANKS = [
  { min: 0, name: "Explorer", mark: "I" }, { min: 500, name: "Cartographer", mark: "II" },
  { min: 1200, name: "Geometer", mark: "III" }, { min: 2200, name: "Topologist", mark: "IV" },
  { min: 4000, name: "World Weaver", mark: "V" }
];
const currentRank = () => [...RANKS].reverse().find(rank => save.xp >= rank.min);

const renderer = new Renderer($("c"));
let physical, physicalModule, physicalBoard = true, physicalDisabled = new URLSearchParams(location.search).has("flat");
const mochiLabRequested = ["localhost", "127.0.0.1"].includes(location.hostname) && new URLSearchParams(location.search).has("mochi3d");
const mochiTrackingRequested = ["localhost", "127.0.0.1"].includes(location.hostname) && new URLSearchParams(location.search).has("mochi-follow-capture");
const mochiLab = { clip: "Idle", elevation: .55, zoom: 1, speed: 1, light: 2.1, paused: false, bones: false, wireframe: false, turntable: false };
let mochiStatsAt = 0;
const island = $("physicalMenu");
island.addEventListener("pointermove", event => {
  if (physical?.mode !== "menu" || event.pointerType !== "mouse") return;
  physical.menuHover = physical.pickScenery(event.clientX, event.clientY, true)?.object ?? null;
});
island.addEventListener("pointerleave", () => { if (physical) physical.menuHover = null; });
island.addEventListener("click", event => {
  if (physical?.mode !== "menu") return;
  const result = physical.pickScenery(event.clientX, event.clientY);
  if (physical.interactIsland(result, performance.now())) {
    if (result.action === "spirit") sfx.mochi("HAPPY");
    else sfx.tile();
  }
});
let mochiCelebrationPending = false;
let atlasPreferred = false, atlasProgress = [], roomPreferred = true;
let roomSignal = { fraction: .5, pose: "SIT" };
function syncPhysical() {
  const menu = $("physicalMenu"), host = $("c").parentElement;
  const available = Boolean(physical && screen === "game" && !s.custom && physicalModule.supportsPhysicalBoard(s.w));
  const active = available && physicalBoard;
  const mapActive = Boolean(physical && screen === "map" && atlasPreferred && $("atlasMode").getAttribute("aria-pressed") !== "true");
  const roomActive = Boolean(physical && screen === "observatory" && roomPreferred && observatory);
  $("atlas3dToggle").hidden = !physical;
  $("atlas3dToggle").setAttribute("aria-pressed", String(mapActive));
  $("atlas3dView").hidden = !mapActive;
  observatory?.setSpatial(roomActive, Boolean(physical));
  $("physicalToggle").hidden = !available;
  $("physicalToggle").setAttribute("aria-pressed", String(active));
  $("physicalCamera").hidden = !active;
  menu.classList.toggle("physical-host", Boolean(physical && screen === "home"));
  $("homeLightGateway").hidden = !(physical && screen === "home" && !mochiLabRequested);
  $("mochi3dLab").hidden = !(physical && screen === "home" && mochiLabRequested);
  host.classList.toggle("physical-host", active);
  if (physical && screen === "home") physical.mount(menu, mochiLabRequested ? "mochi" : "menu");
  else if (active) physical.mount(host, "board", s.w);
  else if (mapActive) physical.mount($("atlas3dView"), "atlas", CAMPAIGN_CHAPTERS);
  else if (roomActive) physical.mount(observatory.spatialHost, "room");
  else physical?.releaseScene();
}
function failPhysical() {
  physicalDisabled = true;
  physical?.dispose();
  physical = null;
  advanced.setPhysicalAvailable(false);
  syncPhysical();
}
let physicalLoading = false;
async function startPhysical() {
  if (physicalDisabled || physical || physicalLoading) return;
  physicalLoading = true;
  try {
    physicalModule = await import("./physical-world.js");
    physical = new physicalModule.PhysicalWorld(failPhysical);
    advanced.setPhysicalAvailable(true);
    if (mochiLabRequested) setupMochiLab();
    syncPhysical();
  } catch { failPhysical(); }
  finally { physicalLoading = false; }
}
function setupMochiLab() {
  const clip = $("mochi3dClip");
  clip.replaceChildren(...physicalModule.mochiClipNames.map(name => new Option(name, name)));
  clip.onchange = () => { mochiLab.clip = clip.value; };
  for (const [id, key] of [["mochi3dSpeed", "speed"], ["mochi3dZoom", "zoom"], ["mochi3dLight", "light"]]) {
    $(id).oninput = () => { mochiLab[key] = $(id).valueAsNumber; };
  }
  for (const [id, key] of [["mochi3dPause", "paused"], ["mochi3dBones", "bones"], ["mochi3dWire", "wireframe"], ["mochiTurntable", "turntable"]]) {
    $(id).onchange = () => { mochiLab[key] = $(id).checked; };
  }
  const angles = { front: Math.PI / 2, side: 0, rear: -Math.PI / 2, elevated: .7 };
  document.querySelectorAll("[data-mochi-view]").forEach(button => {
    button.onclick = () => {
      if (!physical) return;
      $("mochiTurntable").checked = mochiLab.turntable = false;
      physical.azimuth = angles[button.dataset.mochiView];
      mochiLab.elevation = button.dataset.mochiView === "elevated" ? 1.1 : .28;
    };
  });
}
const qualityKey = "wrap-world:visual-quality";
const qualityMenu = $("visualQuality");
function setVisualQuality(setting) {
  const profile = resolveQuality(setting, (navigator.hardwareConcurrency || 4) <= 4);
  qualityMenu.value = setting === "auto" ? setting : profile;
  document.body.dataset.visualQuality = profile;
  renderer.effects.clear();
  renderer.effects.quality = QUALITY[profile];
}
try { setVisualQuality(localStorage.getItem(qualityKey)); }
catch { setVisualQuality("balanced"); }
qualityMenu.onchange = () => {
  setVisualQuality(qualityMenu.value);
  try { localStorage.setItem(qualityKey, qualityMenu.value); } catch { /* Settings remain active in this tab. */ }
  refitBoard();
};
$("c").hidden = !renderer.x;
$("boardFallback").hidden = Boolean(renderer.x);
let s, toastTimer;
let queuedDirection;
let topologyView, topologyOpening = false, explorerView, creator, observatory, challenges;
let transitionFinish;
let previousSeamKey = "";
const seenBossIntros = new Set();
const guideKey = "wrapworld.quick-guide.v1";
const GUIDE = { movement: 1, wrapping: 2, prediction: 4 };
let seenGuide = save.tutorialSeen ? 7 : 0;
try {
  const savedGuide = localStorage.getItem(guideKey);
  if (savedGuide !== null && /^[0-7]$/.test(savedGuide)) seenGuide = Number(savedGuide);
} catch {}
let screen = "home", tutorialActive = "";
const resumeIndex = () => Math.max(0, LEVELS.findIndex(level => !save.stars[level.id]));
const nextExpansionDestination = () => LEVELS.every(level => save.stars[level.id])
  ? EXPANSION_LEVELS.find(level => !save.stars[level.id] && expansionAccess(level.id, save.stars).unlocked)
  : undefined;
function showScreen(name) {
  queuedDirection = undefined;
  if (name !== "game") renderer.effects.clear();
  if (name !== "game") topologyView?.close();
  if (name !== "creator") creator?.close();
  if (name !== "observatory") observatory?.leave();
  if (name !== "challenge") challenges?.leave();
  transitionFinish?.(false);
  if (screen !== name) sfx.menu(name !== "home");
  screen = name;
  if (name === "game" || name === "map" || name === "observatory") startPhysical();
  setSoundScene(name);
  setChapterAudio(name === "game" ? s?.w.chapter : 0);
  setBossAudio(name === "game" && Boolean(s?.boss));
  if (name !== "game") $("animationLab").hidden = true;
  for (const id of ["home", "map", "game", "creator", "observatory", "challenge"]) $(id + "Screen").hidden = id !== name;
  syncPhysical();
  magic.mount(name);
  if (name === "map") {
    renderNavigation();
    const node = $("worldMap").querySelector('[aria-current="step"]');
    if (node) magic.onGame("star", { fraction: (Array.from(node.parentElement.children).indexOf(node) - .5) / 4 });
    $("mapScreen").querySelector("h1").focus();
  }
  if (name === "game") {
    refitBoard();
    (renderer.x ? $("c") : $("boardFallback")).focus({ preventScroll: true });
  }
  if (name === "home") renderNavigation();
  window.scrollTo(0, 0);
}
document.querySelector(".skip-link").onclick = event => {
  event.preventDefault();
  const main = $(screen + "Screen");
  const target = main.querySelector("h1") || (screen === "game" ? (renderer.x ? $("c") : $("boardFallback")) : main);
  if (!target.matches("h1, canvas")) target.tabIndex = -1;
  target.focus();
};

function startTutorial() {
  const topology = topologyFor(s.w, s);
  const topic = s.w.predict ? "prediction" : s.revealed && (topology.x || topology.y) ? "wrapping" : s.i === 0 ? "movement" : "";
  tutorialActive = topic && !(seenGuide & GUIDE[topic]) ? topic : "";
  if (!s.custom && s.i >= 0 && s.i < 3 && !save.onboardingSeen) {
    tutorialActive = s.i === 0 ? "movement" : "wrapping";
  }
  if (save.onboardingSeen && tutorialActive !== "prediction") tutorialActive = "";
  if (tutorialActive === "wrapping" && !renderer.reducedMotion) {
    s.pulseUntil = performance.now() + 1500;
    magic.onGame("pulse");
  }
  updateTutorial();
}

function stopTutorial(skipped = false) {
  if ((skipped || s.i === 2 && tutorialActive === "wrapping") && !save.onboardingSeen) {
    save.onboardingSeen = true;
    persist();
  }
  seenGuide |= skipped ? 7 : GUIDE[tutorialActive] || 0;
  tutorialActive = "";
  $("tutorial").hidden = true;
  try { localStorage.setItem(guideKey, String(seenGuide)); } catch {}
}

function updateTutorial() {
  $("tutorial").hidden = !tutorialActive;
  if (!tutorialActive) return;
  $("tutorial").dataset.lesson = tutorialActive;
  const message = {
    movement: s.steps ? "Follow the tiles to the beacon." : "Use the arrows to follow Mochi.",
    wrapping: "Follow the mouse.",
    prediction: "Select Predict landing, choose a tile, then confirm and cross."
  }[tutorialActive];
  if ($("tutorialText").textContent !== message) $("tutorialText").textContent = message;
}
let lastInteraction = performance.now(), idlePhase = 0, seamHintShown = false;
const stage = document.querySelector(".stage"), cursor = $("stageCursor"), trailRoot = $("cursorTrail");
const finePointer = matchMedia("(hover: hover) and (pointer: fine)");
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const magic = createMagic({ save, persist, renderer, systemMotion: reducedMotion, finePointer, onReaction: sfx.mochi });
async function launchCreator(shared = false) {
  const button = $("creatorLaunch");
  button.disabled = true;
  try {
    if (!creator) {
      const { initCreator } = await import("./creator-ui.js");
      creator = initCreator($("creatorRoot"), {
        home: () => showScreen("home"), play: (demo, options) => advanced.openCustom(demo, options),
        reaction: pose => { if (pose && screen === "creator") magic.react(pose); }
      });
    }
    if (screen === "home" || shared && !modalOpen()) {
      showScreen("creator"); creator.focus();
      if (shared) creator.importLink(location.href);
    }
  } catch { button.textContent = "Retry world creator"; }
  finally { button.disabled = false; }
}
$("creatorLaunch").onclick = () => launchCreator();
const observatoryLaunch = $("observatoryLaunch");
observatoryLaunch.onclick = async () => {
  observatoryLaunch.disabled = true;
  try {
    if (!observatory) {
      const { initObservatory } = await import("./observatory.js");
      observatory = initObservatory($("observatoryScreen"), {
        save,
        home: () => { showScreen("home"); observatoryLaunch.focus(); },
        roomAction(fraction, pose, accessory) {
          if (pose) roomSignal = { fraction, pose };
          magic.roomAction(fraction, pose, accessory);
        },
        toggleSpatial: () => { roomPreferred = !roomPreferred; syncPhysical(); },
        zoomSpatial: () => { if (physical?.mode === "room") physical.roomZoom = (physical.roomZoom ?? 1) >= 1.2 ? 1 : 1.24; },
        setRoomAudio: setObservatoryAudio,
        calm: magic.calm
      });
      observatory.spatialHost.addEventListener("click", event => {
        if (physical?.mode !== "room" || event.target !== physical.canvas) return;
        const hit = physical.pickScenery(event.clientX, event.clientY);
        if (hit?.action) observatory.activateSpatial(hit.action);
      });
    }
    if (screen === "home") {
      showScreen("observatory");
      observatory.enter();
    }
  } catch {
    observatoryLaunch.textContent = "Retry Mochi’s Observatory";
  } finally {
    observatoryLaunch.disabled = false;
  }
};
const challengeLaunch = $("challengeLaunch");
challengeLaunch.onclick = async () => {
  challengeLaunch.disabled = true;
  try {
    if (!challenges) {
      const { initChallenges } = await import("./challenges.js");
      challenges = initChallenges($("challengeRoot"), {
        home: () => { showScreen("home"); challengeLaunch.focus(); },
        celebrate: pose => magic.react(pose)
      });
    }
    if (screen === "home") { showScreen("challenge"); challenges.enter(); }
  } catch {
    challengeLaunch.textContent = "Retry Challenge Constellations";
  } finally {
    challengeLaunch.disabled = false;
  }
};
function openSharedPuzzle() {
  if (location.hash.startsWith("#puzzle=")) launchCreator(true);
}
addEventListener("hashchange", openSharedPuzzle);
if (location.hash.startsWith("#puzzle=")) queueMicrotask(openSharedPuzzle);
const topologyButton = $("viewTopology");
document.querySelector(".movement-input").open = matchMedia("(pointer: coarse), (max-width: 600px)").matches;
const liveTopologyDialog = $("liveTopologyDialog");
liveTopologyDialog.addEventListener("close", () => topologyView?.close());
topologyButton.onclick = async () => {
  if (topologyOpening) return;
  if (topologyView) { topologyView.close(); return; }
  topologyOpening = true;
  topologyButton.disabled = true;
  try {
    const [{ mountTopology }, { legacyBoard }] = await Promise.all([import("./topology-viewer.js"), import("./topology-state.js")]);
    if (screen !== "game") return;
    const host = $("liveTopology");
    showGameDialog(liveTopologyDialog, topologyButton);
    if (!liveTopologyDialog.open) return;
    topologyView = mountTopology(host, () => ({
      id: s.w.id ?? s.w.name, title: s.w.name,
      boards: [legacyBoard(s, renderer.moveDuration(s.anim?.wrapped))]
    }), { onFold: () => magic.onGame("pulse"), onClose() {
      topologyView = undefined; topologyButton.textContent = "View in 3D";
      if (liveTopologyDialog.open) liveTopologyDialog.close();
      if (screen === "game") topologyButton.focus({ preventScroll: true });
    } });
    topologyButton.textContent = "Close 3D view";
    sfx.menu(true);
    host.querySelector('canvas')?.focus({ preventScroll: true });
  } catch {
    if (liveTopologyDialog.open) liveTopologyDialog.close();
    showToast("The topology viewer could not load. The board is still playable.");
  } finally { topologyOpening = false; topologyButton.disabled = false; }
};
$("topologyExplorerLaunch").onclick = async () => {
  const dialog = $("topologyExplorer"), host = $("topologyExplorerContent"), button = $("topologyExplorerLaunch");
  if (dialog.open || button.disabled) return;
  button.disabled = true;
  try {
    const { mountExplorer } = await import("./topology-viewer.js");
    if (screen !== "home") return;
    showGameDialog(dialog, button);
    explorerView = mountExplorer(host, () => { if (dialog.open) dialog.close(); });
    dialog.querySelector("select").focus();
  } catch {
    if (dialog.open) dialog.close();
    button.textContent = "Retry Topology Explorer";
  } finally { button.disabled = false; }
};
$("topologyExplorer").addEventListener("close", () => {
  explorerView?.close();
  explorerView = undefined;
  $("topologyExplorerContent").replaceChildren();
});
const syncAtlas = setupSky(CAMPAIGN_CHAPTERS);
$("atlasMode").addEventListener("click", syncPhysical);
$("atlas3dToggle").onclick = () => {
  atlasPreferred = !atlasPreferred;
  if (atlasPreferred && $("atlasMode").getAttribute("aria-pressed") === "true") $("atlasMode").click();
  syncPhysical();
};
$("atlas3dView").onclick = event => {
  if (physical?.mode !== "atlas") return;
  const hit = physical.pickScenery(event.clientX, event.clientY);
  if (!hit?.chapter) return;
  $("chapters").value = hit.chapter;
  $("chapters").dispatchEvent(new Event("change"));
};
let activeExpansion;
const freshlyUnlocked = new Set();
function observeUnlocks(record) {
  const locked = EXPANSION_LEVELS.filter(level => !expansionAccess(level.id, save.stars).unlocked);
  const result = record();
  for (const level of locked) if (expansionAccess(level.id, save.stars).unlocked) freshlyUnlocked.add(level.id);
  return result;
}
const advanced = initAdvancedLab({
  pickPhysical: (x, y) => physical?.mode === "advanced" ? physical.pick(x, y) : null,
  cameraPhysical(action) {
    if (physical?.mode !== "advanced") return;
    if (action === "rotate") physical.orbit(Math.PI / 4);
    else if (action === "top") physical.overhead();
    else physical.reset();
  },
  clear(id, moves, hinted) {
    const result = observeUnlocks(() => recordExpansionClear(save, id, moves, hinted));
    if (!result) return null;
    persist();
    renderNavigation();
    return { ...result, next: EXPANSION_LEVELS[EXPANSION_LEVELS.findIndex(level => level.id === id) + 1] };
  },
  next: openExpansion,
  map: () => showScreen("map"),
  closed() {
    setChapterAudio(screen === "game" ? s?.w.chapter : 0);
    setBossAudio(screen === "game" && s.boss);
    magic.mount(screen);
    document.querySelector(`.map-node[data-level-id="${activeExpansion}"]`)?.focus({ preventScroll: true });
  },
  celebrate(level, result) {
    const restored = result.restored && CAMPAIGN_CHAPTERS.find(chapter => chapter.id === level.chapter);
    showRestoration($("expeditionRestoration"), restored, "Constellation added to your Observatory.", magic.calm());
    if (restored) sfx.constellation();
    $("expeditionMagic").hidden = false;
    magic.mount("expedition");
    const accessory = level.boss ? "hat" : result.stars === 3 ? "crown" : undefined;
    magic.onGame("result", { accessory });
  }
});

function openExpansion(id) {
  if (!expansionAccess(id, save.stars).unlocked) return;
  const level = EXPANSION_LEVELS.find(item => item.id === id);
  const chapter = CAMPAIGN_CHAPTERS.find(item => item.id === level.chapter);
  if (screen !== "map") showScreen("map");
  activeExpansion = id;
  setChapterAudio(chapter.id);
  setBossAudio(level.boss, chapter.motif);
  renderNavigation();
  advanced.open(level, chapter);
  const atmosphere = applyChapterArt($("advancedLab"), chapter.id);
  $("expeditionChapter").title = atmosphere;
}
const trailDots = Array.from({ length: 6 }, () => {
  const dot = document.createElement("i"); trailRoot.append(dot); return dot;
});
let cursorFrame, trailIndex = 0, lastTrail = 0, cursorRunning = false;
const cursorTarget = { x: 0, y: 0 }, cursorPosition = { x: 0, y: 0 };

function modalOpen() { return Boolean(document.querySelector("dialog[open]")); }
function markActivity() {
  lastInteraction = performance.now();
  seamHintShown = false;
  if (idlePhase) { idlePhase = 0; renderer.setIdlePhase(0); stage.classList.remove("idle-two", "idle-three"); }
}

setInterval(() => {
  if (document.hidden || document.body.dataset.ambient === "false" || modalOpen() || s?.anim || s?.won) return;
  const elapsed = performance.now() - lastInteraction;
  if (elapsed >= 10000 && !seamHintShown && screen === "game" && tutorialActive === "wrapping") {
    seamHintShown = true;
    showToast("Mochi points to the matching seam.");
    if (!magic.calm()) {
      s.pulseUntil = performance.now() + 1500;
      magic.onGame("pulse");
    }
  }
  if (magic.calm()) return;
  const next = elapsed >= 25000 ? 3 : elapsed >= 15000 ? 2 : elapsed >= 8000 ? 1 : 0;
  if (next !== idlePhase) {
    const variants = ["seam", "star", "stretch", "ripple"];
    idlePhase = next; renderer.setIdlePhase(next, next === 3 ? variants[Math.floor(Math.random() * variants.length)] : renderer.idleVariant);
    stage.classList.toggle("idle-two", next >= 2); stage.classList.toggle("idle-three", next >= 3);
  }
}, 500);

for (const type of ["pointerdown", "keydown", "touchstart"]) addEventListener(type, markActivity, { passive: true });
document.addEventListener("visibilitychange", () => { if (!document.hidden) markActivity(); });
function animateCursor(time) {
  if (!cursorRunning || document.hidden) return;
  cursorPosition.x += (cursorTarget.x - cursorPosition.x) * .24; cursorPosition.y += (cursorTarget.y - cursorPosition.y) * .24;
  cursor.style.transform = `translate3d(${cursorPosition.x}px,${cursorPosition.y}px,0)`;
  const distance = Math.hypot(cursorTarget.x - cursorPosition.x, cursorTarget.y - cursorPosition.y);
  if (time - lastTrail > 72 && distance > 1.2) {
    const dot = trailDots[trailIndex++ % trailDots.length]; lastTrail = time;
    dot.style.transform = `translate3d(${cursorPosition.x}px,${cursorPosition.y}px,0) scale(1)`; dot.classList.remove("fade");
    requestAnimationFrame(() => dot.classList.add("fade"));
  }
  if (distance < .35) { cursorPosition.x = cursorTarget.x; cursorPosition.y = cursorTarget.y; cursorRunning = false; return; }
  cursorFrame = requestAnimationFrame(animateCursor);
}

function clickBurst(x, y) {
  if (!finePointer.matches || magic.calm()) return;
  for (let index = 0; index < 4; index++) {
    const spark = document.createElement("b"), angle = index * Math.PI / 2 + Math.PI / 4;
    spark.className = "click-spark"; spark.style.left = `${x}px`; spark.style.top = `${y}px`;
    spark.style.setProperty("--burst-x", `${Math.cos(angle) * 24}px`); spark.style.setProperty("--burst-y", `${Math.sin(angle) * 24}px`);
    trailRoot.append(spark); setTimeout(() => spark.remove(), 520);
  }
}

stage.addEventListener("pointerleave", () => { renderer.setHover(null); renderer.hoverSeam = null; stage.classList.remove("cursor-active"); cursorRunning = false; cancelAnimationFrame(cursorFrame); });
stage.addEventListener("pointermove", event => {
  if (!finePointer.matches || magic.calm()) return;
  markActivity();
  const rect = stage.getBoundingClientRect(), x = event.clientX - rect.left, y = event.clientY - rect.top;
  if (s) renderer.setPointer(event.clientX, event.clientY, s);
  if (event.pointerType !== "mouse" || s?.predicting || document.body.dataset.cursorEffects !== "true") return;
  cursorTarget.x = x; cursorTarget.y = y;
  if (!cursorRunning) { cursorPosition.x = x; cursorPosition.y = y; cursorRunning = true; stage.classList.add("cursor-active"); cursorFrame = requestAnimationFrame(animateCursor); }
  document.documentElement.style.setProperty("--pointer-x", `${(x / rect.width - .5) * 2}`);
  document.documentElement.style.setProperty("--pointer-y", `${(y / rect.height - .5) * 2}`);
});
stage.addEventListener("pointerdown", event => {
  if (event.pointerType === "mouse" && !s?.predicting && document.body.dataset.cursorEffects === "true") {
    const rect = stage.getBoundingClientRect();
    clickBurst(event.clientX - rect.left, event.clientY - rect.top);
  }
  if (s) renderer.clickRipple(renderer.cellAt(event.clientX, event.clientY, s.w));
});
$("c").addEventListener("click", () => { if (!transitionFinish && !s?.anim) sfx.tile(); });

let endVictory;
$("skipVictory").onclick = () => endVictory?.();
function closeResult() {
  endVictory = undefined;
  $("skipVictory").hidden = true;
  if ($("ov").open) $("ov").close();
  document.body.classList.remove("celebrating");
}
$("ov").addEventListener("close", () => {
  if (!$("ov").open) { setSoundScene(screen); magic.mount(screen); }
});

function openResult() {
  if (!$("ov").open) {
    if (s?.won) setSoundScene("victory");
    $("ov").querySelector(".math-result").open = false;
    showGameDialog($("ov"), renderer.x ? $("c") : $("boardFallback"));
  }
  requestAnimationFrame(() => { $("victoryProgress").style.width = `${CAMPAIGN_LEVELS.filter(level => save.stars[level.id]).length / CAMPAIGN_LEVELS.length * 100}%`; });
  requestAnimationFrame(() => ($("next").offsetParent ? $("next") : $("again")).focus());
}

function animateRewardXp() {
  const node = document.querySelector(".xp-gain"), match = node?.textContent.match(/\+(\d+) XP/);
  if (!match || magic.calm()) return;
  const target = Number(match[1]), start = performance.now();
  const tick = now => {
    const q = Math.min(1, (now - start) / 700), eased = 1 - Math.pow(1 - q, 3);
    node.textContent = `+${Math.round(target * eased)} XP`;
    if (q < 1 && $("ov").open) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

function model() {
  return { pos: { ...s.pos }, orientation: s.orientation, hasCrystal: s.hasCrystal, keys: s.keys,
    collected: [...s.collected], wind: { ...s.wind }, word: s.word, insight: s.insight, detectiveSolved: s.detectiveSolved, phase: s.phase,
    ...(s.fold ? { fold: s.fold } : {}) };
}

function applyModel(next) {
  for (const key of ["pos", "orientation", "hasCrystal", "keys", "collected", "wind", "word", "insight", "detectiveSolved", "phase", "fold"]) s[key] = next[key];
}

function clone(value) { return JSON.parse(JSON.stringify(value)); }

function snapshot() {
  return { model: model(), enemies: clone(s.enemies), steps: s.steps, trail: clone(s.trail), evidence: [...s.evidence],
    sheet: s.sheet, ghostIndex: s.ghostIndex, mistakes: s.mistakes, prediction: s.prediction ? { ...s.prediction } : null,
    charge: s.charge, streak: s.streak, scanTargets: clone(s.scanTargets), viewFacing: s.viewFacing };
}

function showToast(message, hold = 2200) {
  clearTimeout(toastTimer); $("toast").textContent = message;
  toastTimer = setTimeout(() => { if ($("toast").textContent === message) $("toast").textContent = ""; }, hold);
}

function buildGhostPositions(w, path) {
  const positions = [{ ...w.start }]; let state = initialState(w, { detectiveSolved: true });
  for (const direction of path || []) { const next = advanceState(w, state, ...direction, { autoInsight: true }); if (!next) break; state = next; positions.push({ ...state.pos }); }
  return positions;
}

function load(target) {
  renderer.effects.clear();
  queuedDirection = undefined;
  previousSeamKey = "";
  clearTimeout(toastTimer);
  $("toast").textContent = "";
  const custom = typeof target === "object", level = custom ? target : LEVELS[target], index = custom ? -1 : target;
  const w = parse(level), solved = solve(w);
  if (screen === "game") setChapterAudio(w.chapter);
  if (!solved) throw new Error(`${level.name} is not solvable`);
  const base = initialState(w);
  s = {
    ...base, i: index, custom, w, par: custom ? solved.dist : legacyPar(w.id, solved.dist), steps: 0, hist: [], trail: [], anim: null, bump: null,
    boss: !custom && (index + 1) % 4 === 0,
    won: false, lost: false, shown: false, hinted: false, hintDir: null, revealed: !w.hidden,
    mistakes: 0, prediction: null, predicting: false, evidence: [], sheet: 0, charge: 1, streak: 0, scanTargets: [],
    enemies: (w.enemies || []).map(enemy => ({ ...enemy, routeIndex: 0 })),
    ghostPositions: w.race ? buildGhostPositions(w, solved.path) : [], ghostIndex: 0, ghostPos: w.race ? { ...w.start } : null
  };
  $("gameScreen").dataset.bossWorld = String(s.boss);
  $("gameScreen").style.setProperty("--board-aspect", String(w.H / w.W));
  $("gameScreen").style.setProperty("--board-height", String(w.H));
  $("mechanicMore").open = false;
  setBossAudio(screen === "game" && s.boss);
  closeResult(); $("surfaceGuess").value = ""; $("hint").hidden = true;
  $("conceptPanel").open = false; $("evidencePanel").open = Boolean(w.detective);
  renderer.setHover(null); renderer.hoverSeam = null;
  renderer.resize(w); ui();
  syncPhysical();
}

function renderNavigation() {
  const completed = CAMPAIGN_LEVELS.filter(level => save.stars[level.id]).length;
  $("progressBar").style.width = `${completed / CAMPAIGN_LEVELS.length * 100}%`;
  $("progressText").textContent = `${completed} / ${CAMPAIGN_LEVELS.length} levels solved`;
  if (screen === "home") {
    const inProgress = !s?.custom && !s?.won && !s?.lost && s?.steps;
    const destination = nextExpansionDestination() || (inProgress ? s.w : LEVELS[resumeIndex()]);
    const chapter = CAMPAIGN_CHAPTERS.find(item => item.id === destination.chapter);
    $("continueBtn").textContent = completed || inProgress ? "Continue Adventure" : "Play Adventure";
    $("homeDestination").textContent = `${chapter?.name || ""} · ${destination.name}`;
    $("homeDestination").hidden = false;
    const stars = CAMPAIGN_LEVELS.reduce((total, level) => total + (save.stars[level.id] || 0), 0);
    $("homeProgress").textContent = `Chapter ${chapter?.id ?? 1} of ${CAMPAIGN_CHAPTERS.length} · ${stars} ${stars === 1 ? "star" : "stars"}`;
  }
  if (screen !== "map") return;
  atlasProgress = CAMPAIGN_CHAPTERS.map(chapter => {
    const worlds = CAMPAIGN_LEVELS.filter(level => level.chapter === chapter.id);
    const solved = worlds.filter(level => save.stars[level.id]).length;
    return { restored: solved === worlds.length, mastered: worlds.every(level => save.stars[level.id] === 3),
      unlocked: worlds.some(level =>
      levelIndex(level.id) >= 0 || expansionAccess(level.id, save.stars).unlocked) };
  });
  $("worldMap").replaceChildren(...CAMPAIGN_CHAPTERS.map(chapter => {
    const region = document.createElement("section");
    region.className = "map-region";
    region.dataset.chapter = chapter.id;
    const atmosphere = applyChapterArt(region, chapter.id);
    applyBiome(region, chapter.id);
    const levels = CAMPAIGN_LEVELS.filter(level => level.chapter === chapter.id);
    const solved = levels.filter(level => save.stars[level.id]).length;
    region.classList.toggle("mastered", solved === levels.length);
    const title = document.createElement("h2");
    title.textContent = chapter.name;
    const progress = document.createElement("p");
    progress.textContent = `${atmosphere} · ${solved} of ${levels.length} solved · ${levels.reduce((sum, level) => sum + (save.stars[level.id] || 0), 0)} stars`;
    const path = document.createElement("div");
    path.className = "map-path";
    const circuit = chapter.circuit || [[0, -4, 4, -3], [-4, 2, -3, 5], [4, -5, 2, 0]][(chapter.id - 1) % 3];
    if (chapter.circuit) {
      region.classList.add("expansion-region");
    }
    path.append(drawLinks(levels, save.stars, circuit));
    levels.forEach((level, position) => {
      const index = levelIndex(level.id);
      const access = index < 0 ? expansionAccess(level.id, save.stars) : { unlocked: true };
      const button = document.createElement("button");
      const stars = save.stars[level.id] || 0;
      button.className = "map-node";
      button.dataset.levelId = level.id;
      if (!access.unlocked) button.classList.add("locked-node");
      if (freshlyUnlocked.has(level.id)) {
        button.classList.add("diorama-new-stop");
        button.addEventListener("animationend", event => {
          if (event.target !== button) return;
          freshlyUnlocked.delete(level.id);
          button.classList.remove("diorama-new-stop");
        });
      }
      button.style.setProperty("--star-offset", `${circuit[position]}px`);
      button.classList.toggle("boss-node", position === levels.length - 1);
      button.classList.toggle("cleared", stars > 0);
      button.classList.toggle("perfect", stars === 3);
      if ((index >= 0 && index === (s.won ? resumeIndex() : s.i) && !activeExpansion) || activeExpansion === level.id) button.setAttribute("aria-current", "step");
      button.innerHTML = `<span class="node-token" aria-hidden="true">${position === levels.length - 1 ? "✷" : "✦"}</span><strong>${level.name}</strong><span class="node-stars" aria-label="${stars} stars">${"★".repeat(stars)}${"☆".repeat(3 - stars)}</span>`;
      const stateLabel = !access.unlocked ? "Locked" : stars === 3 ? "Perfect clear" : stars ? "Completed" : "Available";
      const marker = document.createElement("small");
      marker.className = "atlas-node-state";
      marker.textContent = stateLabel + (position === levels.length - 1 ? " · Boss" : "");
      button.append(marker);
      button.onkeydown = event => {
        const step = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[event.key];
        if (!step) return;
        event.preventDefault();
        const sibling = step < 0 ? button.previousElementSibling : button.nextElementSibling;
        if (sibling?.matches(".map-node")) sibling.focus();
      };
      button.title = level.objective;
      button.onclick = () => {
        $("previewTitle").textContent = level.name;
        $("previewObjective").textContent = level.objective;
        const difficulty = level.difficulty || (position === levels.length - 1 ? "Boss" : chapter.id < 3 ? "Explorer" : chapter.id < 5 ? "Advanced" : "Expert");
        const par = legacyPar(level.id, level.par);
        $("previewStatus").textContent = access.unlocked ? `${chapter.name} · ${difficulty} · ${stars ? `Cleared, ${stars}/3 stars` : "Unsolved"}${par === undefined ? "" : ` · Par ${par}`}`
          : `Locked · Clear ${access.previous.name} first.`;
        $("playLevel").disabled = !access.unlocked;
        $("playLevel").textContent = access.unlocked ? "Play level" : "Locked";
        $("playLevel").onclick = () => {
          $("levelPreview").close();
          if (index >= 0) play(index);
          else openExpansion(level.id);
        };
        showGameDialog($("levelPreview"), button);
      };
      path.append(button);
    });
    region.append(title, progress, path);
    return region;
  }));
  syncAtlas();
}

function renderEvidence() {
  const root = $("evidence");
  if (!s.evidence.length) { root.innerHTML = '<p class="muted">Seam crossings will leave evidence here.</p>'; return; }
  root.replaceChildren(...s.evidence.slice(-6).reverse().map(text => {
    const line = document.createElement("div"); line.className = "evidence-line"; line.textContent = text; return line;
  }));
}

function ui() {
  const currentTopology = topologyFor(s.w, s), world = shapeName(currentTopology), visibleWorld = s.revealed ? world : "unknown surface";
  $("atlasSurface").textContent = visibleWorld;
  $("atlasSurface").parentElement.dataset.x = s.revealed ? currentTopology.x : 0;
  $("atlasSurface").parentElement.dataset.y = s.revealed ? currentTopology.y : 0;
  const chapter = CHAPTERS.find(item => item.id === s.w.chapter) || CHAPTERS.at(-1);
  const atmosphere = applyChapterArt(document.body, s.custom ? null : s.w.chapter);
  applyBiome($("gameScreen"), s.custom ? null : s.w.chapter);
  $("gameScreen").dataset.chapter = s.custom ? "" : s.w.chapter;
  $("chapterName").title = atmosphere;
  const rank = currentRank(), boss = !s.custom && (s.i + 1) % 4 === 0;
  document.body.classList.toggle("phase-world", Boolean(s.w.phases));
  $("chapterName").textContent = s.fold ? "Field Study" : s.custom ? "Seam Forge experiment" : `Chapter ${chapter.id} · ${chapter.name}`;
  $("levelTitle").textContent = s.w.name; $("worldChip").textContent = `${s.w.phases ? `phase ${s.phase + 1} · ` : ""}world: ${visibleWorld}`;
  $("bossBadge").style.display = boss ? "inline-flex" : "none";
  $("hint").textContent = s.w.hint;
  $("objective").textContent = s.i === 0 ? "Reach the glowing beacon." : s.w.objective;
  $("missionComplete").hidden = !s.won;
  $("missionDetail").textContent = s.w.predict
    ? `Choose the tile you expect to land on before crossing. Goal requirements: ${requirementText(s.w.goalRule)}.`
    : `Goal requirements: ${requirementText(s.w.goalRule)}.`;
  const bonuses = [
    ["Par route", s.steps <= s.par], ["No hints", !s.hinted],
    ...(s.w.predict ? [["Perfect predictions", s.mistakes === 0]] : []),
    ...(boss ? [["Boss clear", true]] : [])
  ];
  $("bonusTrack").replaceChildren(...bonuses.map(([label, active]) => {
    const chip = document.createElement("span"); chip.className = active ? "active" : "missed"; chip.textContent = label; return chip;
  }));
  for (const [id, value] of [["st", s.steps], ["par", s.par]]) {
    const output = $(id);
    if (output.textContent === String(value)) continue;
    output.textContent = value;
    if (!magic.calm()) output.animate([{ opacity: .62 }, { opacity: 1 }], { duration: 210 });
  }
  $("insight").textContent = s.insight;
  $("worldPulse").hidden = Boolean(s.fold) || !s.revealed || !(currentTopology.x || currentTopology.y);
  $("worldPulse").setAttribute("aria-pressed", String(Boolean(s.pulseUntil > performance.now())));
  $("keys").textContent = s.keys; $("orientation").textContent = s.orientation > 0 ? "→" : "←"; $("wind").textContent = `${s.wind.x},${s.wind.y}`;
  $("phaseMetric").style.display = s.w.phases ? "grid" : "none"; $("phase").textContent = `${s.phase + 1}/${s.w.phases?.length || 1}`;
  $("chargeText").textContent = `${s.charge} / 3`; $("chargeBar").style.width = `${s.charge / 3 * 100}%`;
  $("parFill").style.transform = `scaleX(${Math.min(1, s.steps / Math.max(1, s.par))})`;
  $("parFill").classList.toggle("beyond-par", s.steps > s.par);
  $("undo").disabled = !s.hist.length;
  $("undoReason").hidden = Boolean(s.hist.length);
  $("scanBtn").disabled = s.charge < 2 || s.predicting; $("streakText").textContent = s.streak ? `${s.streak}× prediction streak` : "No streak";
  $("scanReason").textContent = s.predicting ? "Finish or cancel the prediction before scanning."
    : s.charge < 2 ? "Scanning needs two charges. Cross a seam or collect an artifact to recharge." : "";
  $("scanBtn").hidden = !s.w.predict && !s.w.detective;
  $("streakText").hidden = !s.w.predict;
  document.querySelector(".charge-panel").hidden = $("scanBtn").hidden;
  for (const [id, visible] of [
    ["keys", s.keys || s.w.items.some(item => item.kind === "key")],
    ["orientation", s.orientation < 0 || s.w.doubleCover],
    ["wind", s.wind.x || s.wind.y],
    ["insight", s.w.predict]
  ]) $(id).parentElement.hidden = !visible;
  $("rankName").textContent = rank.name; $("rankOrb").textContent = rank.mark; $("xpText").textContent = `${save.xp} XP`;
  syncMute();
  $("predictBtn").hidden = !s.w.predict;
  document.body.classList.toggle("predicting", Boolean(s.predicting));
  $("predictBtn").classList.toggle("active", s.predicting); $("predictBtn").setAttribute("aria-pressed", String(s.predicting));
  $("predictBtn").textContent = s.predicting
    ? s.predictionDraft ? "Confirm prediction" : "Cancel prediction"
    : s.pendingCross && s.prediction ? "Cross seam"
      : s.prediction ? "Change prediction" : "Predict landing";
  $("detectiveTools").style.display = s.w.detective ? "flex" : "none";
  const primary = $("primaryMechanic"), secondary = $("secondaryMechanics");
  const put = (control, container) => { if (control.parentElement !== container) container.append(control); };
  put($("worldPulse"), s.w.predict || s.w.detective ? secondary : primary);
  put($("detectiveTools"), s.w.predict ? secondary : primary);
  $("mechanicCard").hidden = $("worldPulse").hidden && !s.w.predict && !s.w.detective && !s.fold;
  $("studyRules").hidden = !s.fold;
  if (s.fold) {
    const { charges, pin, echo, loop, probes } = s.fold;
    const seams = topologyFor(s.w, s);
    $("studyPins").hidden = !s.w.foldCharges;
    $("studyPinX").disabled = !charges || !seams.x || s.won;
    $("studyPinY").disabled = !charges || !seams.y || s.won;
    const status = [s.orientation < 0 ? "Mirrored" : "Unmirrored"];
    if (s.viewFacing) status.push(`Facing ${s.viewFacing}`);
    if (s.w.foldCharges) status.push(`${charges} pin charge${charges === 1 ? "" : "s"}`);
    if (pin) status.push(`${pin.axis === "x" ? "Left/right" : "Top/bottom"} pin for ${pin.remaining} more moves`);
    if (echo) status.push(`Echo at column ${echo.x + 1}, row ${echo.y + 1}`);
    if (loop) status.push("Non-contractible loop recorded");
    if (s.w.probeLimit && !s.detectiveSolved) status.push(`${s.w.probeLimit - probes} probe moves left`);
    const message = status.filter(Boolean).join(". ");
    if ($("studyStatus").textContent !== message) $("studyStatus").textContent = message;
  }
  $("mechanicMore").hidden = $("scanBtn").hidden && ($("worldPulse").hidden || $("worldPulse").parentElement === primary) &&
    (!s.w.detective || $("detectiveTools").parentElement === primary);
  $("submitGuess").disabled = Boolean(s.detectiveSolved);
  $("submitGuess").textContent = s.detectiveSolved ? "Surface identified" : "Test hypothesis";
  $("coverViz").style.display = s.w.doubleCover ? "grid" : "none";
  $("sheetA").classList.toggle("active", s.sheet === 0); $("sheetB").classList.toggle("active", s.sheet === 1);
  const fact = SURFACE_FACTS[world];
  $("conceptTitle").textContent = s.revealed ? world : "Inference from experiments";
  $("conceptText").textContent = s.revealed ? (fact?.fact || s.w.why) : "The seam colours are hidden. Compare departure, landing, and orientation after each experiment before naming the world.";
  const crossedEdge = s.anim?.wrapped && (
    s.anim.dx > 0 ? "right to left" : s.anim.dx < 0 ? "left to right" : s.anim.dy > 0 ? "bottom to top" : "top to bottom"
  );
  const wrapAnnouncement = crossedEdge ? ` Wrapped ${crossedEdge}. ${s.orientation < 0 ? "Mirrored" : "Unmirrored"} orientation.` : "";
  const announcement = `${s.w.name}. Column ${s.pos.x + 1}, row ${s.pos.y + 1}. ${s.steps} moves, par ${s.par}.${wrapAnnouncement}`;
  if ($("gameAnnouncements").textContent !== announcement) $("gameAnnouncements").textContent = announcement;
  if (!renderer.x) {
    const rows = s.w.grid.map((row, y) => row.map((tile, x) => {
      const at = point => point.x === x && point.y === y;
      if (at(s.pos)) return "@";
      if (at(s.w.goal)) return "G";
      if (s.enemies.some(at)) return "!";
      if (s.w.doors.some(at)) return "D";
      if (s.w.items.some(item => at(item) && !s.collected.includes(item.id))) return "*";
      if (s.w.switches.some(at)) return "P";
      return tile;
    }).join(" "));
    $("boardFallback").textContent = `Text board · @ traveller · G goal\n# wall · D gate · * item · P switch · ! patrol\n${rows.join("\n")}`;
  }
  renderEvidence(); renderNavigation(); updateTutorial(); topologyView?.refresh();
}

function addEvidence(text) { s.evidence.push(text); renderEvidence(); }

function lose(message) {
  if (s.won || s.lost) return; s.lost = true; s.shown = true; sfx.lose();
  $("stars").textContent = ""; $("resultTitle").textContent = "Topology collision"; $("res").textContent = message;
  $("rewards").replaceChildren();
  $("nextWorld").textContent = "";
  $("why").textContent = "Patrols obey exactly the same seam rules. Use undo, change your timing, or take a different homotopy class.";
  $("ov").className = "result-dialog loss"; $("again").style.display = "";
  $("next").style.display = "none"; $("again").textContent = "Retry level"; openResult();
}

function go(dx, dy) {
  if (transitionFinish || modalOpen() || s.won || s.lost || s.predicting) return;
  if (s.anim) { queuedDirection ??= [dx, dy]; return; }
  s.hintDir = null;
  const result = applyMove(s.w, model(), [dx, dy], s.prediction);
  if (result.status === "probes-exhausted") {
    showToast("Probe budget spent. Name the surface or undo a move.");
    return;
  }
  if (result.status === "blocked" || result.status === "invalid-action") {
    s.bump = { dx, dy, t: performance.now() };
    if (tutorialActive) magic.react("CONFUSED");
    sfx.bump(); showToast("That route is blocked."); return;
  }
  if (result.status === "prediction-required") {
    s.pendingCross = [dx, dy]; sfx.bump();
    showToast("Predict the landing cell before crossing this seam."); ui(); return;
  }

  const previous = snapshot(), { transition: geometric, next } = result;
  const predictionConfirmed = result.predictionResult === "correct";
  const predictionMissed = result.predictionResult === "missed";
  if (result.predictionResult) {
    if (predictionConfirmed) { s.streak++; s.charge = Math.min(3, s.charge + 1); showToast(`Prediction confirmed — ${s.streak}× streak.`); }
    else {
      s.mistakes++; s.streak = 0;
      s.missedLanding = { ...s.prediction, until: performance.now() + 950 };
      showToast(`Prediction missed. Watch where the traveller lands: column ${geometric.x + 1}, row ${geometric.y + 1}.`);
    }
    s.prediction = null; s.predicting = false;
  }
  if (!next) { s.bump = { dx, dy, t: performance.now() }; sfx.bump(); showToast("A topology lock blocks that cell."); return; }

  s.hist.push(previous); s.trail.push({ ...s.pos }); s.scanTargets = [];
  s.pendingCross = null;
  const surprise = geometric.wrapped && magic.portalSurprise(!tutorialActive && !s.w.predict && !s.w.race && !s.w.enemies?.length && (next.pos.x !== s.w.goal.x || next.pos.y !== s.w.goal.y));
  s.anim = {
    fx: s.pos.x, fy: s.pos.y, tx: next.pos.x, ty: next.pos.y, dx, dy,
    wrapped: geometric.wrapped, flipped: geometric.flipped, oldOrientation: s.orientation, surprise,
    reaction: s.w.predict && previous.prediction ? (predictionConfirmed ? "HAPPY" : "CONFUSED") : surprise ? "SURPRISED" : "PORTAL_EXIT",
    t: performance.now()
  };
  const effectTime = s.anim.t;
  if (geometric.wrapped) {
    magic.onGame("entry", { direction: dx });
    sfx.wrap({ flipped: geometric.flipped, direction: dx, duration: renderer.moveDuration(true) / 1000 });
    const color = geometric.flipped ? "#dab8ff" : "#a3fcff";
    const direction = Math.atan2(dy, dx);
    renderer.effects.emit(s.pos.x + dx * .46, s.pos.y + dy * .46, effectTime, { color, count: 12, wave: .62, speed: 1.6, direction, spread: 1.7 });
    renderer.effects.emit(next.pos.x - dx * .46, next.pos.y - dy * .46, effectTime, {
      color: predictionMissed ? "#ffba77" : predictionConfirmed ? "#ffe19a" : color,
      count: 14, wave: .84, speed: 1.8, direction, spread: 2.1, delay: renderer.moveDuration(true) * .48,
    });
  } else {
    renderer.effects.emit(next.pos.x, next.pos.y + .18, effectTime, {
      color: "#d6edf0", count: 3, wave: .23, speed: .55, direction: Math.atan2(-dy, -dx),
      spread: 1.5, delay: renderer.moveDuration(false) * .84,
    });
  }
  const newItem = next.collected.find(id => !s.collected.includes(id));
  applyModel(next); s.steps++;
  if (next.phaseChanged || newItem) renderer.effects.emit(s.pos.x, s.pos.y, effectTime, {
    color: next.phaseChanged ? "#d7b0ff" : "#ffdc92", count: 10, wave: .72, delay: renderer.moveDuration(geometric.wrapped),
  });
  s.viewFacing = dx > 0 ? "right" : dx < 0 ? "left" : dy > 0 ? "down" : "up";
  if ((tutorialActive === "wrapping" && geometric.wrapped) || (tutorialActive === "prediction" && predictionConfirmed)) stopTutorial();
  if (next.phaseChanged) { addEvidence(`Phase switch activated: topology changed to ${shapeName(topologyFor(s.w, next))}.`); sfx.phase(); showToast("World phase changed — every seam has been recalculated."); }
  if (geometric.wrapped) s.charge = Math.min(3, s.charge + 1);
  if (geometric.flipped) s.sheet = 1 - s.sheet;
  if (geometric.flipped && !s.w.predict) showToast("Twisted seam · Your orientation flipped.");
  if (geometric.wrapped) {
    const axisName = geometric.axis === "x" ? "horizontal" : "vertical";
    addEvidence(`${axisName} seam: (${previous.model.pos.x + 1},${previous.model.pos.y + 1}) → (${s.pos.x + 1},${s.pos.y + 1})${geometric.flipped ? "; orientation reversed" : "; orientation preserved"}.`);
  }
  if (newItem) { s.charge = Math.min(3, s.charge + 1); sfx.collect(); showToast(s.w.items.find(item => item.id === newItem)?.kind === "crystal" ? "Orientation crystal collected — charge restored." : "Topology key collected — charge restored."); }
  if (!newItem && !next.phaseChanged && !geometric.wrapped) sfx.move();

  const atGoal = s.pos.x === s.w.goal.x && s.pos.y === s.w.goal.y;
  if (result.won) {
    s.won = true; s.revealed = true;
    renderer.effects.emit(s.pos.x, s.pos.y, effectTime, {
      color: "#ffe09a", count: 20, wave: Math.hypot(s.w.W, s.w.H) / 2, speed: 2.8, delay: renderer.moveDuration(geometric.wrapped) * .74,
    });
  }
  else if (atGoal && !predictionMissed) showToast(`Beacon locked: ${requirementText(s.w.goalRule)}.`);
  if (!geometric.wrapped && !s.won) magic.onGame("move", { fraction: (s.pos.x + .5) / s.w.W });

  if (!s.won && s.enemies.length) {
    const patrol = advancePatrols(s.w, s, s.enemies);
    s.enemies = patrol.enemies;
    if (patrol.caught) lose("A patrol reached your cell.");
  }
  if (s.w.race && !s.won && !s.lost) {
    const race = advanceRace(s.w, s.ghostPositions, s.ghostIndex);
    s.ghostIndex = race.index; s.ghostPos = race.position;
    if (race.caught) lose("The solver ghost reached the beacon first. Find a geodesic route.");
  }
  ui();
}

function undo() {
  queuedDirection = undefined;
  if (!s.hist.length || s.anim) return;
  const previous = s.hist.pop(); applyModel(previous.model); s.enemies = clone(previous.enemies); s.steps = previous.steps;
  renderer.effects.clear();
  renderer.effects.emit(s.pos.x, s.pos.y, performance.now(), { color: "#bcbdff", count: 7, wave: .45, speed: .65 });
  sfx.undo();
  s.trail = clone(previous.trail); s.evidence = [...previous.evidence]; s.sheet = previous.sheet; s.ghostIndex = previous.ghostIndex;
  s.ghostPos = s.w.race ? s.ghostPositions[s.ghostIndex] : null; s.mistakes = previous.mistakes; s.prediction = previous.prediction;
  s.charge = previous.charge; s.streak = previous.streak; s.scanTargets = clone(previous.scanTargets); s.viewFacing = previous.viewFacing;
  s.won = false; s.lost = false; s.shown = false; closeResult(); ui();
}

function placeStudyPin(axis) {
  if (transitionFinish || modalOpen() || s.anim || s.won || s.lost || s.predicting) return;
  const next = pinSeam(s.w, model(), axis, Number($("studyPinType").value));
  if (!next) return;
  s.hist.push(snapshot());
  applyModel(next);
  s.steps++;
  if (isVictory(s.w, next)) s.won = true;
  s.hintDir = null;
  ui();
}

function hint() {
  sfx.hint();
  const first = $("hint").hidden;
  $("hint").hidden = false;
  if (first) { s.hinted = true; showToast(s.w.hint); ui(); return; }
  if (s.w.predict || !s.revealed) { showToast("Use the written hint to reason through the crossing."); return; }
  const result = solve(s.w, s.pos, model());
  if (result?.first?.pin) {
    showToast(result.first.pin === "x" ? "Use a wall pin on the left and right edges." : "Use a wall pin on the top and bottom edges.");
    return;
  }
  if (result?.first) { s.hintDir = result.first; s.hinted = true; showToast("The gold marker shows one optimal next move."); }
  else showToast("No solver route from this state. Undo or restart.");
}

function scan() {
  if (s.won || s.lost || s.anim || s.predicting) return;
  if (s.charge < 2) { showToast("Build two topology charge by wrapping, predicting, or collecting artifacts."); return; }
  const targets = Object.values(DIRS).map(direction => step(s.w, s.pos.x, s.pos.y, ...direction, s)).filter(result => result?.wrapped);
  if (!targets.length) { showToast("Move beside a seam to scan its landing points."); return; }
  s.charge -= 2;
  s.scanTargets = targets.filter((target, index, all) => all.findIndex(other => other.x === target.x && other.y === target.y) === index).map(target => ({ x: target.x, y: target.y }));
  addEvidence(`Topology scan mapped ${s.scanTargets.length} seam landing${s.scanTargets.length === 1 ? "" : "s"} from this cell.`);
  sfx.scan(); showToast("Scan complete. Violet markers show exact seam landings."); ui();
}

function finishWin() {
  mochiCelebrationPending = true;
  if (tutorialActive === "movement") stopTutorial();
  s.shown = true; const stars = rate(s.steps, s.par, s.hinted, s.mistakes);
  const boss = !s.custom && (s.i + 1) % 4 === 0;
  const medals = [
    { label: "Mission clear", xp: 100 },
    ...(s.steps <= s.par ? [{ label: "Optimal route", xp: 60 }] : []),
    ...(!s.hinted ? [{ label: "Independent proof", xp: 35 }] : []),
    ...(s.w.predict && s.mistakes === 0 && s.insight ? [{ label: "Perfect prediction", xp: 45 }] : []),
    ...(s.w.detective && s.detectiveSolved ? [{ label: "Surface identified", xp: 45 }] : []),
    ...(boss ? [{ label: "Chapter boss", xp: 80 }] : [])
  ];
  let gainedXp = 0, newAchievements = [], restoredChapter;
  if (!s.custom) {
    gainedXp = observeUnlocks(() => recordLegacyBest(save, s.w.id, stars, medals));
    save.journal[shapeName(topologyFor(s.w, s))] = true;
    const unlock = (key, label, xp) => { if (!save.achievements[key]) { save.achievements[key] = true; save.xp += xp; gainedXp += xp; newAchievements.push(`${label} +${xp} XP`); } };
    unlock("first_world", "First world mapped", 75);
    const chapterLevels = LEVELS.filter(level => level.chapter === s.w.chapter);
    if (chapterLevels.every(level => save.stars[level.id])) {
      if (!save.achievements[`chapter_${s.w.chapter}`]) restoredChapter = CHAPTERS.find(chapter => chapter.id === s.w.chapter);
      unlock(`chapter_${s.w.chapter}`, `${CHAPTERS.find(chapter => chapter.id === s.w.chapter)?.name} mastered`, 150);
    }
    if (LEVELS.every(level => save.stars[level.id])) unlock("campaign", "Topology campaign complete", 500);
    persist();
  }
  sfx.goal();
  sfx.win(boss ? "boss" : stars === 3 ? "perfect" : "clear");
  $("stars").setAttribute("aria-label", `${stars} of 3 stars earned`);
  $("stars").replaceChildren(...Array.from({ length: 3 }, (_, i) => {
    const star = document.createElement("span");
    star.textContent = i < stars ? "★" : "☆";
    star.className = i < stars ? "earned-star" : "empty-star";
    star.style.setProperty("--star-delay", `${i * 95}ms`);
    star.setAttribute("aria-hidden", "true");
    return star;
  }));
  $("resultTitle").textContent = s.custom ? "World Verified!" : boss ? "Chapter Conquered!" : stars === 3 ? "Flawless Crossing!" : "World Conquered!";
  const predictionResult = s.w.predict ? `${s.insight} confirmed, ${s.mistakes} missed` : "not required";
  $("res").textContent = `${s.steps} ${s.steps === 1 ? "step" : "steps"} · par ${s.par}${s.w.predict ? ` · predictions ${predictionResult}` : ""}${s.hinted ? " · Hint used" : ""}`;
  $("victoryLevel").textContent = s.w.name; $("victoryRank").textContent = currentRank().name; $("victoryProgress").style.width = "0";
  $("rewards").innerHTML = s.custom ? '<span class="reward-chip">Solver verified</span>'
    : `<div class="xp-gain">${gainedXp ? `+${gainedXp} XP` : "Best reward already earned"}</div>${medals.map(medal => `<span class="reward-chip">${medal.label}</span>`).join("")}${newAchievements.map(label => `<span class="reward-chip achievement">${label}</span>`).join("")}`;
  $("why").textContent = s.w.why; $("again").textContent = "Replay";
  $("again").style.display = "";
  const intensity = boss ? "boss" : stars === 3 ? "perfect" : stars === 2 ? "par" : "clear";
  s.victoryTier = intensity;
  const accessory = boss ? "hat" : stars === 3 ? "crown" : undefined;
  if (accessory && !s.custom) magic.discover(accessory);
  $("ov").className = `result-dialog ${intensity}`;
  document.querySelectorAll("#rewards .reward-chip").forEach((badge, index) => badge.style.setProperty("--reward-index", index));
  document.body.classList.add("celebrating"); s.celebrateAt = performance.now();
  const nextLevel = !s.custom && CAMPAIGN_LEVELS[s.i + 1];
  $("next").style.display = nextLevel ? "" : "none"; ui();
  $("nextWorld").textContent = nextLevel ? `Next world · ${nextLevel.name}` : "";
  const completedRun = s;
  magic.onGame("goal", { fraction: (s.w.goal.x + .5) / s.w.W });
  const present = () => {
    if (s !== completedRun || $("ov").open) return;
    endVictory = undefined;
    $("skipVictory").hidden = true;
    document.body.classList.remove("celebrating");
    if (!s?.won || screen !== "game") return;
    showRestoration($("chapterRestoration"), restoredChapter, "+150 XP chapter reward", magic.calm());
    if (restoredChapter) sfx.constellation();
    openResult();
    magic.mount("game", true);
    magic.onGame("result", { accessory });
    animateRewardXp();
  };
  if (magic.calm()) present();
  else if (boss) stageBossScene("clear", 1050, present);
  else {
    $("skipVictory").hidden = false;
    endVictory = present;
    setTimeout(() => { if (endVictory === present) present(); }, stars === 3 ? 720 : 540);
  }
}

$("predictBtn").onclick = () => {
  if (s.won || s.lost || s.anim) return;
  if (s.predicting && s.predictionDraft) {
    s.prediction = s.predictionDraft;
    s.predictionDraft = null; s.predicting = false;
    showToast("Prediction set. Cross the seam to test it.");
  } else if (s.predicting) {
    s.predicting = false;
    showToast("Prediction cancelled.");
  } else if (s.pendingCross && s.prediction) {
    go(...s.pendingCross);
  } else {
    s.predicting = true; s.prediction = null;
    showToast("Choose a landing cell, or use the arrows and Enter.", 3500);
    $("c").focus({ preventScroll: true });
  }
  ui();
};
stage.addEventListener("click", event => {
  if (!s.predicting || physical?.mode === "board" && physical.didOrbit) return;
  const cell = physical?.mode === "board" ? physical.pick(event.clientX, event.clientY)
    : renderer.cellAt(event.clientX, event.clientY, s.w);
  if (!cell) return;
  s.predictionDraft = cell; showToast(`Selected column ${cell.x + 1}, row ${cell.y + 1}.`); ui();
});
$("submitGuess").onclick = () => {
  const result = applyHypothesis(s.w, model(), $("surfaceGuess").value);
  if (result.status === "unavailable") return;
  if (result.status === "missing") { showToast("Choose a surface hypothesis first."); return; }
  if (result.status === "correct") {
    applyModel(result.next); s.revealed = true; addEvidence(`Hypothesis confirmed: ${s.w.answer}.`); sfx.unlock(); showToast("Hypothesis confirmed. The hidden seams are revealed.");
    if (result.won) s.won = true;
  } else { s.mistakes++; addEvidence(`Hypothesis rejected: ${$("surfaceGuess").value}.`); sfx.bump(); showToast("The evidence does not support that surface."); }
  ui();
};

function nextWorld() {
  if (transitionFinish || s.custom) return;
  if (s.i === LEVELS.length - 1) {
    closeResult();
    openExpansion(EXPANSION_LEVELS[0].id);
    return;
  }
  const index = s.i + 1;
  const openNext = () => {
    if (!save.stars[LEVELS[index].id]) sfx.unlock();
    play(index);
  };
  if (magic.calm()) { openNext(); return; }
  closeResult();
  const transit = $("worldTransit");
  const frame = document.querySelector(".world-platform .stage-frame");
  const rail = document.querySelector(".game-rail");
  const star = transit.firstElementChild;
  $("transitTitle").textContent = LEVELS[index].name;
  transit.hidden = false;
  rail.inert = true;
  $("skipTransit").focus({ preventScroll: true });
  const outgoing = frame.animate([{ scale: 1, opacity: 1 }, { scale: .06, opacity: 0 }], { duration: 250, easing: "ease-in", fill: "forwards" });
  const backdrop = transit.animate([{ backgroundColor: "transparent", opacity: .1 }, { opacity: 1 }], { duration: 240, fill: "both" });
  const flare = star.animate([{ scale: .25, opacity: 0 }, { scale: 1.2, opacity: 1 }, { scale: 1 }], { duration: 360, fill: "both" });
  const timer = setTimeout(() => transitionFinish?.(), 470);
  transitionFinish = (advance = true) => {
    transitionFinish = undefined;
    clearTimeout(timer);
    for (const animation of [outgoing, backdrop, flare]) animation.cancel();
    transit.hidden = true;
    rail.inert = false;
    if (!advance) return;
    openNext();
    if (!magic.calm()) frame.animate([{ scale: .91, opacity: .45 }, { scale: 1, opacity: 1 }], { duration: 240, easing: "ease-out" });
  };
}
$("next").onclick = nextWorld;
$("skipTransit").onclick = () => transitionFinish?.();
$("worldPulse").onclick = () => {
  if (transitionFinish || $("worldPulse").hidden) return;
  s.pulseUntil = performance.now() + 1500;
  renderer.effects.emit(s.pos.x, s.pos.y, s.pulseUntil - 1500, { color: "#bae9fc", wave: Math.max(s.w.W, s.w.H) / 2 });
  sfx.pulse();
  magic.onGame("pulse");
  $("worldPulse").setAttribute("aria-pressed", "true");
};
$("again").onclick = () => load(s.custom ? s.w : s.i);
$("reset").onclick = () => { sfx.restart(); load(s.custom ? s.w : s.i); };
$("undo").onclick = undo; $("hintBtn").onclick = hint;
$("scanBtn").onclick = scan;
$("closeResult").onclick = closeResult;
$("resultLevels").onclick = () => {
  const result = !s.custom && s.won ? { id: s.w.id, chapter: s.w.chapter } : null;
  const origin = $("stars").getBoundingClientRect();
  closeResult();
  if (result) atlasPreferred = false;
  showScreen("map");
  if (!result) return;
  $("chapters").value = result.chapter;
  $("chapters").dispatchEvent(new Event("change"));
  const node = $("worldMap").querySelector(`[data-level-id="${CSS.escape(result.id)}"]`);
  if (!node) return;
  node.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "instant" });
  deliverAtlasStar(origin, node);
};
function play(index) {
  activeExpansion = undefined;
  tutorialActive = "";
  load(index);
  showScreen("game");
  startTutorial();
  if (s.boss && !seenBossIntros.has(s.w.id)) {
    seenBossIntros.add(s.w.id);
    if (!magic.calm()) {
      sfx.bossIntro();
      stageBossScene("intro", 1550);
    }
  }
}

function stageBossScene(kind, duration, complete) {
  const scene = $("bossScene"), run = s, rail = document.querySelector(".game-rail");
  const chapter = CHAPTERS.find(item => item.id === run.w.chapter);
  scene.dataset.scene = kind;
  $("bossSceneChapter").textContent = chapter?.name || "Wrap World";
  $("bossSceneTitle").textContent = kind === "intro" ? run.w.name : "Constellation complete";
  const skip = $("skipBossScene");
  skip.textContent = kind === "intro" ? "Skip intro" : "Continue to results";
  scene.hidden = false;
  rail.inert = true;
  run.scene = kind;
  skip.focus({ preventScroll: true });
  const timer = setTimeout(() => transitionFinish?.(), duration);
  transitionFinish = (advance = true) => {
    transitionFinish = undefined;
    clearTimeout(timer);
    scene.hidden = true;
    rail.inert = false;
    run.scene = null;
    if (advance && s === run) {
      if (complete) complete();
      else $("c").focus({ preventScroll: true });
    }
  };
}
$("skipBossScene").onclick = () => transitionFinish?.();
document.querySelector(".brand").onclick = event => {
  event.preventDefault();
  foldNavigation(event, () => showScreen("home"));
};
$("continueBtn").onclick = () => {
  const next = nextExpansionDestination();
  if (next) { openExpansion(next.id); return; }
  if (s.custom || s.won || s.lost || !s.steps) play(resumeIndex());
  else showScreen("game");
};
$("chooseBtn").onclick = $("levelsBtn").onclick = event => foldNavigation(event, () => showScreen("map"));
$("closePreview").onclick = () => $("levelPreview").close();
$("settingsBtn").onclick = () => showGameDialog($("settingsDialog"), $("settingsBtn"));
$("closeSettings").onclick = () => $("settingsDialog").close();
$("tutorialSkip").onclick = () => { stopTutorial(true); $("c").focus({ preventScroll: true }); };
$("replayTutorial").onclick = () => {
  $("settingsDialog").close();
  seenGuide = 0;
  save.onboardingSeen = false;
  persist();
  try { localStorage.setItem(guideKey, "0"); } catch {}
  play(0);
};
$("howBtn").onclick = () => showGameDialog($("howDialog"), $("howBtn"));
for (const [index, study] of FIELD_STUDIES.entries()) $("fieldStudy").add(new Option(study.name, index));
function describeFieldStudy() {
  $("fieldStudyObjective").textContent = FIELD_STUDIES[$("fieldStudy").value].objective;
}
$("fieldStudy").onchange = describeFieldStudy;
describeFieldStudy();
$("playFieldStudy").onclick = () => {
  $("howDialog").close();
  load(FIELD_STUDIES[$("fieldStudy").value]);
  showScreen("game");
};
$("studyPinX").onclick = () => placeStudyPin("x");
$("studyPinY").onclick = () => placeStudyPin("y");
$("closeHow").onclick = () => $("howDialog").close();
$("homeSound").onclick = $("atlasSound").onclick = $("mute").onclick = event => {
  save.muted = !save.muted;
  setMuted(save.muted);
  if (!save.muted && event.isTrusted) activateAudio();
  persist();
  syncMute();
};
document.querySelectorAll("[data-d]").forEach(button => button.onclick = () => go(...button.dataset.d.split(",").map(Number)));

addEventListener("keydown", event => {
  if (transitionFinish) {
    if (event.key === "Escape") transitionFinish();
    if (event.key.startsWith("Arrow")) event.preventDefault();
    return;
  }
  if (screen !== "game" || modalOpen() || event.target.closest?.("select, input, textarea")) return;
  const key = event.key.toLowerCase(), direction = { arrowup: [0,-1], w: [0,-1], arrowdown: [0,1], s: [0,1], arrowleft: [-1,0], a: [-1,0], arrowright: [1,0], d: [1,0] }[key];
  if (s.predicting) {
    if (direction) {
      event.preventDefault();
      const { x, y } = s.predictionDraft || s.pos;
      s.predictionDraft = {
        x: Math.max(0, Math.min(s.w.W - 1, x + direction[0])),
        y: Math.max(0, Math.min(s.w.H - 1, y + direction[1]))
      };
      showToast(`Selected column ${s.predictionDraft.x + 1}, row ${s.predictionDraft.y + 1}.`);
      ui();
    } else if (key === "enter" && event.target === $("c")) {
      event.preventDefault(); $("predictBtn").click();
    } else if (key === "escape") {
      s.predicting = false; s.predictionDraft = null; ui();
    }
    return;
  }
  if (direction) { event.preventDefault(); if (!event.repeat || !s.anim) go(...direction); }
  else if (key === "z") undo(); else if (key === "r") load(s.custom ? s.w : s.i); else if (key === "h") hint(); else if (key === "q") scan();
  else if (key === "enter" && s.won) nextWorld();
});

let swipe;
stage.addEventListener("touchstart", event => {
  const touch = event.touches[0];
  swipe = event.touches.length === 1 ? { x: touch.clientX, y: touch.clientY, id: touch.identifier } : null;
}, { passive: true });
stage.addEventListener("touchcancel", () => { swipe = null; }, { passive: true });
stage.addEventListener("touchend", event => {
  const origin = swipe;
  swipe = null;
  if (!origin || modalOpen() || screen !== "game" || s.predicting) return;
  const touch = [...event.changedTouches].find(item => item.identifier === origin.id);
  if (!touch) return;
  const dx = touch.clientX - origin.x, dy = touch.clientY - origin.y;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 20) return;
  Math.abs(dx) > Math.abs(dy) ? go(Math.sign(dx), 0) : go(0, Math.sign(dy));
}, { passive: true });

let resizeFrame;
$("physicalToggle").onclick = () => {
  physicalBoard = !physicalBoard;
  syncPhysical();
  refitBoard();
};
$("homeSettings").onclick = () => showGameDialog($("settingsDialog"), $("homeSettings"));
$("homeJournal").onclick = () => $("journalBtn").click();
$("homePetMochi").onclick = () => {
  magic.companionAction();
  if (physical?.mode === "menu") physical.mochiCelebrateUntil = performance.now() + 850;
};
$("homeTouchTail").onclick = () => {
  magic.companionAction(true);
  if (physical?.mode === "menu") physical.mochiCelebrateUntil = performance.now() + 850;
};
$("homeLightGateway").onclick = () => {
  if (physical?.mode === "menu" && physical.interactIsland({ action: "star", object: physical.beacon }, performance.now())) sfx.tile();
};
$("physicalRotate").onclick = () => { if (!s.predicting) physical?.orbit(Math.PI / 4); };
$("physicalZoomOut").onclick = () => { if (!s.predicting) physical?.zoomBoard(.86); };
$("physicalZoomIn").onclick = () => { if (!s.predicting) physical?.zoomBoard(1 / .86); };
const fieldTools = $("fieldTools");
$("actionTools").onclick = () => {
  fieldTools.open = !fieldTools.open;
  if (fieldTools.open) fieldTools.querySelector("summary").focus();
};
fieldTools.addEventListener("toggle", () => {
  $("actionTools").setAttribute("aria-expanded", String(fieldTools.open));
  if (!fieldTools.open && !document.activeElement?.getClientRects().length) $("actionTools").focus();
});
$("physicalTop").onclick = () => { if (!s.predicting) physical?.overhead(); };
$("physicalReset").onclick = () => { if (!s.predicting) physical?.reset(); };
function refitBoard() {
  const game = $("gameScreen");
  if (!s || game.hidden) return;
  const style = getComputedStyle(game);
  const stacked = style.getPropertyValue("--side-by-side").trim() !== "1";
  const height = selector => game.querySelector(selector).getBoundingClientRect().height;
  const gap = parseFloat(style.rowGap) || 0;
  const notes = game.querySelector(".learning-dock");
  const chrome = game.getBoundingClientRect().top + scrollY + parseFloat(style.paddingTop) + parseFloat(style.paddingBottom);
  const reserved = (notes.open ? 0 : notes.offsetHeight) + height(".cover-viz") + gap * (stacked ? 5 : 2) +
    (stacked ? height(".game-brief") + height(".game-rail") : 0);
  const budget = Math.max(148, Math.floor(Math.min(innerHeight, visualViewport?.height ?? innerHeight) - chrome - reserved - 2));
  const value = `${budget}px`;
  if (game.style.getPropertyValue("--stage-budget") !== value) game.style.setProperty("--stage-budget", value);
  renderer.resize(s.w);
}
const refit = () => {
  cancelAnimationFrame(resizeFrame);
  resizeFrame = requestAnimationFrame(refitBoard);
};
addEventListener("resize", refit);
addEventListener("orientationchange", refit);
visualViewport?.addEventListener("resize", refit);
if (typeof ResizeObserver === "function") {
  const boardFit = new ResizeObserver(refit);
  for (const selector of [".topbar",".stage",".game-brief",".game-rail",".learning-dock",".cover-viz"]) {
    boardFit.observe(document.querySelector(selector));
  }
}
initLabs({ save, persist, onPlay: play });
const first = LEVELS.findIndex(level => !save.stars[level.id]); load(first < 0 ? 0 : first);

// Localhost-only animation previews never call movement, scoring, or persistence code.
const animationLab = $("animationLab"), developmentHost = ["localhost", "127.0.0.1"].includes(location.hostname);
const debugOptions = new URLSearchParams(location.search);
if (developmentHost && (debugOptions.has("debug") || debugOptions.has("preview"))) {
  const mochiSelect = $("mochiPreview");
  mochiSelect.replaceChildren(...magic.previewPoses.map(name => new Option(name.toLowerCase(), name)));
  $("previewMochi").onclick = () => magic.previewPose(mochiSelect.value);
  $("previewRestoration").onclick = () => {
    previewVictory("boss");
    showRestoration($("chapterRestoration"), CAMPAIGN_CHAPTERS[0], "Animation preview", magic.calm());
  };
  $("debugToggle").hidden = false;
  const openDebug = () => {
    $("settingsDialog").close();
    showScreen("game");
    animationLab.hidden = false;
    animationLab.open = true;
    animationLab.scrollIntoView({ block: "nearest" });
  };
  $("debugToggle").onclick = openDebug;
  const clearIdlePreview = () => { renderer.setIdlePhase(0); stage.classList.remove("idle-two", "idle-three"); };
  const previewVictory = kind => {
    showRestoration($("chapterRestoration"), null);
    const titles = { victory: "World Conquered!", perfect: "Flawless Crossing!", boss: "Chapter Conquered!" }, starCount = kind === "victory" ? 1 : 3;
    $("ov").className = `result-dialog ${kind === "victory" ? "clear" : kind}`; $("stars").textContent = "★".repeat(starCount) + "☆".repeat(3 - starCount);
    $("resultTitle").textContent = titles[kind]; $("res").textContent = "Animation preview · gameplay and saved progress are unchanged";
    $("victoryLevel").textContent = s.w.name; $("victoryRank").textContent = currentRank().name; $("victoryProgress").style.width = "0";
    $("nextWorld").textContent = "";
    $("rewards").innerHTML = '<span class="reward-chip">Visual preview only</span>'; $("why").textContent = s.w.why;
    $("next").style.display = "none"; $("again").style.display = "none"; openResult();
  };
  animationLab.addEventListener("click", event => {
    const action = event.target.closest("[data-preview]")?.dataset.preview; if (!action) return;
    markActivity();
    if (action === "cursor") {
      const rect = stage.getBoundingClientRect(); cursorPosition.x = rect.width * .25; cursorPosition.y = rect.height * .35; cursorTarget.x = rect.width * .72; cursorTarget.y = rect.height * .62; cursorRunning = true; stage.classList.add("cursor-active"); cancelAnimationFrame(cursorFrame); cursorFrame = requestAnimationFrame(animateCursor); clickBurst(cursorTarget.x, cursorTarget.y);
    } else if (action === "tile") {
      const cell = { ...s.pos }; renderer.setHover(cell); renderer.clickRipple(cell); setTimeout(() => renderer.setHover(null), 1800);
    } else if (action === "blink" || action === "firefly") {
      const phase = action === "blink" ? 1 : 2; action === "blink" ? renderer.previewBlink() : renderer.setIdlePhase(phase); stage.classList.toggle("idle-two", phase === 2); setTimeout(clearIdlePreview, 3500);
    } else if (action === "seam" || action === "twist") renderer.previewSeam(action === "twist");
    else previewVictory(action);
  });
  const requestedPreview = debugOptions.get("preview");
  if (requestedPreview) setTimeout(() => {
    openDebug();
    animationLab.querySelector(`[data-preview="${CSS.escape(requestedPreview)}"]`)?.click();
  }, 180);
}
let frameId;
function loop(time) {
  if (!document.hidden) {
    const blocked = modalOpen();
    const expeditionScene = physical && blocked ? advanced.physicalView() : null;
    if (expeditionScene) {
      physical.mount(expeditionScene.host, "advanced", expeditionScene.worlds, expeditionScene.chapter);
      physical.frame(time, expeditionScene.states, 360, renderer.reducedMotion, renderer.effects.quality);
    } else if (physical?.mode === "advanced") syncPhysical();
    renderer.effectsPaused = blocked || tutorialActive || document.body.dataset.ambient === "false";
    if (!blocked && screen === "game") {
      const animation = s.anim;
      if (physical?.mode === "board") {
        const duration = renderer.moveDuration(animation?.wrapped);
        physical.frame(time, s, duration, renderer.reducedMotion, renderer.effects.quality, magic.companionVisual());
        renderer.activeSeamKey = "";
        if (animation && time - animation.t >= duration) { s.anim = null; s.landedAt = time; }
      } else renderer.draw(s, time);
      if (s.pulseUntil && time >= s.pulseUntil) {
        s.pulseUntil = 0;
        $("worldPulse").setAttribute("aria-pressed", "false");
      }
      if (renderer.activeSeamKey && renderer.activeSeamKey !== previousSeamKey && !tutorialActive && !s.w?.hidden) sfx.seam();
      previousSeamKey = renderer.activeSeamKey;
      if (animation && !s.anim) sfx.landing(Math.max(-.55, Math.min(.55, s.pos.x / Math.max(1, s.w.W - 1) - .5)));
      if (animation?.wrapped && !s.anim) {
        s.portalAfter = { dx: animation.dx, dy: animation.dy, until: time + 240 };
        if (animation.reaction === "HAPPY") sfx.predict();
        if (animation.reaction === "CONFUSED") sfx.missed();
        magic.onGame("exit", { reaction: animation.reaction });
      }
      if (s.won && !s.anim && !s.shown) finishWin();
      if (!s.anim && queuedDirection) {
        const direction = queuedDirection;
        queuedDirection = undefined;
        go(...direction);
      }
    } else if (!blocked && screen === "home" && physical?.mode) {
      const calm = magic.calm() || document.body.dataset.ambient === "false";
      if (physical.mode === "menu" && mochiCelebrationPending) {
        physical.mochiCelebrateUntil = time + 1450;
        mochiCelebrationPending = false;
      }
      if (physical.mode === "mochi" && mochiLab.turntable && !calm) physical.azimuth = time * .0008;
      physical.frame(time, null, 0, calm, renderer.effects.quality, magic.companionVisual(), mochiLab);
      if (physical.mode === "mochi" && time >= mochiStatsAt) {
        mochiStatsAt = time + 300;
        const model = physical.mochi;
        $("mochi3dStats").textContent = `Procedural mesh · ${model.triangles.toLocaleString()} triangles · ${model.bones} skin bones · ${model.joints} articulated joints · ${model.clips.length} clips · ${model.state} · ${model.interval.toFixed(1)} ms frame interval · vertex color, no textures`;
      } else if (physical.mode === "menu" && mochiTrackingRequested && time >= mochiStatsAt) {
        mochiStatsAt = time + 120;
        const { x, speed, yaw } = physical.mochiMotion;
        Object.assign(physical.canvas.dataset, { mochiX: x.toFixed(3), mochiSpeed: speed.toFixed(3),
          mochiYaw: yaw.toFixed(3), mochiClip: physical.mochi.state, mochiBehavior: physical.mochiBehavior,
          mochiTargets: JSON.stringify([1.1, 5.55].map(x => physical.projectMenuPath(x))) });
      }
    } else if (!blocked && physical?.mode === "atlas") {
      physical.frame(time, { progress: atlasProgress, selected: $("chapters").value }, 0, magic.calm(), renderer.effects.quality);
    } else if (!blocked && physical?.mode === "room") {
      physical.frame(time, { ...observatory.spatialState(), ...roomSignal }, 0, magic.calm(), renderer.effects.quality, magic.companionVisual());
    } else if (blocked) {
      queuedDirection = undefined;
    }
    magic.frame(time, { blocked, focused: screen === "game" && (tutorialActive || s.predicting || s.scene === "intro") });
  }
  if (!document.hidden) frameId = requestAnimationFrame(loop);
}
// The run is initialized before the first rendered frame.
(function loopStart() { loop(performance.now()); })();
island.addEventListener("pointerenter", startPhysical, { once: true });
island.addEventListener("pointerdown", startPhysical, { once: true });
if (mochiLabRequested) startPhysical();
$("dioramaLoading").hidden = true;
document.addEventListener("visibilitychange", () => {
  document.body.toggleAttribute("data-page-paused", document.hidden);
  if (document.hidden) queuedDirection = undefined;
  cancelAnimationFrame(frameId);
  if (!document.hidden) frameId = requestAnimationFrame(loop);
});
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
