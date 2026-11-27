import { parse, shapeName, solve, SURFACE_FACTS } from "./engine.js";

const $ = id => document.getElementById(id);
const titleCase = value => value.replace(/\b\w/g, letter => letter.toUpperCase());

export function initLabs({ save, persist, onPlay }) {
  const dialog = $("labDialog"), content = $("labContent");
  $("closeLab").onclick = () => dialog.close();
  dialog.addEventListener("click", event => { if (event.target === dialog) dialog.close(); });

  function open(title, render) {
    $("labTitle").textContent = title; content.replaceChildren(); render(content); showGameDialog(dialog);
  }

  function renderJournal(root) {
    const intro = document.createElement("p"); intro.className = "lab-intro";
    intro.textContent = "Complete campaign levels to record each world. The journal compares boundary, orientation, and Euler characteristic χ = V − E + F.";
    root.append(intro);
    const grid = document.createElement("div"); grid.className = "journal-grid";
    Object.entries(SURFACE_FACTS).forEach(([name, fact]) => {
      const unlocked = save.journal?.[name] || name === "flat rectangle";
      const card = document.createElement("article"); card.className = `journal-card ${unlocked ? "" : "locked"}`;
      card.innerHTML = unlocked
        ? `<div class="journal-symbol">${fact.symbol}</div><h3>${titleCase(name)}</h3><dl><div><dt>Orientable</dt><dd>${fact.orientable ? "yes" : "no"}</dd></div><div><dt>Boundary</dt><dd>${fact.boundary ? "yes" : "no"}</dd></div><div><dt>Euler χ</dt><dd>${fact.euler}</dd></div></dl><p>${fact.fact}</p>`
        : `<div class="journal-symbol">?</div><h3>Undiscovered surface</h3><p>Solve a level on this world to reveal its invariants.</p>`;
      grid.append(card);
    });
    root.append(grid);
  }

  function renderForge(root) {
    const state = { tool: "wall", xMode: 1, yMode: 0, start: 14, goal: 20, walls: new Set([9, 10, 11, 23, 24, 25]) };
    root.innerHTML = `<p class="lab-intro">Pair the boundary seams, edit a 7×5 board, then let the same solver verify your design and calculate par.</p>
      <div class="forge-controls">
        <label>Left ↔ right<select id="forgeX"><option value="0">solid</option><option value="1" selected>ordinary glue</option><option value="2">flipped glue</option></select></label>
        <label>Top ↔ bottom<select id="forgeY"><option value="0" selected>solid</option><option value="1">ordinary glue</option><option value="2">flipped glue</option></select></label>
        <label>Paint tool<select id="forgeTool"><option value="wall">wall</option><option value="erase">erase</option><option value="start">start</option><option value="goal">beacon</option></select></label>
      </div><div id="forgeGrid" class="forge-grid"></div><div id="forgeReadout" class="forge-readout"></div>
      <div class="button-row"><button id="clearForge">Clear walls</button><button id="playForge" class="primary">Solve my world</button></div>`;
    const grid = $("forgeGrid"), readout = $("forgeReadout");

    function makeLevel() {
      const rows = [];
      for (let y = 0; y < 5; y++) {
        let row = "";
        for (let x = 0; x < 7; x++) {
          const index = y * 7 + x;
          row += index === state.start ? "S" : index === state.goal ? "G" : state.walls.has(index) ? "#" : ".";
        }
        rows.push(row);
      }
      return { id: "forged-world", chapter: 5, name: "My Forged World", t: { x: state.xMode, y: state.yMode },
        hint: "This world was built in the Seam Forge.", objective: "Solve your own quotient-space puzzle.",
        why: "The Seam Forge turns boundary identifications into a playable quotient graph.", map: rows, custom: true };
    }

    function update() {
      grid.replaceChildren(...Array.from({ length: 35 }, (_, index) => {
        const button = document.createElement("button");
        button.textContent = index === state.start ? "S" : index === state.goal ? "★" : state.walls.has(index) ? "■" : "";
        button.className = index === state.start ? "start" : index === state.goal ? "goal" : state.walls.has(index) ? "wall" : "";
        button.setAttribute("aria-label", `Forge cell ${index + 1}`);
        button.onclick = () => {
          if (state.tool === "start") { state.walls.delete(index); if (index !== state.goal) state.start = index; }
          else if (state.tool === "goal") { state.walls.delete(index); if (index !== state.start) state.goal = index; }
          else if (index !== state.start && index !== state.goal) state.tool === "wall" ? state.walls.add(index) : state.walls.delete(index);
          update();
        };
        return button;
      }));
      try {
        const level = makeLevel(), result = solve(parse(level)), surface = shapeName(level.t), fact = SURFACE_FACTS[surface];
        readout.innerHTML = result
          ? `<strong>${titleCase(surface)}</strong><span>par ${result.dist}</span><span>${fact?.orientable === false ? "non-orientable" : "orientable"}</span><span>χ ${fact?.euler ?? "?"}</span>`
          : `<strong>No route to the beacon.</strong><span>Edit the walls or seams.</span>`;
        $("playForge").disabled = !result;
      } catch (error) { readout.textContent = error.message; $("playForge").disabled = true; }
    }
    $("forgeX").onchange = event => { state.xMode = Number(event.target.value); update(); };
    $("forgeY").onchange = event => { state.yMode = Number(event.target.value); update(); };
    $("forgeTool").onchange = event => { state.tool = event.target.value; };
    $("clearForge").onclick = () => { state.walls.clear(); update(); };
    $("playForge").onclick = () => { const level = makeLevel(); dialog.close(); onPlay(level); };
    update();
  }

  const eulerChallenges = [
    { name: "sphere", V: 4, E: 6, F: 4, clue: "orientable · no boundary", chi: 2 },
    { name: "torus", V: 1, E: 2, F: 1, clue: "orientable · no boundary", chi: 0 },
    { name: "Möbius strip", V: 1, E: 2, F: 1, clue: "non-orientable · has boundary", chi: 0 },
    { name: "projective plane", V: 1, E: 1, F: 1, clue: "non-orientable · no boundary", chi: 1 }
  ];

  function renderEuler(root) {
    const index = (save.eulerWins || 0) % eulerChallenges.length, challenge = eulerChallenges[index];
    root.innerHTML = `<p class="lab-intro">Use χ = V − E + F. Choose the missing number of faces and identify the surface from its orientation and boundary clue.</p>
      <div class="euler-board"><div class="formula"><span>V<strong>${challenge.V}</strong></span><b>−</b><span>E<strong>${challenge.E}</strong></span><b>+</b><label>F<input id="facesInput" type="number" min="0" max="12" value="0"></label><b>=</b><span>χ<strong id="chiOutput">${challenge.V - challenge.E}</strong></span></div>
      <p class="clue">Target χ: <strong>${challenge.chi}</strong> · clue: ${challenge.clue}</p>
      <label class="surface-answer">Which surface?<select id="eulerSurface"><option value="">Choose</option><option>sphere</option><option>torus</option><option>Möbius strip</option><option>projective plane</option></select></label>
      <p id="eulerFeedback" class="feedback"></p><button id="checkEuler" class="primary">Check construction</button></div>`;
    const faces = $("facesInput"), output = $("chiOutput"), feedback = $("eulerFeedback");
    faces.oninput = () => { output.textContent = challenge.V - challenge.E + Number(faces.value); };
    $("checkEuler").onclick = () => {
      const correct = Number(faces.value) === challenge.F && $("eulerSurface").value === challenge.name;
      feedback.textContent = correct ? `Correct. ${challenge.name} has χ = ${challenge.chi}. A new journal proof is recorded.` : "Not yet. Match the target χ, then use the orientation and boundary clue.";
      feedback.className = `feedback ${correct ? "success" : "error"}`;
      if (correct) { save.eulerWins = (save.eulerWins || 0) + 1; persist(); $("checkEuler").textContent = "Completed"; $("checkEuler").disabled = true; }
    };
  }

  $("journalBtn").onclick = () => open("Math Journal", renderJournal);
  $("forgeBtn").onclick = () => open("Seam Forge", renderForge);
  $("eulerBtn").onclick = () => open("Euler Workshop", renderEuler);
}
import { showGameDialog } from "./dialogs.js";
