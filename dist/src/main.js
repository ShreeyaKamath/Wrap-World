import { CHAPTERS, LEVELS } from "./levels.js";
import { advanceState, DIRS, goalSatisfied, initialState, parse, rate, requirementText, shapeName, solve, step, SURFACE_FACTS, topologyFor } from "./engine.js";
import { Renderer } from "./render.js";
import { initLabs } from "./labs.js";
import { sfx, setMuted } from "./audio.js";
import { createMagic } from "./magic.js";
import { setupSky, drawLinks } from "./sky.js";

const $ = id => document.getElementById(id);
const SAVE_KEY = "wrapworld.v2";
const save = (() => { try { return JSON.parse(localStorage.getItem(SAVE_KEY)) || {}; } catch { return {}; } })();
save.stars ||= {}; save.journal ||= {}; save.muted ||= false; save.eulerWins ||= 0;
save.xp ||= 0; save.levelXp ||= {}; save.medals ||= {}; save.achievements ||= {};
const persist = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch {} };
setMuted(save.muted);

const RANKS = [
  { min: 0, name: "Explorer", mark: "I" }, { min: 500, name: "Cartographer", mark: "II" },
  { min: 1200, name: "Geometer", mark: "III" }, { min: 2200, name: "Topologist", mark: "IV" },
  { min: 4000, name: "World Weaver", mark: "V" }
];
const currentRank = () => [...RANKS].reverse().find(rank => save.xp >= rank.min);

const renderer = new Renderer($("c"));
let s, toastTimer;
let screen = "home", tutorialActive = false, tutorialStart = 0;
const resumeIndex = () => Math.max(0, LEVELS.findIndex(level => !save.stars[level.id]));
function showScreen(name) {
  screen = name;
  if (name !== "game") $("animationLab").hidden = true;
  for (const id of ["home", "map", "game"]) $(id + "Screen").hidden = id !== name;
  magic.mount(name);
  if (name === "map") {
    renderNavigation();
    const node = $("worldMap").querySelector('[aria-current="step"]');
    if (node) magic.lookAt((Array.from(node.parentElement.children).indexOf(node) - .5) / 4);
    $("mapScreen").querySelector("h1").focus();
  }
  if (name === "game") {
    renderer.resize(s.w);
    $("c").focus({ preventScroll: true });
  }
  window.scrollTo(0, 0);
}

function startTutorial() {
  tutorialActive = true;
  tutorialStart = s.steps;
  updateTutorial();
}

function stopTutorial() {
  tutorialActive = false;
  $("tutorial").hidden = true;
  save.tutorialSeen = true;
  persist();
}

function updateTutorial() {
  $("tutorial").hidden = !tutorialActive;
  if (!tutorialActive) return;
  const topology = topologyFor(s.w, s);
  $("tutorialText").textContent = topology.x || topology.y
    ? "Matching edges connect. Step through a glowing edge to reach the other side."
    : s.steps === tutorialStart
    ? "You’re the little traveller. Move with arrows, WASD, or the pad."
    : "Reach the glowing beacon. The next world connects its edges.";
}
let lastInteraction = performance.now(), idlePhase = 0;
const stage = document.querySelector(".stage"), cursor = $("stageCursor"), trailRoot = $("cursorTrail");
const finePointer = matchMedia("(hover: hover) and (pointer: fine)");
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const magic = createMagic({ save, persist, renderer, systemMotion: reducedMotion, finePointer });
setupSky(CHAPTERS, magic.calm);
const trailDots = Array.from({ length: 6 }, () => {
  const dot = document.createElement("i"); trailRoot.append(dot); return dot;
});
let cursorFrame, trailIndex = 0, lastTrail = 0, cursorRunning = false;
const cursorTarget = { x: 0, y: 0 }, cursorPosition = { x: 0, y: 0 };

