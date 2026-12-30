import { DIRECTIONS, echoPosition, isGoal, step, traceBeam } from "../engine/index.js";
import { LEVELS, ONBOARDING } from "../levels/index.js";
import { validateLevel } from "../levels/schema.js";
import { openAtlasProgress } from "../save/atlas-progress.js";
import { activateAudio, duckFastPlay, isAudioIntent, setAudioPreferences, setChapterAudio, setMuted, sfx } from "../audio-session.js";
import { PaperBoard, sideName } from "../render2d/board.js";
import { createRun, describeRun, foldTiming, previewRoute } from "./session.js";
import { mountSurfaceView } from "./surface-view.js";
import { chapterPapers } from "../render3d/surface.js";
import { compileGluing } from "../engine/gluing.js";
import { observe, possibleSurfaces, suspects } from "../engine/deduction.js";
import { registerUpdates } from "./reliability.js";

const names = {
  "flat-01": "First Steps", "flat-02": "The Open Edge", "flat-03": "Paper Wall", "flat-04": "Around the Corner",
  "flat-05": "Bent Passage", "flat-06": "Two Corridors", "flat-07": "Doorway", "flat-08": "The Long Way",
  "cyl-01": "The First Seam", "cyl-02": "Step and Turn", "cyl-03": "Both Ways", "cyl-04": "The Right Row",
  "cyl-05": "Edge Detour", "cyl-06": "Open Ends", "cyl-07": "There and Back", "cyl-08": "Thread of Light",
  "cyl-09": "Round the Tube", "cyl-10": "The Unrolled Map", "tor-01": "The Second Seam"
};
const chapters = ["Flat Land", "The Cylinder", "The Torus", "The Twist", "The Bottle", "The Stitcher", "Cartographer’s Exam"];
const campaign = LEVELS.map(validateLevel);
const introduction = ONBOARDING.map(validateLevel);
const keys = new Map([
  ["arrowup", "north"], ["w", "north"], ["arrowright", "east"], ["d", "east"],
  ["arrowdown", "south"], ["s", "south"], ["arrowleft", "west"], ["a", "west"]
]);
const tokenStyle = getComputedStyle(document.documentElement);
const colorNames = {
  ink: "ink", paper: "vellum", sheet: "paper-light", rule: "chart-rule", inkLine: "ink-line",
  rose: "thread-rose", green: "thread-verdigris", blue: "thread-blue", gold: "thread-gold", saffron: "thread-saffron",
  vellum: "vellum", "paper-meadow": "paper-meadow", "paper-wax": "paper-wax", "paper-copper": "paper-copper",
  "paper-pearl": "paper-pearl", "paper-glass": "paper-glass"
};
const readColors = () => Object.fromEntries(Object.entries(colorNames).map(([key, token]) =>
  [key, tokenStyle.getPropertyValue(`--${token}`).trim()]));
