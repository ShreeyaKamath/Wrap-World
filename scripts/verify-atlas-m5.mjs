import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { LEVELS } from "../src/levels/index.js";
import { proveCampaign } from "../src/levels/validate.js";
import { validateLevel } from "../src/levels/schema.js";

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");
const axe = require.resolve(process.env.AXE_MODULE || "axe-core/axe.min.js");
const url = process.env.WRAP_URL || "http://127.0.0.1:8080/dist/";
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH, args: ["--enable-unsafe-swiftshader"] });
const levels = new Map(LEVELS.map(level => [level.id, level]));
const proofs = new Map(proveCampaign().map(proof => [proof.id, proof]));
const strips = ["flat", "cylinder", "torus", "twist", "bottle", "stitch", "exam"];
const arrows = { north: "ArrowUp", east: "ArrowRight", south: "ArrowDown", west: "ArrowLeft" };
const mesh = "#atlas-surface-canvas canvas";
const report = { levels: [], accessibility: [], performance: [] };

function watch(page) {
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("console", message => { if (message.type() === "error") errors.push(message.text()); });
  return errors;
}

async function select(page, id) {
  const level = levels.get(id);
  await page.locator(`#atlas-${strips[level.chapter - 1]} button`).nth(Number(id.split("-")[1]) - 1).click();
  if (level.mystery) {
    while (await page.locator("#atlas-probes button:enabled").count()) await page.locator("#atlas-probes button:enabled").first().click();
    const surface = validateLevel(level).topology.surface;
    await page.locator("#atlas-suspect").selectOption("plane");
    await page.locator("#atlas-guess button").click();
    await page.getByText("That surface predicts", { exact: false }).first().waitFor({ state: "visible" });
    await page.locator("#atlas-suspect").selectOption(surface);
    await page.locator("#atlas-guess button").click();
    await page.waitForFunction(() => !document.querySelector("#atlas-game").hasAttribute("data-survey"));
  }
}

async function openSurface(page, mobile) {
  if (mobile && !await page.locator("#atlas-surface-dialog").evaluate(node => node.open)) await page.locator("#atlas-open-surface").click();
  await page.locator(mesh).waitFor();
}

async function audit(page) {
  if (!await page.evaluate(() => Boolean(window.axe))) await page.addScriptTag({ path: axe });
  const result = await page.evaluate(() => window.axe.run({ runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] }));
  return { passed: result.passes.length, violations: result.violations.map(rule => rule.id) };
}

async function frames(page, mobile, duration = 4200) {
  const values = await page.evaluate(({ mobile, duration }) => new Promise(resolve => {
    const samples = [];
    const start = performance.now();
    let last;
    let slot = -1;
    function tick(time) {
      if (last !== undefined) samples.push(time - last);
      last = time;
      const next = Math.floor((time - start) / 450);
      if (next !== slot) {
        slot = next;
        if (mobile) document.querySelector(`[data-sheet-move=${next % 2 ? "east" : "west"}]`).click();
        else document.dispatchEvent(new KeyboardEvent("keydown", { key: next % 2 ? "ArrowRight" : "ArrowLeft" }));
      }
      if (time - start < duration) requestAnimationFrame(tick);
      else resolve(samples);
    }
    requestAnimationFrame(tick);
  }), { mobile, duration });
  values.sort((a, b) => a - b);
  const p = fraction => Number(values[Math.ceil(values.length * fraction) - 1].toFixed(2));
  return { frames: values.length, medianMs: p(.5), p95Ms: p(.95) };
}

