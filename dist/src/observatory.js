import { roomArt } from "./observatory-art.js";
import { accessoriesFor, discoverSecret, openObservatory, progressFor, roomChoices, roomSequence, SECRETS, selectCosmetic } from "./observatory-state.js";
import { sfx } from "./audio-session.js";
import { achievements, medalName, openChallenges } from "./challenge-records.js";

const svgNS = "http://www.w3.org/2000/svg";
const node = (tag, text) => Object.assign(document.createElement(tag), { textContent: text });
const svg = (tag, attributes) => {
  const element = document.createElementNS(svgNS, tag);
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, value);
  return element;
};
const slots = {
  walls: ["Wall accent", { lavender: "#aa91cf", teal: "#71b9a8", coral: "#d7979c" }],
  rug: ["Rug", { dusk: "#766387", moss: "#3e7972", rose: "#ab6c83" }],
  lantern: ["Lantern", { gold: "#e7af70", moon: "#aabcdc", ember: "#e88786" }],
  window: ["Window scenery", { night: "#344879", nebula: "#715387", dawn: "#466c87" }],
  decoration: ["Wall decoration", {
    chart: "M28 102 75 42l34 22 38-38m-38 38 41 31",
    moon: "M115 31Q52 36 58 87q13 37 69 18Q83 98 87 61Z",
    portal: "M89 22q-49 0-49 43t49 42 49-42-49-43Zm-40 44h80m-39-35 15 34-15 35",
    paradox: "M26 76 60 24l38 83 31-77 31 50-134-4 103-46-31 77-72-31",
    banner: "M51 22h76v91L89 95l-38 18Zm38 17 6 13 14 2-10 10 2 14-12-7-13 7 3-14-11-10 15-2Z",
    trophy: "M59 33h60v14q0 26-30 35-30-9-30-35Zm0 4H39v7q0 15 20 20m60-27h20v7q0 15-20 20M89 82v15m-24 11h48l-8-11H73Z"
  }]
};
const locations = [
  ["journal", "Bookshelf", 16, 52], ["sky", "Telescope", 31, 58], ["window", "Round window", 51.5, 31],
  ["stars", "Star shelf", 82, 59], ["sleep", "Cushion", 64, 80], ["chart", "Wall chart", 76, 33], ["lantern", "Lantern", 92, 30]
];

function coordinates(chapter, total, width, height) {
  const circuit = chapter.circuit || [0, -4, 7, -6];
  return Array.from({ length: total }, (_, i) => {
    const y = (circuit[i] || 0) * height / 23;
    return [width * (.13 + .74 * (i / Math.max(1, total - 1))), height / 2 + y];
  });
}

function constellation(chapter) {
  const image = svg("svg", { viewBox: "0 0 290 105", class: "obs-constellation", "aria-hidden": "true" });
  const points = coordinates(chapter, chapter.levels.length, 290, 105);
  for (let i = 1; i < points.length; i++) {
    image.append(svg("line", { x1: points[i - 1][0], y1: points[i - 1][1], x2: points[i][0], y2: points[i][1],
      stroke: chapter.color, "stroke-width": chapter.restored ? 2 : 1.4, opacity: chapter.restored ? 1 : .45 }));
  }
  points.forEach(([cx, cy], i) => {
    const earned = chapter.earned.some(level => level.id === chapter.levels[i].id);
    image.append(svg("circle", { cx, cy, r: i === points.length - 1 ? 6 : 4,
      fill: earned ? chapter.color : "#52617d", class: earned ? "obs-lit" : "" }));
  });
  return image;
}

