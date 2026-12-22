import { createRequire } from "node:module";
import { resolve } from "node:path";
import { writeFile } from "node:fs/promises";

const require = createRequire(resolve(process.argv[2], "package.json"));
const { chromium } = require("playwright-core");
const browser = await chromium.launch({ executablePath: process.env.ATLAS_CHROME, args: ["--disable-gpu"] });
const origin = process.env.ATLAS_QA_ORIGIN || "http://127.0.0.1:8080/";
const report = [];
try {
  for (const [width, height] of [[1440, 900], [360, 640]]) {
    const page = await browser.newPage({ viewport: { width, height }, hasTouch: width < 500, serviceWorkers: "block" });
    await page.goto(origin);
    const homePlayVisible = await page.locator("#continueBtn").evaluate(button => {
      const rect = button.getBoundingClientRect();
      return rect.top >= 0 && rect.bottom <= innerHeight;
    });
    await page.locator("#chooseBtn").click();
    await page.locator("#zoomIn").waitFor();
    await page.waitForTimeout(1800);
    const mapZoomSize = await page.locator("#zoomIn").evaluate(button => {
      const { width, height } = button.getBoundingClientRect();
      return { width, height };
    });
    await page.locator('[data-level-id="cylinder-shortcut"]').click();
    await page.locator("#playLevel").click();
    await page.locator(".stage canvas.physical-world").waitFor();
    await page.locator("#tutorialSkip").click();
    await page.waitForTimeout(400);
    await page.evaluate(() => {
      window.measureDiorama = duration => new Promise(resolve => {
        const started = performance.now();
        const times = [];
        const finish = () => resolve(times.slice(1).map((time, i) => time - times[i]));
        const limit = setTimeout(finish, 5000);
        function sample(now) {
          times.push(now);
          if (now - started >= duration) { clearTimeout(limit); finish(); }
          else requestAnimationFrame(sample);
        }
        requestAnimationFrame(sample);
      });
      addEventListener("keydown", () => { window.wrapSample = window.measureDiorama(480); }, { once: true });
    });
    const idle = await page.evaluate(() => window.measureDiorama(900));
    await page.keyboard.press("ArrowRight");
    const wrap = await page.evaluate(() => window.wrapSample);
    const stats = values => {
      if (!values?.length) return null;
      const sorted = [...values].sort((a, b) => a - b);
      return {
        fps: 1000 * values.length / values.reduce((a, b) => a + b),
        p95Ms: sorted[Math.ceil(sorted.length * .95) - 1],
        samples: values.length
      };
    };
    report.push({ width, height, homePlayVisible, mapZoomSize, idle: stats(idle), wrap: stats(wrap), moves: await page.locator("#st").textContent(),
      renderer: await page.locator(".stage canvas.physical-world").evaluate(canvas => {
        const gl = canvas.getContext("webgl2");
        const info = gl?.getExtension("WEBGL_debug_renderer_info");
        return info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : null;
      }) });
    await page.close();
  }
} finally {
  await browser.close();
  await writeFile("design-audit/after-v3/frame-probe.json", JSON.stringify(report, null, 2));
}
