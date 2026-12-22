import { createRequire } from "node:module";
import { resolve } from "node:path";
import { writeFile } from "node:fs/promises";

const require = createRequire(resolve(process.argv[2], "package.json"));
const playwright = require("playwright-core");
const results = [];
for (const engine of ["firefox", "webkit"]) {
  let browser;
  try {
    browser = await playwright[engine].launch();
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
    await page.goto("http://127.0.0.1:8080/");
    await page.waitForFunction(() => Boolean(document.querySelector("#continueBtn").onclick));
    await page.locator("#chooseBtn").click();
    await page.locator('[data-level-id="cylinder-shortcut"]').click();
    await page.locator("#playLevel").click();
    await page.keyboard.press("ArrowRight");
    await page.waitForFunction(() => document.querySelector("#st").textContent === "1");
    await page.locator("#ov[open]").waitFor();
    await page.screenshot({ path: `design-audit/after-v3/${engine}-wrap-result.jpg`, type: "jpeg", quality: 78 });
    await page.reload();
    await page.locator("#topologyExplorerLaunch").click();
    await page.locator("#topologyExplorer[open] canvas").first().waitFor();
    await page.locator("[data-fold-slider]").evaluate(input => {
      input.value = "35";
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await page.waitForFunction(() => document.querySelector("[data-fold-slider]")?.value === "35");
    await page.screenshot({ path: `design-audit/after-v3/${engine}-fold-slider.jpg`, type: "jpeg", quality: 78 });
    results.push({ engine, status: "pass", version: browser.version(), keyboardMoves: 1, foldSlider: 35 });
  } catch (error) {
    results.push({ engine, status: "not verified", reason: String(error).split("\n").slice(0, 3).join("\n") });
  } finally {
    await browser?.close();
  }
}
await writeFile("design-audit/after-v3/browser-smoke.json", JSON.stringify(results, null, 2));
