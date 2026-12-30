import { gzipSync } from "node:zlib";
import { writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";

const modules = process.env.LIGHTHOUSE_MODULES;
const load = (name, file) => import(modules ? pathToFileURL(resolve(modules, file)).href : name);
const { launch } = await load("puppeteer-core", "puppeteer-core/lib/esm/puppeteer/puppeteer-core.js");
const { navigation } = await load("lighthouse", "lighthouse/core/index.js");
const browser = await launch({ executablePath: process.env.CHROME_PATH, headless: true });
const rows = [];
try {
  for (const screen of ["home", "game"]) {
    const page = await browser.newPage();
    if (screen === "game") await page.evaluateOnNewDocument(() => {
      const observer = new MutationObserver(() => {
        const play = document.querySelector("#atlas-continue:enabled");
        if (play) {
          observer.disconnect();
          play.click();
        }
      });
      observer.observe(document, { subtree: true, attributes: true, childList: true });
    });
    const url = new URL(process.env.WRAP_URL || "http://127.0.0.1:8080/dist/");
    url.searchParams.set("view", "map");
    const { lhr, artifacts } = await navigation(page, url.href, { config: { extends: "lighthouse:default",
      settings: { onlyCategories: ["performance", "accessibility", "best-practices"] }
    } });
    rows.push({ screen, visible: await page.$eval("#atlas-game", game => !game.hidden),
      scores: Object.fromEntries(Object.values(lhr.categories).map(category => [category.id, Math.round(category.score * 100)])),
      metricsMs: Object.fromEntries(["first-contentful-paint", "largest-contentful-paint", "speed-index", "total-blocking-time"].map(id => [id, Math.round(lhr.audits[id].numericValue)])),
      cls: lhr.audits["cumulative-layout-shift"].numericValue,
      diagnostics: Object.fromEntries(["long-tasks", "bootup-time", "mainthread-work-breakdown", "unused-javascript",
        "render-blocking-resources", "render-blocking-insight", "largest-contentful-paint-element"]
        .map(id => [id, lhr.audits[id]?.details?.items ?? []])),
      failed: Object.values(lhr.audits).filter(audit => audit.score !== null && audit.score < 1).map(audit => audit.id)
    });
    if (process.env.WRAP_TRACE_PREFIX) {
      await writeFile(`${process.env.WRAP_TRACE_PREFIX}-${screen}.json.gz`, gzipSync(JSON.stringify(artifacts.Trace)));
    }
    await page.close();
  }
} finally {
  await writeFile(process.env.WRAP_AUDIT_FILE || "docs/screens/m7-lighthouse-mobile.json", JSON.stringify(rows, null, 2) + "\n");
  await browser.close();
}