const colors = readColors();
const foldDuration = Number.parseFloat(tokenStyle.getPropertyValue("--motion-fold"));
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const forcedColors = matchMedia("(forced-colors: active)");
const contrast = matchMedia("(prefers-contrast: more)");
const narrowQuality = matchMedia("(max-width: 740px)");
const lowMemory = navigator.deviceMemory !== undefined && navigator.deviceMemory <= 4;
const save = openAtlasProgress(() => localStorage);
const { progress, persist, complete, completeDaily } = save;
const $ = id => document.getElementById(`atlas-${id}`);
const canvas = $("board");
const renderer = new PaperBoard(canvas, colors);
const query = new URLSearchParams(location.search);
const debug = $("performance");
debug.hidden = query.get("perf") !== "1";
let simpleMode = query.get("simple") === "1";
let updateReady = () => {};
const surfaceView = mountSurfaceView($, colors, {
  calm, quality: () => progress.preferences.quality === "auto" && (narrowQuality.matches || lowMemory)
    ? "low" : progress.preferences.quality,
  mapOnly: simpleMode || query.get("view") === "map", allowView: !simpleMode,
  metrics: debug.hidden ? undefined : ({ frameMs, tier, calls, simplified }) => {
    const bytes = performance.memory?.usedJSHeapSize;
    debug.textContent = `${frameMs.toFixed(1)} ms · ${tier}${simplified ? " · simplified Klein" : ""} · ${calls} draws${bytes ? ` · ${(bytes / 1048576).toFixed(0)} MB heap` : ""}`;
  }
});
let refreshHome = () => {};
let homeArtworkStarted = false;
function scheduleHomeArtwork() {
  if (homeArtworkStarted || calm()) return;
  homeArtworkStarted = true;
  setTimeout(() => {
    const initialize = async () => {
      if ($("landing").hidden || document.hidden || calm()) {
        homeArtworkStarted = false;
        return;
      }
      const { mountHomeTorus } = await import("../render3d/home-torus.js");
      refreshHome = mountHomeTorus($("home-torus"), calm, colors);
    };
    if ("requestIdleCallback" in window) requestIdleCallback(initialize, { timeout: 1500 });
    else initialize();
  }, 1800);
}
let run;
let onboarding = false;
let path = [];
let selectedTile;
let pointer;
let status = "";
let moving = false;
let surveyed = false;
let observations = [];
let timeStarted = null;
let shareText = "";
let lastPalette;
let lastAudibleMove = -Infinity;
let nudgeOnNext = false;
const undisclosed = compileGluing(". . . .");

function applyPreferences() {
  document.documentElement.toggleAttribute("data-large-text", Boolean(progress.preferences.largeText));
  document.documentElement.toggleAttribute("data-left-handed", Boolean(progress.preferences.leftHanded));
  document.documentElement.toggleAttribute("data-calm", calm());
  const palette = forcedColors.matches || contrast.matches ? "high-contrast" : progress.preferences.palette;
  document.documentElement.dataset.palette = palette;
  if (lastPalette !== palette) {
    Object.assign(colors, readColors());
    surfaceView.recolor();
    if (run && !$("game").hidden) updateBoard();
    lastPalette = palette;
  }
  setAudioPreferences({
    master: progress.preferences.master, effects: progress.preferences.effects, music: progress.preferences.music,
    playMusic: progress.preferences.musicOn, ambience: progress.preferences.ambience,
    ambient: progress.preferences.music, gentle: false
  });
  setMuted(simpleMode || Boolean(progress.preferences.muted));
  $("game-sound").disabled = simpleMode;
  $("game-sound").setAttribute("aria-pressed", String(!simpleMode && !progress.preferences.muted));
  $("game-sound").textContent = simpleMode || progress.preferences.muted ? "Sound off" : "Sound on";
  surfaceView.refresh();
  refreshHome();
  if (!$("landing").hidden) scheduleHomeArtwork();
}

function calm() {
  return (progress.preferences.followMotion && reducedMotion.matches) || progress.preferences.calm;
}

function storeTime(resume = false) {
  if (timeStarted !== null) {
    progress.timeMs += Math.round(performance.now() - timeStarted);
    timeStarted = null;
    persist();
  }
  if (resume && !document.hidden && !$("game").hidden && !document.querySelector("dialog[open]") && run && !isGoal(run.state)) {
    timeStarted = performance.now();
  }
}

function announce(message) {
  status = message;
  $("feedback").textContent = message;
  $("sheet-feedback").textContent = message;
}

