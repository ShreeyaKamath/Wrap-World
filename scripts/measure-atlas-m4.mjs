import { createRequire } from "node:module";
import { writeFile } from "node:fs/promises";

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");
const origin = process.env.WRAP_URL || "http://127.0.0.1:8080/dist/";
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH, args: ["--enable-unsafe-swiftshader"]
});
const report = { engine: browser.version(), graphics: null, measurements: [] };

function stats(samples) {
  if (!samples.length) throw new Error("No frames were measured");
  samples.sort((a, b) => a - b);
  const percentile = p => Number(samples[Math.ceil(samples.length * p) - 1].toFixed(2));
  return { frames: samples.length, medianMs: percentile(.5), p95Ms: percentile(.95) };
}

try {
  const config = await browser.newBrowserCDPSession();
  const { gpu } = await config.send("SystemInfo.getInfo");
  report.graphics = {
    renderer: gpu.auxAttributes.glRenderer, webgl: gpu.featureStatus.webgl, canvas2d: gpu.featureStatus["2d_canvas"]
  };
  for (const rate of [1, 4, 6]) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, serviceWorkers: "block" });
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Emulation.setCPUThrottlingRate", { rate });
    for (const mode of ["2D only", "Split view", "Home"]) {
      const url = new URL(origin);
      if (mode === "2D only") url.searchParams.set("view", "map");
      await page.goto(url.href);
      await page.waitForSelector("#atlas-continue:enabled");
      if (mode === "Home") await page.waitForFunction(() => document.querySelector("#atlas-home-torus").drawCosts?.length > 3);
      else {
        if (await page.locator("#atlas-open-atlas").count()) await page.locator("#atlas-open-atlas").click();
        await page.locator("#atlas-cylinder button").last().click();
        if (mode === "Split view") {
          await page.locator("#atlas-surface-canvas canvas").waitFor();
          await page.locator("#atlas-skip-surface").click();
        }
        await page.locator("#atlas-board").focus();
      }
      const data = await page.evaluate(activeMode => new Promise(resolve => {
        const start = performance.now();
        const frames = [];
        let previous;
        let slot = -1;
        function sample(now) {
          if (previous !== undefined) frames.push(now - previous);
          previous = now;
          const next = Math.floor((now - start) / 450);
          if (next !== slot && activeMode !== "Home") {
            slot = next;
            document.dispatchEvent(new KeyboardEvent("keydown", { key: slot % 2 ? "ArrowRight" : "ArrowLeft" }));
          }
          if (now - start < 3300) requestAnimationFrame(sample);
          else resolve({ frames, draw: activeMode === "Home" ? document.querySelector("#atlas-home-torus").drawCosts : [] });
        }
        requestAnimationFrame(sample);
      }), mode);
      const entry = { cpuRate: rate, mode, ...stats(data.frames), ...(mode === "Home" ? { torusDraw: stats(data.draw) } : {}) };
      report.measurements.push(entry);
      console.log(JSON.stringify(entry));
    }
    await page.close();
  }
} finally {
  await browser.close();
  await writeFile(process.env.WRAP_METRICS_FILE || "docs/screens/m4-browser-default-graphics.json", `${JSON.stringify(report, null, 2)}\n`);
}
