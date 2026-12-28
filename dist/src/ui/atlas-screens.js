import { exportAtlas, importAtlas } from "../save/atlas-tools.js";
import { atlasProgress, glossary, guidePages, unlockedGuide } from "./guide-data.js";

const svgNS = "http://www.w3.org/2000/svg";
const sides = ["top", "right", "bottom", "left"];
const positions = [[150, 30], [246, 108], [150, 186], [54, 108]];

function element(tag, text) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  return node;
}

function diagram(page) {
  const svg = document.createElementNS(svgNS, "svg");
  svg.setAttribute("viewBox", "0 0 300 216");
  svg.setAttribute("aria-hidden", "true");
  const paper = document.createElementNS(svgNS, "path");
  paper.setAttribute("d", page.id === "sphere" ? "M150 24Q24 108 150 192Q276 108 150 24Z" : "M54 30H246V186H54Z");
  paper.setAttribute("class", "guide-paper");
  svg.append(paper);
  const lines = page.joins.map(([from, to, reversed], index) => {
    const [a, b] = page.id === "sphere" ? [213, 108] : positions[from];
    const [c, d] = page.id === "sphere" ? [87, 108] : positions[to];
    const path = document.createElementNS(svgNS, "path");
    path.setAttribute("d", `M${a} ${b} Q${index === 0 ? 210 : 104} ${index === 0 ? 55 : 160} ${c} ${d}`);
    path.setAttribute("class", reversed ? "guide-thread reversed" : "guide-thread");
    svg.append(path);
    return path;
  });
  return { svg, lines };
}