function updateBoard(move) {
  const { state } = run;
  const { board } = state;
  const mystery = board.mystery && !surveyed;
  const directions = onboarding ? [board.cueDirection] : DIRECTIONS;
  if (!$("surface-dialog").open) {
    const previews = mystery ? [] : directions.map(direction => step(state, direction)).filter(next => next?.crossed);
    renderer.set({
      state: mystery ? { ...state, topology: undisclosed } : state, previews, path, ghost: echoPosition(state),
      beam: !mystery && board.beam && traceBeam(state, board.goal, board.beam.direction),
      tone: colors[chapterPapers[board.chapter - 1]]
    });
  }
  const surface = state.topology.surface;
  $("surface").textContent = mystery ? "Unidentified surface" : `${surface[0].toUpperCase() + surface.slice(1)} · χ ${state.topology.chi}`;
  $("board-text").textContent = mystery ? `Seams hidden. ${board.width} columns and ${board.height} rows. Use the survey probes to test the boundaries.` : describeRun(state);
  $("moves").textContent = run.moves;
  $("par").textContent = board.par;
  $("undo").disabled = run.moves === 0;
  $("skip-motion").disabled = !moving;
  if (!mystery) surfaceView.update(state, move);
  updateStitches();
}

function updateStitches() {
  const { state } = run;
  for (const [name, fromSheet] of [["stitch-tools", false], ["sheet-stitches", true]]) {
    fillStitchControls($(name), state, fromSheet);
  }
}

function fillStitchControls(holder, state, fromSheet) {
  holder.hidden = !state.board.stitches;
  if (holder.hidden) return;
  const heading = document.createElement("p");
  heading.textContent = `${state.stitches} of ${state.board.stitches} stitches left`;
  holder.replaceChildren(heading, ...state.board.edits.map(edit => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = edit.id;
    button.disabled = edit.from !== state.topology.word || !state.stitches;
    button.onclick = () => {
      if (!commandsAllowed(fromSheet) || !run.stitch(edit.id)) return;
      clearMotion();
      clearPreview();
      const { topology } = run.state;
      progress.seen[topology.surface] = true;
      persist();
      announce(`${edit.id}. Now ${topology.surface}, Euler characteristic ${topology.chi}.`);
      const duration = foldTiming(progress.preferences.foldMode, calm(), 360).map;
      updateBoard({ duration });
      if (isGoal(run.state)) finish();
      else if (fromSheet) (holder.querySelector("button:enabled") ?? $("close-surface")).focus();
      else canvas.focus();
    };
    return button;
  }));
}

function updateSurvey() {
  const { board } = run.state;
  const active = Boolean(board.mystery && !surveyed);
  $("survey").hidden = !board.mystery;
  $("game").toggleAttribute("data-survey", active);
  $("guess").hidden = !active;
  $("probes").hidden = !active;
  if (!board.mystery) return;
  $("evidence").replaceChildren(...observations.map(({ probe, result }) => {
    const item = document.createElement("li");
    item.textContent = `${probe.direction} from ${probe.at.x + 1},${probe.at.y + 1}: ${result}.`;
    return item;
  }));
  const budget = document.createElement("p");
  budget.textContent = `${board.mystery.budget - observations.length} probes left`;
  $("probes").replaceChildren(budget, ...board.mystery.probes.map(probe => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = `Probe ${probe.direction} at ${probe.at.x + 1},${probe.at.y + 1}`;
    button.disabled = observations.some(entry => entry.probe === probe) || observations.length >= board.mystery.budget;
    button.onclick = () => {
      observations.push({ probe, result: observe(board, probe) });
      announce(observations.at(-1).result);
      updateSurvey();
      ($("probes").querySelector("button:not([disabled])") ?? $("suspect")).focus();
    };
    return button;
  }));
}

function clearMotion() {
  renderer.stop();
  moving = false;
}

function clearPreview() {
  path = [];
  selectedTile = null;
}

function goalText(board) {
  if (onboarding) return board.cue;
  if (board.mystery && !surveyed) return "Test the edges, then name the surface before moving.";
  if (board.goalRule.laps) return "Take two laps around the striped side seam, return to the start, then reach the beacon.";
  if (board.goalRule.winding) {
    const lap = board.topology.surface === "torus" ? (board.goalRule.winding[0] ? "vertical" : "horizontal") : "sideways";
    return `Make ${Math.max(...board.goalRule.winding)} ${lap} lap${Math.max(...board.goalRule.winding) === 1 ? "" : "s"} and return to your start before the beacon.`;
  }
  if (board.goalRule.loop) return `Return to your starting tile with a ${board.goalRule.loop === "flipped" ? "reversed glove" : "non-contractible loop"}, then find the beacon.`;
  if (board.stitches) return `Re-stitch into a ${board.goalRule.surface}, then reach the beacon.${board.echo ? " Your echo must hold the outlined plate." : ""}`;
  if (board.echo) return "Your echo lags three steps. Let it stand on the outlined plate to open the lock.";
  if (board.idea === "flip") return "Cross the twisted thread and check which hand your glove shows.";
  if (board.beam) return "Reach the beacon where its beam can cross the seam to the receiver.";
  return "Guide Mochi to the beacon.";
}

