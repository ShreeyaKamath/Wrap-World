import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { writeFile } from "node:fs/promises";
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || "playwright");
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH });
const base = new URL(process.env.WRAP_URL || "http://127.0.0.1:8080/dist/");
base.searchParams.set("view", "map");
const results = {};
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: "reduce" });
  const cdp = await page.context().newCDPSession(page);
  const $ = id => page.locator("#atlas-" + id);
  await page.goto(base.href);
  await $("continue").click();
  const canvas = $("board");
  const firstBoard = await canvas.boundingBox();
  const x = firstBoard.x + firstBoard.width / 2 - 35;
  const y = firstBoard.y + firstBoard.height / 2;
  const scroll = await page.evaluate(() => scrollY);
  const zoom = await page.evaluate(() => visualViewport.scale);
  await page.touchscreen.tap(x + 75, y);
  assert.equal(await $("moves").textContent(), "0");
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: x + 73, y }] });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await $("victory").waitFor();
  assert.equal(await page.evaluate(() => scrollY), scroll);
  assert.equal(await page.evaluate(() => visualViewport.scale), zoom);
  await $("next").click();
  await page.setViewportSize({ width: 844, height: 390 });
  await $("board").waitFor();
  assert.equal(await $("moves").textContent(), "0");
  await page.keyboard.press("ArrowLeft");
  await $("victory").waitFor();
  await $("victory").press("Escape");
  await page.setViewportSize({ width: 390, height: 844 });
  results.touch = { tapMoved: false, swipeWon: true, sameScrollAndZoom: true, wrapAfterRotation: true };
  await cdp.send("Emulation.setEmulatedVisionDeficiency", { type: "deuteranopia" });
  results.simulator = [];
  for (const [chapter, level, mechanic, showEcho] of [
    ["cylinder", 1, "straight-seam"], ["torus", 8, "echo-plate", true], ["twist", 2, "glove-door"],
    ["bottle", 1, "klein-seams"], ["bottle", 8, "projective-seams"]
  ]) {
    await $("open-atlas").click();
    await $(chapter).locator("button").nth(level - 1).click();
    if (showEcho) await page.keyboard.press("ArrowLeft");
    await canvas.waitFor();
    await page.screenshot({ path: "docs/screens/m7-simulator-" + mechanic + ".png" });
    results.simulator.push(mechanic);
    await $("home").click();
  }
} finally {
  await writeFile("docs/screens/m7-touch-palette.json", JSON.stringify(results, null, 2) + "\n");
  await browser.close();
}
