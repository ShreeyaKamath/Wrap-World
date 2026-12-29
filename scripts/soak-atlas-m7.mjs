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
  const surface = page.locator("#atlas-surface-canvas canvas");
  for (let cycle = 0; activeMs < duration; cycle++) {
    await page.locator("#atlas-continue:enabled").waitFor({ state: "attached" });
    await page.locator("#atlas-open-atlas").click();
    await page.locator(cycle % 2 ? "#atlas-bottle button" : "#atlas-cylinder button").nth(cycle % 2 ? 6 : 9).click();
    try {
      await surface.waitFor({ timeout: 10_000 });
    } catch (error) {
      if (page.isClosed() || report.errors.length || (report.interruptions?.length ?? 0) >= 10) throw error;
      const recovery = page.locator("#atlas-recovery[open]");
      if (await recovery.count()) await recovery.press("Escape");
      await page.locator("#atlas-home").click();
      (report.interruptions ??= []).push({ cycle, elapsedMs: Date.now() - started, cause: "surface did not reopen" });
      continue;
    }
    await page.locator("#atlas-skip-surface").click();
    const result = await page.evaluate(milliseconds => new Promise(resolve => {
      const start = performance.now();
      const counter = document.querySelector("#atlas-moves");
      const initialMoves = Number(counter.textContent);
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
        if (now - start < milliseconds) requestAnimationFrame(sample);
        else resolve({ frames: values.sort((a, b) => a - b),
          moves: Number(counter.textContent) - initialMoves,
          hasSurface: Boolean(document.querySelector("#atlas-surface-canvas canvas")), visible: !document.hidden });
      }
      requestAnimationFrame(sample);
    }), Math.min(10_000, Math.max(1_000, duration - activeMs)));
    await page.locator("#atlas-home").click();
    await cdp.send("HeapProfiler.collectGarbage");
    const { usedSize } = await cdp.send("Runtime.getHeapUsage");
    const { frames } = result;
    const elapsedMs = Date.now() - started;
    if (result.moves > 0 && result.hasSurface && result.visible && frames.length && frames.at(-1) < 2000) {
      activeMs += frames.reduce((total, frame) => total + frame, 0);
      const percentile = p => Number(frames[Math.ceil(frames.length * p) - 1].toFixed(2));
      report.samples.push({ activeMs: Math.round(activeMs), elapsedMs, moves: result.moves,
        medianMs: percentile(.5), p95Ms: percentile(.95), heapBytes: usedSize });
    } else {
      (report.interruptions ??= []).push({ cycle, elapsedMs, moves: result.moves, longestFrame: frames.at(-1) });
      if (report.interruptions.length > 10) throw Error("Too many interrupted play cycles");
    }
    report.activeMs = Math.round(activeMs);
    await writeFile(output, JSON.stringify(report, null, 2) + "\n");
    if (report.errors.length) throw Error(report.errors.join("\n"));
  }
  const at = time => report.samples.find(sample => sample.activeMs >= time);
  const start = at(Math.min(60_000, duration * .1));
  const end = report.samples.at(-1);
  const heapGrowth = (end.heapBytes / start.heapBytes - 1) * 100;
  report.checkpoints = { start, middle: at(duration / 2), end, heapGrowth };
  report.passedHeapBudget = heapGrowth <= 20;
  report.completed = true;
  if (!report.passedHeapBudget) throw Error("Post-GC heap grew more than 20% after warm-up");
} finally {
  report.elapsedMs = Date.now() - started;
  report.activeMs = activeMs;
  await writeFile(output, JSON.stringify(report, null, 2) + "\n");
  await browser.close();
}
