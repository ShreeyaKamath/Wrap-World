import { createRequire } from "node:module";
import { resolve } from "node:path";
import { writeFile } from "node:fs/promises";

const require = createRequire(resolve(process.argv[2], "package.json"));
const { chromium } = require("playwright-core");
const { GIFEncoder, applyPalette, quantize } = require("gifenc");
const { PNG } = require("pngjs");
const browser = await chromium.launch({ executablePath: process.env.ATLAS_CHROME, args: ["--disable-gpu"] });
try {
  const page = await browser.newPage({ viewport: { width: 800, height: 650 }, serviceWorkers: "block" });
  await page.goto("http://127.0.0.1:8080/");
  await page.locator("#chooseBtn").click();
  await page.locator('[data-level-id="cylinder-shortcut"]').click();
  await page.locator("#playLevel").click();
  await page.locator(".stage canvas.physical-world").waitFor();
  await page.locator("#tutorialSkip").click();
  await page.waitForTimeout(350);
  const gif = GIFEncoder();
  const capture = async delay => {
    const png = PNG.sync.read(await page.screenshot({ animations: "allow" }));
    const palette = quantize(png.data, 128);
    gif.writeFrame(applyPalette(png.data, palette), png.width, png.height, { palette, delay });
  };
  await capture(550);
  await page.keyboard.press("ArrowRight");
  for (let i = 0; i < 7; i++) await capture(75);
  if (await page.locator("#st").textContent() !== "1") throw new Error("The recorded keyboard move did not commit.");
  await capture(550);
  gif.finish();
  await writeFile("design-audit/after-v3/wrap.gif", gif.bytes());
} finally {
  await browser.close();
}
