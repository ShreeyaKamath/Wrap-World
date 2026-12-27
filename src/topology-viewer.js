import { drawTopology } from "./topology-draw.js";
import { SURFACE_INFO } from "./surfaces.js";
import { connectionId, viewBoard } from "./topology-state.js";
import { applyMove } from "./simulation.js";
import { DIRS, initialState, parse } from "./engine.js";
import { sfx } from "./audio-session.js";

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const defaults = () => ({ yaw: .68, pitch: -.57, zoom: .98 });
const reduced = () => document.body.dataset.calm === "true" || matchMedia("(prefers-reduced-motion: reduce)").matches;

export function mountTopology(host, snapshot, { onClose, onFold } = {}) {
  const abort = new AbortController(), { signal } = abort;
  host.hidden = false;
  host.classList.add("topology-viewer");
  host.innerHTML = `<div class="topology-heading"><div><p class="eyebrow">Topology viewer</p><h2></h2></div>
    <button data-act="close">Close</button></div>
    <p class="topology-description"></p>
    <div class="topology-canvases"></div>
    <div class="surface-toolbar">
      <div class="topology-tools" role="group" aria-label="Surface">
        <button data-act="fold" title="Show the geometric fold or unfold">Fold world</button><button data-act="skip" hidden>Finish fold</button>
        <label class="diorama-fold-slider">Flat <input type="range" min="0" max="100" value="100" aria-label="Surface fold" data-fold-slider> Folded</label>
        <label><input type="checkbox" data-check="compare"> Compare 2D / 3D</label>
      </div>
      <details><summary>Camera</summary><div class="topology-tools">
        <button data-act="left" aria-label="Rotate left" title="Rotate left">↶ Left</button><button data-act="right" aria-label="Rotate right" title="Rotate right">↷ Right</button>
        <button data-act="in" aria-label="Zoom in" title="Zoom in">Zoom +</button><button data-act="out" aria-label="Zoom out" title="Zoom out">Zoom −</button>
        <button data-act="reset" title="Restore the starting camera">Reset camera</button></div></details>
      <details><summary>Overlays</summary><div class="topology-tools">
        <label><input type="checkbox" data-check="grid" checked> Grid</label>
        <label><input type="checkbox" data-check="seams" checked> Seams</label>
        <label><input type="checkbox" data-check="orientation" checked> Orientation</label>
      </div></details>
      <details><summary>Connections</summary><div class="topology-inspect">
        <button data-act="x" hidden>Inspect left / right</button><button data-act="y" hidden>Inspect top / bottom</button>
        <label class="topology-connections" hidden>Connection <select aria-label="Inspect a graph connection"></select></label>
        <p class="topology-seam-note" aria-live="polite"></p>
      </div></details>
    </div>
    <p class="topology-state" aria-live="polite"></p>`;
  const query = selector => host.querySelector(selector);
  const gridHost = query(".topology-canvases"), act = name => query(`[data-act="${name}"]`);
  const inspection = query(".topology-seam-note"), canvases = [];
  const foldSlider = query("[data-fold-slider]");
  let boardList = [], camera = defaults(), fold = 1, folding, selected = "", selectedLink, raf = 0;
  let identity, showGrid = true, showSeams = true, showOrientation = true;
  const listen = (target, name, handler, options = {}) => target.addEventListener(name, handler, { ...options, signal });
  const observer = typeof ResizeObserver === "function" ? new ResizeObserver(() => invalidate()) : { observe() {}, disconnect() {} };
  function invalidate() {
    if (!raf && !signal.aborted && !document.hidden) raf = requestAnimationFrame(frame);
  }
  function frame(now) {
    raf = 0;
    if (folding) {
      const t = reduced() ? 1 : clamp((now - folding.start) / 1250, 0, 1);
      fold = folding.from + (folding.to - folding.from) * (t * t * t * (t * (t * 6 - 15) + 10));
      if (t === 1) { folding = null; act("skip").hidden = true; }
    }
    foldSlider.value = String(Math.round(fold * 100));
    boardList.forEach((board, i) => {
      const { canvas, context } = canvases[i], width = canvas.clientWidth, height = canvas.clientHeight;
      if (!context || !width || !height) return;
      const density = Math.min(1.75, devicePixelRatio || 1);
      const pixelWidth = Math.round(width * density), pixelHeight = Math.round(height * density);
      if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) { canvas.width = pixelWidth; canvas.height = pixelHeight; }
      context.setTransform(density, 0, 0, density, 0, 0);
      canvases[i].hits = drawTopology(context, board, { width, height }, {
        ...camera, now, fold, grid: showGrid, seams: showSeams, orientation: showOrientation, selected,
        selectedLink: selectedLink?.board === i ? selectedLink.id : undefined
      });
      if (canvases[i].compare) {
        const flat = canvases[i].compare;
        let gx;
        try { gx = flat.getContext("2d"); } catch {}
        if (!gx) return;
        const fw = flat.clientWidth, fh = flat.clientHeight;
        if (fw && fh && gx) {
          if (flat.width !== fw || flat.height !== fh) { flat.width = fw; flat.height = fh; }
          drawTopology(gx, { ...board, spec: { ...board.spec, kind: board.spec.kind === "graph" ? "graph" : "plane" } },
            { width: fw, height: fh }, { ...camera, pitch: -Math.PI / 2, yaw: 0, now, fold: 0, grid: showGrid,
              seams: showSeams, orientation: showOrientation, selected });
        }
      }
    });
    if (folding || boardList.some(board => (board.motion && now < board.motion.start + board.motion.duration) ||
      (board.edgeDelta && now < board.edgeDelta.start + 480))) invalidate();
  }
  function inspect(axis, label, link) {
    if (boardList.every(board => board.spec.restricted)) return;
    selected = axis || "";
    selectedLink = link;
    const twisted = boardList.some(board => board.topology[axis] === 2);
    const shifted = boardList.some(board => board.topology.shift?.[axis]);
    inspection.textContent = label || `${axis === "x" ? "Left ↔ right" : "Top ↔ bottom"} · ${twisted ? "Opposite order; the local frame reverses." : "Same order; the local frame is preserved."}${shifted ? " The connection also applies a cyclic offset; inspect an individual link." : ""}`;
    sfx.seam();
    invalidate();
  }
  function addCanvas() {
    const figure = document.createElement("figure"), canvas = document.createElement("canvas"), caption = document.createElement("figcaption");
    canvas.tabIndex = 0; canvas.setAttribute("aria-label", "Rotate the topology model with arrow keys. Use plus and minus to zoom.");
    figure.append(caption, canvas); gridHost.append(figure);
    let context;
    try { context = canvas.getContext("2d"); } catch { /* Text remains available. */ }
    if (!context) {
      const error = document.createElement("p");
      error.textContent = "Canvas drawing is unavailable. The surface description and current puzzle state remain below.";
      figure.append(error); canvas.hidden = true;
    }
    const view = { canvas, context, caption, figure, hits: [] };
    canvases.push(view); observer.observe(canvas);
    const points = new Map();
    let moved = false;
    listen(canvas, "pointerdown", event => {
      if (!points.size) moved = false;
      points.set(event.pointerId, [event.clientX, event.clientY]); canvas.setPointerCapture(event.pointerId);
    });
    listen(canvas, "pointermove", event => {
      if (!points.has(event.pointerId)) return;
      const prior = points.get(event.pointerId), next = [event.clientX, event.clientY];
      if (points.size === 2) {
        const other = [...points.entries()].find(([id]) => id !== event.pointerId)[1];
        const before = Math.hypot(prior[0] - other[0], prior[1] - other[1]);
        if (before > 4) camera.zoom = clamp(camera.zoom * Math.hypot(next[0] - other[0], next[1] - other[1]) / before, .55, 2.5);
        moved = true;
      } else {
        const dx = next[0] - prior[0], dy = next[1] - prior[1];
        moved ||= Math.hypot(dx, dy) > 2;
        camera.yaw += dx * .012; camera.pitch = clamp(camera.pitch + dy * .012, -1.52, 1.52);
      }
      points.set(event.pointerId, next); invalidate();
    });
    listen(canvas, "pointerup", event => {
      points.delete(event.pointerId);
      if (moved) return;
      const rect = canvas.getBoundingClientRect(), x = event.clientX - rect.left, y = event.clientY - rect.top;
      let nearest, distance = 13;
      for (const hit of view.hits) for (const point of hit.points) {
        const gap = Math.hypot(x - point[0], y - point[1]);
        if (gap < distance) { nearest = hit; distance = gap; }
      }
      if (nearest) inspect(nearest.axis, nearest.label, nearest.id ? { board: canvases.indexOf(view), id: nearest.id } : undefined);
    });
    listen(canvas, "pointercancel", event => points.delete(event.pointerId));
    listen(canvas, "lostpointercapture", event => points.delete(event.pointerId));
    listen(canvas, "wheel", event => {
      if (!event.ctrlKey && document.activeElement !== canvas) return;
      event.preventDefault(); camera.zoom = clamp(camera.zoom * Math.exp(-event.deltaY * .0015), .55, 2.5); invalidate();
    }, { passive: false });
    listen(canvas, "keydown", event => {
      const commands = {
        ArrowLeft: () => { camera.yaw -= .15; }, ArrowRight: () => { camera.yaw += .15; },
        ArrowUp: () => { camera.pitch = clamp(camera.pitch - .15, -1.52, 1.52); },
        ArrowDown: () => { camera.pitch = clamp(camera.pitch + .15, -1.52, 1.52); },
        "+": () => { camera.zoom = clamp(camera.zoom + .15, .55, 2.5); },
        "-": () => { camera.zoom = clamp(camera.zoom - .15, .55, 2.5); },
        "0": () => { camera = defaults(); }
      };
      if (!commands[event.key]) return;
      event.preventDefault(); event.stopPropagation(); commands[event.key](); invalidate();
    });
    return view;
  }

  function refresh() {
    const data = snapshot();
    if (!data || signal.aborted) return;
    const nextIdentity = JSON.stringify([data.id, data.boards.map(board => [board.spec, board.phaseKey])]);
    if (identity !== nextIdentity) { identity = nextIdentity; folding = null; fold = 1; act("skip").hidden = true; inspection.textContent = ""; selected = ""; selectedLink = undefined; }
    const signature = connectionId;
    boardList = data.boards.map((board, index) => {
      const previous = boardList[index];
      if (reduced() || !previous || previous.phaseKey === board.phaseKey || board.spec.kind !== "graph") return board;
      const before = new Set(previous.edges.map(signature)), after = new Set(board.edges.map(signature));
      return { ...board, edgeDelta: { start: performance.now(), added: board.edges.filter(edge => !before.has(signature(edge))),
        removed: previous.edges.filter(edge => !after.has(signature(edge))) } };
    });
    while (canvases.length < boardList.length) addCanvas(canvases.length);
    while (canvases.length > boardList.length) {
      const unused = canvases.pop(); observer.unobserve?.(unused.canvas); unused.figure.remove();
    }
    const restricted = boardList.some(board => board.spec.restricted);
    query(".topology-heading h2").textContent = data.title;
    const descriptions = boardList.map(board => SURFACE_INFO[board.spec.kind].join(" · "));
    query(".topology-description").textContent = restricted
      ? "Surface and seam inspection are withheld during this prediction or detective puzzle. The flat marker still follows committed moves."
      : [...new Set(descriptions)].join(" / ");
    boardList.forEach((board, i) => {
      canvases[i].caption.textContent = boardList.length > 1 ? `World ${i + 1} · ${SURFACE_INFO[board.spec.kind][0]}` : SURFACE_INFO[board.spec.kind][0];
    });
    syncComparison();
    const stateText = boardList.map((board, i) => `World ${i + 1}: column ${board.pos.x + 1}, row ${board.pos.y + 1} · ${board.orientation < 0 ? "reversed" : "original"} frame${board.facing ? ` · Facing ${board.facing}` : ""}${board.gravity ? ` · Gravity ${board.gravity}, crates follow discrete rules` : ""}${board.goalOrientation ? ` · Goal requires ${board.goalOrientation < 0 ? "reversed" : "original"} frame` : ""}`).join(" / ");
    if (query(".topology-state").textContent !== stateText) query(".topology-state").textContent = stateText;
    const canFold = boardList.some(board => ["cylinder", "torus", "mobius"].includes(board.spec.kind));
    act("fold").hidden = !canFold;
    foldSlider.parentElement.hidden = !canFold;
    act("fold").textContent = (folding?.to ?? fold) >= .5 ? "Unfold world" : "Fold world";
    for (const axis of ["x", "y"]) act(axis).hidden = restricted || !boardList.some(board => board.topology[axis]);
    query('[data-check="seams"]').disabled = restricted;
    const graphSelect = query(".topology-connections select");
    const links = boardList.flatMap((board, index) => [...board.edges, ...board.portals].map(link => {
      const cell = point => `${point.x + 1},${point.y + 1}`;
      return { value: `${index}|${connectionId(link)}`, label: `World ${index + 1} · ${link.axis ? link.axis.toUpperCase() + " seam" : "Portal"} ${cell(link.from)} → ${cell(link.to)} · ${link.enabled === false ? "inactive" : link.flip ? "reverses frame" : "preserves frame"}` };
    }));
    graphSelect.parentElement.hidden = !links.length;
    if (JSON.stringify([...graphSelect.options].slice(1).map(option => [option.value, option.textContent])) !== JSON.stringify(links.map(link => [link.value, link.label]))) {
      graphSelect.replaceChildren(new Option("Choose a link", ""), ...links.map(link => new Option(link.label, link.value)));
    }
    invalidate();
  }
  const controls = {
    left: () => { camera.yaw -= .22; }, right: () => { camera.yaw += .22; },
    in: () => { camera.zoom = clamp(camera.zoom + .22, .55, 2.5); },
    out: () => { camera.zoom = clamp(camera.zoom - .22, .55, 2.5); },
    reset: () => { camera = defaults(); }, x: () => inspect("x"), y: () => inspect("y"),
    fold: () => {
      const to = (folding?.to ?? fold) > .5 ? 0 : 1;
      sfx.pulse();
      onFold?.();
      if (reduced()) { fold = to; folding = null; }
      else folding = { start: performance.now(), from: fold, to };
      act("skip").hidden = !folding;
      act("fold").textContent = to === 1 ? "Unfold world" : "Fold world";
    },
    skip: () => { if (folding) fold = folding.to; folding = null; act("skip").hidden = true; }
  };
  for (const [name, action] of Object.entries(controls)) listen(act(name), "click", () => { action(); invalidate(); });
  listen(foldSlider, "input", () => {
    folding = null;
    fold = Number(foldSlider.value) / 100;
    act("skip").hidden = true;
    act("fold").textContent = fold >= .5 ? "Unfold world" : "Fold world";
    invalidate();
  });
  listen(query('[data-check="grid"]'), "change", event => { showGrid = event.target.checked; invalidate(); });
  listen(query('[data-check="seams"]'), "change", event => { showSeams = event.target.checked; invalidate(); });
  listen(query('[data-check="orientation"]'), "change", event => { showOrientation = event.target.checked; invalidate(); });
  listen(query(".topology-connections select"), "change", event => {
    if (!event.target.value) { selectedLink = undefined; inspection.textContent = ""; invalidate(); return; }
    const [board, id] = event.target.value.split("|");
    inspect(undefined, event.target.selectedOptions[0].textContent, { board: Number(board), id });
  });
  function syncComparison() {
    const enabled = query('[data-check="compare"]').checked;
    for (const view of canvases) {
      if (enabled && !view.compare) {
        view.compare = document.createElement("canvas"); view.compare.className = "topology-flat";
        view.compare.setAttribute("aria-label", "Flat comparison"); view.figure.append(view.compare);
      } else if (!enabled && view.compare) { view.compare.remove(); view.compare = undefined; }
    }
  }
  listen(query('[data-check="compare"]'), "change", () => { syncComparison(); invalidate(); });
  listen(document, "visibilitychange", () => { if (document.hidden) { cancelAnimationFrame(raf); raf = 0; } else invalidate(); });
  function close() {
    if (signal.aborted) return;
    abort.abort(); observer.disconnect(); cancelAnimationFrame(raf);
    host.replaceChildren(); host.hidden = true;
    onClose?.();
  }
  listen(act("close"), "click", close);
  refresh();
  return { refresh, close };
}