function modalOpen() { return Boolean(document.querySelector("dialog[open]")); }
function markActivity() {
  lastInteraction = performance.now();
  if (idlePhase) { idlePhase = 0; renderer.setIdlePhase(0); stage.classList.remove("idle-two", "idle-three"); }
}

setInterval(() => {
  if (document.hidden || magic.calm() || document.body.dataset.ambient === "false" || modalOpen() || s?.anim || s?.won) return;
  const elapsed = performance.now() - lastInteraction;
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
  cursorTarget.x = x; cursorTarget.y = y;
  if (!cursorRunning) { cursorPosition.x = x; cursorPosition.y = y; cursorRunning = true; stage.classList.add("cursor-active"); cursorFrame = requestAnimationFrame(animateCursor); }
  document.documentElement.style.setProperty("--pointer-x", `${(x / rect.width - .5) * 2}`);
  document.documentElement.style.setProperty("--pointer-y", `${(y / rect.height - .5) * 2}`);
});
stage.addEventListener("pointerdown", event => {
  const rect = stage.getBoundingClientRect(); clickBurst(event.clientX - rect.left, event.clientY - rect.top);
  if (s) renderer.clickRipple(renderer.cellAt(event.clientX, event.clientY, s.w));
});

function closeResult() {
  if ($("ov").open) $("ov").close();
  document.body.classList.remove("celebrating");
}
$("ov").addEventListener("close", () => {
  if (!$("ov").open) magic.mount(screen);
});

function openResult() {
  if (!$("ov").open) $("ov").showModal();
  requestAnimationFrame(() => { $("victoryProgress").style.width = `${LEVELS.filter(level => save.stars[level.id]).length / LEVELS.length * 100}%`; });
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
    collected: [...s.collected], wind: { ...s.wind }, word: s.word, insight: s.insight, detectiveSolved: s.detectiveSolved, phase: s.phase };
}

function applyModel(next) {
  for (const key of ["pos", "orientation", "hasCrystal", "keys", "collected", "wind", "word", "insight", "detectiveSolved", "phase"]) s[key] = next[key];
}

function clone(value) { return JSON.parse(JSON.stringify(value)); }

function snapshot() {
  return { model: model(), enemies: clone(s.enemies), steps: s.steps, trail: clone(s.trail), evidence: [...s.evidence],
    sheet: s.sheet, ghostIndex: s.ghostIndex, mistakes: s.mistakes, prediction: s.prediction ? { ...s.prediction } : null,
    charge: s.charge, streak: s.streak, scanTargets: clone(s.scanTargets) };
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
  const custom = typeof target === "object", level = custom ? target : LEVELS[target], index = custom ? -1 : target;
  const w = parse(level), solved = solve(w);
  if (!solved) throw new Error(`${level.name} is not solvable`);
  const base = initialState(w);
  s = {
    ...base, i: index, custom, w, par: solved.dist, steps: 0, hist: [], trail: [], anim: null, bump: null,
    won: false, lost: false, shown: false, hinted: false, hintDir: null, revealed: !w.hidden,
    mistakes: 0, prediction: null, predicting: false, evidence: [], sheet: 0, charge: 1, streak: 0, scanTargets: [],
    enemies: (w.enemies || []).map(enemy => ({ ...enemy, routeIndex: 0 })),
    ghostPositions: w.race ? buildGhostPositions(w, solved.path) : [], ghostIndex: 0, ghostPos: w.race ? { ...w.start } : null
  };
  closeResult(); $("surfaceGuess").value = ""; $("hint").hidden = true;
  $("conceptPanel").open = false; $("evidencePanel").open = Boolean(w.detective);
  renderer.setHover(null); renderer.hoverSeam = null;
  renderer.resize(w); ui();
}