function start(board, guide = false) {
  storeTime();
  clearMotion();
  clearPreview();
  onboarding = guide;
  run = createRun(board);
  surveyed = false;
  observations = [];
  $("guide-nudge").hidden = !nudgeOnNext;
  nudgeOnNext = false;
  $("landing").hidden = true;
  $("game").hidden = false;
  updateReady();
  $("game").toggleAttribute("data-guide", guide);
  $("skip-intro").hidden = !guide;
  $("pause").hidden = guide;
  const daily = board.id.startsWith("daily-");
  if (!daily) progress.lastLevel = board.id;
  const utcDate = daily ? new Date(Number(board.id.slice(6)) * 86_400_000).toISOString().slice(0, 10) : "";
  $("game").toggleAttribute("data-daily", daily);
  $("chapter").textContent = daily ? `Daily Fold · ${utcDate} UTC${board.offlineDaily ? " · Offline preset" : ""}` :
    guide ? `First crossing · ${introduction.findIndex(entry => entry.id === board.id) + 1} of 3` : chapters[board.chapter - 1];
  $("level-title").textContent = board.name ?? names[board.id];
  $("objective").textContent = goalText(board);
  announce(`${board.name ?? names[board.id]}. ${goalText(board)}`);
  surfaceView.leave();
  if (!board.mystery) {
    progress.seen[board.topology.surface] = true;
    persist();
    surfaceView.enter(run.state);
  }
  setChapterAudio(board.chapter);
  updateSurvey();
  updateBoard();
  canvas.focus();
  storeTime(true);
}

function renderHome() {
  const count = campaign.filter(board => progress.stars[board.id]).length;
  $("progress").textContent = `${count} of ${campaign.length} campaign boards charted`;
  $("daily-streak").textContent = `${progress.daily.streak ?? 0} daily charts in your streak`;
  const introduced = progress.onboarding >= introduction.length;
  $("first-note").hidden = introduced;
  $("continue").textContent = introduced ? "Continue Journey" : "Begin Journey";
  for (const [index, name] of chapters.entries()) {
    const chapter = index + 1;
    const id = ["flat", "cylinder", "torus", "twist", "bottle", "stitch", "exam"][index];
    if (!$(id)) {
      const section = document.createElement("section");
      section.dataset.region = chapter;
      section.style.setProperty("--region-paper", `var(--${chapterPapers[index]})`);
      const heading = document.createElement("h3");
      heading.textContent = name;
      heading.id = `atlas-region-${id}`;
      section.setAttribute("aria-labelledby", heading.id);
      const strip = document.createElement("div");
      strip.className = "level-strip";
      strip.id = `atlas-${id}`;
      const summary = document.createElement("p");
      summary.className = "region-summary";
      section.append(heading, summary, strip);
      $("regions").append(section);
    }
  }
}

function home() {
  storeTime();
  clearMotion();
  surfaceView.leave();
  if ($("pause-dialog").open) $("pause-dialog").close();
  if ($("victory").open) $("victory").close();
  $("game").hidden = true;
  $("landing").hidden = false;
  updateReady();
  renderHome();
  scheduleHomeArtwork();
  $("continue").focus();
}

