import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { LEVELS } from "../src/levels/index.js";
import { proveCampaign } from "../src/levels/validate.js";

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");
const axePath = require.resolve(process.env.AXE_MODULE || "axe-core/axe.min.js");
const origin = process.env.WRAP_URL || "http://127.0.0.1:8080/dist/";
const args = ["--enable-unsafe-swiftshader", "--use-angle=swiftshader"];
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH, args });
const report = { chromium: browser.version(), viewports: [], failureModes: {}, performance: [] };
const keys = { north: "ArrowUp", south: "ArrowDown", east: "ArrowRight", west: "ArrowLeft" };
const proofs = proveCampaign(LEVELS);
const surface = "#atlas-surface-canvas canvas";
const folder = "docs/screens";
await mkdir(folder, { recursive: true });

function watch(page) {
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("console", message => { if (message.type() === "error") errors.push(message.text()); });
  return errors;
}

async function inspect(page) {
  if (!await page.evaluate(() => Boolean(window.axe))) await page.addScriptTag({ path: axePath });
  const audit = await page.evaluate(() => window.axe.run({ runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] }));
  return { violations: audit.violations.map(rule => ({ id: rule.id, targets: rule.nodes.map(node => node.target) })),
    passed: audit.passes.length };
}

function capture(page, label) {
  return page.screenshot({ path: `${folder}/m4-${label}.png`, animations: "allow" });
}

async function choose(page, id) {
  const [chapter, number] = id.split("-");
  await page.locator(`#atlas-${chapter === "flat" ? "flat" : "cylinder"} button`).nth(Number(number) - 1).click();
}

async function win(page) {
  await page.locator("#atlas-victory[open]").waitFor();
}

async function move(page, direction, mobile) {
  if (mobile) await page.locator(`[data-sheet-move=${direction}]`).click();
  else {
    await page.locator("#atlas-board").focus();
    await page.keyboard.press(keys[direction]);
  }
}

async function fixture(page, name, word, shot) {
  await page.evaluate(async ({ name, word }) => {
    const base = new URL("./", location.href);
    const { createSurface } = await import(new URL("src/render3d/scene.js", base).href);
    const { validateLevel } = await import(new URL("src/levels/schema.js", base).href);
    const { initialState, step } = await import(new URL("src/engine/index.js", base).href);
    const { MATERIALS } = await import(new URL("src/render3d/surface.js", base).href);
    window.surfaceFixture?.dispose();
    document.querySelector("#surface-fixture")?.remove();
    const main = document.createElement("main");
    main.id = "surface-fixture";
    main.className = "game";
    const heading = document.createElement("h1");
    heading.textContent = name;
    const note = document.createElement("p");
    note.textContent = MATERIALS[name]?.note ?? "Surface parameterisation preview";
    const host = document.createElement("div");
    host.className = "surface-canvas";
    host.style.height = "min(70vh, 570px)";
    main.append(heading, note, host);
    document.querySelector("#atlas-landing").hidden = true;
    document.body.append(main);
    const tokens = getComputedStyle(document.documentElement);
    const colors = Object.fromEntries(Object.entries({
      ink: "ink", paper: "vellum", sheet: "paper-light", rule: "chart-rule", inkLine: "ink-line",
      rose: "thread-rose", green: "thread-verdigris", blue: "thread-blue", gold: "thread-gold",
      saffron: "thread-saffron", vellum: "vellum", "paper-wax": "paper-wax", "paper-copper": "paper-copper",
      "paper-pearl": "paper-pearl", "paper-glass": "paper-glass"
    }).map(([key, token]) => [key, tokens.getPropertyValue(`--${token}`).trim()]));
    const board = validateLevel({ id: "preview-01", chapter: 4, domain: "square", role: "teach", word,
      idea: "wrap", lesson: "Mesh test fixture.", par: 1, tiles: ["S....", ".##..", "..#.G"] });
    const start = initialState(board);
    const scene = createSurface(host, start, colors, { calm: () => false, quality: () => "high", onFailure: () => {} });
    scene.skip();
    window.surfaceFixture = scene;
    window.fixtureMove = () => {
      const next = step(start, "west");
      scene.set(next, { from: start.position, to: next.position, crossed: next.crossed });
    };
  }, { name, word });
  await page.waitForTimeout(130);
  await capture(page, shot);
}

