import { createRequire } from "node:module";
import { writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");
const { PNG } = require(process.env.PNG_MODULE || "pngjs");
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH, args: ["--enable-unsafe-swiftshader"] });
const report = [];
const linear = Array.from({ length: 256 }, (_, value) => {
  const channel = value / 255;
  return channel <= .04045 ? channel / 12.92 : ((channel + .055) / 1.055) ** 2.4;
});

function chromaticity(r, g, b) {
  const x = .4124 * r + .3576 * g + .1805 * b;
  const y = .2126 * r + .7152 * g + .0722 * b;
  const z = .0193 * r + .1192 * g + .9505 * b;
  const d = x + 15 * y + 3 * z;
  return d ? [4 * x / d, 9 * y / d] : [.1978, .4683];
}

async function analyze(captures, name) {
  captures.sort((a, b) => a.time - b.time);
  const decoded = captures.map(({ data, time }) => ({ ...PNG.sync.read(Buffer.from(data, "base64")), time }));
  const { width, height } = decoded[0];
  const size = width * height;
  const stats = {};
  for (const kind of ["general", "red"]) {
    const direction = new Int8Array(size);
    const changedAt = new Float64Array(size);
    const bigPairs = [];
    let maxPairPixels = 0;
    let peakFrame = 0;
    for (let frame = 1; frame < decoded.length; frame++) {
      const previous = decoded[frame - 1];
      const current = decoded[frame];
      const at = current.time;
      let paired = 0;
      for (let pixel = 0, index = 0; pixel < size; pixel++, index += 4) {
        const r0 = linear[previous.data[index]], g0 = linear[previous.data[index + 1]], b0 = linear[previous.data[index + 2]];
        const r1 = linear[current.data[index]], g1 = linear[current.data[index + 1]], b1 = linear[current.data[index + 2]];
        const y0 = .2126 * r0 + .7152 * g0 + .0722 * b0;
        const y1 = .2126 * r1 + .7152 * g1 + .0722 * b1;
        let delta = y1 - y0;
        if (kind === "general") {
          if (Math.abs(delta) < .1 || Math.min(y0, y1) >= .8) continue;
        } else {
          const red0 = r0 / (r0 + g0 + b0 || 1);
          const red1 = r1 / (r1 + g1 + b1 || 1);
          if (Math.max(red0, red1) < .8) continue;
          const [u0, v0] = chromaticity(r0, g0, b0);
          const [u1, v1] = chromaticity(r1, g1, b1);
          if ((u1 - u0) ** 2 + (v1 - v0) ** 2 <= .04) continue;
          delta = red1 - red0 || y1 - y0;
        }
        const next = Math.sign(delta);
        if (direction[pixel] === -next && at - changedAt[pixel] <= 1000) {
          paired++;
          direction[pixel] = 0;
        } else {
          direction[pixel] = next;
          changedAt[pixel] = at;
        }
      }
      if (paired > maxPairPixels) {
        maxPairPixels = paired;
        peakFrame = frame;
      }
      // Count the whole viewport, a conservative spatial bound at the WCAG reference scale.
      if (paired > 21_824) bigPairs.push(at);
    }
    let maxLargePairsPerSecond = 0;
    for (let start = 0, end = 0; end < bigPairs.length; end++) {
      while (bigPairs[end] - bigPairs[start] > 1000) start++;
      maxLargePairsPerSecond = Math.max(maxLargePairsPerSecond, end - start + 1);
    }
    stats[kind] = { maxPairPixels, maxLargePairsPerSecond };
    if (kind === "general" && peakFrame && process.env.WRAP_FLASH_CAPTURE_PREFIX) {
      for (const offset of [-1, 0]) {
        await writeFile(`${process.env.WRAP_FLASH_CAPTURE_PREFIX}-${name.split(" ")[0]}-${offset + 1}.png`,
          Buffer.from(captures[peakFrame + offset].data, "base64"));
      }
    }
  }
  const gaps = decoded.slice(1).map((frame, index) => frame.time - decoded[index].time).sort((a, b) => a - b);
  return { frames: decoded.length, width, height, medianGapMs: Math.round(gaps[Math.floor(gaps.length / 2)]),
    maxGapMs: Math.round(gaps.at(-1)), ...stats };
}

try {
  const page = await browser.newPage({ viewport: { width: 1024, height: 768 }, deviceScaleFactor: 1, serviceWorkers: "block" });
  const cdp = await page.context().newCDPSession(page);
  const $ = id => page.locator("#atlas-" + id);
  const casesToCapture = ["surface intro and goal glow", "rapid wrap and seam particles", "flatten and refold",
    "reduced-motion rapid wraps", "victory"];
  for (const name of process.env.WRAP_FLASH_CASE ? [process.env.WRAP_FLASH_CASE] : casesToCapture) {
    const address = new URL(process.env.WRAP_URL || "http://127.0.0.1:8080/dist/");
    address.searchParams.set("view", "map");
    await page.emulateMedia({ reducedMotion: name.startsWith("reduced") ? "reduce" : "no-preference" });
    await page.goto(address.href);
    await $("continue:enabled").waitFor();
    await $("open-atlas").click();
    const cases = name === "victory" ? $("flat").locator("button").first() : $("cylinder").locator("button").last();
    await cases.click();
    if (name.includes("rapid") || name === "flatten and refold") {
      await $("view-split").click();
      await $("surface-canvas").locator("canvas").waitFor();
      await $("skip-surface").click();
      await $("board").focus();
    }
    await sleep(500);
    const captures = [];
    const receive = event => {
      captures.push({ data: event.data, time: event.metadata.timestamp * 1000 });
      void cdp.send("Page.screencastFrameAck", { sessionId: event.sessionId });
    };
    cdp.on("Page.screencastFrame", receive);
    await cdp.send("Page.startScreencast", { format: "png", everyNthFrame: 1 });
    await sleep(150);
    if (name === "surface intro and goal glow") {
      await $("view-split").click();
      await $("surface-canvas").locator("canvas").waitFor();
    }
    if (name.includes("rapid")) {
      const before = Number(await $("moves").textContent());
      for (const key of ["ArrowLeft", "ArrowRight", "ArrowLeft", "ArrowRight", "ArrowLeft", "ArrowRight"]) {
        await page.keyboard.press(key);
        await sleep(120);
      }
      if (Number(await $("moves").textContent()) - before < 6) throw Error("Expected six rapid moves");
    }
    if (name === "flatten and refold") {
      await $("flatten").click();
      await sleep(600);
      await $("flatten").click();
    }
    if (name === "victory") {
      await page.locator("[data-move=east]").click();
      await $("victory").waitFor();
    }
    await sleep(2400);
    await cdp.send("Page.stopScreencast");
    cdp.off("Page.screencastFrame", receive);
    report.push({ name, ...await analyze(captures, name) });
  }
} finally {
  await writeFile(process.env.WRAP_FLASH_REPORT || join(tmpdir(), "wrap-flash-report.json"), JSON.stringify(report, null, 2) + "\n");
  await browser.close();
}
if (report.some(row => row.general.maxLargePairsPerSecond > 2 || row.red.maxLargePairsPerSecond > 0)) process.exitCode = 1;
