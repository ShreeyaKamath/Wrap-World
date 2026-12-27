import { DIRECTIONS, echoPosition, isGoal, step, traceBeam } from "../engine/index.js";
import { LEVELS, ONBOARDING } from "../levels/index.js";
import { validateLevel } from "../levels/schema.js";
import { openAtlasProgress } from "../save/atlas-progress.js";
import { activateAudio, setAudioPreferences, setMuted, sfx } from "../audio-session.js";
import { PaperBoard, sideName } from "../render2d/board.js";
import { createRun, describeRun, foldTiming, previewRoute } from "./session.js";
import { mountSurfaceView } from "./surface-view.js";
import { mountHomeTorus } from "../render3d/home-torus.js";
import { chapterPapers } from "../render3d/surface.js";
import { compileGluing } from "../engine/gluing.js";
import { observe, possibleSurfaces, suspects } from "../engine/deduction.js";
import { dailyPuzzle } from "../levels/daily.js";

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
const colors = Object.fromEntries(Object.entries({
  ink: "ink", paper: "vellum", sheet: "paper-light", rule: "chart-rule", inkLine: "ink-line",
  rose: "thread-rose", green: "thread-verdigris", blue: "thread-blue", gold: "thread-gold", saffron: "thread-saffron",
  vellum: "vellum", "paper-wax": "paper-wax", "paper-copper": "paper-copper",
  "paper-pearl": "paper-pearl", "paper-glass": "paper-glass"
}).map(([key, token]) => [key, tokenStyle.getPropertyValue(`--${token}`).trim()]));
const foldDuration = Number.parseFloat(tokenStyle.getPropertyValue("--motion-fold"));
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const { progress, persist, complete, completeDaily } = openAtlasProgress(() => localStorage);
const $ = id => document.getElementById(`atlas-${id}`);
const canvas = $("board");
const renderer = new PaperBoard(canvas, colors);
const surfaceView = mountSurfaceView($, colors, {
  calm, quality: () => progress.preferences.quality === "auto" && matchMedia("(max-width: 740px)").matches
    ? "low" : progress.preferences.quality,
  mapOnly: new URLSearchParams(location.search).get("view") === "map"
});
const refreshHome = mountHomeTorus($("home-torus"), $("home-print"), calm, colors);
let run;
let onboarding = false;
let path = [];
let selectedTile;
let pointer;
let status = "";
let moving = false;
let surveyed = false;
let observations = [];
const undisclosed = compileGluing(". . . .");

function applyPreferences() {
  document.documentElement.toggleAttribute("data-large-text", Boolean(progress.preferences.largeText));
  document.documentElement.toggleAttribute("data-left-handed", Boolean(progress.preferences.leftHanded));
  document.documentElement.toggleAttribute("data-calm", calm());
  setAudioPreferences({ playMusic: false, ambience: false });
  setMuted(Boolean(progress.preferences.muted));
  surfaceView.refresh();
  refreshHome();
}

function calm() {
  return reducedMotion.matches || progress.preferences.calm;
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
  const previews = mystery ? [] : directions.map(direction => step(state, direction)).filter(next => next?.crossed);
  renderer.set({
    state: mystery ? { ...state, topology: undisclosed } : state, previews, path, ghost: echoPosition(state),
    beam: !mystery && board.beam && traceBeam(state, board.goal, board.beam.direction),
    tone: colors[chapterPapers[board.chapter - 1]]
  });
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
  clearMotion();
  clearPreview();
  onboarding = guide;
  run = createRun(board);
  surveyed = false;
  observations = [];
  $("landing").hidden = true;
  $("game").hidden = false;
  $("game").toggleAttribute("data-guide", guide);
  $("skip-intro").hidden = !guide;
  $("pause").hidden = guide;
  $("chapter").textContent = guide ? `First crossing · ${introduction.findIndex(entry => entry.id === board.id) + 1} of 3` : chapters[board.chapter - 1];
  $("level-title").textContent = board.name ?? names[board.id];
  $("objective").textContent = goalText(board);
  announce("");
  surfaceView.leave();
  if (!board.mystery) surfaceView.enter(run.state);
  updateSurvey();
  updateBoard();
  canvas.focus();
}

