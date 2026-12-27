import { createRequire } from "node:module";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { mkdir, writeFile } from "node:fs/promises";

const require = createRequire(resolve(process.argv[2], "package.json"));
const { startFlow, desktopConfig } = await import(pathToFileURL(require.resolve("lighthouse")).href);
const puppeteer = require("puppeteer-core");
const browser = await puppeteer.launch({ executablePath: process.env.ATLAS_CHROME, headless: true, args: ["--disable-gpu"] });
const origin = process.env.ATLAS_QA_ORIGIN || "http://127.0.0.1:8080/";
const output = process.env.ATLAS_QA_OUTPUT || "design-audit/after-v2";
const devices = process.env.ATLAS_LH_DEVICES?.split(",") || ["desktop", "mobile"];
const screens = process.env.ATLAS_LH_SCREENS?.split(",") || ["home", "board"];
await mkdir(output, { recursive: true });
const summary = [];
try {
  for (const device of devices) {
    for (const screen of screens) {
      const page = await browser.newPage();
      try {
        const flow = await startFlow(page, {
          config: device === "desktop" ? desktopConfig : undefined,
          flags: { onlyCategories: ["performance", "accessibility", "best-practices"], logLevel: "error" },
        });
        if (screen === "home") await flow.navigate(origin);
        else await flow.navigate(async () => {
          await page.goto(origin, { waitUntil: "domcontentloaded" });
          await page.waitForFunction(() => Boolean(document.querySelector("#continueBtn").onclick));
          await page.click("#continueBtn");
          await page.waitForSelector("#gameScreen:not([hidden])");
        });
        const { steps } = await flow.createFlowResult();
        const report = steps[0].lhr;
        const scores = Object.fromEntries(Object.values(report.categories).map(c => [c.id, Math.round(c.score * 100)]));
        summary.push({ screen, device, scores, runtimeError: report.runtimeError });
        await writeFile(`${output}/lighthouse-${device}-${screen}.json`, JSON.stringify(report));
      } catch (error) {
        summary.push({ screen, device, error: String(error) });
      } finally {
        await page.close();
        await writeFile(`${output}/lighthouse-scores.json`, JSON.stringify(summary, null, 2));
      }
    }
  }
} finally {
  await browser.close();
}
