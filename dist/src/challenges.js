import { DIRS, topologyFor } from "./engine.js";
import { initialDemo, playDemo } from "./advanced.js";
import { sfx } from "./audio-session.js";
import { categories, CHALLENGE_VERSION, daily, mastery, meetsObjective, resolveTrial, speedTrials, weekly } from "./challenge-catalog.js";
import { achievements, createClock, finishRun, frameAt, MAX_TRACE, medalName, openChallenges, readReplay, resultFor, weeklyUnlocked } from "./challenge-records.js";

const regions = [
  ["daily", "✦", "Daily Star", "A new puzzle at midnight UTC."],
  ["weekly", "✧", "Weekly Nebula", "Three trials in one constellation."],
  ["mastery", "◇", "Mastery Path", "Fifteen trials across five mechanics."],
  ["speed", "◉", "Time Trial Orbit", "Set personal records on campaign courses."],
  ["replay", "◐", "Replay Observatory", "Watch a completed route."],
  ["awards", "✵", "Achievement Galaxy", "See milestones and collectible rewards."]
];
const glyph = { up: "↑", down: "↓", left: "←", right: "→" };
const keyboard = { ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right", w: "up", s: "down", a: "left", d: "right" };
const formatTime = ms => {
  const sec = Math.floor(ms / 1000);
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}.${String(ms % 1000).padStart(3, "0")}`;
};
const resetText = reset => new Date(reset).toLocaleString(undefined, {
  weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZoneName: "short"
});
const node = (tag, value = "", className = "") => Object.assign(document.createElement(tag), { textContent: value, className });
function button(label, action, id) {
  const control = node("button", label);
  control.type = "button";
  control.dataset.action = action;
  if (id) control.dataset.id = id;
  return control;
}
function boardsFor(trial, state, ghost) {
  return trial.demo.boards.map((world, index) => {
    const player = state.players[index], topology = topologyFor(world, player);
    const section = node("section", "", "challenge-board");
    if (trial.demo.boards.length > 1) section.append(node("h3", index ? "Mirrored world" : "Original world"));
    const grid = node("div", "", "advanced-grid");
    grid.style.setProperty("--cols", world.W);
    grid.dataset.wrapX = topology.x;
    grid.dataset.wrapY = topology.y;
    const positions = [];
    world.grid.forEach((row, y) => row.forEach((tile, x) => {
      const cell = node("span");
      const is = p => p?.x === x && p?.y === y;
      const location = `${x},${y}`;
      const item = world.items.find(is);
      const portal = world.portals?.[location];
      const trigger = world.gravityTriggers?.[location];
      if (tile === "#") { cell.className = "wall"; cell.title = "Wall"; }
      if (is(world.goal)) { cell.className = "goal"; cell.textContent = "★"; cell.title = "Beacon"; }
      if (world.doors.some(is)) { cell.className = "lock"; cell.textContent = "▣"; cell.title = "Gate"; }
      if (item && !player.collected.includes(item.id)) {
        cell.className = "goal"; cell.textContent = item.kind === "key" ? "⚿" : "◆"; cell.title = item.kind;
      }
      if (portal) { cell.className = "portal"; cell.textContent = portal.label; cell.title = `Portal ${portal.label}`; }
      if (trigger) { cell.className = "plate"; cell.textContent = glyph[trigger]; cell.title = `Gravity ${trigger}`; }
      if (world.seamSwitches?.some(is)) { cell.className = "plate"; cell.textContent = "◇"; cell.title = "Seam switch"; }
      if (state.boards[index].blocks.some(is)) { cell.className = "crate"; cell.textContent = "□"; cell.title = "Crate"; }
      if (is(player.pos)) { cell.classList.add("traveller"); cell.textContent = glyph[player.facing]; positions.push(`Traveller at column ${x + 1}, row ${y + 1}`); }
      if (is(ghost?.players[index].pos)) cell.classList.add("challenge-ghost");
      grid.append(cell);
    }));
    grid.setAttribute("aria-hidden", "true");
    const gravity = state.boards[index].gravity;
    const status = [`Frame ${player.orientation === 1 ? "original" : "reversed"}`,
      gravity && `Gravity ${gravity}`, world.phases && `Seam setting ${player.phase + 1}`].filter(Boolean);
    const detail = node("p", status.join(" · "));
    detail.setAttribute("aria-label", [...positions, ...status].join(", "));
    section.append(grid, detail);
    return section;
  });
}

export function initChallenges(root, { home, celebrate }) {
  const storage = openChallenges(() => localStorage);
  const clock = createClock();
  let view = "hub", active = false, game, playback, frame, rollover, lastGhost, panel;
  const draw = () => {
    const head = node("header", "", "challenge-heading");
    const title = node("h1", view === "hub" ? "Challenge Constellations" : regions.find(region => region[0] === view)?.[2] ||
      game?.trial.template.name || playback?.trial.template.name || "Replay");
    title.tabIndex = -1;
    const back = button(view === "hub" ? "Return home" : "Challenge hub", view === "hub" ? "home" : "hub");
    head.append(title, back);
    panel = node("div", "", "challenge-panel");
    root.replaceChildren(head, panel);
    if (view === "hub") drawHub();
    else if (view === "play") drawGame();
    else if (view === "watch") drawReplay();
    else drawRegion();
    if (storage.warning) panel.append(node("p", storage.warning));
    title.focus();
  };
  function drawHub() {
    const today = daily(), week = weekly(), data = storage.data;
    const summary = [
      `${data.completed[today.id] ? "Complete · " : ""}${today.template.name}`,
      `${week.filter(t => data.completed[t.id]).length} / 3 stars lit`,
      `${mastery().filter(t => data.completed[t.id]).length} / 15 trials complete`,
      `${Object.keys(data.best).length} courses with records`,
      `${data.history.length} recent routes`,
      `${Object.keys(data.achievements).length} / ${achievements.length} achievements`
    ];
    const map = node("div", "", "challenge-map");
    regions.forEach(([id, icon, name, detail], i) => {
      const card = button("", "region", id);
      card.className = "challenge-region";
      card.append(node("span", icon, "challenge-sigil"), node("strong", name), node("span", summary[i]), node("small", detail));
      card.firstChild.setAttribute("aria-hidden", "true");
      map.append(card);
    });
    panel.append(map);
  }
  function trialRow(trial, caption = "", locked = false) {
    const row = node("article", "", "challenge-trial");
    const record = storage.data.completed[trial.id], best = storage.data.best[trial.id];
    const details = node("div");
    details.append(node("h3", trial.template.name));
    if (caption) details.append(node("p", caption));
    if (best) details.append(node("p", `Best time ${formatTime(best.fastest.elapsed)} · Fewest moves ${best.fewest.actions.length}`));
    else if (record) details.append(node("p", trial.kind === "mastery" ? `Best medal: ${medalName[record.medal]}` : `Complete · Best ${record.moves} moves`));
    const play = button(locked ? "Locked" : "Play", "start", trial.id);
    play.setAttribute("aria-label", `${play.textContent}: ${trial.template.name}`);
    play.disabled = locked;
    row.append(details, play);
    return row;
  }
  function drawRegion() {
    const data = storage.data;
    if (view === "daily") {
      const trial = daily();
      panel.append(node("p", `${trial.date} UTC · Resets ${resetText(trial.reset)}`),
        trialRow(trial, `${trial.difficulty} · ${trial.mechanic} · Par ${trial.par}`),
        node("p", "Each UTC date selects one verified puzzle. A clear earns a celestial stamp and a memory in Mochi’s journal."));
    } else if (view === "weekly") {
      const trials = weekly(), restored = data.claims[`weekly-${trials[0].week}`];
      panel.append(node("p", `${trials[0].week} UTC · Resets ${resetText(trials[0].reset)}`));
      const chain = node("div", "", "challenge-chain");
      chain.setAttribute("aria-label", restored ? "Constellation restored" : "Constellation in progress");
      for (const trial of trials) {
        const done = Boolean(data.completed[trial.id]);
        const star = node("span", done ? "★" : "☆");
        star.title = `${trial.stage}: ${done ? "complete" : "incomplete"}`;
        chain.append(star);
      }
      panel.append(chain, ...trials.map(trial => trialRow(trial, trial.stage, !weeklyUnlocked(data, trial))));
      if (restored) panel.append(node("p", "Constellation restored. Visit Mochi’s journal for your stamp."));
    } else if (view === "mastery") {
      panel.append(node("p", "Bronze for a clear. Silver for the featured objective within three moves of its optimum. Gold for the objective at its verified optimum."));
      for (const [id, [name]] of Object.entries(categories)) {
        const group = node("details", "", "challenge-path");
        group.append(node("summary", `${name} Mastery`), ...mastery().filter(trial => trial.template.category === id)
          .map(trial => trialRow(trial, `${categories[id][1]} · Gold ${trial.par} moves`)));
        panel.append(group);
      }
    } else if (view === "speed") {
      panel.append(node("p", "The timer runs once the board accepts input. Pausing, hiding the tab, and opening a dialog stop the clock. Reloading discards unfinished runs."),
        ...speedTrials().map(trial => trialRow(trial)));
    } else if (view === "replay") {
      panel.append(node("h2", "Recent routes"));
      if (!data.history.length) panel.append(node("p", "Finish a challenge to record your first route."));
      for (const run of data.history) panel.append(replayRow(run, "recent"));
      if (Object.keys(data.best).length) panel.append(node("h2", "Personal best routes"));
      for (const entry of Object.values(data.best)) {
        panel.append(replayRow(entry.fastest, "fastest"));
        if (entry.fastest !== entry.fewest) panel.append(replayRow(entry.fewest, "fewest"));
      }
    } else if (view === "awards") {
      for (const [id, icon, name, condition] of achievements) {
        const row = node("article", "", "challenge-trial");
        const details = node("div");
        details.append(node("h3", `${icon} ${name}`), node("p", condition));
        row.append(details, node("strong", data.achievements[id] ? "Earned" : "Locked"));
        panel.append(row);
      }
      panel.append(node("p", `${Object.keys(data.claims).length} celestial stamps. See Challenge Memories in Mochi’s Observatory.`));
    }
  }
  function replayRow(run, source) {
    const row = node("article", "", "challenge-trial");
    const label = resolveTrial(run.id)?.template.name || run.id;
    const selector = button("Watch", "watch", run.id);
    selector.dataset.source = source;
    selector.setAttribute("aria-label", `Watch ${label}, ${source} route`);
    row.append(node("p", `${label} · ${run.actions.length} moves · ${formatTime(run.elapsed)} · ${source}`), selector);
    return row;
  }
  function drawGame() {
    const { trial } = game;
    const descriptor = trial.kind === "daily" ? `${trial.date} UTC · ${trial.difficulty} · ${trial.mechanic}`
      : trial.kind === "weekly" ? `${trial.week} · ${trial.stage}` : trial.kind === "mastery" ? `${categories[trial.template.category][0]} Mastery` : "Personal time trial";
    panel.append(node("p", descriptor, "challenge-descriptor"), node("p", trial.template.instruction || "Reach the beacon."));
    const rules = node("details", "", "challenge-rules");
    rules.append(node("summary", "View rules"), node("p", `${trial.kind === "mastery" ? categories[trial.template.category][1] + ". " : ""}
      ${trial.kind === "speed" ? "Undo is disabled. Pause or restart at any time. Only completed runs are saved."
        : `Par ${trial.par} moves. Undo rewinds the last committed move. ${trial.kind === "mastery" ? "A clear earns Bronze. Meet the featured objective for Silver or Gold." : "Complete the featured mechanic and reach the beacon."}`}`));
    const hud = node("div", "", "challenge-hud");
    const timer = node("span", "", "challenge-timer");
    timer.setAttribute("role", "timer"); timer.setAttribute("aria-live", "off"); timer.setAttribute("aria-label", "Elapsed gameplay time");
    const moves = node("span", "", "challenge-moves");
    hud.append(moves);
    if (trial.kind === "speed") hud.append(timer);
    if (game.best) hud.append(node("span", `Best ${formatTime(game.best.elapsed)}`));
    else if (storage.data.completed[trial.id]) hud.append(node("span", `Personal best ${storage.data.completed[trial.id].moves} moves`));
    const boards = node("div", "", "challenge-boards");
    const controls = node("div", "", "challenge-controls");
    const pad = node("div", "", "challenge-pad");
    for (const direction of ["left", "up", "down", "right"]) {
      const move = button(glyph[direction], "move", direction); move.setAttribute("aria-label", `Move ${direction}`); pad.append(move);
    }
    const restart = button("Restart", "restart");
    controls.append(pad, restart);
    if (trial.kind === "speed") {
      controls.append(button("Pause", "pause"));
      if (game.ghost) {
        const label = node("label", "Ghost comparison ");
        const select = node("select");
        select.dataset.ghost = "";
        select.append(new Option("Timed", "timed"), new Option("Move-aligned", "moves"), new Option("Hidden", "off"));
        select.value = game.ghostMode;
        label.append(select); controls.append(label);
      }
    } else controls.append(button("Undo", "undo"));
    const status = node("p", "", "challenge-status"); status.setAttribute("role", "status");
    const result = node("div", "", "challenge-result");
    panel.append(rules, hud, boards, controls, status, result);
    redrawBoard();
  }
  function start(trial) {
    if (!trial || (trial.kind === "weekly" && !weeklyUnlocked(storage.data, trial))) return;
    const best = storage.data.best[trial.id]?.fastest;
    game = { trial, frames: [{ state: initialDemo(trial.demo), met: false }], actions: [], best,
      ghost: best && readReplay(best, trial), ghostMode: "timed", paused: false, done: false };
    playback = undefined; view = "play"; lastGhost = -1;
    clock.reset();
    draw();
    sfx.menu(true);
    if (trial.kind === "speed") sfx.button();
    if (trial.kind === "speed") panel.querySelector(".challenge-timer").textContent = formatTime(0);
    syncClock();
  }
  const blocked = () => document.hidden || Boolean(document.querySelector("dialog[open]"));
  const canMove = () => active && view === "play" && game && !game.paused && !game.done && !blocked();
  function syncClock() {
    clock.active(Boolean(canMove() || (view === "watch" && playback.running && !blocked())));
    cancelAnimationFrame(frame);
    if ((view === "play" && game.trial.kind === "speed" && canMove()) || (view === "watch" && playback.running && !blocked())) {
      frame = requestAnimationFrame(tick);
    }
  }
  function redrawBoard() {
    const { trial, frames, actions, ghost, best, ghostMode } = game;
    lastGhost = ghost && ghostMode !== "off"
      ? ghostMode === "moves" ? Math.min(actions.length, ghost.length - 1) : frameAt(best, clock.read())
      : -1;
    panel.querySelector(".challenge-boards").replaceChildren(...boardsFor(trial, frames.at(-1).state, ghost?.[lastGhost]));
    panel.querySelector(".challenge-moves").textContent = `${actions.length} ${actions.length === 1 ? "move" : "moves"}`;
    const undo = panel.querySelector('[data-action="undo"]');
    if (undo) undo.disabled = game.done || !actions.length;
  }
  function tick() {
    if (view === "play") {
      panel.querySelector(".challenge-timer").textContent = formatTime(clock.read());
      if (game.ghostMode === "timed" && game.ghost && lastGhost !== frameAt(game.best, clock.read())) redrawBoard();
    } else if (view === "watch") {
      playback.cursor = frameAt(playback.run, playback.offset + clock.read() * playback.speed);
      if (playback.cursor !== playback.rendered) paintReplay();
      if (playback.cursor === playback.run.actions.length) { playback.running = false; paintReplay(); }
    }
    syncClock();
  }
  function move(action) {
    if (!canMove()) return;
    const { trial, frames, actions } = game;
    const status = panel.querySelector(".challenge-status");
    if (actions.length >= MAX_TRACE) {
      status.textContent = trial.kind === "speed" ? "Route limit reached. Restart to try again." : "Route limit reached. Undo a move or restart.";
      return;
    }
    const previous = frames.at(-1), outcome = playDemo(trial.demo, previous.state, action);
    if (outcome.status !== "moved") { status.textContent = "That move is blocked."; sfx.tile(); return; }
    const met = previous.met || meetsObjective(trial.template, outcome, action);
    const at = clock.read();
    frames.push({ state: outcome.state, met });
    actions.push({ action, at });
    status.textContent = "";
    sfx.move();
    if (outcome.state.won) {
      const medal = resultFor(trial, outcome.state, actions.length, met);
      if (!medal) {
        frames.pop(); actions.pop();
        status.textContent = "The beacon requires the featured mechanic. Complete that objective before finishing.";
        return;
      }
      game.done = true;
      syncClock();
      if (trial.kind === "speed") panel.querySelector(".challenge-timer").textContent = formatTime(at);
      const run = { id: trial.id, version: CHALLENGE_VERSION, hash: trial.hash, initial: "default", actions: [...actions], elapsed: at, medal };
      const complete = finishRun(storage.data, trial, run);
      const saved = complete && storage.write(complete.next);
      const info = panel.querySelector(".challenge-result");
      const title = trial.kind === "mastery" ? `${medalName[medal]} medal` : complete?.improved ? "New personal best" : "Challenge complete";
      info.append(node("h2", title), node("p", `${actions.length} ${actions.length === 1 ? "move" : "moves"}${trial.kind === "speed" ? ` · ${formatTime(at)}` : ""}
        ${complete?.reward ? " · Celestial stamp earned" : ""}${complete?.unlocked ? " · Achievement unlocked" : ""}`),
        button("Replay route", "watch", trial.id), button("Return to hub", "hub"));
      if (!saved) info.append(node("p", storage.warning || "This result could not be saved."));
      panel.querySelectorAll('[data-action="move"], [data-action="pause"]').forEach(control => { control.disabled = true; });
      if (complete?.reward || complete?.improved || complete?.unlocked) sfx.constellation();
      else sfx.goal();
      celebrate?.(complete?.reward || complete?.improved || medal > 1 ? "CELEBRATE" : "HAPPY");
      info.querySelector("button").focus();
    }
    redrawBoard();
  }
  function watch(id, source) {
    const trial = resolveTrial(id);
    const run = source === "fastest" || source === "fewest" ? storage.data.best[id]?.[source] : storage.data.history.find(item => item.id === id);
    const frames = run && readReplay(run, trial);
    if (!frames) return;
    clock.reset();
    playback = { trial, run, frames, speed: 1, cursor: 0, rendered: -1, offset: 0, running: false };
    game = undefined; view = "watch"; draw(); syncClock();
  }
  function paintReplay() {
    playback.rendered = playback.cursor;
    panel.querySelector(".challenge-boards").replaceChildren(...boardsFor(playback.trial, playback.frames[playback.cursor]));
    panel.querySelector(".challenge-moves").textContent = `Move ${playback.cursor} of ${playback.run.actions.length}`;
    panel.querySelector('[data-action="toggle-replay"]').textContent = playback.running ? "Pause" : "Play";
  }
  function drawReplay() {
    const label = node("label", "Playback speed ");
    const speed = node("select");
    speed.dataset.speed = "";
    for (const multiplier of [.5, 1, 2, 4]) speed.append(new Option(`${multiplier}×`, multiplier));
    speed.value = playback.speed;
    label.append(speed);
    const controls = node("div", "", "challenge-controls");
    controls.append(button("Play", "toggle-replay"), button("Restart", "rewind"), button("Step forward", "step"), label);
    panel.append(node("p", "", "challenge-moves"), node("div", "", "challenge-boards"), controls);
    paintReplay();
  }
  function anchorReplay() {
    playback.offset += clock.read() * playback.speed;
    clock.reset();
  }
  function navigate(next) {
    view = next; game = undefined; playback = undefined; clock.reset();
    draw(); syncClock();
  }
  function scheduleRollover() {
    clearTimeout(rollover);
    if (!active) return;
    rollover = setTimeout(() => {
      if (["hub", "daily", "weekly"].includes(view)) draw();
      scheduleRollover();
    }, Math.max(100, daily().reset - Date.now() + 100));
  }
  root.addEventListener("click", event => {
    const control = event.target.closest("button[data-action]");
    if (!control || !active) return;
    const { action, id, source } = control.dataset;
    if (action === "home") home();
    if (action === "hub" || action === "region") navigate(id || "hub");
    if (action === "start") start(resolveTrial(id));
    if (action === "restart") start(game.trial);
    if (action === "move") move(id);
    if (action === "pause" && !game.done) {
      game.paused = !game.paused;
      control.textContent = game.paused ? "Resume" : "Pause";
      panel.querySelector(".challenge-status").textContent = game.paused ? "Run paused." : "Run resumed.";
      syncClock();
    }
    if (action === "undo" && canMove() && game.actions.length) {
      game.actions.pop(); game.frames.pop(); redrawBoard();
    }
    if (action === "watch") watch(id, source);
    if (view !== "watch") return;
    if (action === "toggle-replay") {
      if (playback.cursor === playback.run.actions.length) { playback.cursor = 0; playback.offset = 0; clock.reset(); }
      anchorReplay();
      playback.running = !playback.running; paintReplay(); syncClock();
    }
    if (action === "rewind" || action === "step") {
      playback.cursor = action === "rewind" ? 0 : Math.min(playback.cursor + 1, playback.run.actions.length);
      playback.offset = playback.cursor ? playback.run.actions[playback.cursor - 1].at : 0;
      playback.running = false; clock.reset(); paintReplay(); syncClock();
    }
  });
  root.addEventListener("change", event => {
    if (event.target.hasAttribute("data-ghost")) { game.ghostMode = event.target.value; redrawBoard(); }
    if (event.target.hasAttribute("data-speed")) { anchorReplay(); playback.speed = Number(event.target.value); syncClock(); }
  });
  window.addEventListener("keydown", event => {
    if (!canMove() || event.target.closest?.("select, input, textarea, summary") || !Object.hasOwn(keyboard, event.key)) return;
    event.preventDefault(); move(keyboard[event.key]);
  });
  const modalObserver = new MutationObserver(() => { if (active) syncClock(); });
  document.querySelectorAll("dialog").forEach(dialog => modalObserver.observe(dialog, { attributes: true, attributeFilter: ["open"] }));
  document.addEventListener("visibilitychange", () => { if (active) syncClock(); });
  return {
    enter() { active = true; navigate("hub"); scheduleRollover(); },
    leave() { active = false; view = "hub"; game = undefined; playback = undefined; clock.reset(); cancelAnimationFrame(frame); clearTimeout(rollover); }
  };
}