export function initObservatory(root, { save, home, roomAction, setRoomAudio, calm, toggleSpatial, zoomSpatial }) {
  const storage = openObservatory(() => localStorage);
  root.innerHTML = `<div class="obs-heading"><div><h1 tabindex="-1">Mochi’s Observatory</h1><p data-obs-progress></p></div><button data-room="home">Return home</button></div>
    <div class="obs-layout"><div class="obs-room-wrap"><div class="obs-room">${roomArt}
      <div id="observatoryMagic" class="magic-lane"></div><div class="obs-hotspots"></div>
      <button class="obs-secret-dot" data-room="planet" aria-label="Inspect the glint behind the telescope" hidden>✧</button>
      <div class="obs-portal-ring" aria-hidden="true"></div>
    </div><div class="obs-room-controls" aria-label="Interact with the room"></div><p data-obs-action role="status"></p></div>
    <aside class="obs-workbench"><nav aria-label="Observatory views">
      <button data-room="welcome">Room</button><button data-room="sky">Sky</button><button data-room="stars">Collection</button><button data-room="customize">Customize</button>
    </nav><div class="obs-panel" aria-live="polite"></div></aside></div>`;
  const $ = selector => root.querySelector(selector);
  const room = $(".obs-room"), panel = $(".obs-panel");
  const spatialToggle = node("button", "3D room");
  const spatialZoom = node("button", "Room zoom");
  spatialToggle.hidden = spatialZoom.hidden = true;
  spatialToggle.type = spatialZoom.type = "button";
  spatialToggle.onclick = toggleSpatial;
  spatialZoom.onclick = zoomSpatial;
  $(".obs-room-controls").append(spatialToggle, spatialZoom);
  const progressText = $("[data-obs-progress]"), activity = $("[data-obs-action]");
  let progress = progressFor(save), challenge, view = "welcome", scopeIndex = 0, visited = 0;
  let loop, active = false, drawNext = roomSequence(), lastMeteor = -Infinity, glint = false, dragX;
  let chosenStar = "";
  const button = (label, action, value) => {
    const control = node("button", label);
    control.type = "button"; control.dataset.room = action;
    if (value !== undefined) control.dataset.value = value;
    return control;
  };
  const text = (content, tag = "p") => node(tag, content);
  const state = () => storage.state;
  const unlocked = id => accessoriesFor(progress, state().secrets).some(([key, , allowed]) => key === id && allowed);
  const wear = () => unlocked(state().accessory) ? state().accessory : "scarf";
  const say = message => { if (activity.textContent !== message) activity.textContent = message; };
  const stars = $("#obsWindowStars");
  for (let i = 0; i < 45; i++) {
    const point = svg("circle", { cx: 372 + ((i * 67) % 262), cy: 70 + ((i * 51) % 272),
      r: i % 5 ? 1.35 : 2.7, fill: i % 3 ? "#d4dafa" : "#f5deb3", opacity: .37 + (i % 6) * .1 });
    if (i % 7 === 0) point.classList.add("obs-twinkle");
    stars.append(point);
  }
  for (const [action, label, x, y] of locations) {
    const hotspot = button(label, action);
    hotspot.className = "obs-hotspot"; hotspot.style.left = `${x}%`; hotspot.style.top = `${y}%`;
    $(".obs-hotspots").append(hotspot);
    $(".obs-room-controls").append(button(label, action));
  }

  function schedule(ms) {
    clearTimeout(loop);
    if (!active || document.hidden || calm() || document.body.dataset.ambient === "false") return;
    loop = setTimeout(() => {
      const event = drawNext();
      roomAction(event.spot, event.pose, wear());
      if (event.pose === "SLEEP") sfx.observatory("sleep");
      else sfx.observatory("steps");
      room.classList.toggle("obs-firefly-awake", event.pose === "JUMP");
      if (event.pose === "SLEEP") schedule(26000);
      else schedule(event.delay);
    }, ms);
  }
  function react(spot, pose, message, wait = 10500) {
    roomAction(spot, pose, wear());
    room.classList.remove("obs-firefly-awake");
    if (message) say(message);
    schedule(wait);
  }
  function earnedItems() {
    return [
      ...progress.chapters.filter(chapter => chapter.restored).map(chapter => ({
        id: `chapter-${chapter.id}`, title: chapter.keepsake, chapter: chapter.id,
        detail: `${chapter.name} · Restored constellation`, color: chapter.color
      })),
      ...progress.earned.map(level => ({ ...level,
        detail: `${progress.chapters[level.chapter - 1].name} · ${level.rating}/3 campaign stars`,
        color: progress.chapters[level.chapter - 1].color }))
    ];
  }
  function syncRoom() {
    const current = state();
    for (const [slot, [, values]] of Object.entries(slots)) {
      const key = roomChoices(slot, progress, current.secrets).some(choice => choice.id === current[slot] && choice.unlocked) ? current[slot] : roomChoices(slot, progress, current.secrets)[0].id;
      if (slot === "decoration") $("#obsWallPattern").setAttribute("d", values[key]);
      else room.style.setProperty(`--obs-${{ walls: "wall-accent", window: "sky" }[slot] || slot}`, values[key]);
    }
    room.dataset.light = String(progress.restored.length);
    room.style.setProperty("--obs-glow", String(.45 + progress.restored.length * .045));
    progressText.textContent = `${progress.points} earned stars · ${progress.restored.length} of 10 constellations restored`;
    $(".obs-secret-dot").hidden = !glint || Boolean(current.secrets.planet);
    $("#obsShelfStars").replaceChildren(...progress.chapters.map((chapter, i) => {
      const x = 29 + (i % 5) * 37, y = i < 5 ? 37 : 66;
      return svg("path", { d: `M${x} ${y - 7}l2.4 5.2 5.6 1.8-5.6 2L${x} ${y + 8}l-2.3-6-5.7-2 5.7-1.8Z`,
        fill: chapter.restored ? chapter.color : "#52617a", opacity: chapter.restored ? 1 : chapter.earned.length ? .55 : .27,
        class: chapter.restored ? "obs-lit" : "" });
    }));
    const windowPaths = progress.chapters.map((chapter, i) => {
      const x = 402 + (i % 5) * 51, y = 152 + Math.floor(i / 5) * 97 + (i % 2) * 17;
      return svg("path", { d: `M${x - 12} ${y + 10}l11-17 12 8 11-11`, fill: "none", stroke: chapter.color,
        opacity: chapter.restored ? .9 : .11, "stroke-width": chapter.restored ? 2 : 1.1 });
    });
    $("#obsWindowConstellations").replaceChildren(...windowPaths);
  }
  function selections(title, name, options, current) {
    const label = text(title, "label"), select = document.createElement("select");
    select.dataset.cosmetic = name;
    for (const [id, label, allowed, requirement] of options) {
      const option = new Option(allowed ? label : `${label} · Locked${requirement ? ` (${requirement})` : ""}`, id);
      option.disabled = !allowed; select.append(option);
    }
    select.value = current;
    label.append(select);
    return label;
  }
  function renderPanel(focus) {
    panel.replaceChildren();
    for (const control of root.querySelectorAll(".obs-workbench nav button")) control.setAttribute("aria-pressed", String(control.dataset.room === view));
    if (view === "welcome") {
      const actions = node("div", "");
      actions.className = "obs-panel-buttons";
      actions.append(button("Pet Mochi", "pet"), button("Wave", "wave"), button("Discoveries", "secrets"));
      panel.append(text("Make yourself at home", "h2"), text("Visit the telescope, browse Mochi’s journal, or guide Mochi to the cushion for a nap."), actions);
    } else if (view === "sky") {
      const chapter = progress.chapters[scopeIndex], header = node("div", ""), controls = node("div", "");
      header.className = "obs-sky-name"; controls.className = "obs-panel-buttons";
      header.append(text(chapter.name, "h2"), text(chapter.restored ? "Constellation restored" : `${chapter.earned.length} / ${chapter.levels.length} stars lit`));
      const picker = document.createElement("select");
      picker.setAttribute("aria-label", "Choose chapter constellation"); picker.dataset.sky = "";
      picker.replaceChildren(...progress.chapters.map((item, i) => new Option(`Chapter ${item.id} · ${item.name}`, i)));
      picker.value = scopeIndex;
      controls.append(button("Previous", "sky-prev"), button("Next", "sky-next"));
      const drawing = constellation(chapter);
      drawing.setAttribute("data-sky-drag", "");
      panel.append(header, picker, drawing, controls, text(chapter.concept));
      if (chapter.restored) panel.append(button("Trace the restored pattern", "trace"));
    } else if (view === "stars") {
      const items = earnedItems(), keys = items.filter(item => item.id.startsWith("chapter-")), selector = document.createElement("select");
      selector.dataset.star = ""; selector.setAttribute("aria-label", "Inspect a collected star");
      selector.replaceChildren(new Option("Choose a collected star", ""), ...items.map(item => new Option(item.title, item.id)));
      selector.value = chosenStar;
      const shelf = node("div", ""); shelf.className = "obs-shelf";
      for (const item of keys) {
        const star = button(item.title, "inspect-star", item.id); star.style.setProperty("--star-color", item.color);
        shelf.append(star);
      }
      panel.append(text("Star shelf", "h2"), text(`${progress.earned.length} level keepsakes · ${keys.length} chapter stars`));
      if (keys.length) panel.append(shelf);
      if (items.length) panel.append(selector);
      else panel.append(text("Complete a campaign level to place your first keepsake here."));
      const item = items.find(item => item.id === chosenStar);
      if (item) {
        panel.append(text(item.title, "h3"), text(item.detail), button("Show Mochi", "give-star"), button("Pin in journal", "favorite"));
      }
    } else if (view === "journal") {
      const favorite = earnedItems().find(item => item.id === state().favorite);
      panel.append(text("Mochi’s journal", "h2"));
      if (favorite) panel.append(text(`Pinned memory · ${favorite.title}`));
      panel.append(text(progress.restored.length ? `Chapter memories: ${progress.chapters.filter(item => item.restored).map(item => item.name).join(", ")}.` : "There are no finished chapter memories yet."));
      const surfaces = Object.entries(save.journal || {}).filter(([, known]) => known === true).map(([name]) => name);
      if (surfaces.length) panel.append(text(`Surfaces found: ${surfaces.join(", ")}.`));
      const mechanics = [...new Set(progress.earned.flatMap(level => {
        const entry = progress.chapters[level.chapter - 1].levels.find(item => item.id === level.id);
        const terms = { portal: "portal chains", switch: "seam switches", gravity: "gravity shifts", mirror: "mirror worlds", dual: "synchronized goals", orientation: "orientation locks", seam: "boundary identifications" };
        return [...(entry?.required || []).map(name => terms[name.split(":")[0]]).filter(Boolean),
          ...(entry?.predict ? ["predictions"] : []), ...(entry?.phases ? ["changing seams"] : []), ...(entry?.doubleCover ? ["orientation covers"] : [])];
      }))];
      if (mechanics.length) panel.append(text(`Mechanics encountered: ${mechanics.join(", ")}.`));
      if (progress.achievements.first_world) panel.append(text("Milestone: First world mapped."));
      if (progress.achievements.campaign) panel.append(text("Milestone: Topology campaign complete."));
      panel.append(text(`${progress.earned.length} level keepsakes collected.`), button("Turn the last page", "note"), button("Read discoveries", "secrets"));
      if (state().secrets.note) panel.append(text(SECRETS.note[1]));
      panel.append(button("Challenge Memories", "challenge-memories"));
    } else if (view === "challenge-memories") {
      panel.append(text("Challenge Memories", "h2"));
      const entries = Object.entries(challenge.completed);
      const weekly = Object.keys(challenge.claims).filter(id => id.startsWith("weekly-")).sort().reverse();
      const daily = entries.filter(([id]) => id.startsWith("daily-")).sort(([a], [b]) => b.localeCompare(a));
      const mastery = entries.filter(([id]) => id.startsWith("mastery-"));
      const marks = achievements.filter(([id]) => challenge.achievements[id]).map(([, , name]) => name);
      if (!entries.length) panel.append(text("Visit Challenge Constellations to collect your first memory."));
      if (daily.length) panel.append(text("Daily stamps", "h3"), ...daily.map(([id, item]) => text(`✦ ${id.slice(6)} · ${item.title}`)));
      if (weekly.length) {
        const illustration = svg("svg", { class: "obs-constellation", viewBox: "0 0 290 105", role: "img", "aria-label": "Restored weekly constellation" });
        illustration.append(svg("path", { d: "M35 76 140 29 251 65", fill: "none", stroke: "#c9aff8", "stroke-width": 2 }));
        for (const [cx, cy] of [[35, 76], [140, 29], [251, 65]]) illustration.append(svg("circle", { cx, cy, r: 6, fill: "#ffe2a3", class: "obs-lit" }));
        panel.append(text("Weekly constellations", "h3"), illustration, ...weekly.map(id => text(`✧ ${id.slice(7)} · Restored`)));
      }
      if (mastery.length) panel.append(text("Mastery medals", "h3"), ...mastery.map(([, item]) => text(`${item.title} · ${medalName[item.medal]}`)));
      if (marks.length) panel.append(text("Personal milestones", "h3"), text(marks.join(" · ")));
      panel.append(button("Back to journal", "journal"));
    } else if (view === "customize") {
      panel.append(text("Customize the room", "h2"));
      panel.append(selections("Mochi’s accessory", "accessory", accessoriesFor(progress, state().secrets), unlocked(state().accessory) ? state().accessory : "scarf"));
      for (const [id, [title]] of Object.entries(slots)) {
        const choices = roomChoices(id, progress, state().secrets);
        const value = choices.some(choice => choice.id === state()[id] && choice.unlocked) ? state()[id] : choices[0].id;
        panel.append(selections(title, id, choices.map(item => [item.id, item.title, item.unlocked]), value));
      }
    } else if (view === "secrets") {
      panel.append(text("Discovery journal", "h2"));
      const found = Object.entries(SECRETS).filter(([id]) => state().secrets[id]);
      if (!found.length) panel.append(text("No secrets recorded. Look closely at the room."));
      for (const [, [title, description]] of found) panel.append(text(title, "h3"), text(description));
    } else {
      panel.append(text("The round window", "h2"), text(`${progress.restored.length} restored patterns are glowing outside.`), button("Look through the telescope", "sky"));
    }
    if (storage.warning) panel.append(text(storage.warning));
    if (focus) panel.querySelector(focus)?.focus({ preventScroll: true });
  }
  function discover(id) {
    const next = discoverSecret(state(), id);
    if (next === state()) return false;
    const saved = storage.write(next);
    syncRoom();
    say(`Discovered: ${SECRETS[id][0]}${saved ? "." : " (not saved)."}`);
    sfx.collect();
    return true;
  }
  function pan(delta) {
    scopeIndex = (scopeIndex + delta + progress.chapters.length) % progress.chapters.length;
    renderPanel(delta < 0 ? '[data-room="sky-prev"]' : '[data-room="sky-next"]');
    sfx.observatory("telescope");
  }
  function handle(action, value) {
    if (!active) return;
    if (action === "home") { home(); return; }
    if (locations.some(([spot]) => spot === action)) room.dataset.focus = action;
    if (["welcome", "sky", "stars", "customize", "journal", "secrets", "window", "challenge-memories"].includes(action)) {
      view = action;
      if (action === "sky") { glint = true; syncRoom(); react(.32, "PEEK", "Mochi peers through the telescope."); sfx.observatory("telescope"); }
      if (action === "journal") react(.22, "SIT", "Mochi opens a little book.");
      if (action === "challenge-memories") {
        const restored = challenge.achievements.weekly;
        react(restored ? .48 : .75, restored ? "PEEK" : "CURIOUS",
          restored ? "Mochi looks toward the restored constellation." : "Mochi leans in to inspect your challenge memories.");
      }
      if (action === "stars") react(.76, "CURIOUS", "Mochi checks the keepsakes.");
      if (action === "window") {
        react(.49, "PEEK", "Mochi looks up at the night sky.");
        if (performance.now() - lastMeteor > 22000) {
          const first = !state().secrets.meteor;
          lastMeteor = performance.now(); room.classList.remove("obs-meteor-active");
          requestAnimationFrame(() => { if (active) room.classList.add("obs-meteor-active"); });
          if (first) discover("meteor"); else sfx.observatory("telescope");
        }
      }
      renderPanel(); return;
    }
    if (action === "sky-prev" || action === "sky-next") { pan(action === "sky-prev" ? -1 : 1); return; }
    if (action === "sleep") { react(.62, "SLEEP", "Mochi curls up on the cushion.", 42000); sfx.observatory("sleep"); return; }
    if (action === "lantern") {
      const choices = roomChoices("lantern", progress, state().secrets), index = choices.findIndex(item => item.id === state().lantern);
      update("lantern", choices[(index + 1) % choices.length].id); return;
    }
    if (action === "pet" || action === "wave") {
      const hat = state().accessory === "hat" && unlocked("hat") && action === "wave";
      react(undefined, hat ? "CELEBRATE" : action === "wave" ? "WAVE" : "PETTED",
        action === "wave" ? "Mochi waves back." : "Mochi leans into your hand.");
      if (hat) discover("hat");
      return;
    }
    if (action === "trace" && progress.chapters[scopeIndex].restored) {
      if (!discover("trace")) say("The restored pattern is already in the journal.");
      react(.40, "CELEBRATE"); sfx.constellation(); return;
    }
    if (action === "chart") {
      react(.73, "PEEK", "Mochi studies the wall chart.");
      if (state().secrets.trace || (state().accessory === "collar" && unlocked("collar"))) {
        room.classList.remove("obs-fold-active"); requestAnimationFrame(() => { if (active) room.classList.add("obs-fold-active"); });
        discover("portal"); sfx.wrap({ duration: .42 });
      }
      return;
    }
    if (action === "inspect-star") { chosenStar = value; renderPanel("[data-star]"); return; }
    if (action === "favorite" && earnedItems().some(item => item.id === chosenStar)) {
      say(storage.write({ ...state(), favorite: chosenStar }) ? "Memory pinned in the journal." : "Memory pinned for this visit.");
      return;
    }
    if (action === "give-star" && earnedItems().some(item => item.id === chosenStar)) {
      react(.74, "HAPPY", "Mochi holds the star up to the lantern."); sfx.observatory("star"); return;
    }
    if (action === "planet" && glint) { react(.32, "SURPRISED"); discover("planet"); renderPanel(); }
    if (action === "note") { discover("note"); renderPanel(); }
  }
  function update(slot, value) {
    const next = selectCosmetic(state(), slot, value, progress);
    if (next === state()) return;
    const saved = storage.write(next);
    syncRoom(); react(undefined, slot === "accessory" ? "HAPPY" : "CURIOUS",
      saved ? "Room preference saved." : "Changed for this visit. Local storage is unavailable.");
    if (view === "customize") renderPanel(`[data-cosmetic="${slot}"]`);
  }
  root.addEventListener("click", event => {
    const target = event.target.closest("button[data-room]");
    if (target && root.contains(target)) handle(target.dataset.room, target.dataset.value);
  });
  root.addEventListener("change", event => {
    if (event.target.dataset.cosmetic) update(event.target.dataset.cosmetic, event.target.value);
    if (event.target.hasAttribute("data-sky")) { scopeIndex = Number(event.target.value); renderPanel("[data-sky]"); sfx.observatory("telescope"); }
    if (event.target.hasAttribute("data-star")) { chosenStar = event.target.value; renderPanel("[data-star]"); }
  });
  root.addEventListener("room-pet", event => handle(event.detail === "wave" ? "wave" : "pet"));
  panel.addEventListener("pointerdown", event => {
    if (event.target.closest("[data-sky-drag]")) dragX = event.clientX;
  });
  panel.addEventListener("pointerup", event => {
    if (dragX !== undefined && event.target.closest("[data-sky-drag]") && Math.abs(event.clientX - dragX) > 32) pan(event.clientX > dragX ? -1 : 1);
    dragX = undefined;
  });
  panel.addEventListener("pointercancel", () => { dragX = undefined; });
  document.addEventListener("visibilitychange", () => { if (active) schedule(11000); });
  return {
    spatialHost: room,
    setSpatial(enabled, available) {
      spatialToggle.hidden = !available;
      spatialZoom.hidden = !enabled;
      spatialToggle.setAttribute("aria-pressed", String(enabled));
      room.toggleAttribute("data-space-view", enabled);
    },
    activateSpatial: action => handle(action),
    spatialState: () => ({ options: state(), accessory: wear(), restored: progress.restored }),
    enter() {
      active = true; progress = progressFor(save);
      challenge = openChallenges(() => localStorage).data;
      progress.challenge = challenge.achievements;
      drawNext = roomSequence(progress.points + ++visited * 193);
      view = "welcome"; scopeIndex = 0; glint = Boolean(state().secrets.planet);
      delete room.dataset.focus;
      syncRoom(); renderPanel();
      roomAction(.50, "SIT", wear());
      say(""); setRoomAudio(true); schedule(9500); root.querySelector("h1").focus({ preventScroll: true });
    },
    leave() {
      if (!active) return;
      active = false; clearTimeout(loop); dragX = undefined; setRoomAudio(false);
      room.classList.remove("obs-fold-active", "obs-meteor-active", "obs-firefly-awake");
    }
  };
}