function renderNavigation() {
  const completed = LEVELS.filter(level => save.stars[level.id]).length;
  $("progressBar").style.width = `${completed / LEVELS.length * 100}%`;
  $("progressText").textContent = `${completed} / ${LEVELS.length} levels solved`;
  if (screen !== "map") return;
  $("worldMap").replaceChildren(...CHAPTERS.map(chapter => {
    const region = document.createElement("section");
    region.className = "map-region";
    region.dataset.chapter = chapter.id;
    const levels = LEVELS.filter(level => level.chapter === chapter.id);
    const solved = levels.filter(level => save.stars[level.id]).length;
    region.classList.toggle("mastered", solved === levels.length);
    const title = document.createElement("h2");
    title.textContent = chapter.name;
    const progress = document.createElement("p");
    progress.textContent = `${solved} of ${levels.length} solved · ${levels.reduce((sum, level) => sum + (save.stars[level.id] || 0), 0)} stars`;
    const path = document.createElement("div");
    path.className = "map-path";
    path.append(drawLinks(levels, save.stars));
    levels.forEach((level, position) => {
      const index = LEVELS.indexOf(level);
      const button = document.createElement("button");
      const stars = save.stars[level.id] || 0;
      button.className = "map-node";
      button.classList.toggle("boss-node", position === levels.length - 1);
      button.classList.toggle("cleared", stars > 0);
      button.classList.toggle("perfect", stars === 3);
      if (index === (s.won ? resumeIndex() : s.i)) button.setAttribute("aria-current", "step");
      button.innerHTML = `<span class="node-token" aria-hidden="true">${position === levels.length - 1 ? "✷" : "✦"}</span><strong>${level.name}</strong><span class="node-stars" aria-label="${stars} stars">${"★".repeat(stars)}${"☆".repeat(3 - stars)}</span>`;
      button.title = level.objective;
      button.onclick = () => {
        $("previewTitle").textContent = level.name;
        $("previewObjective").textContent = level.objective;
        const difficulty = position === levels.length - 1 ? "Boss" : chapter.id < 3 ? "Explorer" : chapter.id < 5 ? "Advanced" : "Expert";
        $("previewStatus").textContent = `${chapter.name} · ${difficulty} · ${stars ? `Cleared, ${stars}/3 stars` : "Unsolved"}`;
        $("playLevel").onclick = () => {
          $("levelPreview").close();
          play(index);
        };
        $("levelPreview").showModal();
      };
      path.append(button);
    });
    region.append(title, progress, path);
    return region;
  }));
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
  const chapter = CHAPTERS.find(item => item.id === s.w.chapter) || CHAPTERS.at(-1);
  const rank = currentRank(), boss = !s.custom && (s.i + 1) % 4 === 0;
  document.body.classList.toggle("phase-world", Boolean(s.w.phases));
  $("chapterName").textContent = s.custom ? "Seam Forge experiment" : `Chapter ${chapter.id} · ${chapter.name}`;
  $("levelTitle").textContent = s.w.name; $("worldChip").textContent = `${s.w.phases ? `phase ${s.phase + 1} · ` : ""}world: ${visibleWorld}`;
  $("bossBadge").style.display = boss ? "inline-flex" : "none";
  $("hint").textContent = s.w.hint;
  $("objective").textContent = s.i === 0 ? "Reach the glowing beacon." : s.w.objective;
  $("objective").title = requirementText(s.w.goalRule);
  const bonuses = [
    ["Par route", s.steps <= s.par], ["No hints", !s.hinted],
    ...(s.w.predict ? [["Perfect predictions", s.mistakes === 0]] : []),
    ...(boss ? [["Boss clear", true]] : [])
  ];
  $("bonusTrack").replaceChildren(...bonuses.map(([label, active]) => {
    const chip = document.createElement("span"); chip.className = active ? "active" : "missed"; chip.textContent = label; return chip;
  }));
  $("st").textContent = s.steps; $("par").textContent = s.par; $("insight").textContent = s.insight;
  $("keys").textContent = s.keys; $("orientation").textContent = s.orientation > 0 ? "→" : "←"; $("wind").textContent = `${s.wind.x},${s.wind.y}`;
  $("phaseMetric").style.display = s.w.phases ? "grid" : "none"; $("phase").textContent = `${s.phase + 1}/${s.w.phases?.length || 1}`;
  $("chargeText").textContent = `${s.charge} / 3`; $("chargeBar").style.width = `${s.charge / 3 * 100}%`;
  $("scanBtn").disabled = s.charge < 2; $("streakText").textContent = s.streak ? `${s.streak}× prediction streak` : "No streak";
  $("scanBtn").title = s.charge < 2 ? "Requires two charges. Cross seams to recharge." : "Reveal nearby seam landings";
  $("scanBtn").hidden = !s.w.predict && !s.w.detective;
  document.querySelector(".charge-panel").hidden = $("scanBtn").hidden;
  for (const [id, visible] of [
    ["keys", s.keys || s.w.items.some(item => item.kind === "key")],
    ["orientation", s.orientation < 0 || s.w.doubleCover],
    ["wind", s.wind.x || s.wind.y],
    ["insight", s.w.predict]
  ]) $(id).parentElement.hidden = !visible;
  $("rankName").textContent = rank.name; $("rankOrb").textContent = rank.mark; $("xpText").textContent = `${save.xp} XP`;
  $("mute").textContent = save.muted ? "Sound off" : "Sound on";
  $("predictBtn").style.display = s.w.predict ? "" : "none";
  document.body.classList.toggle("predicting", Boolean(s.predicting));
  $("predictBtn").classList.toggle("active", s.predicting); $("predictBtn").setAttribute("aria-pressed", String(s.predicting));
  $("predictBtn").textContent = s.predicting
    ? s.predictionDraft ? "Confirm prediction" : "Choose a cell"
    : s.pendingCross && s.prediction ? "Cross seam"
      : s.prediction ? "Change prediction" : "Predict landing";
  $("detectiveTools").style.display = s.w.detective ? "flex" : "none";
  $("coverViz").style.display = s.w.doubleCover ? "grid" : "none";
  $("sheetA").classList.toggle("active", s.sheet === 0); $("sheetB").classList.toggle("active", s.sheet === 1);
  const fact = SURFACE_FACTS[world];
  $("conceptTitle").textContent = s.revealed ? world : "Inference from experiments";
  $("conceptText").textContent = s.revealed ? (fact?.fact || s.w.why) : "The seam colours are hidden. Compare departure, landing, and orientation after each experiment before naming the world.";
  $("gameAnnouncements").textContent = `${s.w.name}. ${s.steps} steps, par ${s.par}.`;
  renderEvidence(); renderNavigation(); updateTutorial();
}