function finish() {
  storeTime();
  clearMotion();
  updateBoard();
  const board = run.state.board;
  if (onboarding) progress.onboarding = Math.max(progress.onboarding, introduction.findIndex(entry => entry.id === board.id) + 1);
  const daily = board.id.startsWith("daily-");
  const saved = daily ? completeDaily(Number(board.id.slice(6))) : complete(board.id, run.stars, {
    moves: run.moves, ...(board.stitches ? { stitches: board.stitches - run.state.stitches } : {})
  });
  const sharedBoard = daily ? `Daily chart ${new Date(Number(board.id.slice(6)) * 86_400_000).toISOString().slice(0, 10)} UTC` :
    (board.name ?? names[board.id]);
  shareText = `Wrap World · ${sharedBoard} · ${run.stars}/3 stars · ${run.moves} ${run.moves === 1 ? "move" : "moves"}`;
  $("share-note").textContent = "";
  $("stars").textContent = `${run.stars} of 3 stars · ${run.moves} ${run.moves === 1 ? "move" : "moves"}${saved ? "" : " · progress could not be saved"}`;
  for (const [index, star] of [...$("star-art").children].entries()) star.toggleAttribute("data-earned", index < run.stars);
  $("lesson").textContent = board.lesson;
  $("next").textContent = daily || (!onboarding && board.id === campaign.at(-1).id) ? "Return to atlas" : "Next board";
  sfx.goal();
  if ($("surface-dialog").open) $("surface-dialog").close();
  $("victory").showModal();
}

function advance() {
  $("victory").close();
  if (run.state.board.id.startsWith("daily-")) { home(); return; }
  if (onboarding) {
    const next = introduction[introduction.findIndex(entry => entry.id === run.state.board.id) + 1];
    if (next) start(next, true);
    else continueCampaign();
  } else {
    const next = campaign[campaign.findIndex(board => board.id === run.state.board.id) + 1];
    if (next) start(next);
    else home();
  }
}

function continueCampaign() {
  start(campaign.find(board => !progress.stars[board.id]) ?? campaign[0]);
}

function finishMotion() {
  moving = false;
  $("skip-motion").disabled = true;
  if (isGoal(run.state)) finish();
}

function commitMove(direction) {
  const before = run.state;
  const next = run.move(direction);
  clearPreview();
  if (!next) {
    sfx.bump();
    if (status !== "That way is blocked.") announce("That way is blocked.");
    updateBoard();
    return;
  }
  const now = performance.now();
  if (now - lastAudibleMove < 190) duckFastPlay();
  lastAudibleMove = now;
  if (next.crossed) {
    const { from, to, label, flip } = next.crossed;
    announce(`Wrapped ${sideName(from)} to ${sideName(to)} through seam ${label}.${flip ? " Mochi’s glove flipped." : ""}`);
    sfx.wrap({ flipped: flip });
    if (flip && !progress.guideNudged) {
      progress.guideNudged = true;
      nudgeOnNext = isGoal(next);
      $("guide-nudge").hidden = false;
      persist();
    }
  } else if (next.loop !== before.loop && next.loop) {
    announce(`Mochi traced a ${next.loop.name}.`);
  } else {
    sfx.move();
    announce(`Mochi is at column ${next.position.x + 1}, row ${next.position.y + 1}.`);
  }
  const timing = next.crossed ? foldTiming(progress.preferences.foldMode, calm(), foldDuration) :
    { map: calm() ? 0 : 90, surface: calm() ? 0 : 90 };
  const duration = timing.map;
  moving = duration > 0;
  updateBoard({ from: before.position, to: next.position, crossed: next.crossed,
    duration: timing.surface });
  if ($("surface-dialog").open) { finishMotion(); return; }
  renderer.animate(before.position, next.position, next.crossed,
    duration, finishMotion);
}

function commandsAllowed(fromSheet = false) {
  const dialog = document.querySelector("dialog[open]");
  return !$("game").hidden && (!run.state.board.mystery || surveyed) && (!dialog || (fromSheet && dialog === $("surface-dialog")));
}

function move(directions, fromSheet = false) {
  if (!commandsAllowed(fromSheet)) return;
  for (const direction of directions) {
    commitMove(direction);
    if (isGoal(run.state)) break;
  }
}

