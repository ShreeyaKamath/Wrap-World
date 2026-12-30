import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { join } from "node:path";

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || "playwright");
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH, args: ["--enable-unsafe-swiftshader"] });
const output = process.env.WRAP_EVIDENCE || "design-audit/folded-universe";
const base = new URL(process.env.WRAP_URL || "http://127.0.0.1:8080/dist/");
const rows = [];
await mkdir(output, { recursive: true });
try {
  for (const [width, height] of [[1920, 1080], [1440, 900], [1366, 768], [1024, 768], [768, 1024], [390, 844], [360, 800]]) {
    const context = await browser.newContext({ viewport: { width, height }, reducedMotion: "reduce" });
    const page = await context.newPage();
    const url = new URL(base);
    url.searchParams.set("view", "map");
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    page.on("console", message => { if (message.type() === "error") errors.push(message.text()); });
    const $ = id => page.locator("#atlas-" + id);
    const screenshots = [];
    const capture = async name => {
      await page.evaluate(() => document.fonts.ready);
      const fits = await page.evaluate(() => {
        const dialog = document.querySelector("dialog[open]");
        const root = document.scrollingElement;
        return root.scrollWidth <= innerWidth + 1 && (!dialog || dialog.scrollWidth <= dialog.clientWidth + 1);
      });
      assert.ok(fits, name + " horizontal overflow at " + width);
      const filename = name + "-" + width + "x" + height + ".jpg";
      await page.screenshot({ path: join(output, filename), quality: 86 });
      screenshots.push(filename);
    };
    await page.goto(url.href);
    await $("continue:enabled").waitFor();
    const illustration = $("home-print");
    await illustration.evaluate(img => img.decode());
    const primary = await $("continue").boundingBox();
    assert.ok(primary && primary.y + primary.height <= height, "Primary action below viewport at " + width);
    await capture("home");
    for (const [control, dialog, name] of [
      ["open-atlas", "world", "atlas"], ["open-guide", "guide", "guide"], ["open-stats", "stats", "journal"],
      ["settings", "preferences", "settings"], ["about-open", "about", "credits"]
    ]) {
      await $(control).click();
      await $(dialog + "[open]").waitFor();
      if (width === 1440 || width === 390) await capture(name);
      await page.keyboard.press("Escape");
    }
    await $("open-atlas").click();
    await $("cylinder").locator("button").first().click();
    await capture("game");
    await $(width <= 740 ? "open-surface" : "view-split").click();
    await $("surface-canvas").locator("canvas").waitFor({ state: "visible" });
    if (width === 1440 || width === 390) await capture("surface");
    if (width <= 740) await $("close-surface").click();
    await $("board").focus();
    await page.keyboard.press("ArrowLeft");
    await $("victory[open]").waitFor();
    if (width === 1440 || width === 390) await capture("victory");
    await page.keyboard.press("Escape");
    await $("daily").click();
    await $("game:not([hidden])").waitFor();
    if (width === 1440 || width === 390) await capture("daily");
    if (width === 1440 || width === 390) {
      const archive = new URL("legacy.html", base).href;
      const openArchive = async () => {
        await page.goto(archive);
        await page.locator("#dioramaLoading").waitFor({ state: "hidden" });
        await page.locator("#homeScreen").waitFor();
      };
      await openArchive();
      await capture("archive");
      for (const [trigger, screen, name] of [
        ["chooseBtn", "mapScreen", "archive-map"], ["challengeLaunch", "challengeScreen", "archive-challenges"],
        ["observatoryLaunch", "observatoryScreen", "archive-observatory"], ["creatorLaunch", "creatorScreen", "archive-creator"],
        ["topologyExplorerLaunch", "topologyExplorer", "archive-explorer"]
      ]) {
        await page.locator("#" + trigger).click();
        await page.locator("#" + screen).waitFor();
        await capture(name);
        await openArchive();
      }
    }
    assert.deepEqual(errors, []);
    rows.push({ width, height, screenshots, firstWrapVictory: true, surfaceOpened: true, errors });
    await writeFile(join(output, "browser-results.json"), JSON.stringify(rows, null, 2) + "\n");
    await context.close();
  }
} finally {
  await browser.close();
}