function addEvidence(text) { s.evidence.push(text); renderEvidence(); }

function moveEnemies() {
  for (const enemy of s.enemies) {
    const name = enemy.route[enemy.routeIndex % enemy.route.length], direction = DIRS[name]; enemy.routeIndex++;
    const next = step(s.w, enemy.x, enemy.y, ...direction, s);
    if (next) { enemy.x = next.x; enemy.y = next.y; }
  }
  return s.enemies.some(enemy => enemy.x === s.pos.x && enemy.y === s.pos.y);
}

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
  if (s.won || s.lost || s.anim || s.predicting) return;
  s.hintDir = null;
  const geometric = step(s.w, s.pos.x, s.pos.y, dx, dy, s);
  if (!geometric) { s.bump = { dx, dy, t: performance.now() }; sfx.bump(); showToast("That route is blocked."); return; }
  if (geometric.wrapped && s.w.predictionRequired && !s.prediction) {
    s.pendingCross = [dx, dy]; sfx.bump();
    showToast("Predict the landing cell before crossing this seam."); ui(); return;
  }

  const previous = snapshot(), base = model();
  let predictionConfirmed = false;
  if (geometric.wrapped && s.w.predict && s.prediction) {
    const correct = s.prediction.x === geometric.x && s.prediction.y === geometric.y;
    if (correct) { base.insight++; s.streak++; s.charge = Math.min(3, s.charge + 1); predictionConfirmed = true; showToast(`Prediction confirmed — ${s.streak}× streak.`); }
    else {
      s.mistakes++; s.streak = 0;
      s.missedLanding = { ...s.prediction, until: performance.now() + 950 };
      showToast(`Prediction missed. Watch where the traveller lands: column ${geometric.x + 1}, row ${geometric.y + 1}.`);
    }
    s.prediction = null; s.predicting = false;
  }
  const next = advanceState(s.w, base, dx, dy);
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
  if (geometric.wrapped) magic.react("PORTAL_ENTER");
  const newItem = next.collected.find(id => !s.collected.includes(id));
  applyModel(next); s.steps++;
  if (tutorialActive && geometric.wrapped) stopTutorial();
  if (next.phaseChanged) { addEvidence(`Phase switch activated: topology changed to ${shapeName(topologyFor(s.w, next))}.`); sfx.phase(); showToast("World phase changed — every seam has been recalculated."); }
  if (geometric.wrapped) s.charge = Math.min(3, s.charge + 1);
  if (geometric.flipped) s.sheet = 1 - s.sheet;
  if (geometric.flipped && !s.w.predict) showToast("Twisted seam · Your orientation flipped.");
  if (geometric.wrapped) {
    const axisName = geometric.axis === "x" ? "horizontal" : "vertical";
    addEvidence(`${axisName} seam: (${previous.model.pos.x + 1},${previous.model.pos.y + 1}) → (${s.pos.x + 1},${s.pos.y + 1})${geometric.flipped ? "; orientation reversed" : "; orientation preserved"}.`);
  }
  if (newItem) { s.charge = Math.min(3, s.charge + 1); sfx.collect(); showToast(s.w.items.find(item => item.id === newItem)?.kind === "crystal" ? "Orientation crystal collected — charge restored." : "Topology key collected — charge restored."); }
  if (!newItem && !next.phaseChanged) predictionConfirmed ? sfx.predict() : geometric.wrapped ? sfx.wrap() : sfx.move();

  const atGoal = s.pos.x === s.w.goal.x && s.pos.y === s.w.goal.y;
  if (atGoal && goalSatisfied(s.w, s)) { s.won = true; s.revealed = true; }
  else if (atGoal) showToast(`Beacon locked: ${requirementText(s.w.goalRule)}.`);

  const steppedOntoPatrol = s.enemies.some(enemy => enemy.x === s.pos.x && enemy.y === s.pos.y);
  if (!s.won && (steppedOntoPatrol || moveEnemies())) lose("A patrol reached your cell.");
  if (s.w.race && !s.won && !s.lost) {
    s.ghostIndex = Math.min(s.ghostIndex + 1, s.ghostPositions.length - 1); s.ghostPos = s.ghostPositions[s.ghostIndex];
    if (s.ghostPos.x === s.w.goal.x && s.ghostPos.y === s.w.goal.y) lose("The solver ghost reached the beacon first. Find a geodesic route.");
  }
  ui();
}

