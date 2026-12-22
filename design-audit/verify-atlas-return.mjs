import { createRequire } from "node:module";
import { resolve } from "node:path";
import { writeFile } from "node:fs/promises";
import assert from "node:assert/strict";

const { chromium } = createRequire(resolve(process.argv[2], "package.json"))("playwright-core");
const browser = await chromium.launch({ executablePath: process.env.ATLAS_CHROME, args: ["--disable-gpu"] });
const results = [];
try {
  for (const reducedMotion of ["no-preference", "reduce"]) {
    const page = await browser.newPage({
      viewport: { width: 390, height: 844 }, hasTouch: true, reducedMotion, serviceWorkers: "block"
    });
    await page.goto("http://127.0.0.1:8080/");
    await page.locator("#chooseBtn").click();
    await page.locator('[data-level-id="cylinder-shortcut"]').click();
    await page.locator("#playLevel").click();
    await page.keyboard.press("ArrowRight");
    await page.locator("#ov[open]").waitFor();
    const flight = page.evaluate(() => new Promise(resolve => {
      const timeout = setTimeout(() => { observer.disconnect(); resolve(false); }, 1000);
      const observer = new MutationObserver(() => {
        if (!document.querySelector(".atlas-flight-token")) return;
        clearTimeout(timeout); observer.disconnect(); resolve(true);
      });
      observer.observe(document.body, { childList: true });
    }));
    await page.locator("#resultLevels").tap();
    const animated = await flight;
    await page.locator("#mapScreen:not([hidden])").waitFor();
    const focused = await page.evaluate(() => document.activeElement.dataset.levelId);
    assert.equal(focused, "cylinder-shortcut");
    assert.equal(animated, reducedMotion !== "reduce");
    await page.locator(".atlas-flight-token").waitFor({ state: "detached" });
    await page.screenshot({ path: `design-audit/after-v3/atlas-return-${reducedMotion}.jpg`, type: "jpeg" });
    results.push({ reducedMotion, animated, focused, input: "keyboard wrap and touch return" });
    await page.close();
  }
  await writeFile("design-audit/after-v3/atlas-return.json", JSON.stringify(results, null, 2));
} finally {
  await browser.close();
}