export function mountAtlasScreens($, model, options) {
  const { progress, replace, reset } = model;
  const { campaign, title, start, startDaily, refresh, showDialog, current } = options;
  let guideSelection = "plane";
  const open = id => {
    if (id === "world") renderWorld();
    if (id === "stats") renderStats();
    if (id === "guide") renderGuide();
    showDialog($(id));
  };

  for (const button of document.querySelectorAll("[data-close-screen]")) {
    button.onclick = () => button.closest("dialog").close();
  }
  $("open-atlas").onclick = () => open("world");
  $("open-guide").onclick = () => open("guide");
  $("open-stats").onclick = () => open("stats");
  $("guide-nudge").onclick = () => { guideSelection = "Möbius strip"; open("guide"); };
  $("world-daily").onclick = () => { $("world").close(); startDaily(); };
  $("world-continue").onclick = () => { $("world").close(); $("continue").click(); };

  function renderWorld() {
    const records = atlasProgress(campaign, progress, current());
    const total = records.reduce((sum, entry) => sum + entry.stars, 0);
    $("world-progress").textContent = `${total} stars · ${progress.daily.streak ?? 0} daily clears in your streak`;
    for (const region of $("regions").querySelectorAll("[data-region]")) {
      const chapter = Number(region.dataset.region);
      const members = campaign.filter(board => board.chapter === chapter);
      const entries = members.map(board => records.find(entry => entry.id === board.id));
      const completed = entries.filter(entry => entry.stars).length;
      region.querySelector(".region-summary").textContent =
        `${completed}/${members.length} charted${entries.some(entry => entry.recommended) ? " · Recommended next" : !completed ? " · Preview" : ""}`;
      const row = region.querySelector(".level-strip");
      row.replaceChildren(...members.map((board, index) => {
        const info = entries[index];
        const button = element("button", String(index + 1).padStart(2, "0"));
        button.type = "button";
        button.toggleAttribute("data-cleared", Boolean(info.stars));
        button.toggleAttribute("data-next", info.recommended);
        if (info.current) button.setAttribute("aria-current", "true");
        button.setAttribute("aria-label", `${button.textContent}. ${title(board)}${info.stars ? `, ${info.stars} stars` : ""}${info.recommended ? ", recommended next" : ""}`);
        button.onclick = () => { $("world").close(); start(board); };
        return button;
      }));
    }
  }

  function renderGuide() {
    const unlocked = unlockedGuide(progress, campaign);
    const showAll = $("guide-all").checked;
    const pages = guidePages.filter(page => showAll || unlocked.has(page.id));
    const page = pages.find(entry => entry.id === guideSelection) ?? pages[0];
    $("guide-select").replaceChildren(...pages.map(entry => new Option(entry.title, entry.id)));
    $("guide-select").value = page.id;
    const view = diagram(page);
    const pane = $("guide-page");
    const facts = element("p", `${page.presentation ?? "Interactive seam diagram"} · χ ${page.chi} · ${page.orientable ? "Orientable" : "Non-orientable"}`);
    const word = element("code", page.word);
    const trace = element("button", "Trace a seam");
    trace.type = "button";
    const evidence = element("p", page.joins.length ? "Trace a seam to see which side meets its partner." : "Every edge here is open.");
    evidence.setAttribute("role", "status");
    let index = 0;
    trace.hidden = !page.joins.length;
    trace.onclick = () => {
      const [from, to, reversed] = page.joins[index];
      view.lines.forEach((line, offset) => line.classList.toggle("active", offset === index));
      evidence.textContent = page.id === "sphere" ? "The two arcs meet at matching points between the poles." :
        `${sides[from]} and ${sides[to]} join. ${reversed ? "Their order reverses, and the glove flips." : "Their order stays aligned, and the glove stays the same."}`;
      index = (index + 1) % page.joins.length;
    };
    pane.replaceChildren(element("h3", page.title), facts, word, view.svg, element("p", page.why), trace, evidence);
  }
  $("guide-select").onchange = () => { guideSelection = $("guide-select").value; renderGuide(); };
  $("guide-all").onchange = renderGuide;
  $("glossary").replaceChildren(...Object.entries(glossary).flatMap(([term, definition]) => [element("dt", term), element("dd", definition)]));

  function renderStats() {
    const clears = campaign.filter(board => progress.stars[board.id]);
    const stars = clears.reduce((sum, board) => sum + progress.stars[board.id], 0);
    const regions = [...$("regions").querySelectorAll("[data-region]")];
    const ranked = regions.map(region => ({ name: region.querySelector("h3").textContent,
      count: clears.filter(board => board.chapter === Number(region.dataset.region)).length })).sort((a, b) => b.count - a.count);
    const minutes = Math.floor(progress.timeMs / 60_000);
    const values = [["Boards charted", `${clears.length} / ${campaign.length}`], ["Stars", String(stars)],
      ["Best daily streak", String(progress.daily.bestStreak ?? progress.daily.streak ?? 0)],
      ["Favourite chapter", ranked[0]?.count ? ranked[0].name : "To discover"], ["Time played", `${minutes} min`]];
    $("stats-totals").replaceChildren(...values.flatMap(([key, value]) => [element("dt", key), element("dd", value)]));
    $("best-results").replaceChildren(...(clears.length ? clears.map(board => {
      const result = progress.best[board.id];
      return element("li", `${title(board)} · ${progress.stars[board.id]} stars · ${result ? `${result.moves} best moves` : "Best moves unrecorded"}`);
    }) : [element("li", "Your results will appear after your first clear.")]));
  }

  const message = text => { $("save-note").textContent = text; };
  $("export").onclick = () => {
    const link = element("a");
    link.href = URL.createObjectURL(new Blob([exportAtlas(progress)], { type: "application/json" }));
    link.download = "wrap-world-save.json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    message("Save exported.");
  };
  $("import").onclick = () => $("save-file").click();
  $("save-file").onchange = async () => {
    const file = $("save-file").files[0];
    $("save-file").value = "";
    if (!file) return;
    try {
      if (file.size > 512_000) throw Error("Choose a Fold Atlas JSON save under 512 KB.");
      if (!replace(importAtlas(await file.text()))) throw Error("The save could not be written. Reload and try again.");
      refresh();
      renderStats();
      message("Save imported.");
    } catch (error) { message(error.message); }
  };
  $("reset").onsubmit = event => {
    event.preventDefault();
    if ($("reset-word").value.trim() !== "RESET") { message("Type RESET to confirm."); return; }
    if (!reset()) { message("Progress could not be reset. Reload and try again."); return; }
    $("reset-word").value = "";
    $("reset-details").open = false;
    refresh();
    renderStats();
    message("Fold Atlas progress reset.");
  };
  return { open };
}