function undo() {
  if (!s.hist.length || s.anim) return;
  const previous = s.hist.pop(); applyModel(previous.model); s.enemies = clone(previous.enemies); s.steps = previous.steps;
  s.trail = clone(previous.trail); s.evidence = [...previous.evidence]; s.sheet = previous.sheet; s.ghostIndex = previous.ghostIndex;
  s.ghostPos = s.w.race ? s.ghostPositions[s.ghostIndex] : null; s.mistakes = previous.mistakes; s.prediction = previous.prediction;
  s.charge = previous.charge; s.streak = previous.streak; s.scanTargets = clone(previous.scanTargets);
  s.won = false; s.lost = false; s.shown = false; closeResult(); ui();
}

function hint() {
  $("hint").hidden = false;
  const result = solve(s.w, s.pos, model());
  if (result?.first) { s.hintDir = result.first; s.hinted = true; showToast("The gold marker shows one optimal next move."); }
  else showToast("No solver route from this state. Undo or restart.");
}

function scan() {
  if (s.won || s.lost || s.anim) return;
  if (s.charge < 2) { showToast("Build two topology charge by wrapping, predicting, or collecting artifacts."); return; }
  const targets = Object.values(DIRS).map(direction => step(s.w, s.pos.x, s.pos.y, ...direction, s)).filter(result => result?.wrapped);
  if (!targets.length) { showToast("Move beside a seam to scan its landing points."); return; }
  s.charge -= 2;
  s.scanTargets = targets.filter((target, index, all) => all.findIndex(other => other.x === target.x && other.y === target.y) === index).map(target => ({ x: target.x, y: target.y }));
  addEvidence(`Topology scan mapped ${s.scanTargets.length} seam landing${s.scanTargets.length === 1 ? "" : "s"} from this cell.`);
  sfx.scan(); showToast("Scan complete. Violet markers show exact seam landings."); ui();
}