try {
  for (const [width, height] of [[1440, 900], [390, 844]]) {
    const mobile = width < 500;
    const page = await browser.newPage({ viewport: { width, height }, reducedMotion: "reduce" });
    const errors = watch(page);
    await page.goto(url);
    const home = await audit(page);
    for (const id of ["flat-03", "cyl-08", "tor-05", "tor-09", "twist-02", "twist-09", "bottle-06", "bottle-11", "stitch-09", "exam-05"]) {
      await select(page, id);
      if (mobile) await page.screenshot({ path: `docs/screens/m5-${id}-map-${width}.jpg`, quality: 86 });
      await openSurface(page, mobile);
      await page.waitForTimeout(180);
      await page.screenshot({ path: `docs/screens/m5-${id}-surface-${width}.jpg`, quality: 86 });
      if (id === "flat-03" && mobile) {
        const rows = await page.locator(".surface-tools button").evaluateAll(buttons => new Set(buttons.map(b => b.getBoundingClientRect().top)).size);
        assert.equal(rows, 1);
      }
      let stepCount = 0;
      for (const action of proofs.get(id).path) {
        if (action.stitch) {
          await page.locator(mobile ? "#atlas-sheet-stitches" : "#atlas-stitch-tools").getByRole("button", { name: action.stitch }).click();
        } else if (mobile) {
          await page.locator(`[data-sheet-move=${action.move}]`).click();
        } else {
          await page.locator("#atlas-board").focus();
          await page.keyboard.press(arrows[action.move]);
        }
        stepCount++;
      }
      await page.locator("#atlas-victory[open]").waitFor({ timeout: 6000 });
      await page.locator("#atlas-victory-home").click();
      report.levels.push({ width, id, actions: stepCount });
    }
    await select(page, "bottle-01");
    const game = await audit(page);
    await page.locator("#atlas-home").click();
    await select(page, "cyl-10");
    await page.evaluate(() => {
      for (const key of ["ArrowLeft", "ArrowRight", "ArrowLeft", "ArrowRight"]) {
        document.dispatchEvent(new KeyboardEvent("keydown", { key }));
      }
    });
    assert.equal(await page.locator("#atlas-moves").textContent(), "4");
    assert.deepEqual(home.violations, []);
    assert.deepEqual(game.violations, []);
    assert.deepEqual(errors, []);
    report.accessibility.push({ width, height, home, game, rapidWrapsCommittedWithoutQueue: 4, consoleErrors: errors });
    await page.close();
  }

  for (const [id, width, rate] of [["cyl-10", 390, 4], ...["bottle-07", "twist-09"].flatMap(id =>
    [1, 4].map(rate => [id, 390, rate]))]) {
    const page = await browser.newPage({ viewport: { width, height: 844 } });
    await page.goto(url);
    await select(page, id);
    await openSurface(page, width < 500);
    await page.locator("#atlas-skip-surface").click();
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Emulation.setCPUThrottlingRate", { rate });
    report.performance.push({ id, width, rate, ...await frames(page, width < 500, id === "cyl-10" ? 5000 : 4200) });
    await page.close();
  }

  const context = await browser.newContext({ reducedMotion: "reduce" });
  const page = await context.newPage();
  const errors = watch(page);
  await page.goto(url);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
  await context.setOffline(true);
  const response = await page.reload();
  assert.ok(response.fromServiceWorker());
  await page.locator("#atlas-daily").click();
  await page.locator(mesh).waitFor();
  const moves = await page.evaluate(async () => {
    const { dailyPuzzle } = await import(new URL("src/levels/daily.js", location.href));
    const { solve } = await import(new URL("src/engine/solver.js", location.href));
    return solve(dailyPuzzle(new Date(), { offline: true })).path.map(action => action.move);
  });
  for (const direction of moves) await page.keyboard.press(arrows[direction]);
  await page.locator("#atlas-victory[open]").waitFor();
  assert.deepEqual(errors, []);
  report.offline = { status: response.status(), fromServiceWorker: response.fromServiceWorker(), completedDaily: true };
  await writeFile("docs/screens/m5-browser-report.json", `${JSON.stringify(report, null, 2)}\n`);
  console.log(JSON.stringify(report, null, 2));
} finally {
  await browser.close();
}
