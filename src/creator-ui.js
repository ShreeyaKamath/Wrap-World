import { createEditor, newBoard, newPuzzle, paintTile, resizeBoard, TILE_NAMES } from "./creator-model.js";
import { sfx } from "./audio-session.js";
import { showGameDialog } from "./dialogs.js";
import { compilePuzzle } from "./creator-schema.js";
import { createValidator } from "./creator-validation.js";
import { openLibrary } from "./creator-store.js";
import { readShareCode, shareCode, shareLink } from "./creator-share.js";
import { initialDemo, prepareDemo } from "./advanced.js";

const glyph = { ".": "·", "#": "▦", S: "◉", G: "✦", P: "◎", T: "◇", D: "▣", C: "□", V: "↕" };
const element = (tag, text) => Object.assign(document.createElement(tag), { textContent: text });
const directions = ["up", "down", "left", "right"];
const frameOptions = [[0, "Any"], [1, "Original"], [-1, "Reversed"]];
const boundaryOptions = [[0, "Open"], [1, "Identify in the same order"], [2, "Identify in reverse order"]];

function field(title, type, value, update, options = []) {
  const label = element("label", title);
  const input = document.createElement(type === "select" ? "select" : "input");
  if (type === "select") input.replaceChildren(...options.map(([value, name]) => new Option(name, value)));
  else { input.type = type; if (type === "text") input.maxLength = 12; }
  if (type === "checkbox") input.checked = value;
  else input.value = value;
  input.onchange = () => update(type === "checkbox" ? input.checked : input.value);
  label.append(input);
  return label;
}