function undoMove() {
  if (!commandsAllowed() || !run.undo()) return;
  clearMotion();
  clearPreview();
  announce("Move undone.");
  updateBoard({ duration: foldTiming(progress.preferences.foldMode, calm(), 360).map });
}

function hint() {
  if (!commandsAllowed()) return;
  const result = run.hint(progress.preferences.hintStyle === "direct" ? 2 : 1);
  if (result.stage === 1) {
    const { board } = run.state;
    announce(board.goalRule.loop ? "A lap comes back to the starting tile." :
      board.chapter === 1 ? "Look for an open tile leading toward the beacon." : "Match the letters on the sewn edges.");
    return;
  }
  const first = result.path[0]?.move;
  if (result.path[0]?.stitch) { announce(`Try this edit: ${result.path[0].stitch}.`); return; }
  if (!first) { announce("No route from here. Try Undo or Restart."); return; }
  if (result.stage === 2) { announce(`Try moving ${first}.`); return; }
  let simulated = run.state;
  path = [];
  for (const { move: direction } of result.path) {
    if (!direction) break;
    simulated = step(simulated, direction);
    path.push({ direction, position: simulated.position, crossed: simulated.crossed });
  }
  selectedTile = path.at(-1)?.position;
  announce("Follow the dotted route. Tap the beacon to take it.");
  updateBoard();
}

function restart() {
  if (commandsAllowed()) start(run.state.board, onboarding);
}

function showDialog(dialog) {
  if (moving) {
    renderer.stop();
    finishMotion();
  }
  if (!document.querySelector("dialog[open]")) {
    storeTime();
    dialog.showModal();
    sfx.menu(true);
  }
}

canvas.addEventListener("pointerdown", event => {
  if (!commandsAllowed() || !event.isPrimary || event.button !== 0) return;
  canvas.setPointerCapture(event.pointerId);
  pointer = { x: event.clientX, y: event.clientY };
});
canvas.addEventListener("pointercancel", () => { pointer = null; });
canvas.addEventListener("pointerup", event => {
  if (!pointer) return;
  const dx = event.clientX - pointer.x;
  const dy = event.clientY - pointer.y;
  pointer = null;
  if (Math.max(Math.abs(dx), Math.abs(dy)) > 24) {
    move([Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? "west" : "east") : (dy < 0 ? "north" : "south")]);
    return;
  }
  const tile = renderer.pick(event.clientX, event.clientY);
  if (!tile) return;
  if (selectedTile?.x === tile.x && selectedTile?.y === tile.y && path.length) {
    move(path.map(segment => segment.direction));
    return;
  }
  path = previewRoute(run.state, tile);
  selectedTile = tile;
  announce(path.length ? `${path.length} ${path.length === 1 ? "step" : "steps"}. Tap again to follow the dotted route.` :
    "No route to that tile.");
  updateBoard();
});

