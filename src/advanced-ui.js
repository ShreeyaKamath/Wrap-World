import { DIRS, topologyFor } from "./engine.js";
import { DEMOS, demoSession, prepareDemo, solveDemo } from "./advanced.js";
import { sfx } from "./audio-session.js";
import { showGameDialog } from "./dialogs.js";

const messages = {
  blocked: "That tile is blocked.", locked: "The lock rejects your orientation.",
  "portal-disabled": "The portal is disabled. The whole move was rejected.",
  "portal-cycle": "A portal loops back on itself. The whole move was rejected.",
  "portal-blocked": "One exit is blocked. The whole move was rejected.",
  "portal-limit": "The chain exceeds 16 hops. The whole move was rejected."
};
const glyph = { up: "↑", down: "↓", left: "←", right: "→" };

export function initAdvancedLab(callbacks) {
  const $ = id => document.getElementById(id);
  const dialog = $("advancedLab"), picker = $("advancedPicker"), status = $("advancedStatus");
  let demo, session, replayTimer, introTimer, chapter, hinted = false;
  const presented = new Set();
  const intro = $("expeditionIntro"), resultPanel = $("expeditionResult"), hintPanel = $("expeditionHint");
  let topologyView, topologyMotion = [], topologyOpening = false;
  let custom, predictionAction, predictionMissing = [], predictions = [], playback, assistedReplay = false;
  let physicalAvailable = false, physicalPreferred = true, sandboxPreferred = false, physicalActive = false;
  const physicalStage = $("advancedPhysical"), physicalToggle = $("advancedPhysicalToggle");
  const physicalStatus = $("advancedPhysicalStatus");
  let activePredictionBoard = 0;
  let physicalStates = [];
  function updatePhysicalMode() {
    physicalActive = physicalAvailable && (chapter ? physicalPreferred : sandboxPreferred);
    physicalStage.hidden = physicalStatus.hidden = !physicalActive;
    $("advancedBoards").hidden = physicalActive;
    physicalToggle.hidden = !physicalAvailable;
    physicalToggle.setAttribute("aria-pressed", String(physicalActive));
    for (const id of ["advancedPhysicalRotate", "advancedPhysicalTop", "advancedPhysicalReset"]) $(id).hidden = !physicalActive;
  }
  physicalToggle.onclick = () => {
    if (chapter) physicalPreferred = !physicalPreferred;
    else sandboxPreferred = !sandboxPreferred;
    updatePhysicalMode();
    if (predictionMissing.length) (physicalActive ? physicalStage : $("advancedBoards").querySelector("button"))?.focus();
  };
  function pickPrediction(board, x, y) {
    predictions[board] = { x, y };
    physicalStates[board].predictionDraft = predictions[board];
    activePredictionBoard = board;
    physicalStatus.textContent = `World ${board + 1} · Selected column ${x + 1}, row ${y + 1}`;
    $("customCommitPrediction").disabled = !predictionMissing.every(index => predictions[index]);
  }
  physicalStage.onclick = event => {
    const picked = callbacks.pickPhysical?.(event.clientX, event.clientY);
    if (!picked || !predictionMissing.includes(picked.board)) return;
    const { x, y, board } = picked;
    pickPrediction(board, x, y);
  };
  physicalStage.tabIndex = 0;
  physicalStage.addEventListener("keydown", event => {
    if (!predictionMissing.length) return;
    const board = activePredictionBoard, world = demo.boards[board];
    const dir = { ArrowLeft: [-1,0], ArrowRight: [1,0], ArrowUp: [0,-1], ArrowDown: [0,1] }[event.key];
    if (dir) {
      event.preventDefault();
      const { x, y } = predictions[board] ?? physicalStates[board].pos;
      pickPrediction(board, Math.max(0, Math.min(world.W - 1, x + dir[0])), Math.max(0, Math.min(world.H - 1, y + dir[1])));
    } else if (event.key === "PageDown" || event.key === "PageUp") {
      event.preventDefault();
      activePredictionBoard = predictionMissing[(predictionMissing.indexOf(board) + (event.key === "PageDown" ? 1 : predictionMissing.length - 1)) % predictionMissing.length];
      physicalStatus.textContent = `Selecting in world ${activePredictionBoard + 1}`;
    }
  });
  for (const [id, action] of [["advancedPhysicalRotate", "rotate"], ["advancedPhysicalTop", "top"], ["advancedPhysicalReset", "reset"]]) {
    $(id).onclick = () => { if (!predictionMissing.length) callbacks.cameraPhysical?.(action); };
  }
  const topologyButton = $("advancedViewTopology");
  const demos = DEMOS.map(prepareDemo);
  const option = item => Object.assign(document.createElement("option"), { value: item.id, textContent: item.name });
  picker.replaceChildren(...demos.map(option));

  function render(highlights = [], change) {
    const state = session.state;
    physicalStates = state.players.map((player, i) => ({
      ...player, blocks: state.boards[i].blocks, gravity: state.boards[i].gravity, motion: topologyMotion[i], won: state.won,
      predictionDraft: predictions[i], predicting: predictionMissing.includes(i), predictionResult: change?.result.predictions?.[i],
      revealed: !demo.boards[i].predictionRequired || state.won,
    }));
    physicalStatus.textContent = physicalStates.map((player, i) =>
      `World ${i + 1} · ${player.orientation < 0 ? "Reversed" : "Original"} frame${player.gravity ? " · Gravity " + player.gravity : ""}${demo.boards[i].phases ? " · Seam phase " + (player.phase + 1) : ""}`).join(" | ");
    $("advancedBoards").replaceChildren(...demo.boards.map((world, i) => {
      const player = state.players[i], topology = topologyFor(world, player);
      const section = document.createElement("section");
      const title = document.createElement("h3");
      title.textContent = demo.boards.length > 1 ? `World ${i + 1}` : demo.name;
      const grid = document.createElement("div");
      grid.className = "advanced-grid";
      grid.style.setProperty("--cols", world.W);
      grid.dataset.wrapX = topology.x;
      grid.dataset.wrapY = topology.y;
      world.grid.forEach((row, y) => row.forEach((tile, x) => {
        const canPredict = predictionMissing.includes(i);
        const cell = document.createElement(canPredict ? "button" : "span"), is = point => point?.x === x && point?.y === y;
        const portal = world.portals?.[`${x},${y}`];
        let icon = "", label = "Floor";
        if (tile === "#") { cell.classList.add("wall"); label = "Wall"; }
        if (is(world.goal)) { cell.classList.add("goal"); icon = "★"; label = "Goal"; }
        const door = world.doors.find(is);
        if (door) {
          cell.classList.add("lock"); icon = "▣";
          label = door.rule.orientation === -1 ? "Gate: reversed frame" : "Gate: original frame";
        }
        if (portal) { cell.classList.add("portal"); icon = portal.label; label = `Portal ${portal.label}`; }
        else if (world.portalMarkers?.[`${x},${y}`]) { cell.classList.add("portal"); icon = world.portalMarkers[`${x},${y}`]; label = `Portal arrival ${icon}`; }
        const trigger = world.gravityTriggers?.[`${x},${y}`];
        if (trigger) { cell.classList.add("plate"); icon = glyph[trigger]; label = `Gravity plate: ${trigger}`; }
        const switchIndex = world.seamSwitches?.findIndex(is) ?? -1;
        if (switchIndex >= 0) {
          const switchPlate = world.seamSwitches[switchIndex];
          const spent = state.used.includes(`${i}:${switchIndex}`);
          const destination = state.players[switchPlate.target ?? i].phase;
          label = `${switchPlate.type} seam switch · Target configuration ${destination + 1}${spent ? " · Used" : ""}`;
          cell.classList.add("plate"); icon = spent ? "◆" : "◇";
        }
        if (state.boards[i].blocks.some(is)) { cell.classList.add("crate"); icon = "□"; label = "Crate"; }
        const hop = highlights[i]?.findIndex(is) ?? -1;
        if (hop >= 0) {
          cell.classList.add("trace");
          cell.style.setProperty("--hop", hop);
        }
        if (change) {
          const { result, previous } = change;
          const before = previous.boards[i], after = state.boards[i];
          const destination = is(player.pos);
          if (after.blocks.some(is) && !before.blocks.some(is)) cell.dataset.motion = "crate";
          else if (hop >= 0) cell.dataset.motion = "portal";
          else if (destination && result.predictions?.[i] === "missed") cell.dataset.motion = "missed";
          else if (destination && (result.predictions?.[i] === "correct" || state.won)) cell.dataset.motion = "earned";
          else if (destination && player.orientation !== previous.players[i].orientation) cell.dataset.motion = "mirror";
          else if (destination && before.gravity !== after.gravity) cell.dataset.motion = "gravity";
          else if (destination && (player.phase !== previous.players[i].phase || result.seamsChanged)) cell.dataset.motion = "switch";
        }
        if (is(player.pos)) { cell.classList.add("traveller"); icon = glyph[player.facing]; label += ", traveller"; }
        cell.title = label;
        cell.textContent = icon;
        if (canPredict) {
          cell.type = "button";
          cell.setAttribute("aria-label", `World ${i + 1}, column ${x + 1}, row ${y + 1}: ${label}`);
          cell.setAttribute("aria-pressed", String(is(predictions[i])));
          cell.onclick = () => {
            pickPrediction(i, x, y);
            grid.querySelectorAll("[aria-pressed]").forEach(button => button.setAttribute("aria-pressed", String(button === cell)));
          };
          cell.onkeydown = event => {
            if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)) return;
            event.preventDefault(); event.stopPropagation();
            const shift = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -world.W, ArrowDown: world.W }[event.key];
            grid.children[Math.max(0, Math.min(grid.children.length - 1, y * world.W + x + shift))]?.focus();
          };
        }
        grid.append(cell);
      }));
      const detail = document.createElement("p");
      detail.textContent = `Facing ${player.facing} · Frame ${player.orientation === 1 ? "original" : "reversed"}`;
      if (state.boards[i].gravity) detail.textContent += ` · Gravity ${glyph[state.boards[i].gravity]}`;
      if (world.phases) detail.textContent += ` · Seams ${player.phase + 1}/${world.phases.length}`;
      section.append(title, grid, detail);
      return section;
    }));
    $("advancedUndo").disabled = $("advancedReplay").disabled = session.actions.length === 0;
    const controls = $("advancedControls");
    const focusWasOnMovement = controls.contains(document.activeElement);
    controls.querySelectorAll("button").forEach(button => { button.disabled = state.won; });
    if (state.won && focusWasOnMovement) $("advancedUndo").focus({ preventScroll: true });
    topologyView?.refresh();
  }
  function stopReplay() { clearTimeout(replayTimer); replayTimer = undefined; }
  function clearPrediction() {
    predictionAction = undefined; predictionMissing = []; predictions = [];
    $("customPrediction").hidden = true;
  }
  function stopIntro(focus = false) {
    clearTimeout(introTimer);
    intro.hidden = true;
    $("advancedBoards").inert = false;
    physicalStage.inert = false;
    $("advancedControls").inert = false;
    if (focus && dialog.open) $("advancedClose").focus();
  }
  function reset() {
    stopReplay();
    session.restart();
    clearPrediction(); playback = undefined; assistedReplay = false;
    topologyMotion = [];
    resultPanel.hidden = true;
    $("expeditionMagic").hidden = true;
    hinted = false;
    hintPanel.open = false;
    $("expeditionHintStatus").textContent = "";
    render();
    updatePhysicalMode();
    status.textContent = chapter ? `Ready · Par ${demo.par}` : "Ready.";
  }
  function select() {
    demo = demos.find(item => item.id === picker.value) || demos[0];
    session = demoSession(demo);
    $("advancedInstruction").textContent = demo.instruction;
    reset();
  }
  function move(action, replay = false, options) {
    if (!intro.hidden) return;
    if (!replay) { stopReplay(); playback = undefined; }
    const previous = session.state;
    const result = session.move(action, options ?? (custom ? { predictions } : undefined));
    if (result.status === "prediction-required" && custom && !replay) {
      predictionAction = action; predictionMissing = result.missing;
      activePredictionBoard = predictionMissing[0];
      $("customPrediction").hidden = false;
      $("customPredictionText").textContent = `Choose a landing tile in ${predictionMissing.map(i => `World ${i + 1}`).join(" and ")}, then confirm. On the physical board, use arrows and Page Up or Page Down to switch worlds.`;
      $("customCommitPrediction").disabled = !predictionMissing.every(i => predictions[i]);
      render();
      (physicalActive ? physicalStage : $("advancedBoards").querySelector(".advanced-grid button"))?.focus();
      return;
    }
    if (result.status !== "moved") {
      if (!session.state.won) { status.textContent = messages[result.status] || "That move is unavailable."; sfx.bump(); }
      if (custom) render();
      return;
    }
    const hops = result.exits.flat().length;
    clearPrediction();
    topologyMotion = result.state.players.map((player, i) => {
      const transition = result.transitions[i];
      if (!transition) return null;
      const [dx, dy] = DIRS[player.facing];
      return { from: previous.players[i].pos, to: player.pos, dx, dy, wrapped: transition.wrapped,
        flipped: player.orientation !== previous.players[i].orientation, start: performance.now(),
        duration: document.body.dataset.calm === "true" ? 1 : 360,
        chain: result.exits[i].length ? [{ x: transition.x, y: transition.y }, ...result.exits[i]] : [] };
    });
    status.textContent = result.state.won ? `Solved in ${session.actions.length} ${session.actions.length === 1 ? "move" : "moves"}.${hops ? ` Portal chain · ${hops} hops.` : ""}`
      : hops ? `Portal chain · ${hops} hops` : result.gravityChanged ? "Gravity shifted. Crates settled."
        : result.seamsChanged ? "Seam connections changed." : `${session.actions.length} moves`;
    if (!result.state.won && result.predictions?.includes("missed")) status.textContent = "Prediction missed. Watch the landing and try another crossing.";
    else if (!result.state.won && result.predictions?.includes("correct")) status.textContent = "Prediction correct.";
    const portalMove = hops || result.wrapped;
    if (hops) sfx.portal();
    else if (result.wrapped) sfx.wrap({ duration: .3, flipped: result.flipped });
    if (result.gravityChanged) sfx.gravity();
    if (result.state.boards.some((board, i) => board.blocks.some(block =>
      !previous.boards[i].blocks.some(before => before.x === block.x && before.y === block.y)))) sfx.crate();
    if (result.state.won) sfx.goal();
    else if (!portalMove) {
      if (result.seamsChanged) sfx.phase();
      else if (!result.gravityChanged) sfx.move();
    }
    if (result.predictions?.includes("missed")) sfx.missed();
    else if (result.predictions?.includes("correct")) sfx.predict();
    render(result.exits, { result, previous });
    if (custom && result.state.won && !replay && !assistedReplay) custom.complete?.();
    if (chapter && result.state.won && !replay) {
      const awarded = callbacks.clear(demo.id, session.actions.length, hinted || hintPanel.open);
      if (awarded) {
        $("expeditionStars").textContent = `${"★".repeat(awarded.stars)}${"☆".repeat(3 - awarded.stars)} · ${session.actions.length} moves / par ${demo.par}`;
        $("expeditionUnlock").textContent = awarded.restored ? `${chapter.name} constellation restored!`
          : awarded.next ? `Next: ${awarded.next.name}` : "Expedition complete.";
        $("expeditionNext").hidden = !awarded.next;
        $("expeditionNext").onclick = () => callbacks.next(awarded.next.id);
        resultPanel.hidden = false;
        callbacks.celebrate(demo, awarded);
        if (demo.boss) sfx.win("boss", chapter.motif);
        else sfx.win(awarded.stars === 3 ? "perfect" : "clear");
        ($("expeditionNext").hidden ? $("expeditionMap") : $("expeditionNext")).focus({ preventScroll: true });
        resultPanel.scrollIntoView({ block: "nearest" });
      }
    }
  }
  for (const action of Object.keys(DIRS)) {
    const button = document.createElement("button");
    button.textContent = glyph[action];
    button.setAttribute("aria-label", `Move ${action}`);
    button.onclick = () => move(action);
    $("advancedControls").append(button);
  }
  $("advancedLaunch").onclick = () => {
    if (dialog.open) return;
    chapter = undefined;
    custom = undefined;
    $("customPlayback").hidden = true;
    dialog.classList.remove("expedition");
    delete dialog.dataset.boss;
    $("advancedTitle").textContent = "Advanced Mechanics Lab";
    $("advancedClose").textContent = "Close";
    $("advancedPickerLabel").hidden = false;
    hintPanel.hidden = $("expeditionChapter").hidden = true;
    select();
    showGameDialog(dialog, $("advancedLaunch"));
  };
  $("advancedClose").onclick = () => dialog.close();
  dialog.addEventListener("close", () => { stopReplay(); stopIntro(); clearPrediction(); topologyView?.close(); if (chapter) callbacks.closed(); });
  $("customCommitPrediction").onclick = () => {
    if (!predictionAction || !predictionMissing.every(i => predictions[i])) return;
    const action = predictionAction;
    const options = { predictions: [...predictions] };
    clearPrediction(); move(action, false, options);
    $("advancedClose").focus();
  };
  $("customCancelPrediction").onclick = () => { clearPrediction(); render(); $("advancedClose").focus(); };
  $("expeditionSkip").onclick = () => stopIntro(true);
  $("expeditionMap").onclick = () => { dialog.close(); callbacks.map(); };
  hintPanel.addEventListener("toggle", () => { if (hintPanel.open) hinted = true; });
  $("expeditionHintMove").onclick = () => {
    if (!chapter || !intro.hidden) return;
    hinted = true;
    const result = solveDemo(demo, { start: session.state, timeoutMs: 100 });
    $("expeditionHintStatus").textContent = session.state.won ? "Both objectives are complete."
      : result.trace?.[0] ? `Try moving ${result.trace[0]}.`
        : result.status === "UNKNOWN" ? "No hint within the search limit." : "No route from here. Try undo or restart.";
  };
  picker.onchange = select;
  $("advancedUndo").onclick = () => {
    if (!intro.hidden) return;
    stopReplay(); clearPrediction(); session.undo(); topologyMotion = []; resultPanel.hidden = true; render(); status.textContent = "Move undone.";
  };
  $("advancedRestart").onclick = reset;
  $("advancedReplay").onclick = () => {
    const actions = session.replayLog;
    const assisted = assistedReplay;
    const usedHint = hinted;
    reset();
    assistedReplay = assisted;
    hinted = usedHint;
    let index = 0;
    const step = () => {
      const entry = actions[index++];
      move(entry.action, true, entry.options);
      if (index < actions.length) replayTimer = setTimeout(step, document.body.dataset.calm === "true" ? 40 : 320);
    };
    if (actions.length) step();
  };
  function playbackStep() {
    if (!playback || playback.i >= playback.trace.length) { stopReplay(); return; }
    move(playback.trace[playback.i++], true, { oracle: true });
    if (!playback.paused && playback.i < playback.trace.length) replayTimer = setTimeout(playbackStep, 320);
  }
  function startSolution() {
    if (!custom?.solution?.length) return;
    reset();
    assistedReplay = true;
    playback = { i: 0, trace: custom.solution, paused: false };
    $("customPause").textContent = "Pause replay";
    playbackStep();
  }
  $("customSolution").onclick = $("customReplayRestart").onclick = startSolution;
  $("customPause").onclick = () => {
    if (!playback) return;
    playback.paused = !playback.paused;
    $("customPause").textContent = playback.paused ? "Resume replay" : "Pause replay";
    stopReplay();
    if (!playback.paused) playbackStep();
  };
  $("customStep").onclick = () => {
    if (!playback) return;
    stopReplay(); playback.paused = true; $("customPause").textContent = "Resume replay"; playbackStep();
  };
  dialog.addEventListener("keydown", event => {
    if (event.target === picker) return;
    if (predictionAction) return;
    if (!intro.hidden && event.key === "Escape") { event.preventDefault(); stopIntro(true); return; }
    const action = { ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right", w: "up", s: "down", a: "left", d: "right" }[event.key];
    if (action) { event.preventDefault(); move(action); }
    if (event.key === "z") $("advancedUndo").click();
    if (event.key === "r") reset();
  });
  topologyButton.onclick = async () => {
    if (topologyOpening) return;
    if (topologyView) { topologyView.close(); return; }
    topologyOpening = true;
    topologyButton.disabled = true;
    try {
      const [{ mountTopology }, { viewBoard }] = await Promise.all([import("./topology-viewer.js"), import("./topology-state.js")]);
      if (!dialog.open) return;
      const host = $("advancedTopology");
      topologyView = mountTopology(host, () => {
        const state = session.state;
        return { id: demo.id, title: demo.name, boards: demo.boards.map((world, i) => viewBoard(world, state.players[i], {
          blocks: state.boards[i].blocks, gravity: state.boards[i].gravity, motion: topologyMotion[i],
          restricted: Boolean(world.predictionRequired && !state.won)
        })) };
      }, { onClose() { topologyView = undefined; topologyButton.textContent = "View in 3D"; } });
      topologyButton.textContent = "Close 3D view";
      host.scrollIntoView({ block: "nearest" });
    } catch {
      status.textContent = "The topology viewer could not load.";
    } finally { topologyOpening = false; topologyButton.disabled = false; }
  };
  return {
    setPhysicalAvailable(available) { physicalAvailable = available; updatePhysicalMode(); },
    physicalView() {
      return physicalActive && dialog.open && demo ? { host: physicalStage, worlds: demo.boards, states: physicalStates, chapter: chapter?.id } : null;
    },
    openCustom(spec, options) {
      stopIntro(); clearPrediction();
      chapter = undefined; custom = options;
      demo = prepareDemo(spec); session = demoSession(demo);
      dialog.classList.remove("expedition");
      delete dialog.dataset.boss;
      $("advancedTitle").textContent = spec.name;
      $("advancedInstruction").textContent = spec.instruction;
      $("advancedPickerLabel").hidden = $("expeditionChapter").hidden = hintPanel.hidden = true;
      $("customPlayback").hidden = !options.solution?.length;
      $("advancedClose").textContent = "Return to editor";
      reset();
      if (!dialog.open) showGameDialog(dialog);
      dialog.scrollTop = 0;
    },
    open(spec, region) {
      stopIntro();
      chapter = region;
      custom = undefined;
      $("customPlayback").hidden = true;
      $("advancedClose").textContent = "Close";
      demo = prepareDemo(spec);
      session = demoSession(demo);
      dialog.classList.add("expedition");
      dialog.dataset.boss = String(demo.boss);
      dialog.style.setProperty("--expedition-tone", chapter.accent);
      $("advancedTitle").textContent = demo.name;
      $("advancedPickerLabel").hidden = true;
      $("expeditionChapter").textContent = `Chapter ${chapter.id} · ${chapter.name} · ${demo.difficulty}`;
      hintPanel.hidden = $("expeditionChapter").hidden = false;
      $("expeditionHintText").textContent = demo.hint;
      $("advancedInstruction").textContent = demo.instruction;
      reset();
      if (!dialog.open) showGameDialog(dialog);
      dialog.scrollTop = 0;
      $("advancedClose").focus({ preventScroll: true });
      if (demo.boss && !presented.has(demo.id) && document.body.dataset.calm !== "true") {
        presented.add(demo.id);
        intro.hidden = false;
        $("expeditionIntroTitle").textContent = `${chapter.name} · ${demo.name}`;
        $("advancedBoards").inert = true;
        physicalStage.inert = true;
        $("advancedControls").inert = true;
        $("expeditionSkip").focus();
        sfx.bossIntro(chapter.motif);
        introTimer = setTimeout(() => stopIntro(true), 1450);
      }
    }
  };
}