function distribution(samples) {
  const sorted = [...samples].sort((a, b) => a - b);
  const percentile = p => Number((sorted[Math.ceil(sorted.length * p) - 1] ?? 0).toFixed(2));
  return { frames: sorted.length, medianMs: percentile(.5), p95Ms: percentile(.95) };
}

try {
  for (const [width, height] of [[1440, 900], [390, 844]]) {
    const mobile = width < 500;
    const context = await browser.newContext({ viewport: { width, height }, hasTouch: mobile, serviceWorkers: "block" });
    const page = await context.newPage();
    const errors = watch(page);
    await page.goto(origin);
    await page.waitForFunction(() => document.querySelector("#atlas-home-torus").drawCosts?.length > 2);
    await capture(page, `home-${width}`);
    const homeAxe = await inspect(page);
    await page.locator("#atlas-continue").click();
    await page.locator("#atlas-skip-intro").click();
    await page.locator("#atlas-settings").click();
    await page.locator("#atlas-replay-intro").click();
    assert.match(await page.locator("#atlas-chapter").textContent(), /1 of 3/);
    await page.keyboard.press("ArrowRight");
    await win(page);
    await page.locator("#atlas-next").click();
    assert.match(await page.locator("#atlas-chapter").textContent(), /2 of 3/);
    await page.keyboard.press("ArrowLeft");
    await win(page);
    await page.locator("#atlas-next").click();
    await capture(page, `torus-onboarding-map-${width}`);
    if (mobile) await page.locator("#atlas-open-surface").click();
    await page.locator(surface).waitFor();
    await page.waitForTimeout(1820);
    await capture(page, `torus-${width}`);
    await move(page, "north", mobile);
    await win(page);
    await page.locator("#atlas-victory-home").click();

    for (const id of ["flat-03", "cyl-02"]) {
      await choose(page, id);
      if (mobile) await page.locator("#atlas-open-surface").click();
      await page.locator(surface).waitFor();
      if (id === "cyl-02") {
        await page.waitForTimeout(510);
        await capture(page, `intro-mid-${width}`);
      }
      await page.waitForTimeout(id === "cyl-02" ? 1250 : 1780);
      await capture(page, `${id.startsWith("flat") ? "plane" : "cylinder"}-${width}`);
      if (id === "cyl-02") {
        await page.locator("#atlas-flatten").click();
        await page.waitForTimeout(155);
        await capture(page, `flatten-mid-${width}`);
        await page.locator("#atlas-flatten").click();
        await page.waitForTimeout(500);
      }
      for (const [index, action] of proofs.find(proof => proof.id === id).path.entries()) {
        await move(page, action.move, mobile);
        if (id === "cyl-02" && index === 0) {
          await page.waitForTimeout(117);
          await capture(page, `seam-mid-${width}`);
        }
      }
      await win(page);
      if (id === "cyl-02") {
        await page.waitForTimeout(160);
        await capture(page, `outro-mid-${width}`);
      }
      await page.locator("#atlas-victory-home").click();
    }
    await choose(page, "cyl-02");
    await page.locator("#atlas-board").waitFor();
    if (!mobile) await page.locator(surface).waitFor();
    const gameAxe = await inspect(page);
    assert.deepEqual(homeAxe.violations, []);
    assert.deepEqual(gameAxe.violations, []);
    await page.locator("#atlas-home").click();
    await fixture(page, "Möbius strip", ". a . a", `mobius-${width}`);
    await page.evaluate(() => window.fixtureMove());
    await page.waitForTimeout(135);
    await capture(page, `twisted-seam-mid-${width}`);
    await fixture(page, "Klein bottle", "a b a^-1 b", `klein-${width}`);
    assert.deepEqual(errors, []);
    report.viewports.push({ width, height, homeAxe, gameAxe, consoleErrors: errors, played: ["flat-03", "cyl-02", "tor-01"] });
    await context.close();
  }

  const lost = await browser.newPage({ reducedMotion: "reduce", serviceWorkers: "block" });
  await lost.goto(origin);
  await choose(lost, "cyl-02");
  await lost.locator(surface).waitFor();
  await lost.locator(surface).evaluate(canvas => canvas.getContext("webgl2").getExtension("WEBGL_lose_context").loseContext());
  await lost.locator("#atlas-surface-note").getByText(/interrupted/).waitFor();
  await lost.keyboard.press("ArrowLeft");
  await lost.keyboard.press("ArrowDown");
  await win(lost);
  report.failureModes.contextLoss = "Fell back to the map and finished the cylinder";
  await lost.close();

  const disabled = await chromium.launch({ executablePath: process.env.CHROME_PATH, args: ["--disable-webgl"] });
  try {
    const page = await disabled.newPage({ reducedMotion: "reduce", serviceWorkers: "block" });
    const errors = watch(page);
    await page.goto(origin);
    await choose(page, "cyl-02");
    await page.locator("#atlas-surface-note").getByText(/unavailable/).waitFor();
    assert.equal(await page.locator(surface).count(), 0);
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.press("ArrowDown");
    await win(page);
    assert.deepEqual(errors, []);
    report.failureModes.webglDisabled = "No blank canvas, no console errors, and the level remained playable";
  } finally { await disabled.close(); }

  const offlineContext = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
  const offline = await offlineContext.newPage();
  const offlineErrors = watch(offline);
  await offline.goto(origin);
  await offline.evaluate(() => navigator.serviceWorker.ready);
  await offline.reload();
  await offline.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
  await offlineContext.setOffline(true);
  const response = await offline.reload();
  assert.ok(response.fromServiceWorker());
  await choose(offline, "cyl-02");
  await offline.locator("#atlas-open-surface").click();
  await offline.locator(surface).waitFor();
  await move(offline, "west", true);
  await move(offline, "south", true);
  await win(offline);
  assert.deepEqual(offlineErrors, []);
  report.offline = { status: response.status(), fromServiceWorker: response.fromServiceWorker(), opened3DColdAndWon: true, consoleErrors: offlineErrors };
  await offlineContext.close();

  for (const rate of [1, 4, 6]) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, serviceWorkers: "block" });
    const session = await page.context().newCDPSession(page);
    await session.send("Emulation.setCPUThrottlingRate", { rate });
    for (const mode of ["2D only", "Split view", "Home"]) {
      const url = new URL(origin);
      if (mode === "2D only") url.searchParams.set("view", "map");
      await page.goto(url.href);
      if (mode !== "Home") {
        await choose(page, "cyl-10");
        if (mode === "Split view") {
          await page.locator(surface).waitFor();
          await page.locator("#atlas-skip-surface").click();
        }
      } else await page.waitForFunction(() => document.querySelector("#atlas-home-torus").drawCosts?.length > 3);
      const samples = await page.evaluate(mode => new Promise(resolve => {
        const start = performance.now();
        const frames = [];
        let previous;
        let lastMove = -1;
        function tick(now) {
          if (previous !== undefined) frames.push(now - previous);
          previous = now;
          const slot = Math.floor((now - start) / 450);
          if (mode !== "Home" && slot !== lastMove) {
            lastMove = slot;
            document.dispatchEvent(new KeyboardEvent("keydown", { key: slot % 2 ? "ArrowRight" : "ArrowLeft" }));
          }
          if (now - start < 2700) requestAnimationFrame(tick);
          else resolve({ frames, drawCosts: mode === "Home" ? document.querySelector("#atlas-home-torus").drawCosts : [] });
        }
        requestAnimationFrame(tick);
      }), mode);
      report.performance.push({ cpuRate: rate, mode, ...distribution(samples.frames),
        ...(mode === "Home" ? { torusDraw: distribution(samples.drawCosts) } : {}) });
    }
    await page.close();
  }

  const memory = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce", serviceWorkers: "block" });
  const memoryErrors = watch(memory);
  await memory.goto(origin);
  const memorySession = await memory.context().newCDPSession(memory);
  async function heap() {
    await memorySession.send("HeapProfiler.collectGarbage");
    return (await memorySession.send("Runtime.getHeapUsage")).usedSize;
  }
  async function levelRun(proof) {
    await choose(memory, proof.id);
    await memory.locator(surface).waitFor();
    assert.equal(await memory.locator(surface).count(), 1);
    for (const action of proof.path) await memory.keyboard.press(keys[action.move]);
    await win(memory);
    await memory.locator("#atlas-victory-home").click();
    assert.equal(await memory.locator(surface).count(), 0);
  }
  await levelRun(proofs[0]);
  const before = await heap();
  for (let index = 0; index < 30; index++) await levelRun(proofs[index % proofs.length]);
  const after = await heap();
  assert.deepEqual(memoryErrors, []);
  report.memory = { completed: 30, beforeBytes: before, afterBytes: after, growthBytes: after - before, consoleErrors: memoryErrors };
  await writeFile(`${folder}/m4-browser-report.json`, `${JSON.stringify(report, null, 2)}\n`);
  console.log(JSON.stringify(report, null, 2));
} finally {
  await browser.close();
}