function finishWin() {
  if (tutorialActive && s.i !== 0) stopTutorial();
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
  let gainedXp = 0, newAchievements = [];
  if (!s.custom) {
    save.stars[s.w.id] = Math.max(save.stars[s.w.id] || 0, stars);
    save.journal[shapeName(topologyFor(s.w, s))] = true;
    const levelXp = medals.reduce((total, medal) => total + medal.xp, 0), previousXp = save.levelXp[s.w.id] || 0;
    gainedXp = Math.max(0, levelXp - previousXp); save.levelXp[s.w.id] = Math.max(previousXp, levelXp);
    save.medals[s.w.id] = medals.map(medal => medal.label); save.xp += gainedXp;
    const unlock = (key, label, xp) => { if (!save.achievements[key]) { save.achievements[key] = true; save.xp += xp; gainedXp += xp; newAchievements.push(`${label} +${xp} XP`); } };
    unlock("first_world", "First world mapped", 75);
    const chapterLevels = LEVELS.filter(level => level.chapter === s.w.chapter);
    if (chapterLevels.every(level => save.stars[level.id])) unlock(`chapter_${s.w.chapter}`, `${CHAPTERS.find(chapter => chapter.id === s.w.chapter)?.name} mastered`, 150);
    if (LEVELS.every(level => save.stars[level.id])) unlock("campaign", "Topology campaign complete", 500);
    persist();
  }
  sfx.win(); $("stars").textContent = "★".repeat(stars) + "☆".repeat(3 - stars);
  $("resultTitle").textContent = s.custom ? "World Verified!" : boss ? "Chapter Conquered!" : stars === 3 ? "Flawless Crossing!" : "World Conquered!";
  const predictionResult = s.w.predict ? `${s.insight} confirmed, ${s.mistakes} missed` : "not required";
  $("res").textContent = `${s.steps} steps · par ${s.par} · predictions ${predictionResult} · hints ${s.hinted ? "used" : "none"}`;
  $("victoryLevel").textContent = s.w.name; $("victoryRank").textContent = currentRank().name; $("victoryProgress").style.width = "0";
  $("rewards").innerHTML = s.custom ? '<span class="reward-chip">Solver verified</span>'
    : `<div class="xp-gain">${gainedXp ? `+${gainedXp} XP` : "Best reward already earned"}</div>${medals.map(medal => `<span class="reward-chip">${medal.label}</span>`).join("")}${newAchievements.map(label => `<span class="reward-chip achievement">${label}</span>`).join("")}`;
  $("why").textContent = s.w.why; $("again").textContent = "Replay";
  $("again").style.display = "";
  const intensity = boss ? "boss" : stars === 3 ? "perfect" : stars === 2 ? "par" : "clear";
  $("ov").className = `result-dialog ${intensity}`;
  document.querySelectorAll("#rewards .reward-chip").forEach((badge, index) => badge.style.setProperty("--reward-index", index));
  document.body.classList.add("celebrating"); s.celebrateAt = performance.now();
  $("next").style.display = !s.custom && s.i < LEVELS.length - 1 ? "" : "none"; ui();
  $("nextWorld").textContent = !s.custom && LEVELS[s.i + 1] ? `Next world · ${LEVELS[s.i + 1].name}` : "";
  const completedRun = s;
  setTimeout(() => {
    if (s !== completedRun) return;
    document.body.classList.remove("celebrating");
    if (!s?.won || screen !== "game") return;
    openResult();
    const accessory = boss ? "hat" : stars === 3 ? "crown" : undefined;
    if (accessory && !s.custom) magic.discover(accessory);
    magic.mount("game", true);
    magic.react("CELEBRATE", accessory);
    animateRewardXp();
  }, magic.calm() ? 0 : 620);
}