document.addEventListener("keydown", event => {
  if (!commandsAllowed() || event.ctrlKey || event.metaKey || event.altKey) return;
  const key = event.key.toLowerCase();
  const direction = keys.get(key);
  if (direction) { event.preventDefault(); move([direction]); }
  else if (key === "z") undoMove();
  else if (key === "h") hint();
  else if (key === "r") restart();
  else if (key === "escape") showDialog($("pause-dialog"));
});
for (const button of document.querySelectorAll("[data-move]")) button.onclick = () => move([button.dataset.move]);
for (const button of document.querySelectorAll("[data-sheet-move]")) button.onclick = () => move([button.dataset.sheetMove], true);
$("home").onclick = home;
const startDaily = async () => {
  const { dailyPuzzle } = await import("../levels/daily.js");
  const offline = !navigator.onLine;
  start({ ...dailyPuzzle(new Date(), { offline }), offlineDaily: offline });
};
$("daily").onclick = startDaily;
$("suspect").replaceChildren(...suspects.map(({ surface }) => new Option(surface, surface)));
$("guess").onsubmit = event => {
  event.preventDefault();
  const { board } = run.state;
  const possible = possibleSurfaces(board, observations);
  const answer = $("suspect").value;
  if (!possible.includes(answer)) {
    const topology = suspects.find(candidate => candidate.surface === answer);
    const conflict = observations.find(({ probe, result }) => observe(board, probe, topology) !== result);
    announce(`That surface predicts ${observe(board, conflict.probe, topology)} for the ${conflict.probe.direction} probe. You observed ${conflict.result}. Try again.`);
    return;
  }
  if (possible.length !== 1) { announce("More than one surface fits. Try another edge probe before choosing."); return; }
  if (answer !== board.topology.surface) return;
  surveyed = true;
  progress.seen[answer] = true;
  persist();
  updateSurvey();
  $("objective").textContent = goalText(board);
  surfaceView.enter(run.state);
  updateBoard();
  announce(`Correct: ${answer}. The revealed stitch labels match the recorded landings.`);
  canvas.focus();
};
$("continue").onclick = () => {
  if (progress.onboarding < introduction.length) start(introduction[progress.onboarding], true);
  else continueCampaign();
};
$("skip-intro").onclick = () => {
  progress.onboarding = introduction.length;
  persist();
  continueCampaign();
};
$("replay-intro").onclick = () => {
  $("preferences").close();
  start(introduction[0], true);
};
$("undo").onclick = undoMove;
$("hint").onclick = hint;
$("restart").onclick = restart;
$("pause").onclick = () => showDialog($("pause-dialog"));
$("resume").onclick = () => { $("pause-dialog").close(); canvas.focus(); };
$("pause-restart").onclick = () => { $("pause-dialog").close(); restart(); };
$("pause-settings").onclick = () => { $("pause-dialog").close(); showDialog($("preferences")); };
$("return").onclick = () => { home(); openScreen("world"); };
$("next").onclick = advance;
$("victory-home").onclick = () => { home(); openScreen("world"); };
$("share").onclick = async () => {
  try { await navigator.clipboard.writeText(shareText); $("share-note").textContent = "Result copied."; }
  catch { $("share-note").textContent = shareText; }
};
$("victory").addEventListener("cancel", event => { event.preventDefault(); home(); });
$("skip-motion").onclick = () => {
  surfaceView.skip();
  if (moving) { renderer.stop(); renderer.paint(); finishMotion(); }
};
reducedMotion.addEventListener("change", () => {
  if (calm() && moving) $("skip-motion").click();
  applyPreferences();
});
$("settings").onclick = () => showDialog($("preferences"));
$("close-settings").onclick = () => $("preferences").close();
$("game-sound").onclick = event => {
  if (simpleMode) return;
  progress.preferences.muted = !progress.preferences.muted;
  syncSettings();
  if (isAudioIntent(event, progress.preferences.muted)) activateAudio();
  sfx.button();
  persist();
};
const controls = { sound: "muted", calm: "calm", text: "largeText", left: "leftHanded",
  "follow-motion": "followMotion", ambience: "ambience", "music-on": "musicOn", master: "master", effects: "effects", music: "music",
  quality: "quality", "fold-mode": "foldMode", palette: "palette", "hint-style": "hintStyle" };
