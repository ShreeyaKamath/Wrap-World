const svgNS = "http://www.w3.org/2000/svg";

export function showRestoration(host, chapter, reward, calm) {
  host.replaceChildren();
  host.hidden = !chapter;
  if (!chapter) return;
  host.toggleAttribute("data-static", calm);
  const heading = document.createElement("strong");
  heading.textContent = `${chapter.name} constellation restored`;
  const detail = document.createElement("p");
  detail.textContent = reward;
  const art = document.createElementNS(svgNS, "svg");
  art.setAttribute("viewBox", "0 0 240 50");
  art.setAttribute("aria-hidden", "true");
  const points = (chapter.circuit || [0, -8, 6, 0]).map((height, i, list) =>
    [18 + i * 204 / (list.length - 1), 25 + height]);
  const orbit = document.createElementNS(svgNS, "polyline");
  orbit.setAttribute("points", points.map(point => point.join(",")).join(" "));
  orbit.setAttribute("pathLength", "1");
  art.append(orbit);
  points.forEach(([x, y], i) => {
    const star = document.createElementNS(svgNS, "circle");
    star.setAttribute("cx", x);
    star.setAttribute("cy", y);
    star.setAttribute("r", i === points.length - 1 ? 4 : 3);
    star.style.animationDelay = `${i * 105}ms`;
    art.append(star);
  });
  const skip = document.createElement("button");
  skip.type = "button";
  skip.textContent = "Skip animation";
  skip.onclick = () => host.setAttribute("data-static", "");
  host.append(heading, art, detail, skip);
}

export function drawLinks(levels, stars, circuit) {
  const links = document.createElementNS(svgNS, "svg");
  links.setAttribute("class", "constellation-links");
  links.setAttribute("viewBox", `0 0 ${(levels.length - 1) * 100} 22`);
  links.setAttribute("preserveAspectRatio", "none");
  links.setAttribute("aria-hidden", "true");
  for (let index = 0; index < levels.length - 1; index++) {
    if (!stars[levels[index].id] && !circuit) continue;
    const line = document.createElementNS(svgNS, "line");
    line.setAttribute("x1", index * 100);
    line.setAttribute("x2", (index + 1) * 100);
    line.setAttribute("y1", 11 + (circuit?.[index] ?? 0));
    line.setAttribute("y2", 11 + (circuit?.[index + 1] ?? 0));
    if (!stars[levels[index].id]) line.setAttribute("class", "undiscovered");
    line.setAttribute("pathLength", 1);
    links.append(line);
  }
  return links;
}

export function setupSky(chapters) {
  const get = id => document.getElementById(id);
  const viewport = get("skyViewport");
  let zoom = 1, drag = null, suppressClick = false;
  function changeZoom(next) {
    zoom = Math.max(1, Math.min(1.8, next));
    viewport.toggleAttribute("data-zoomed", zoom > 1);
    get("worldMap").style.setProperty("--sky-width", `${zoom * 100}%`);
    get("zoomIn").disabled = zoom >= 1.8;
    get("zoomOut").disabled = zoom <= 1;
  }
  get("zoomIn").onclick = () => changeZoom(zoom + .2);
  get("zoomOut").onclick = () => changeZoom(zoom - .2);
  get("resetSky").onclick = () => {
    changeZoom(1);
    viewport.scrollTo(0, 0);
    get("mapScreen").querySelector("h1").focus();
  };
  viewport.addEventListener("wheel", event => {
    if (!event.altKey) return;
    event.preventDefault();
    changeZoom(zoom + (event.deltaY > 0 ? -.1 : .1));
  }, { passive: false });
  viewport.addEventListener("pointerdown", event => {
    if (zoom <= 1 || event.button !== 0 || event.pointerType === "touch") return;
    suppressClick = false;
    drag = { x: event.clientX, y: event.clientY, top: viewport.scrollTop, left: viewport.scrollLeft };
  });
  viewport.addEventListener("pointermove", event => {
    if (!drag || !event.buttons) return;
    const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
    if (Math.hypot(dx, dy) < 6 && !suppressClick) return;
    suppressClick = true;
    viewport.toggleAttribute("data-dragging", true);
    viewport.scrollTo(drag.left - dx, drag.top - dy);
  });
  function endDrag() {
    drag = null;
    viewport.removeAttribute("data-dragging");
    setTimeout(() => { suppressClick = false; }, 0);
  }
  viewport.addEventListener("pointerup", endDrag);
  viewport.addEventListener("pointerleave", endDrag);
  viewport.addEventListener("pointercancel", endDrag);
  viewport.addEventListener("click", event => {
    if (!suppressClick) return;
    event.preventDefault();
    event.stopPropagation();
  }, true);
  const chaptersSelect = get("chapters"), mode = get("atlasMode");
  let selectedManually = false;
  chaptersSelect.replaceChildren(new Option("All constellations", "all"),
    ...chapters.map(chapter => new Option(`${chapter.id} · ${chapter.name}`, chapter.id)));
  chaptersSelect.value = chapters[0].id;
  function update() {
    const list = mode.getAttribute("aria-pressed") === "true";
    const overview = chaptersSelect.value === "all";
    const map = get("worldMap");
    map.classList.toggle("atlas-list", list);
    map.classList.toggle("atlas-overview", overview && !list);
    for (const region of viewport.querySelectorAll("[data-chapter]")) {
      region.hidden = !list && !overview && region.dataset.chapter !== chaptersSelect.value;
    }
  }
  chaptersSelect.onchange = () => {
    selectedManually = true;
    if (mode.getAttribute("aria-pressed") === "true") {
      viewport.querySelector(`[data-chapter="${chaptersSelect.value}"]`)?.scrollIntoView({ block: "nearest" });
    }
    update();
  };
  mode.onclick = () => {
    const list = mode.getAttribute("aria-pressed") !== "true";
    mode.setAttribute("aria-pressed", String(list));
    get("atlasZoom").hidden = list;
    changeZoom(1);
    update();
  };
  changeZoom(1);
  return () => {
    if (!selectedManually) {
      const current = viewport.querySelector('[aria-current="step"]')?.closest("[data-chapter]");
      if (current) chaptersSelect.value = current.dataset.chapter;
    }
    update();
  };
}