$("predictBtn").onclick = () => {
  if (s.won || s.lost || s.anim) return;
  if (s.predicting && s.predictionDraft) {
    s.prediction = s.predictionDraft;
    s.predictionDraft = null; s.predicting = false;
    showToast("Prediction set. Cross the seam to test it.");
  } else if (!s.predicting && s.pendingCross && s.prediction) {
    go(...s.pendingCross);
  } else {
    s.predicting = true; s.prediction = null;
    showToast("Choose a landing cell, or use the arrows and Enter.", 3500);
    $("c").focus({ preventScroll: true });
  }
  ui();
};
$("c").addEventListener("click", event => {
  if (!s.predicting) return; const cell = renderer.cellAt(event.clientX, event.clientY, s.w); if (!cell) return;
  s.predictionDraft = cell; showToast(`Selected column ${cell.x + 1}, row ${cell.y + 1}.`); ui();
});
$("submitGuess").onclick = () => {
  if (!s.w.detective || s.detectiveSolved) return;
  const guess = $("surfaceGuess").value.toLowerCase(), answer = s.w.answer.toLowerCase();
  if (!guess) { showToast("Choose a surface hypothesis first."); return; }
  if (guess === answer) {
    s.detectiveSolved = true; s.revealed = true; addEvidence(`Hypothesis confirmed: ${s.w.answer}.`); sfx.unlock(); showToast("Hypothesis confirmed. The hidden seams are revealed.");
    if (s.pos.x === s.w.goal.x && s.pos.y === s.w.goal.y && goalSatisfied(s.w, s)) s.won = true;
  } else { s.mistakes++; addEvidence(`Hypothesis rejected: ${$("surfaceGuess").value}.`); sfx.bump(); showToast("The evidence does not support that surface."); }
  ui();
};

$("next").onclick = () => {
  const teachSeam = tutorialActive && s.i === 0;
  play(s.i + 1);
  if (teachSeam) startTutorial();
};
$("again").onclick = () => load(s.custom ? s.w : s.i);
$("reset").onclick = () => load(s.custom ? s.w : s.i); $("undo").onclick = undo; $("hintBtn").onclick = hint;
$("scanBtn").onclick = scan;
$("closeResult").onclick = closeResult;
$("resultLevels").onclick = () => {
  closeResult(); showScreen("map");
};
function play(index) {
  tutorialActive = false;
  load(index);
  showScreen("game");
  if (index === 0 && !save.tutorialSeen) startTutorial();
}
document.querySelector(".brand").onclick = event => {
  event.preventDefault(); showScreen("home");
};
$("continueBtn").onclick = () => {
  if (s.custom || s.won || s.lost || !s.steps) play(resumeIndex());
  else showScreen("game");
};
$("chooseBtn").onclick = $("levelsBtn").onclick = () => showScreen("map");
$("closePreview").onclick = () => $("levelPreview").close();
$("settingsBtn").onclick = () => $("settingsDialog").showModal();
$("closeSettings").onclick = () => $("settingsDialog").close();
$("tutorialSkip").onclick = stopTutorial;
$("replayTutorial").onclick = () => {
  $("settingsDialog").close();
  play(0);
  startTutorial();
};
$("howBtn").onclick = () => $("howDialog").showModal();
$("closeHow").onclick = () => $("howDialog").close();
$("mute").onclick = () => { save.muted = !save.muted; setMuted(save.muted); persist(); ui(); };
document.querySelectorAll("[data-d]").forEach(button => button.onclick = () => go(...button.dataset.d.split(",").map(Number)));