function syncSettings() {
  for (const [id, key] of Object.entries(controls)) {
    const input = $(id);
    if (input.type === "checkbox") input.checked = id === "sound" ? !progress.preferences[key] : Boolean(progress.preferences[key]);
    else input.value = progress.preferences[key];
  }
  applyPreferences();
}
for (const [id, key] of Object.entries(controls)) {
  const input = $(id);
  input.addEventListener(input.type === "range" ? "input" : "change", event => {
    progress.preferences[key] = input.type === "checkbox" ? (id === "sound" ? !input.checked : input.checked) :
      input.type === "range" ? Number(input.value) : input.value;
    if (id === "fold-mode" || calm()) surfaceView.skip();
    applyPreferences();
    if (id === "sound" && isAudioIntent(event, progress.preferences.muted)) activateAudio();
    persist();
  });
}
for (const dialog of document.querySelectorAll("dialog")) dialog.addEventListener("close", () => storeTime(true));
$("surface-dialog").addEventListener("close", () => { if (run && !$("game").hidden) updateBoard(); });
document.addEventListener("visibilitychange", () => storeTime(true));
addEventListener("pagehide", () => storeTime());
setInterval(() => { if (timeStarted !== null) storeTime(true); }, 30_000);
const audioIntent = event => { if (isAudioIntent(event, simpleMode || progress.preferences.muted)) activateAudio(); };
document.addEventListener("pointerdown", audioIntent, { passive: true });
document.addEventListener("keydown", audioIntent);
let screens;
async function openScreen(id, surface) {
  screens ??= import("./atlas-screens.js").then(({ mountAtlasScreens }) => mountAtlasScreens($, save, {
    campaign, title: board => board.name ?? names[board.id], start, startDaily, showDialog,
    current: () => progress.lastLevel,
    refresh: () => { syncSettings(); renderHome(); }
  }));
  (await screens).open(id, surface);
}
for (const [trigger, screen] of [["open-atlas", "world"], ["open-guide", "guide"], ["open-stats", "stats"]]) {
  $(trigger).onclick = () => openScreen(screen);
}
$("guide-nudge").onclick = () => openScreen("guide", "Möbius strip");
document.addEventListener("visibilitychange", () => {
  if (!document.hidden && !$("landing").hidden) scheduleHomeArtwork();
});
const universeArt = $("home-print").parentElement;
universeArt.addEventListener("pointermove", event => {
  if (event.pointerType !== "mouse" || calm()) return;
  const bounds = universeArt.getBoundingClientRect();
  universeArt.style.setProperty("--art-x", `${((event.clientX - bounds.left) / bounds.width - .5) * 12}px`);
  universeArt.style.setProperty("--art-y", `${((event.clientY - bounds.top) / bounds.height - .5) * 8}px`);
});
universeArt.addEventListener("pointerleave", () => {
  universeArt.style.removeProperty("--art-x");
  universeArt.style.removeProperty("--art-y");
});
syncSettings();
renderHome();
$("continue").disabled = false;
for (const button of document.querySelectorAll("[data-close-screen]")) {
  button.onclick = () => button.closest("dialog").close();
}
$("about-open").onclick = () => showDialog($("about"));
for (const media of [forcedColors, contrast]) media.addEventListener("change", applyPreferences);
save.subscribe(state => {
  $("restore-save").hidden = state !== "recoverable";
  $("save-status").textContent = ({
    session: "Progress is available for this session. Browser storage is unavailable or full.",
    recoverable: "The saved game could not be read. A backup is available.",
    corrupt: "The saved game could not be read. Its original data is still stored. Play can continue for this session.",
    conflict: "Another tab changed your save. Progress here is available for this session.",
    future: "This save belongs to a newer game version. Play can continue for this session."
  })[state] ?? "";
});
$("restore-save").onclick = () => {
  if (save.recover()) location.reload();
  else $("save-status").textContent = "The backup could not be written. It is still available.";
};
registerUpdates(() => $("game").hidden, $("update"), $("update-note")).then(refresh => {
  updateReady = refresh;
  updateReady();
});
if (!debug.hidden) {
  let previous = performance.now();
  let frame = 16;
  let lastPaint = 0;
  function tick(now) {
    frame = frame * .9 + Math.min(now - previous, 80) * .1;
    previous = now;
    if (now - lastPaint > 250) {
      if ($("surface-panel").hidden) debug.textContent = `${frame.toFixed(1)} ms · 2D · 0 GPU draws`;
      lastPaint = now;
    }
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}
export function enterSimpleMode() {
  simpleMode = true;
  surfaceView.disable();
  setMuted(true);
  if (run && !$("game").hidden) updateBoard();
}
export const diagnosticSettings = () => progress.preferences;
