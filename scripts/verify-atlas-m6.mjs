import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFile, writeFile } from "node:fs/promises";
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");
const axe = require.resolve(process.env.AXE_MODULE || "axe-core/axe.min.js");
const prefix = process.env.WRAP_SCREEN_PREFIX || "m6";
const base = process.env.WRAP_URL || "http://127.0.0.1:8080/dist/";
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH, args: ["--enable-unsafe-swiftshader"] });
const report = [];
const keyboard = { east: "ArrowRight", west: "ArrowLeft", south: "ArrowDown", north: "ArrowUp" };
async function keyClick(locator) {
  await locator.focus();
  await locator.press("Enter");
}
try {
  for (const [width, height] of [[1440, 900], [390, 844]]) {
    const context = await browser.newContext({ viewport: { width, height }, reducedMotion: "reduce" });
    const page = await context.newPage();
    const errors = [];
    const checks = {};
    page.on("pageerror", error => errors.push(error.message));
    page.on("console", message => { if (message.type() === "error") errors.push(message.text()); });
    await page.addInitScript(() => {
      const Native = window.AudioContext;
      window.audioStarts = 0;
      window.audioGains = [];
      window.initialLayoutShift = 0;
      new PerformanceObserver(list => {
        for (const entry of list.getEntries()) if (!entry.hadRecentInput) window.initialLayoutShift += entry.value;
      }).observe({ type: "layout-shift", buffered: true });
      if (!Native) return;
      window.AudioContext = class extends Native {
        constructor(...args) { super(...args); window.audioStarts++; }
        createGain() { const gain = super.createGain(); window.audioGains.push(gain); return gain; }
      };
    });
    const $ = id => page.locator(`#atlas-${id}`);
    async function capture(name) {
      if (!await page.evaluate(() => Boolean(window.axe))) await page.addScriptTag({ path: axe });
      const audit = await page.evaluate(async () => {
        const result = await window.axe.run({ runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] });
        return result.violations.map(rule => ({ id: rule.id, nodes: rule.nodes.map(node => node.target) }));
      });
      checks[name] = audit;
      await page.screenshot({ path: `docs/screens/${prefix}-${name}-${width}.jpg`, quality: 88 });
    }
    await page.goto(base);
    await $("continue").waitFor();
    assert.equal(await page.evaluate(() => window.audioStarts), 0);
    const focusOrder = [];
    for (let index = 0; index < 5; index++) {
      await page.keyboard.press("Tab");
      focusOrder.push(await page.evaluate(() => document.activeElement.id));
    }
    assert.deepEqual(focusOrder, ["atlas-home", "atlas-open-atlas", "atlas-open-guide", "atlas-open-stats", "atlas-settings"]);
    await capture("home");
    const initialLayoutShift = await page.evaluate(() => window.initialLayoutShift);
    await keyClick($("continue"));
    await capture("intro");
    await keyClick($("home"));
    await keyClick($("open-atlas"));
    await capture("atlas");
    await keyClick($("flat").locator("button").first());
    await capture("game");
    if (width < 500) {
      await keyClick($("open-surface"));
      await $("surface-canvas").locator("canvas").waitFor();
      await capture("surface");
      await keyClick($("close-surface"));
    } else {
      await keyClick($("view-surface"));
      await $("surface-canvas").locator("canvas").waitFor();
      await capture("surface");
      await keyClick($("view-split"));
    }
    await keyClick($("pause"));
    await capture("pause");
    await keyClick($("resume"));
    await page.keyboard.press("ArrowRight");
    await $("victory").waitFor();
    await capture("victory");
    await keyClick($("share"));
    await $("share-note").getByText(/Copied|Wrap World/i).waitFor();
    await $("victory").press("Escape");
    await keyClick($("open-guide"));
    await $("guide-all").check();
    await $("guide-select").selectOption("projective plane");
    await $("guide-page").getByRole("button", { name: "Trace a seam" }).click();
    await capture("guide");
    await $("guide").press("Escape");
    await keyClick($("settings"));
    for (const id of ["sound", "ambience", "music-on", "calm", "text", "left"]) await $(id).check();
    await $("follow-motion").uncheck();
    for (const id of ["master", "effects", "music"]) await $(id).press("ArrowRight");
    await $("quality").selectOption("low");
    await $("fold-mode").selectOption("short");
    await $("palette").selectOption("high-contrast");
    await $("hint-style").selectOption("direct");
    await page.waitForFunction(() => window.audioStarts === 1);
    await $("sound").uncheck();
    await page.waitForFunction(() => window.audioGains[0]?.gain.value < .01);
    await capture("settings");
    await keyClick($("close-settings"));
    assert.equal(await page.locator("html").getAttribute("data-palette"), "high-contrast");
    assert.notEqual(await page.locator("html").getAttribute("data-left-handed"), null);
    const preferences = await page.evaluate(() => JSON.parse(localStorage.getItem("wrapworld.v2")).foldAtlas.preferences);
    assert.deepEqual(Object.entries(preferences).filter(([key]) =>
      ["quality", "foldMode", "palette", "hintStyle", "followMotion", "calm", "largeText"].includes(key)).sort(),
    [["calm", true], ["foldMode", "short"], ["followMotion", false], ["hintStyle", "direct"],
      ["largeText", true], ["palette", "high-contrast"], ["quality", "low"]]);
    await keyClick($("open-stats"));
    await capture("stats");
    const download = page.waitForEvent("download");
    await keyClick($("export"));
    const saved = await readFile(await (await download).path());
    await $("save-file").setInputFiles({ name: "invalid.json", mimeType: "application/json", buffer: Buffer.from("{") });
    await $("save-note").getByText(/not valid JSON/).waitFor();
    await $("save-file").setInputFiles({ name: "wrap-world-save.json", mimeType: "application/json", buffer: saved });
    await $("save-note").getByText("Save imported.").waitFor();
    await $("stats").press("Escape");
    await keyClick($("open-atlas"));
    await keyClick($("bottle").locator("button").nth(5));
    const cdp = await context.newCDPSession(page);
    await cdp.send("Emulation.setEmulatedVisionDeficiency", { type: "deuteranopia" });
    await capture("palette-deuteranopia");
    await cdp.send("Emulation.setEmulatedVisionDeficiency", { type: "none" });
    if (width < 500) {
      await keyClick($("open-surface"));
      await $("surface-canvas").locator("canvas").waitFor();
      assert.ok(await $("surface-canvas").locator("canvas").evaluate(canvas => canvas.width / canvas.clientWidth < .96));
      await capture("klein-narrow");
      await keyClick($("close-surface"));
    }
    await keyClick($("home"));
    await keyClick($("daily"));
    await capture("daily");
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.reload();
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    await context.setOffline(true);
    const response = await page.reload();
    assert.equal(response.fromServiceWorker(), true);
    await $("continue:enabled").waitFor();
    await keyClick($("daily"));
    await $("game:not([hidden])").waitFor();
    const moves = await page.evaluate(async () => {
      const { dailyPuzzle } = await import(new URL("src/levels/daily.js", location.href));
      const { solve } = await import(new URL("src/engine/solver.js", location.href));
      return solve(dailyPuzzle(new Date(), { offline: !navigator.onLine })).path.map(action => action.move);
    });
    for (const move of moves) await page.keyboard.press(keyboard[move]);
    await $("victory").waitFor();
    assert.deepEqual(errors, []);
    assert.ok(Object.values(checks).every(items => !items.length), JSON.stringify(checks));
    report.push({ width, height, axe: checks, consoleErrors: errors, focusOrder, initialLayoutShift, saveRoundTrip: true,
      offlineDaily: true, audioGestureAndMute: true, keyboardNavigation: true });
    console.log(`Verified ${width} × ${height}`);
    await context.close();
  }
  await writeFile(`docs/screens/${prefix}-browser-report.json`, JSON.stringify(report, null, 2) + "\n");
} finally { await browser.close(); }