export function initCreator(root, callbacks) {
  const editor = createEditor();
  const validator = createValidator();
  const importValidator = createValidator();
  const library = openLibrary(() => localStorage);
  let selected = "#", world = 0, focus = 0, mode = "paint", stroke, lastCell, preview;
  let validation, validationTimer, validationTask, revision = 0, completed = false;
  let recordId, importCandidate, transferMode, sharePayload, previewPending = false, previewData;
  root.innerHTML = `<header class="creator-heading"><div><p class="eyebrow">World workshop</p><h1 tabindex="-1">Create a World</h1></div>
    <div class="creator-buttons"><button data-action="home">Home</button><button data-action="library">Puzzle library</button><button data-action="import">Import puzzle</button></div></header>
    <details class="creator-guide"><summary>Quick-start guide</summary><p data-guide-step></p><div class="creator-buttons">
    <button data-action="guide-next">Next tip</button><button data-action="guide-reset">Replay guide</button><button data-action="guide-skip">Skip</button></div></details>
    <div class="creator-layout">
      <aside class="creator-card creator-palette-card" aria-label="Tiles"><h2>Tiles</h2><div data-palette class="creator-palette" aria-label="Tile palette"></div>
        <button data-action="inspect" aria-pressed="false">Inspect a tile</button>
        <details open><summary>Tile configuration</summary><div data-object></div></details>
      </aside>
      <section class="creator-card creator-board-card"><div class="creator-buttons">
        <button data-action="undo">Undo</button><button data-action="redo">Redo</button>
        <button data-action="clear">Clear board</button>
        <button data-action="mirror">Add World B</button>
        <button data-action="world" hidden>World B</button>
      </div>
      <h2 data-board-title>World A</h2><div class="creator-board-deck"><div data-grid class="creator-grid" aria-label="Editable puzzle tiles"></div>
      <div data-other-board class="creator-other-board" hidden></div></div>
      <form data-resize class="creator-buttons"><label>Width <input name="width" type="number" min="3" max="10" required></label>
        <label>Height <input name="height" type="number" min="3" max="10" required></label><button>Resize</button></form>
      <div data-preview hidden></div></section>
      <aside class="creator-card creator-properties" aria-label="Puzzle properties"><h2>Puzzle properties</h2>
        <div class="creator-buttons creator-operation">
          <button data-action="validate">Validate</button><button data-action="test" class="primary">Test Your World</button>
          <button data-action="preview">Preview in 3D</button><button data-action="save">Save draft</button><button data-action="duplicate">Duplicate</button><button data-action="share">Share puzzle</button>
        </div>
        <p data-status role="status"></p><pre data-report hidden></pre>
        <label>Title <input data-meta="title" maxlength="60"></label>
        <label>Creator <input data-meta="creator" maxlength="48"></label>
        <label>Description <textarea data-meta="description" maxlength="240" rows="2"></textarea></label>
        <label>Difficulty <select data-meta="difficulty"><option>Explorer</option><option>Advanced</option><option>Expert</option></select></label>
        <label>Optional par <input type="number" min="1" max="999" data-meta="par"></label>
        <details open><summary>Topology & rules</summary><div data-rules></div></details>
      </aside>
    </div>
    <dialog data-library aria-label="Puzzle library"><div class="dialog-head"><h2>Puzzle library</h2><button data-action="close-library">Close</button></div>
      <div class="creator-buttons"><label>Search <input data-search maxlength="60"></label>
      <label>Category <select data-filter><option>All</option><option>My Puzzles</option><option>Drafts</option><option>Imported</option><option>Completed</option><option>Favorites</option></select></label>
      <label>Sort <select data-sort><option>Newest</option><option>Title</option></select></label><button data-action="new">New puzzle</button></div>
      <div data-records></div></dialog>
    <dialog data-transfer aria-label="Import or share a puzzle"><div class="dialog-head"><h2 data-transfer-title></h2><button data-action="close-transfer">Close</button></div>
      <label>Code or link <textarea data-code rows="4" maxlength="16000" spellcheck="false"></textarea></label>
      <div class="creator-buttons"><button data-action="copy">Copy code</button><button data-action="copy-link">Copy link</button>
      <button data-action="inspect-import">Preview import</button><button data-action="confirm-import" disabled>Import as draft</button></div>
      <p data-transfer-status role="status"></p></dialog>`;
  const $ = selector => root.querySelector(selector);
  const grid = $("[data-grid]"), palette = $("[data-palette]"), resize = $("[data-resize]");
  const action = name => $(`[data-action="${name}"]`);
  const board = () => editor.puzzle.boards[world];
  const status = text => { $("[data-status]").textContent = text; };
  const cells = () => [...grid.children];
  const report = $("[data-report]");
  const libraryDialog = $("[data-library]"), transferDialog = $("[data-transfer]"), codeField = $("[data-code]");
  const transferStatus = text => { $("[data-transfer-status]").textContent = text; };
  const guide = [
    ["S", "Place one player start. Select a tile, or focus it and press Enter."],
    ["G", "Place the goal. Moving a unique start or goal clears its old position."],
    ["#", "Drag across tiles to paint walls. Choose Floor / eraser to clear them. Ctrl+Z undoes a stroke."],
    [null, "Choose a surface preset or connect the boundary pairs in Topology & rules."],
    [null, "Validate to check configuration and find a shortest route."],
    [null, "Test Your World to play the draft, then return to keep editing."],
    [null, "Share a verified world by code or link. Drafts stay in your local library."]
  ];
  let currentTip = 0;
  function showTip(activate = false) {
    const [tool, text] = guide[currentTip];
    $("[data-guide-step]").textContent = text;
    if (activate && tool) [...palette.children].find(button => button.dataset.tool === tool)?.click();
    action("guide-next").textContent = currentTip === guide.length - 1 ? "Finish" : "Next tip";
  }
  action("guide-next").onclick = () => {
    if (currentTip === guide.length - 1) { $(".creator-guide").open = false; return; }
    currentTip++; showTip(true);
  };
  action("guide-reset").onclick = () => { currentTip = 0; showTip(true); };
  action("guide-skip").onclick = () => { $(".creator-guide").open = false; };
  const statuses = { VALID: "Valid · Solvable", INVALID: "Invalid · Configuration error",
    UNSOLVABLE: "Unsolvable · Proven", UNKNOWN: "Unknown · Search limit reached" };
  function markIssue() {
    cells().forEach(node => node.removeAttribute("data-error"));
    const issue = validation?.issue;
    if (issue?.board !== world || !issue.cell || !/^\d,\d$/.test(issue.cell)) return;
    const [x, y] = issue.cell.split(",").map(Number);
    grid.children[y * board().rows[0].length + x]?.setAttribute("data-error", "");
  }
  function validate() {
    clearTimeout(validationTimer);
    if (validation) return Promise.resolve(validation);
    if (validationTask) return validationTask;
    const at = revision;
    status("Validating…");
    validationTask = validator.run(structuredClone(editor.puzzle)).then(result => {
      if (at !== revision || !result) return null;
      validationTask = undefined;
      validation = result;
      status(`${statuses[result.status]}${result.issue ? ` — ${result.issue.message}` : ""}`);
      report.hidden = result.status !== "VALID" && !result.warnings?.length;
      report.textContent = result.status === "VALID"
        ? `Proven minimum: ${result.minimumMoves} moves\nVisited: ${result.visited} · Expanded: ${result.expanded} · ${result.elapsedMs} ms\n${result.mechanics.join(", ") || "Basic movement"}\n${result.trace.join(" · ")}${result.warnings.length ? "\n" + result.warnings.join("\n") : ""}`
        : (result.warnings || []).join("\n");
      markIssue();
      callbacks.reaction?.(result.status === "VALID" ? "HAPPY" : result.status === "INVALID" ? "CONFUSED" : undefined);
      return result;
    });
    return validationTask;
  }
  function invalidate() {
    revision++;
    validation = undefined; validationTask = undefined; validator.cancel();
    report.hidden = true; markIssue();
    clearTimeout(validationTimer); validationTimer = setTimeout(validate, 420);
  }
  const edit = operation => { if (editor.edit(operation)) changed(); };
  function syncRules() {
    const w = board(), region = $("[data-rules]");
    const set = (key, value) => edit(() => { board()[key] = value; });
    const select = (label, key, options, fn = value => value) => field(label, "select", w[key], value => set(key, fn(value)), options);
    const setSeam = (key, axis, value) => edit(() => { board()[key][axis] = Number(value); });
    const preset = field("Surface preset", "select", "", value => {
      const presets = { plane: [0, 0], cylinder: [1, 0], vertical: [0, 1], torus: [1, 1], mobius: [2, 0], klein: [1, 2] };
      if (Object.hasOwn(presets, value)) set("seams", presets[value]);
    }, [["", "Choose preset"], ["plane", "Plane"], ["cylinder", "Cylinder · left/right"], ["vertical", "Cylinder · top/bottom"],
      ["torus", "Torus"], ["mobius", "Möbius strip"], ["klein", "Klein bottle boundaries"]]);
    const controls = [
      preset,
      field("Left ↔ right", "select", w.seams[0], value => setSeam("seams", 0, value), boundaryOptions),
      field("Top ↔ bottom", "select", w.seams[1], value => setSeam("seams", 1, value), boundaryOptions),
      field("Alternate seam state", "checkbox", Boolean(w.alternate), value => set("alternate", value ? [...w.seams] : null)),
      select("Gravity", "gravity", [["", "None"], ...directions.map(dir => [dir, dir])]),
      field("Reflect left and right", "checkbox", w.mirror, value => set("mirror", value)),
      select("Starting facing", "facing", directions.map(dir => [dir, dir])),
      select("Starting frame", "frame", frameOptions.slice(1), Number),
      select("Goal frame", "goalFrame", frameOptions, Number),
      field("Require a seam prediction", "checkbox", w.predict, value => set("predict", value))
    ];
    if (w.alternate) controls.splice(4, 0,
      field("Alternate left ↔ right", "select", w.alternate[0], value => setSeam("alternate", 0, value), boundaryOptions),
      field("Alternate top ↔ bottom", "select", w.alternate[1], value => setSeam("alternate", 1, value), boundaryOptions));
    region.replaceChildren(...controls);
  }
  function syncObject() {
    const w = board(), width = w.rows[0].length, x = focus % width, y = Math.floor(focus / width), key = `${x},${y}`;
    const object = w.objects[key], tile = w.rows[y]?.[x], target = $("[data-object]");
    const caption = element("p", tile ? `${TILE_NAMES[tile]} · column ${x + 1}, row ${y + 1}` : "Select a tile.");
    if (!object) { target.replaceChildren(caption); return; }
    const update = (name, value) => edit(() => {
      if (name === "id") {
        const prior = board().objects[key].id;
        if (!/^[A-Za-z][A-Za-z0-9_-]{0,11}$/.test(value) || Object.entries(board().objects).some(([at, config]) => at !== key && config.id === value)) {
          status("Choose a unique portal ID with up to 12 letters, digits, dashes or underscores."); syncObject(); return;
        }
        for (const config of Object.values(board().objects)) if (config.to === prior) config.to = value;
      }
      board().objects[key][name] = value;
    });
    const make = (label, type, name, options, transform = value => value) => field(label, type, object[name], value => update(name, transform(value)), options);
    let fields;
    if (tile === "P") {
      const ids = [...new Set([...Object.values(w.objects).flatMap(item => item.id ? [item.id] : []), ...(object.to ? [object.to] : [])])];
      fields = [make("Portal ID", "text", "id"), make("Arrival only", "checkbox", "terminal"),
        make("Destination", "select", "to", [["", "Choose endpoint"], ...ids.map(id => [id, id])]),
        make("Reverse frame", "checkbox", "flip"), make("Enabled", "checkbox", "enabled")];
    } else if (tile === "T") {
      fields = [make("Activation", "select", "type", [["toggle", "Toggle"], ["once", "One time"], ["pressure", "Pressure plate"]]),
        make("Target", "select", "target", [["-1", "This world"], ["0", "World A"], ...(editor.puzzle.boards.length > 1 || object.target === 1 ? [["1", "World B"]] : [])], Number),
        make("Phase for one-time / pressure", "select", "phase", [[0, "Base"], [1, "Alternate"]], Number)];
    } else if (tile === "D") {
      fields = [make("Required frame", "select", "frame", frameOptions, Number),
        make("Required facing", "select", "facing", [["", "Any"], ...directions.map(dir => [dir, dir])])];
    } else fields = [make("Set gravity", "select", "direction", directions.map(dir => [dir, dir]))];
    target.replaceChildren(caption, ...fields);
  }
  function syncGrid(rebuild = false) {
    const rows = board().rows, width = rows[0].length;
    if (rebuild || grid.children.length !== width * rows.length || Number(grid.dataset.width) !== width) {
      grid.style.setProperty("--creator-width", width); grid.dataset.width = width;
      grid.replaceChildren(...Array.from({ length: width * rows.length }, (_, index) => {
        const button = element("button", "");
        button.type = "button"; button.dataset.cell = index; return button;
      }));
    }
    focus = Math.min(focus, grid.children.length - 1);
    cells().forEach((node, index) => {
      const x = index % width, y = Math.floor(index / width), tile = rows[y][x];
      const marker = tile === "P" ? board().objects[`${x},${y}`]?.id : undefined;
      if (node.dataset.tile !== tile || node.textContent !== (marker || glyph[tile])) {
        node.dataset.tile = tile; node.textContent = marker || glyph[tile];
        node.setAttribute("aria-label", `Column ${x + 1}, row ${y + 1}: ${TILE_NAMES[tile]}`);
      }
      node.tabIndex = index === focus ? 0 : -1;
      node.classList.toggle("selected-cell", index === focus);
    });
  }
  function syncAll() {
    world = Math.min(world, editor.puzzle.boards.length - 1);
    syncGrid();
    for (const field of root.querySelectorAll("[data-meta]")) field.value = editor.puzzle[field.dataset.meta] ?? "";
    $("[data-board-title]").textContent = world ? "World B" : "World A";
    resize.elements.width.value = board().rows[0].length;
    resize.elements.height.value = board().rows.length;
    action("undo").disabled = !editor.canUndo; action("redo").disabled = !editor.canRedo;
    action("world").hidden = editor.puzzle.boards.length < 2;
    action("world").textContent = world ? "Edit World A" : "Edit World B";
    action("mirror").textContent = editor.puzzle.boards.length > 1 ? "Remove World B" : "Add World B";
    const other = $("[data-other-board]"), alternateBoard = editor.puzzle.boards[1 - world];
    other.hidden = !alternateBoard;
    if (alternateBoard) {
      const label = element("button", world ? "Edit World A" : "Edit World B");
      label.onclick = () => action("world").click();
      const graphic = element("pre", alternateBoard.rows.map(row => [...row].map(tile => glyph[tile]).join(" ")).join("\n"));
      graphic.setAttribute("aria-label", "Preview of the other world");
      other.replaceChildren(label, graphic);
    }
    syncRules(); syncObject();
    markIssue();
  }
  function finishStroke() {
    if (!stroke) return;
    stroke = undefined; lastCell = undefined;
    if (editor.commit()) changed();
    else syncAll();
  }
  function updatePreview() {
    const info = compilePuzzle(editor.puzzle), demo = prepareDemo(info.demo), state = initialDemo(demo);
    previewData = { demo, state };
  }
  function changed() {
    completed = false; syncAll(); invalidate(); status("Draft edited.");
    if (preview) {
      try { updatePreview(); preview.refresh(); }
      catch { preview.close(); }
    }
  }
  function loadDraft(record) {
    editor.load(record?.puzzle || newPuzzle());
    recordId = record?.id;
    completed = record?.completed ?? false;
    world = 0; focus = 0; preview?.close();
    syncAll(); invalidate();
    status(record ? "Draft loaded." : "New draft ready.");
  }
  function saveDraft({ duplicate = false } = {}) {
    try {
      let puzzle = editor.puzzle;
      if (duplicate) puzzle = { ...puzzle, title: `${puzzle.title.slice(0, 54)} copy` };
      const record = library.save(puzzle, { id: duplicate ? undefined : recordId, completed: duplicate ? false : completed });
      if (duplicate) loadDraft(record);
      else recordId = record.id;
      status(duplicate ? "Duplicate saved as a new draft." : "Draft saved locally.");
    } catch (error) { status(error.message); }
  }
  function saveCompleted() {
    if (!recordId) return;
    const entry = library.list().find(item => item.id === recordId);
    if (!entry || JSON.stringify(entry.puzzle) !== JSON.stringify(editor.puzzle)) return;
    try { library.save(editor.puzzle, { id: recordId, completed: true }); }
    catch (error) { status(error.message); }
  }
  function showLibrary() {
    if (!libraryDialog.open) showGameDialog(libraryDialog, action("library"));
    const query = $("[data-search]").value.toLowerCase(), category = $("[data-filter]").value;
    const eligible = library.list().filter(entry => {
      const byCategory = { All: true, "My Puzzles": entry.kind === "draft", Drafts: !entry.completed,
        Imported: entry.kind === "imported", Completed: entry.completed, Favorites: entry.favorite };
      return byCategory[category] && `${entry.puzzle.title} ${entry.puzzle.creator}`.toLowerCase().includes(query);
    });
    eligible.sort($("[data-sort]").value === "Title" ? (a, b) => a.puzzle.title.localeCompare(b.puzzle.title) : (a, b) => b.updated - a.updated);
    const list = $("[data-records]");
    const guarded = operation => () => {
      try { operation(); showLibrary(); } catch (error) { list.prepend(element("p", error.message)); }
    };
    const command = (title, operation) => {
      const button = element("button", title); button.onclick = operation; return button;
    };
    list.replaceChildren(...eligible.map(entry => {
      const card = element("article", ""), controls = element("div", "");
      card.className = "creator-library-card"; controls.className = "creator-buttons";
      const open = play => {
        libraryDialog.close(); loadDraft(entry);
        if (play) action("test").click();
      };
      const rename = guarded(() => {
        const title = prompt("New puzzle title", entry.puzzle.title);
        if (title?.trim()) library.save({ ...entry.puzzle, title: title.trim().slice(0, 60) }, { id: entry.id });
      });
      controls.append(command("Edit", () => open(false)), command("Play", () => open(true)),
        command("Rename", rename), command("Duplicate", guarded(() => library.save({
          ...entry.puzzle, title: `${entry.puzzle.title.slice(0, 54)} copy`
        }))), command(entry.favorite ? "Unfavorite" : "Favorite", guarded(() => library.favorite(entry.id))),
        command("Delete", guarded(() => { if (confirm(`Delete “${entry.puzzle.title}” from this browser?`)) library.remove(entry.id); })));
      card.append(element("h3", entry.puzzle.title || "Untitled draft"),
        element("p", [entry.kind === "imported" ? "Imported" : "My puzzle", entry.completed ? "Completed" : "Draft", entry.puzzle.creator].filter(Boolean).join(" · ")), controls);
      return card;
    }));
    if (library.warning || !eligible.length) list.prepend(element("p", library.warning || "No puzzles found."));
  }
  function openTransfer(mode, initial = "") {
    transferMode = mode;
    sharePayload = mode === "share" ? initial : undefined;
    importCandidate = undefined; importValidator.cancel();
    $("[data-transfer-title]").textContent = mode === "share" ? "Share Puzzle" : "Import Puzzle";
    codeField.readOnly = mode === "share";
    codeField.value = initial;
    action("copy").hidden = action("copy-link").hidden = mode !== "share";
    action("inspect-import").hidden = action("confirm-import").hidden = mode !== "import";
    action("confirm-import").disabled = true;
    transferStatus(mode === "share" ? "The code contains the puzzle only, not your save or history." : "Paste a WW1 code or a puzzle link.");
    if (!transferDialog.open) showGameDialog(transferDialog, action(transferMode === "share" ? "share" : "import"));
    codeField.focus();
  }
  async function inspectImport() {
    importCandidate = undefined;
    action("confirm-import").disabled = true;
    const input = codeField.value;
    try {
      const puzzle = readShareCode(input);
      transferStatus("Checking solvability…");
      const result = await importValidator.run(puzzle);
      if (!result || !transferDialog.open || transferMode !== "import" || input !== codeField.value) return;
      if (result.status === "INVALID") throw Error(result.issue.message);
      const size = puzzle.boards.map(board => `${board.rows[0].length}×${board.rows.length}`).join(" and ");
      transferStatus(`${puzzle.title}${puzzle.creator ? ` by ${puzzle.creator}` : ""} · ${size} · ${result.mechanics?.join(", ") || "Basic movement"} · ${statuses[result.status]}`);
      importCandidate = puzzle;
      action("confirm-import").disabled = false;
    } catch (error) { transferStatus(error.message); }
  }
  function paint(index, redraw = true) {
    const width = board().rows[0].length;
    focus = index;
    if (mode === "paint" && paintTile(board(), index % width, Math.floor(index / width), selected)) {
      if (stroke && validationTask) { revision++; validationTask = undefined; validator.cancel(); }
      sfx.tile();
    }
    if (redraw) syncGrid();
    if (mode === "inspect") syncObject();
  }
  function bridge(start, end) {
    const width = board().rows[0].length;
    let x = start % width, y = Math.floor(start / width);
    const tx = end % width, ty = Math.floor(end / width);
    const dx = Math.abs(tx - x), dy = -Math.abs(ty - y), sx = Math.sign(tx - x), sy = Math.sign(ty - y);
    let error = dx + dy;
    while (x !== tx || y !== ty) {
      const twice = 2 * error;
      if (twice >= dy) { error += dy; x += sx; }
      if (twice <= dx) { error += dx; y += sy; }
      paint(y * width + x, false);
    }
    syncGrid();
  }
  grid.addEventListener("pointerdown", event => {
    const target = event.target.closest("[data-cell]");
    if (!target || event.button !== 0 || stroke) return;
    event.preventDefault(); grid.setPointerCapture(event.pointerId);
    editor.begin(); stroke = event.pointerId; lastCell = Number(target.dataset.cell); paint(lastCell);
  });
  grid.addEventListener("pointermove", event => {
    if (stroke !== event.pointerId || mode !== "paint") return;
    const target = document.elementFromPoint(event.clientX, event.clientY)?.closest("[data-cell]");
    if (!target || !grid.contains(target)) return;
    const next = Number(target.dataset.cell);
    if (next !== lastCell) { bridge(lastCell, next); lastCell = next; }
  });
  for (const event of ["pointerup", "pointercancel", "lostpointercapture"]) grid.addEventListener(event, finishStroke);
  grid.addEventListener("click", event => {
    if (event.detail !== 0 || !event.target.matches("[data-cell]")) return;
    editor.begin(); paint(Number(event.target.dataset.cell));
    if (editor.commit()) changed(); else syncAll();
  });
  grid.addEventListener("keydown", event => {
    const width = board().rows[0].length, current = Number(event.target.dataset.cell);
    if (Number.isInteger(current) && ["Enter", " "].includes(event.key)) {
      event.preventDefault();
      editor.begin(); paint(current);
      if (editor.commit()) changed(); else syncAll();
      return;
    }
    const delta = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -width, ArrowDown: width }[event.key];
    if (delta === undefined || !Number.isInteger(current)) return;
    event.preventDefault();
    if ((event.key === "ArrowLeft" && current % width === 0) || (event.key === "ArrowRight" && current % width === width - 1)) return;
    focus = Math.max(0, Math.min(grid.children.length - 1, current + delta));
    syncGrid(); grid.children[focus].focus();
  });
  for (const [value, label] of Object.entries(TILE_NAMES)) {
    const button = element("button", `${glyph[value]} ${value === "." ? "Floor / eraser" : label}`);
    button.dataset.tool = value;
    button.type = "button"; button.setAttribute("aria-pressed", String(value === selected));
    button.onclick = () => {
      selected = value; mode = "paint"; action("inspect").setAttribute("aria-pressed", "false");
      [...palette.children].forEach(node => node.setAttribute("aria-pressed", String(node === button)));
    };
    palette.append(button);
  }
  action("inspect").onclick = () => {
    mode = mode === "paint" ? "inspect" : "paint";
    action("inspect").setAttribute("aria-pressed", String(mode === "inspect"));
  };
  action("undo").onclick = () => { if (editor.undo()) changed(); };
  action("redo").onclick = () => { if (editor.redo()) changed(); };
  action("home").onclick = callbacks.home;
  action("validate").onclick = validate;
  action("save").onclick = () => saveDraft();
  action("duplicate").onclick = () => saveDraft({ duplicate: true });
  action("library").onclick = showLibrary;
  action("close-library").onclick = () => libraryDialog.close();
  action("new").onclick = () => {
    libraryDialog.close(); loadDraft();
  };
  $("[data-search]").oninput = $("[data-filter]").onchange = $("[data-sort]").onchange = showLibrary;
  action("import").onclick = () => openTransfer("import");
  action("close-transfer").onclick = () => transferDialog.close();
  transferDialog.addEventListener("close", () => { importCandidate = undefined; importValidator.cancel(); });
  codeField.oninput = () => {
    importCandidate = undefined; importValidator.cancel(); action("confirm-import").disabled = true;
    transferStatus("Preview the code before importing.");
  };
  action("inspect-import").onclick = inspectImport;
  action("confirm-import").onclick = () => {
    if (!importCandidate) return;
    try {
      const record = library.save(importCandidate, { kind: "imported" });
      transferDialog.close(); loadDraft(record); status("Imported puzzle saved locally.");
    } catch (error) { transferStatus(error.message); }
  };
  action("share").onclick = async () => {
    const at = revision, result = await validate();
    if (at !== revision || !result) return;
    if (result.status !== "VALID") { status("Verify that the puzzle is solvable before sharing."); return; }
    try { openTransfer("share", shareCode(editor.puzzle)); }
    catch (error) { status(error.message); }
  };
  async function copy(asLink) {
    const value = asLink ? shareLink(sharePayload, location.href) : sharePayload;
    try {
      await navigator.clipboard.writeText(value);
      transferStatus(asLink ? "Share link copied." : "Share code copied.");
      callbacks.reaction?.("HAPPY");
    } catch {
      codeField.value = value; codeField.select(); transferStatus("Clipboard unavailable. Copy the selected text manually.");
    }
  }
  action("copy").onclick = () => copy(false);
  action("copy-link").onclick = () => copy(true);
  action("preview").onclick = async () => {
    if (previewPending) return;
    if (preview) { preview.close(); return; }
    previewPending = true;
    try {
      updatePreview();
      const [{ mountTopology }, { viewBoard }] = await Promise.all([import("./topology-viewer.js"), import("./topology-state.js")]);
      if (root.closest("main").hidden) return;
      updatePreview();
      preview = mountTopology($("[data-preview]"), () => {
        const { demo, state } = previewData;
        return { id: demo.id, title: demo.name, boards: demo.boards.map((item, i) => viewBoard(item, state.players[i], {
          blocks: state.boards[i].blocks, gravity: state.boards[i].gravity
        })) };
      }, { onClose() { preview = undefined; action("preview").textContent = "Preview in 3D"; } });
      action("preview").textContent = "Close preview";
      $("[data-preview]").scrollIntoView({ block: "nearest" });
    } catch (error) { status(`Preview unavailable · ${error.message}`); }
    finally { previewPending = false; }
  };
  action("test").onclick = async () => {
    try {
      const { demo } = compilePuzzle(editor.puzzle), at = revision;
      const result = await validate();
      if (at !== revision || !result) return;
      callbacks.play(demo, {
        solution: result.status === "VALID" ? result.trace : undefined,
        complete() { if (at === revision) { completed = true; status("Completed in test play."); saveCompleted(); } }
      });
    } catch (error) { status(`Invalid · ${error.message}`); }
  };
  action("clear").onclick = () => {
    if (!confirm("Clear all tiles from this board? You can undo this.")) return;
    if (editor.edit(() => { board().rows = board().rows.map(row => ".".repeat(row.length)); board().objects = {}; })) changed();
  };
  action("world").onclick = () => { world = world ? 0 : 1; focus = 0; syncAll(); };
  action("mirror").onclick = () => {
    if (editor.puzzle.boards.length === 2 && !confirm("Remove World B? You can undo this.")) return;
    if (editor.edit(puzzle => puzzle.boards.length === 1 ? puzzle.boards.push(newBoard(true)) : puzzle.boards.pop())) changed();
  };
  resize.onsubmit = event => {
    event.preventDefault();
    if (editor.edit(() => resizeBoard(board(), resize.elements.width.valueAsNumber, resize.elements.height.valueAsNumber))) changed();
  };
  root.addEventListener("change", event => {
    const meta = event.target.dataset.meta;
    if (!meta) return;
    if (editor.edit(puzzle => { puzzle[meta] = meta === "par" ? event.target.valueAsNumber || null : event.target.value; })) changed();
  });
  root.addEventListener("keydown", event => {
    if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== "z" || event.target.matches("input,textarea,select")) return;
    event.preventDefault(); (event.shiftKey ? action("redo") : action("undo")).click();
  });
  syncAll();
  showTip();
  return {
    focus() { root.querySelector("h1").focus(); },
    importLink(link) { openTransfer("import", link); inspectImport(); },
    close() {
      finishStroke(); preview?.close();
      clearTimeout(validationTimer); revision++; validator.cancel(); validationTask = undefined; importValidator.cancel();
      if (transferDialog.open) transferDialog.close();
      if (libraryDialog.open) libraryDialog.close();
    }
  };
}
