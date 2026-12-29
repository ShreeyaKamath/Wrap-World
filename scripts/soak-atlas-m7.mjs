import { createRequire } from "node:module";
import { writeFile } from "node:fs/promises";
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || "playwright");
const duration = Number(process.env.WRAP_SOAK_MS ?? 3_600_000);
const output = process.env.WRAP_SOAK_REPORT || "docs/screens/m7-soak.json";
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH, args: ["--enable-unsafe-swiftshader"] });
const report = { targetMs: duration, completed: false, errors: [], samples: [] };
const started = Date.now();
let activeMs = 0;
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const cdp = await page.context().newCDPSession(page);
  page.on("pageerror", error => report.errors.push(error.message));
  page.on("console", event => { if (event.type() === "error") report.errors.push(event.text()); });
  await page.goto(process.env.WRAP_URL || "http://127.0.0.1:8080/dist/");
  for (let cycle = 0; activeMs < duration; cycle++) {
    const cycleStarted = Date.now();
    await page.locator("#atlas-open-atlas").click();
    await page.locator(cycle % 2 ? "#atlas-bottle button" : "#atlas-cylinder button").nth(cycle % 2 ? 6 : 9).click();
    await page.locator("#atlas-surface-canvas canvas").waitFor({ timeout: 10_000 });
    await page.locator("#atlas-skip-surface").click();
    const frames = await page.evaluate(() => new Promise(resolve => {
      const start = performance.now();
      let slot = -1;
      let previous;
      const values = [];
      function sample(now) {
        if (previous !== undefined) values.push(now - previous);
        previous = now;
        const index = Math.floor((now - start) / 440);
        if (slot !== index) {
          slot = index;
          document.dispatchEvent(new KeyboardEvent("keydown", { key: index % 2 ? "ArrowRight" : "ArrowLeft" }));
        }
        if (now - start < 2300) requestAnimationFrame(sample);
        else resolve(values.sort((a, b) => a - b));
      }
      requestAnimationFrame(sample);
    }));
    await page.locator("#atlas-home").click();
    await cdp.send("HeapProfiler.collectGarbage");
    const { usedSize } = await cdp.send("Runtime.getHeapUsage");
    const percentile = p => Number(frames[Math.ceil(frames.length * p) - 1].toFixed(2));
    report.samples.push({ elapsedMs: Date.now() - started, medianMs: percentile(.5), p95Ms: percentile(.95), heapBytes: usedSize });
    report.activeMs = activeMs;
    await writeFile(output, JSON.stringify(report, null, 2) + "\n");
    if (report.errors.length) throw Error(report.errors.join("\n"));
    await page.waitForTimeout(7000);
    const cycleMs = Date.now() - cycleStarted;
    if (cycleMs < 30_000) activeMs += cycleMs;
    else (report.interruptions ??= []).push({ cycle, elapsedMs: cycleMs });
  }
  report.completed = true;
} finally {
  report.elapsedMs = Date.now() - started;
  report.activeMs = activeMs;
  await writeFile(output, JSON.stringify(report, null, 2) + "\n");
  await browser.close();
}
