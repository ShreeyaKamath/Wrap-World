import { createRequire } from "node:module";
import { writeFile } from "node:fs/promises";
import { gzipSync } from "node:zlib";
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || "playwright");
const label = process.argv[2] || "after";
const width = Number(process.env.WRAP_PROFILE_WIDTH || 1440);
const rate = Number(process.env.WRAP_PROFILE_RATE || 4);
const mobile = width < 500;
const detailed = process.env.WRAP_PROFILE_PLAIN !== "1";
if (!/^[a-z]+$/.test(label)) throw Error("Use an alphabetic capture label");
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH, args: ["--enable-unsafe-swiftshader"] });
const results = [];
try {
  const boards = [["cylinder", "cylinder", 9], ["klein", "bottle", 6]];
  if (mobile) boards.push(["mobius", "twist", 8]);
  for (const [id, strip, index] of boards) {
    const page = await browser.newPage({ viewport: { width, height: mobile ? 844 : 900 }, serviceWorkers: "block" });
    const cdp = await page.context().newCDPSession(page);
    await page.goto(process.env.WRAP_URL || "http://127.0.0.1:8080/dist/");
    await page.locator("#atlas-continue:enabled").waitFor();
    if (await page.locator("#atlas-open-atlas").count()) await page.locator("#atlas-open-atlas").click();
    await page.locator(`#atlas-${strip} button`).nth(index).click();
    if (mobile) await page.locator("#atlas-open-surface").click();
    await page.locator("#atlas-surface-canvas canvas").waitFor();
    await page.locator("#atlas-skip-surface").click();
    await cdp.send("Emulation.setCPUThrottlingRate", { rate });
    if (detailed) {
      await cdp.send("Profiler.enable");
      await cdp.send("Profiler.start");
      await cdp.send("Tracing.start", { categories: "devtools.timeline,blink.user_timing,cc", transferMode: "ReturnAsStream" });
    }
    const frames = await page.evaluate(({ isMobile, traced, cylinder }) => new Promise(resolve => {
      const intervals = [];
      const start = performance.now();
      let last, move = -1;
      function tick(now) {
        if (last !== undefined) intervals.push(now - last);
        last = now;
        const slot = Math.floor((now - start) / (traced ? 420 : 450));
        if (slot !== move) {
          move = slot;
          if (isMobile) document.querySelector(`[data-sheet-move=${slot % 2 ? "east" : "west"}]`).click();
          else document.dispatchEvent(new KeyboardEvent("keydown", { key: slot % 2 ? "ArrowRight" : "ArrowLeft" }));
        }
        if (now - start < (traced ? 5200 : cylinder ? 5000 : 4200)) requestAnimationFrame(tick);
        else resolve(intervals.sort((a, b) => a - b));
      }
      requestAnimationFrame(tick);
    }), { isMobile: mobile, traced: detailed, cylinder: id === "cylinder" });
    const sampled = new Map();
    if (detailed) {
      const stopped = new Promise(resolve => cdp.once("Tracing.tracingComplete", resolve));
      await cdp.send("Tracing.end");
      const { stream } = await stopped;
      const chunks = [];
      let done;
      do {
        const { data, base64Encoded, eof } = await cdp.send("IO.read", { handle: stream });
        chunks.push(Buffer.from(data, base64Encoded ? "base64" : "utf8"));
        done = eof;
      } while (!done);
      await cdp.send("IO.close", { handle: stream });
      await writeFile(`docs/screens/m6-${label}-${id}-trace.json.gz`, gzipSync(Buffer.concat(chunks)));
      const { profile } = await cdp.send("Profiler.stop");
      const names = new Map(profile.nodes.map(n => [n.id, n.callFrame.functionName || "(anonymous)"]));
      for (const sample of profile.samples) {
        const name = names.get(sample);
        sampled.set(name, (sampled.get(name) || 0) + 1);
      }
    }
    const percentile = fraction => +frames[Math.ceil(frames.length * fraction) - 1].toFixed(2);
    results.push({ id, width, rate, frames: frames.length, medianMs: percentile(.5), p95Ms: percentile(.95),
      samples: [...sampled].sort((a, b) => b[1] - a[1]).slice(0, 25) });
    await page.close();
  }
  await writeFile(`docs/screens/m6-${label}-profile.json`, JSON.stringify(results, null, 2) + "\n");
  console.log(JSON.stringify(results));
} finally { await browser.close(); }
