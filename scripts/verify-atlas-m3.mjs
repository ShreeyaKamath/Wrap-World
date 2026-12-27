import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { LEVELS } from "../src/levels/index.js";
import { proveCampaign } from "../src/levels/validate.js";

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");
const axe = require.resolve(process.env.AXE_MODULE || "axe-core/axe.min.js");
const origin = process.env.WRAP_URL || "http://127.0.0.1:8080/";
const arrows = { north: "ArrowUp", east: "ArrowRight", south: "ArrowDown", west: "ArrowLeft" };
const campaign = proveCampaign(LEVELS);
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH });
const report = { viewports: [], campaign: {}, offline: {}, legacy: {} };
await mkdir("docs/screens", { recursive: true });

function watch(page) {
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("console", message => { if (message.type() === "error") errors.push(message.text()); });
  return errors;
}

async function audit(page) {
  if (!await page.evaluate(() => Boolean(window.axe))) await page.addScriptTag({ path: axe });
  return page.evaluate(async () => {
    const result = await window.axe.run({ runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] });
    return {
      passedRules: result.passes.length,
      needsReview: result.incomplete.map(rule => rule.id),
      violations: result.violations.map(rule => ({ id: rule.id, nodes: rule.nodes.map(node => node.target) }))
    };
  });
}

async function contrast(page) {
  return page.evaluate(() => {
    const css = getComputedStyle(document.documentElement);
    const light = name => {
      const hex = css.getPropertyValue(`--${name}`).trim().slice(1);
      return hex.match(/../g).map(part => parseInt(part, 16) / 255).map(channel =>
        channel <= .04045 ? channel / 12.92 : ((channel + .055) / 1.055) ** 2.4
      ).reduce((sum, channel, index) => sum + channel * [.2126, .7152, .0722][index], 0);
    };
    return [["vellum", "ink"], ["ink-muted", "vellum"], ["thread-saffron", "ink"],
      ["thread-verdigris", "vellum"], ["thread-blue", "vellum"], ["thread-rose", "vellum"]].map(([a, b]) => {
      const [dark, bright] = [light(a), light(b)].sort((x, y) => x - y);
      return { foreground: a, background: b, ratio: Number(((bright + .05) / (dark + .05)).toFixed(2)) };
    });
  });
}

async function win(page) {
  await page.locator("#atlas-victory[open]").waitFor({ timeout: 8000 });
}