function renderHome() {
  const count = campaign.filter(board => progress.stars[board.id]).length;
  $("progress").textContent = `${count} of ${campaign.length} campaign boards charted`;
  $("daily-streak").textContent = `${progress.daily.streak ?? 0} daily charts in your streak`;
  for (const [index, name] of chapters.entries()) {
    const chapter = index + 1;
    const id = ["flat", "cylinder", "torus", "twist", "bottle", "stitch", "exam"][index];
    if (!$(id)) {
      const section = document.createElement("section");
      const heading = document.createElement("h2");
      heading.textContent = name;
      heading.id = `atlas-region-${id}`;
      section.setAttribute("aria-labelledby", heading.id);
      const strip = document.createElement("div");
      strip.className = "level-strip";
      strip.id = `atlas-${id}`;
      section.append(heading, strip);
      $("landing").querySelector("nav").append(section);
    }
    const buttons = campaign.filter(board => board.chapter === chapter).map((board, index) => {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = String(index + 1).padStart(2, "0");
      const stars = progress.stars[board.id];
      button.toggleAttribute("data-cleared", Boolean(stars));
      button.setAttribute("aria-label", `${button.textContent}. ${board.name ?? names[board.id]}${stars ? `, ${stars} of 3 stars` : ""}`);
      button.onclick = () => start(board);
      return button;
    });
    $(id).replaceChildren(...buttons);
  }
}

function home() {
  clearMotion();
  surfaceView.leave();
  if ($("pause-dialog").open) $("pause-dialog").close();
  if ($("victory").open) $("victory").close();
  $("game").hidden = true;
  $("landing").hidden = false;
  renderHome();
  $("continue").focus();
}

function finish() {
  clearMotion();
  updateBoard();
  const board = run.state.board;
  if (onboarding) progress.onboarding = Math.max(progress.onboarding, introduction.findIndex(entry => entry.id === board.id) + 1);
  const daily = board.id.startsWith("daily-");
  const saved = daily ? completeDaily(Number(board.id.slice(6))) : complete(board.id, run.stars, board.stitches ? {
    moves: run.moves, stitches: board.stitches - run.state.stitches
  } : null);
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
  if (next.crossed) {
    const { from, to, label, flip } = next.crossed;
    announce(`Wrapped ${sideName(from)} to ${sideName(to)} through seam ${label}.${flip ? " Mochi’s glove flipped." : ""}`);
    sfx.wrap({ flipped: flip });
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
  const result = run.hint();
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
  if (!document.querySelector("dialog[open]")) dialog.showModal();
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
$("daily").onclick = () => start(dailyPuzzle(new Date(), { offline: !navigator.onLine }));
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
$("return").onclick = home;
$("next").onclick = advance;
$("victory-home").onclick = home;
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
for (const [control, preference] of [["sound", "muted"], ["calm", "calm"], ["text", "largeText"], ["left", "leftHanded"]]) {
  const input = $(control);
  const invert = control === "sound";
  input.checked = invert ? !progress.preferences[preference] : Boolean(progress.preferences[preference]);
  input.onchange = () => {
    progress.preferences[preference] = invert ? !input.checked : input.checked;
    applyPreferences();
    if (invert && input.checked) activateAudio();
    persist();
  };
}
$("quality").value = progress.preferences.quality;
$("quality").onchange = () => {
  progress.preferences.quality = $("quality").value;
  surfaceView.refresh();
  persist();
};
$("fold-mode").value = progress.preferences.foldMode;
$("fold-mode").onchange = () => {
  progress.preferences.foldMode = $("fold-mode").value;
  surfaceView.skip();
  persist();
};
document.addEventListener("pointerdown", event => { if (event.isTrusted) activateAudio(); }, { passive: true });
document.addEventListener("keydown", event => { if (event.isTrusted) activateAudio(); });
applyPreferences();
renderHome();
$("continue").disabled = false;
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
