import { DIRECTIONS, echoPosition, isGoal, step, traceBeam } from "../engine/index.js";
import { LEVELS, ONBOARDING } from "../levels/index.js";
import { validateLevel } from "../levels/schema.js";
import { openAtlasProgress } from "../save/atlas-progress.js";
import { activateAudio, setAudioPreferences, setMuted, sfx } from "../audio-session.js";
import { PaperBoard, sideName } from "../render2d/board.js";
import { createRun, describeRun, previewRoute } from "./session.js";
import { mountSurfaceView } from "./surface-view.js";
import { mountHomeTorus } from "../render3d/home-torus.js";

const names = {
  "flat-01": "First Steps", "flat-02": "The Open Edge", "flat-03": "Paper Wall", "flat-04": "Around the Corner",
  "flat-05": "Bent Passage", "flat-06": "Two Corridors", "flat-07": "Doorway", "flat-08": "The Long Way",
  "cyl-01": "The First Seam", "cyl-02": "Step and Turn", "cyl-03": "Both Ways", "cyl-04": "The Right Row",
  "cyl-05": "Edge Detour", "cyl-06": "Open Ends", "cyl-07": "There and Back", "cyl-08": "Thread of Light",
  "cyl-09": "Round the Tube", "cyl-10": "The Unrolled Map", "tor-01": "The Second Seam"
};
const chapters = ["Flat Land", "The Cylinder", "The Torus"];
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
const { progress, persist, complete } = openAtlasProgress(() => localStorage);
const $ = id => document.getElementById(`atlas-${id}`);
const canvas = $("board");
const renderer = new PaperBoard(canvas, colors);
const surfaceView = mountSurfaceView($, colors, {
  calm, quality: () => progress.preferences.quality,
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
  const directions = onboarding ? [board.cueDirection] : DIRECTIONS;
  const previews = directions.map(direction => step(state, direction)).filter(next => next?.crossed);
  renderer.set({
    state, previews, path, ghost: echoPosition(state),
    beam: board.beam && traceBeam(state, board.goal, board.beam.direction)
  });
  const surface = state.topology.surface;
  $("surface").textContent = `${surface[0].toUpperCase() + surface.slice(1)} · χ ${state.topology.chi}`;
  $("board-text").textContent = describeRun(state);
  $("moves").textContent = run.moves;
  $("par").textContent = board.par;
  $("undo").disabled = run.moves === 0;
  $("skip-motion").disabled = !moving;
  surfaceView.update(state, move);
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
  if (board.goalRule.loop) return "Circle the cylinder back to your starting tile, then reach the beacon.";
  if (board.beam) return "Reach the beacon where its beam can cross the seam to the receiver.";
  return "Guide Mochi to the beacon.";
}

function start(board, guide = false) {
  clearMotion();
  clearPreview();
  onboarding = guide;
  run = createRun(board);
  $("landing").hidden = true;
  $("game").hidden = false;
  $("game").toggleAttribute("data-guide", guide);
  $("skip-intro").hidden = !guide;
  $("pause").hidden = guide;
  $("chapter").textContent = guide ? `First crossing · ${introduction.findIndex(entry => entry.id === board.id) + 1} of 3` : chapters[board.chapter - 1];
  $("level-title").textContent = names[board.id];
  $("objective").textContent = goalText(board);
  announce("");
  surfaceView.enter(run.state);
  updateBoard();
  canvas.focus();
}

function renderHome() {
  const count = campaign.filter(board => progress.stars[board.id]).length;
  $("progress").textContent = `${count} of ${campaign.length} campaign boards charted`;
  for (const [id, chapter] of [["flat", 1], ["cylinder", 2]]) {
    const buttons = campaign.filter(board => board.chapter === chapter).map((board, index) => {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = String(index + 1).padStart(2, "0");
      const stars = progress.stars[board.id];
      button.toggleAttribute("data-cleared", Boolean(stars));
      button.setAttribute("aria-label", `${button.textContent}. ${names[board.id]}${stars ? `, ${stars} of 3 stars` : ""}`);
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
  const saved = complete(board.id, run.stars);
  $("stars").textContent = `${run.stars} of 3 stars · ${run.moves} ${run.moves === 1 ? "move" : "moves"}${saved ? "" : " · progress could not be saved"}`;
  for (const [index, star] of [...$("star-art").children].entries()) star.toggleAttribute("data-earned", index < run.stars);
  $("lesson").textContent = board.lesson;
  $("next").textContent = !onboarding && board.id === campaign.at(-1).id ? "Return to atlas" : "Next board";
  sfx.goal();
  if ($("surface-dialog").open) $("surface-dialog").close();
  $("victory").showModal();
}

function advance() {
  $("victory").close();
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
  const foldMode = progress.preferences.foldMode;
  const duration = calm() ? 0 : next.crossed ? (foldMode === "off" ? 0 : foldMode === "short" ? 150 : foldDuration) : 90;
  moving = duration > 0;
  updateBoard({ from: before.position, to: next.position, crossed: next.crossed,
    duration: next.crossed && foldMode === "full" && !calm() ? 430 : duration });
  renderer.animate(before.position, next.position, next.crossed,
    duration, finishMotion);
}

function commandsAllowed(fromSheet = false) {
  const dialog = document.querySelector("dialog[open]");
  return !$("game").hidden && (!dialog || (fromSheet && dialog === $("surface-dialog")));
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
  updateBoard();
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
  if (!first) { announce("No route from here. Try Undo or Restart."); return; }
  if (result.stage === 2) { announce(`Try moving ${first}.`); return; }
  let simulated = run.state;
  path = result.path.map(({ move: direction }) => {
    simulated = step(simulated, direction);
    return { direction, position: simulated.position, crossed: simulated.crossed };
  });
  selectedTile = run.state.board.goal;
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