const examples = {
  plane: { x: 0, y: 0 }, cylinder: { x: 1, y: 0 }, torus: { x: 1, y: 1 }, mobius: { x: 2, y: 0 },
  klein: { x: 1, y: 2 }, projective: { x: 2, y: 2 }
};
export function mountExplorer(host, onClose) {
  const buttons = document.createElement("div"), view = document.createElement("section");
  buttons.className = "topology-tools";
  buttons.innerHTML = `<label>Surface <select data-explore>
    <option value="plane">Plane</option><option value="cylinder">Cylinder</option><option value="torus" selected>Torus</option>
    <option value="mobius">Möbius strip</option><option value="klein">Klein bottle connections</option>
    <option value="projective">Projective plane connections</option></select></label>
    <details class="explorer-controls"><summary>Marker controls and exercises</summary><div>
    <button data-move="left">Step left</button><button data-move="right">Step right</button>
    <button data-move="up">Step up</button><button data-move="down">Step down</button>
    <button data-move="reset">Reset marker</button>
    <label>Exercise <select data-exercise><option value="">Free exploration</option><option value="flip">Reverse the frame</option><option value="cycle">Find a closed loop</option><option value="pairs">Compare seam pairs</option></select></label>
    <label><input type="checkbox" data-trace> Trace route</label>
    </div><p role="status">Try moving left from the starting tile.</p></details>`;
  const choice = buttons.querySelector("select"), message = buttons.querySelector("p");
  host.append(buttons, view);
  const exerciseChoice = buttons.querySelector("[data-exercise]");
  let world, player, motion, trail = [], exercise = "", crossed = false, compared = new Set();
  function reset() {
    world = parse({ map: [".....", "S...G", ".....", "....."], t: examples[choice.value] });
    player = initialState(world); motion = null; trail = []; crossed = false;
    const note = {
      klein: "A Klein bottle cannot be embedded in ordinary 3D without self-intersection. This is its connection diagram.",
      projective: "Both pairs of opposite edges match in reverse. Cross either seam to flip the marker's frame."
    }[choice.value] || "Try moving left from the starting tile.";
    message.textContent = note;
  }
  reset();
  const viewer = mountTopology(view, () => ({
    id: choice.value, title: choice.selectedOptions[0].textContent,
    boards: [{ ...viewBoard(world, player, { motion }), trail: buttons.querySelector("[data-trace]").checked ? trail : [] }]
  }), { onClose });
  choice.onchange = () => {
    reset();
    if (exercise === "pairs") {
      if (!["cylinder", "torus"].includes(choice.value)) { message.textContent = "Choose Cylinder and Torus to compare their seam pairs."; }
      else {
        compared.add(choice.value);
        message.textContent = compared.size === 2 ? "Exercise complete: the cylinder joins one pair; the torus joins two." : "Now select the other surface and inspect its seams.";
        if (compared.size === 2) sfx.goal();
      }
    }
    viewer.refresh();
  };
  exerciseChoice.onchange = () => {
    exercise = exerciseChoice.value; compared = new Set();
    if (exercise === "flip" || exercise === "cycle") choice.value = "mobius";
    reset();
    if (exercise === "flip") message.textContent = "Find a move that reverses the local frame.";
    if (exercise === "cycle") message.textContent = "Cross a seam, then return to the starting tile and restore the frame.";
    if (exercise === "pairs") message.textContent = "Choose Cylinder and Torus to compare their seam pairs.";
    viewer.refresh();
  };
  buttons.querySelector("[data-trace]").onchange = () => viewer.refresh();
  buttons.onclick = event => {
    const action = event.target.dataset.move;
    if (action === "reset") { reset(); viewer.refresh(); return; }
    if (!Object.hasOwn(DIRS, action)) return;
    const result = applyMove(world, player, DIRS[action]);
    if (result.status !== "moved") { sfx.bump(); message.textContent = "That boundary is open, so you cannot cross it."; return; }
    const [dx, dy] = DIRS[action];
    motion = { from: player.pos, to: result.next.pos, dx, dy, wrapped: result.transition.wrapped,
      flipped: result.transition.flipped, start: performance.now(), duration: reduced() ? 1 : 500 };
    player = { ...result.next, facing: action };
    trail = [...trail.slice(-15), motion];
    crossed ||= motion.wrapped;
    if (motion.wrapped) sfx.wrap({ flipped: motion.flipped, direction: dx, duration: motion.duration / 1000 });
    else sfx.move();
    if (motion.flipped && exercise === "flip") { exercise = ""; message.textContent = "Exercise complete: the Möbius seam reversed the local frame."; sfx.goal(); }
    else if (exercise === "cycle" && crossed && player.orientation === 1 && player.pos.x === world.start.x && player.pos.y === world.start.y) {
      exercise = ""; message.textContent = "Exercise complete: you returned to the start with the original frame."; sfx.goal();
    }
    else if (motion.wrapped) message.textContent = motion.flipped ? "Crossed an identified edge and reversed the frame." : "Crossed an identified edge without reversing the frame.";
    viewer.refresh();
  };
  return viewer;
}