try {
  for (const [width, height] of [[1440, 900], [390, 844]]) {
    const context = await browser.newContext({ viewport: { width, height }, hasTouch: width < 500, serviceWorkers: "block" });
    const page = await context.newPage();
    const errors = watch(page);
    await page.addInitScript(() => {
      window.firstWrapMs = null;
      new MutationObserver(() => {
        if (window.firstWrapMs === null && document.getElementById("atlas-feedback")?.textContent.startsWith("Wrapped ")) {
          window.firstWrapMs = performance.now();
        }
      }).observe(document, { subtree: true, childList: true, characterData: true });
    });
    await page.goto(origin);
    await page.locator("#atlas-continue").click();
    await page.locator("#atlas-game:not([hidden])").waitFor({ timeout: 8000 });
    await page.keyboard.press("ArrowRight");
    await win(page);
    await page.locator("#atlas-next").click();
    await page.keyboard.press("ArrowLeft");
    await win(page);
    const firstWrapMs = await page.evaluate(() => window.firstWrapMs);
    assert.ok(firstWrapMs > 0 && firstWrapMs < 60_000);
    await page.locator("#atlas-next").click();
    if (width < 500) {
      await page.evaluate(() => { document.body.style.filter = "grayscale(1)"; });
      await page.screenshot({ path: "docs/screens/m3-after-torus-grayscale-390.png" });
      await page.evaluate(() => { document.body.style.filter = ""; });
    }
    await page.keyboard.press("ArrowUp");
    await win(page);
    await page.locator("#atlas-next").click();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowDown");
    await win(page);
    await page.locator("#atlas-victory-home").click();
    const home = await audit(page);
    await page.screenshot({ path: `docs/screens/m3-after-home-${width}.png`, fullPage: true });
    await page.locator("#atlas-cylinder button").nth(1).click();
    const game = await audit(page);
    await page.screenshot({ path: `docs/screens/m3-after-game-${width}.png`, fullPage: true });
    assert.deepEqual(home.violations, []);
    assert.deepEqual(game.violations, []);
    const targets = await page.locator(".dpad button").evaluateAll(buttons => buttons.map(button => {
      const rect = button.getBoundingClientRect();
      return [rect.width, rect.height];
    }));
    assert.ok(targets.every(([w, h]) => w >= 48 && h >= 48));
    const overflows = await page.evaluate(() => ({
      horizontal: document.documentElement.scrollWidth - innerWidth,
      vertical: document.documentElement.scrollHeight - innerHeight
    }));
    assert.equal(overflows.horizontal, 0);
    const interactions = {};
    if (width < 500) {
      const board = await page.locator("#atlas-board").boundingBox();
      const tile = Math.min(118, (board.width - 68) / 4, (board.height - 68) / 2);
      const goal = { x: board.x + board.width / 2 + tile * 1.5, y: board.y + board.height / 2 + tile * .5 };
      await page.touchscreen.tap(goal.x, goal.y);
      assert.match(await page.locator("#atlas-feedback").textContent(), /2 steps/);
      await page.touchscreen.tap(goal.x, goal.y);
      await win(page);
      interactions.tapPreviewAndCommit = true;
      await page.locator("#atlas-victory-home").click();
      await page.locator("#atlas-cylinder button").first().click();
      await page.locator("#atlas-settings").click();
      await page.locator("#atlas-left").check();
      await page.locator("#atlas-close-settings").click();
      const pad = await page.locator(".dpad").boundingBox();
      assert.ok(pad.x < width / 4);
      await page.emulateMedia({ reducedMotion: "reduce" });
      const cdp = await context.newCDPSession(page);
      const swipe = await page.locator("#atlas-board").boundingBox();
      const point = { x: Math.floor(swipe.x + swipe.width / 2), y: Math.floor(swipe.y + swipe.height / 2) };
      await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [point] });
      await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ ...point, x: point.x - 60 }] });
      await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      await win(page);
      interactions.swipeWithReducedMotion = true;
      interactions.leftHandedLayout = true;
    } else {
      const before = await page.evaluate(() => performance.now());
      await page.keyboard.press("ArrowLeft");
      await page.keyboard.press("ArrowDown");
      await win(page);
      interactions.bufferedFinishMs = await page.evaluate(start => performance.now() - start, before);
    }
    const save = await page.evaluate(() => JSON.parse(localStorage.getItem("wrapworld.v2")).foldAtlas);
    for (const id of ["flat-01", "flat-02", "cyl-01", "cyl-02", "tor-01"]) assert.equal(save.stars[id], 3);
    assert.equal(save.onboarding, 3);
    assert.deepEqual(errors, []);
    assert.ok((await contrast(page)).every(pair => pair.ratio >= 4.5));
    report.contrast = await contrast(page);
    report.viewports.push({ width, height, firstWrapMs, interactions, home, game, targets, overflows, consoleErrors: errors });
    await context.close();
  }

  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
  const page = await context.newPage();
  const errors = watch(page);
  await page.goto(origin);
  await page.evaluate(() => navigator.serviceWorker.ready);
  for (const [index, proof] of campaign.entries()) {
    const strip = LEVELS[index].chapter === 1 ? "#atlas-flat" : "#atlas-cylinder";
    const number = Number(proof.id.split("-")[1]);
    await page.locator(`${strip} button`).nth(number - 1).click();
    for (const action of proof.path) await page.keyboard.press(arrows[action.move]);
    await win(page);
    await page.locator("#atlas-victory-home").click();
  }
  report.campaign = { solved: campaign.length, consoleErrors: [...errors] };
  assert.deepEqual(errors, []);
  await page.reload();
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
  await context.setOffline(true);
  const response = await page.reload();
  assert.ok(response.fromServiceWorker());
  await page.locator("#atlas-continue").click();
  await page.keyboard.press("ArrowRight");
  await win(page);
  assert.deepEqual(errors, []);
  report.offline = { status: response.status(), fromServiceWorker: response.fromServiceWorker(), playable: true, consoleErrors: errors };
  await context.close();

  const legacy = await browser.newPage();
  const legacyUrl = new URL(origin);
  legacyUrl.searchParams.set("engine", "legacy");
  const legacyErrors = watch(legacy);
  await legacy.goto(legacyUrl.href);
  await legacy.locator("#continueBtn").click();
  await legacy.locator("#gameScreen").waitFor();
  assert.deepEqual(legacyErrors, []);
  report.legacy = { reachedBoard: true, consoleErrors: legacyErrors };
  await writeFile("docs/screens/m3-browser-report.json", `${JSON.stringify(report, null, 2)}\n`);
  console.log(JSON.stringify(report, null, 2));
} finally {
  await browser.close();
}
