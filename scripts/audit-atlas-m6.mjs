import { writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";

const source = process.env.LIGHTHOUSE_MODULES;
const local = module => pathToFileURL(resolve(source, module)).href;
const { launch } = await import(source ? local("puppeteer-core/lib/esm/puppeteer/puppeteer-core.js") : "puppeteer-core");
const { snapshot } = await import(source ? local("lighthouse/core/index.js") : "lighthouse");
const browser = await launch({ executablePath: process.env.CHROME_PATH, headless: true, args: ["--enable-unsafe-swiftshader"] });
const scores = [];
const output = process.env.WRAP_AUDIT_FILE || "docs/screens/m6-lighthouse-accessibility.json";
try {
  for (const [width, height] of [[1440, 900], [390, 844]]) {
    const page = await browser.newPage();
    await page.setViewport({ width, height });
    await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
    await page.goto(process.env.WRAP_URL || "http://127.0.0.1:8080/dist/");
    await page.waitForSelector("#atlas-continue:enabled");
    const audit = async screen => {
      const { lhr } = await snapshot(page, { config: { extends: "lighthouse:default",
        settings: { onlyCategories: ["accessibility", "best-practices"], screenEmulation: { disabled: true } }
      } });
      scores.push({ width, height, screen, accessibility: Math.round(lhr.categories.accessibility.score * 100),
        bestPractices: Math.round(lhr.categories["best-practices"].score * 100),
        failedAudits: Object.values(lhr.audits).filter(item => item.score !== null && item.score < 1).map(item => item.id) });
      await writeFile(output, JSON.stringify(scores, null, 2) + "\n");
      await page.setViewport({ width, height });
    };
    await audit("home");
    await page.click("#atlas-continue");
    await audit("intro");
    await page.click("#atlas-home");
    for (const [control, screen, dialog] of [
      ["about-open", "about", "about"], ["open-atlas", "atlas", "world"], ["open-guide", "guide", "guide"],
      ["open-stats", "stats", "stats"], ["settings", "settings", "preferences"]
    ]) {
      await page.click(`#atlas-${control}`);
      await page.waitForSelector(`#atlas-${dialog}[open]`);
      await audit(screen);
      await page.keyboard.press("Escape");
    }
    await page.click("#atlas-open-atlas");
    await page.click("#atlas-flat button:first-child");
    await page.waitForSelector("#atlas-game:not([hidden])");
    await audit("game");
    const narrow = await page.evaluate(() => matchMedia("(max-width: 740px)").matches);
    await page.$eval(narrow ? "#atlas-open-surface" : "#atlas-view-surface", button => button.click());
    await page.waitForSelector("#atlas-surface-canvas canvas", { visible: true });
    await audit("surface");
    await page.evaluate(() => {
      if (document.querySelector("#atlas-surface-dialog").open) document.querySelector("#atlas-close-surface").click();
      else document.querySelector("#atlas-view-split").click();
    });
    await page.click("#atlas-pause");
    await audit("pause");
    await page.click("#atlas-resume");
    await page.$eval("[data-move=east]", button => button.click());
    await page.waitForSelector("#atlas-victory[open]");
    await audit("victory");
    await page.keyboard.press("Escape");
    await page.click("#atlas-daily");
    await audit("daily");
    await page.close();
  }
  await writeFile(process.env.WRAP_AUDIT_FILE || "docs/screens/m6-lighthouse-accessibility.json", `${JSON.stringify(scores, null, 2)}\n`);
  console.log(JSON.stringify(scores));
} finally { await browser.close(); }