addEventListener("keydown", event => {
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
  if (direction) { event.preventDefault(); go(...direction); }
  else if (key === "z") undo(); else if (key === "r") load(s.custom ? s.w : s.i); else if (key === "h") hint(); else if (key === "q") scan();
  else if (key === "enter" && s.won && s.i < LEVELS.length - 1) load(s.i + 1);
});

let swipeX, swipeY;
$("c").addEventListener("touchstart", event => { swipeX = event.touches[0].clientX; swipeY = event.touches[0].clientY; }, { passive: true });
$("c").addEventListener("touchend", event => {
  const touch = event.changedTouches[0], dx = touch.clientX - swipeX, dy = touch.clientY - swipeY;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 20) return;
  Math.abs(dx) > Math.abs(dy) ? go(Math.sign(dx), 0) : go(0, Math.sign(dy));
}, { passive: true });

let resizeFrame;
const refit = () => {
  cancelAnimationFrame(resizeFrame);
  resizeFrame = requestAnimationFrame(() => { if (s) renderer.resize(s.w); });
};
addEventListener("resize", refit);
addEventListener("orientationchange", refit);
new ResizeObserver(refit).observe(document.querySelector(".stage"));
initLabs({ save, persist, onPlay: play });
const first = LEVELS.findIndex(level => !save.stars[level.id]); load(first < 0 ? 0 : first);

// Localhost-only animation previews never call movement, scoring, or persistence code.
const animationLab = $("animationLab"), developmentHost = ["localhost", "127.0.0.1"].includes(location.hostname);
if (developmentHost) {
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
  const requestedPreview = new URLSearchParams(location.search).get("preview");
  if (requestedPreview) setTimeout(() => {
    openDebug();
    animationLab.querySelector(`[data-preview="${CSS.escape(requestedPreview)}"]`)?.click();
  }, 180);
  const playtest = new URLSearchParams(location.search).get("playtest"), savedBeforePlaytest = localStorage.getItem(SAVE_KEY);
  if (playtest) showScreen("game");
  if (playtest === "seam" || playtest === "victory") {
    setTimeout(() => load(1), 180); setTimeout(() => go(1, 0), 430);
  } else if (playtest === "twist") {
    setTimeout(() => load(4), 180);
    const directions = [[0,1],[0,1],[0,1],[1,0]];
    const runPath = () => {
      if (s?.anim) { setTimeout(runPath, 40); return; }
      const direction = directions.shift(); if (!direction) return;
      go(...direction); setTimeout(runPath, 460);
    };
    setTimeout(runPath, 430);
  }
  if (playtest) setTimeout(() => savedBeforePlaytest == null ? localStorage.removeItem(SAVE_KEY) : localStorage.setItem(SAVE_KEY, savedBeforePlaytest), 4200);
}
(function loop(time) {
  if (!document.hidden) {
    const blocked = modalOpen();
    renderer.effectsPaused = blocked || tutorialActive || document.body.dataset.ambient === "false";
    if (!blocked && screen === "game") {
      const animation = s.anim;
      renderer.draw(s, time);
      if (animation?.wrapped && !s.anim && !s.won) magic.react(animation.reaction);
      if (s.won && !s.anim && !s.shown) finishWin();
    }
    magic.frame(time, { blocked, focused: screen === "game" && (tutorialActive || s.predicting) });
  }
  requestAnimationFrame(loop);
})(0);
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
