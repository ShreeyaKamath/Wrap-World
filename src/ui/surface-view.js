import { MATERIALS } from "../render3d/surface.js";

export function mountSurfaceView($, palette, options) {
  const narrow = matchMedia("(max-width: 740px)");
  const panel = $("surface-panel");
  const host = $("surface-canvas");
  const modal = $("surface-dialog");
  const viewButtons = { map: $("view-map"), split: $("view-split"), surface: $("view-surface") };
  let generation = 0;
  let scene;
  let state;
  let timer;
  let requested = "split";
  let failed = false;
  let loading = false;
  let module;
  let simple = Boolean(options.mapOnly);

  function note(message) {
    $("surface-note").hidden = !message;
    $("surface-note").textContent = message;
  }

  function layout() {
    const onSheet = narrow.matches && modal.open;
    const desired = narrow.matches ? (onSheet ? "surface" : "map") : requested;
    const placement = onSheet ? $("surface-sheet") : $("board-views");
    if (panel.parentElement !== placement) placement.append(panel);
    panel.hidden = !scene || desired === "map";
    $("flat-view").hidden = Boolean(scene && desired === "surface" && !narrow.matches);
    $("board-views").dataset.view = scene && !narrow.matches ? desired : "map";
    for (const [key, button] of Object.entries(viewButtons)) {
      button.setAttribute("aria-pressed", String(key === $("board-views").dataset.view));
    }
    scene?.setVisible(!panel.hidden);
  }

  function fallback(message, error) {
    failed = true;
    loading = false;
    scene?.dispose();
    scene = undefined;
    if (modal.open) modal.close();
    layout();
    note(message);
    if (error) dispatchEvent(new CustomEvent("atlas-error", { detail: error }));
  }

  async function open() {
    if (!state || failed || loading || scene || simple) return;
    if (narrow.matches ? !modal.open : requested === "map") return;
    const current = generation;
    loading = true;
    note("Folding the surface…");
    try {
      module ??= await import("../render3d/scene.js");
      if (current !== generation) return;
      if (narrow.matches ? !modal.open : requested === "map") { note(""); return; }
      scene = module.createSurface(host, state, palette, {
        calm: options.calm, quality: options.quality, onFailure: fallback, metrics: options.metrics
      });
      layout();
      $("flatten").textContent = "Flatten";
      note(MATERIALS[state.topology.surface]?.note ?? "");
    } catch (error) {
      if (current === generation) fallback(error.message || "3D is unavailable. The paper map still works.");
    } finally {
      if (current === generation) loading = false;
    }
  }

  function leave() {
    generation++;
    clearTimeout(timer);
    scene?.dispose();
    scene = undefined;
    state = undefined;
    failed = false;
    loading = false;
    if (modal.open) modal.close();
    layout();
    note("");
  }

  function enter(next) {
    leave();
    state = next;
    layout();
    if (!narrow.matches && !options.mapOnly) timer = setTimeout(open, 220);
  }

  if (options.mapOnly) requested = "map";
  if (options.allowView) simple = false;
  for (const [key, button] of Object.entries(viewButtons)) {
    button.onclick = () => {
      if (key !== "map" && failed) { note("3D is unavailable. The paper map still works."); return; }
      requested = key;
      layout();
      open();
    };
  }
  $("open-surface").onclick = () => {
    if (simple) { note("Simple mode uses the paper map."); return; }
    if (failed) { note("3D is unavailable. The paper map still works."); return; }
    modal.showModal();
    layout();
    open();
  };
  $("close-surface").onclick = () => modal.close();
  modal.addEventListener("close", () => { layout(); if (loading) note(""); });
  narrow.addEventListener("change", () => {
    if (!narrow.matches && modal.open) modal.close();
    layout();
    open();
  });
  $("flatten").onclick = () => {
    if (scene) $("flatten").textContent = scene.toggleFlatten() ? "Refold" : "Flatten";
  };
  $("reset-view").onclick = () => scene?.reset();
  $("orbit").onclick = () => scene?.orbit(.28, 0);
  $("zoom-in").onclick = () => scene?.zoom(.84);
  $("zoom-out").onclick = () => scene?.zoom(1.19);
  $("skip-surface").onclick = () => scene?.skip();
  const actions = {
    ArrowLeft: () => scene?.orbit(-.24, 0), ArrowRight: () => scene?.orbit(.24, 0),
    ArrowUp: () => scene?.orbit(0, .21), ArrowDown: () => scene?.orbit(0, -.21),
    "+": () => scene?.zoom(.84), "-": () => scene?.zoom(1.19)
  };
  panel.addEventListener("keydown", event => {
    const action = actions[event.key];
    if (!action) return;
    event.preventDefault();
    event.stopPropagation();
    action();
  });
  for (const event of ["keydown", "pointerdown"]) {
    document.addEventListener(event, () => scene?.skip(true), { capture: true, passive: true });
  }
  return {
    enter,
    leave,
    disable() {
      simple = true;
      requested = "map";
      fallback("Simple mode uses the paper map.");
    },
    update(next, move) {
      const changed = state?.topology !== next.topology;
      state = next;
      scene?.set(next, move);
      if (scene && changed) note(MATERIALS[next.topology.surface]?.note ?? "");
    },
    skip() { scene?.skip(); },
    recolor() { scene?.recolor(); },
    refresh() { if (options.calm()) scene?.skip(); else scene?.invalidate(); }
  };
}
