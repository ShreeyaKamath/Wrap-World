import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { resolve } from "node:path";

const require = createRequire(resolve(process.argv[2], "package.json"));
const { chromium } = require("playwright-core");
const axe = require.resolve("axe-core/axe.min.js");
const browser = await chromium.launch({
  executablePath: process.env.ATLAS_CHROME,
  args: ["--disable-gpu", "--disk-cache-size=1"],
});
const sizes = [[1440, 900], [1366, 768], [1280, 720], [1024, 600], [768, 1024], [390, 844], [360, 640], [1920, 1080]]
  .filter(([width]) => !process.env.ATLAS_QA_WIDTHS || process.env.ATLAS_QA_WIDTHS.split(",").includes(String(width)));
const output = process.env.ATLAS_QA_OUTPUT || "design-audit/after-v2";
const origin = process.env.ATLAS_QA_ORIGIN || "http://127.0.0.1:8080/";
await mkdir(output, { recursive: true });
const previous = process.env.ATLAS_QA_WIDTHS
  ? JSON.parse(await readFile(`${output}/results.json`, "utf8")) : [];
const results = previous.filter(result => !sizes.some(([width]) => result.width === width));
try {
  for (const [width, height] of sizes) {
    const page = await browser.newPage({ viewport: { width, height }, hasTouch: width < 600, serviceWorkers: "block" });
    const load = async () => {
      await page.goto(origin, { waitUntil: "domcontentloaded" });
      await page.waitForFunction(() => Boolean(document.querySelector("#continueBtn").onclick));
    };
    const capture = async (screen, selector) => {
      await page.locator(selector).first().waitFor();
      await page.evaluate(() => document.fonts.ready);
      await page.evaluate(() => Promise.allSettled(
        [...document.querySelectorAll("main:not([hidden]), dialog[open]")].flatMap(node =>
          node.getAnimations().filter(animation => animation.effect?.getComputedTiming().endTime < Infinity)
            .map(animation => animation.finished))
      ));
      await page.waitForTimeout(450);
      const layout = await page.evaluate(() => {
        const bounds = selector => document.querySelector(selector).getBoundingClientRect();
        const shown = selector => Boolean(document.querySelector(selector)?.getClientRects().length);
        const board = shown("#gameScreen") && bounds(".stage");
        const hud = board && bounds(".run-counts");
        return {
          horizontalOverflow: document.documentElement.scrollWidth - innerWidth,
          documentHeight: document.documentElement.scrollHeight,
          homePlayVisible: shown("#homeScreen") ? bounds("#continueBtn").top >= 0 && bounds("#continueBtn").bottom <= innerHeight : null,
          boardActionsVisible: board ? bounds(".action-row").bottom <= innerHeight : null,
          boardHudOverlap: board ? board.bottom > hud.top && hud.bottom > board.top &&
            board.left < hud.right && hud.left < board.right : null,
          shortButtons: Array.from(document.querySelectorAll("button:not([disabled])")).filter(button => {
            const r = button.getBoundingClientRect();
            const style = getComputedStyle(button);
            return style.visibility === "visible" && r.width && r.height && (r.width < 43.99 || r.height < 43.99);
          }).map(button => {
            const r = button.getBoundingClientRect();
            return { control: button.id || button.getAttribute("aria-label") || button.textContent.trim(), width: r.width, height: r.height };
          }).slice(0, 20)
        };
      });
      await page.screenshot({ path: `${output}/${screen}-${width}x${height}.jpg`, quality: 75, type: "jpeg" });
      const entry = { screen, width, height, ...layout };
      results.push(entry);
      if ([1440, 360].includes(width)) {
        await page.addScriptTag({ path: axe });
        entry.axe = await page.evaluate(async () => (await window.axe.run()).violations
          .map(v => ({ id: v.id, impact: v.impact, targets: v.nodes.map(n => n.target) })));
      }
    };
    const open = selector => page.locator(selector).click();
    await load();
    await capture("home", "#homeScreen");
    await open("#chooseBtn");
    await capture("map", "#mapScreen");
    results.at(-1).chapterInks = await page.locator("#worldMap .map-region").evaluateAll(regions =>
      regions.map(region => getComputedStyle(region).getPropertyValue("--atlas-chapter-ink").trim()));
    if (width === 1440 || width === 360) {
      await page.locator("#chapters").selectOption("10");
      await capture("map-locked", "#worldMap .locked-node:visible");
      await page.locator("#chapters").selectOption("1");
    }
    await open('[data-level-id="cylinder-shortcut"]');
    await open("#playLevel");
    await capture("board", "#gameScreen");
    if (width === 1440 || width === 360) {
      await page.locator(".stage canvas.physical-world").waitFor({ timeout: 10000 }).catch(() => {});
      const audioBefore = await page.evaluate(() => performance.getEntriesByType("resource")
        .some(entry => new URL(entry.name).pathname.endsWith("/audio.js")));
      const frames = () => new Promise(resolve => {
        const stamps = [];
        function sample(now) {
          stamps.push(now);
          if (stamps.length === 41) resolve(stamps.slice(1).map((time, i) => time - stamps[i]));
          else requestAnimationFrame(sample);
        }
        requestAnimationFrame(sample);
      });
      const idle = await page.evaluate(frames);
      const wrapSamples = page.evaluate(frames);
      await page.keyboard.press("ArrowRight");
      const wrap = await wrapSamples;
      const stats = samples => ({ fps: 1000 * samples.length / samples.reduce((a, b) => a + b), p95Ms: [...samples].sort((a, b) => a - b)[37] });
      Object.assign(results.at(-1), await page.evaluate(() => ({
        keyboardMoves: document.querySelector("#st").textContent,
        physicalCanvas: Boolean(document.querySelector(".stage canvas.physical-world")),
      })), { idle: stats(idle), wrap: stats(wrap) });
      await page.keyboard.press("Escape");
      if (await page.locator("#tutorialSkip").isVisible()) await open("#tutorialSkip");
      await page.emulateMedia({ reducedMotion: "reduce" });
      await load();
      await open("#chooseBtn");
      await open('[data-level-id="cylinder-shortcut"]');
      await open("#playLevel");
      results.at(-1).reducedMotion = await page.evaluate(() => ({
        preference: matchMedia("(prefers-reduced-motion: reduce)").matches,
        screenAnimation: getComputedStyle(document.querySelector("#gameScreen")).animationName,
        guideAnimation: getComputedStyle(document.querySelector(".onboarding-mouse")).animationName,
      }));
      if (await page.locator("#tutorialSkip").isVisible()) await open("#tutorialSkip");
      const audioRequest = page.waitForResponse(response => new URL(response.url()).pathname.endsWith("/audio.js"));
      await open("#atlasSound");
      await audioRequest;
      results.at(-1).audio = await page.evaluate(before => ({
        engineLoadedBeforeOptIn: before,
        savedMutedAfterOptIn: JSON.parse(localStorage.getItem("wrapworld.v2")).muted,
        onboardingSeen: JSON.parse(localStorage.getItem("wrapworld.v2")).onboardingSeen
      }), audioBefore);
      if (width < 600) {
        await page.locator('[data-d="1,0"]').tap();
        results.at(-1).touchMoves = await page.locator("#st").textContent();
      }
      await page.emulateMedia({ reducedMotion: "no-preference" });
    }
    await load();
    await open("#topologyExplorerLaunch");
    await capture("torus", "#topologyExplorer[open] canvas");
    await page.locator("[data-explore]").selectOption("projective");
    await capture("projective", "#topologyExplorer[open] canvas");
    await load();
    await open("#observatoryLaunch");
    await capture("observatory", "#observatoryScreen");
    await load();
    await open("#creatorLaunch");
    await capture("creator", "#creatorScreen");
    if (process.env.ATLAS_QA_EXTRA) {
      await load();
      await open("#challengeLaunch");
      await capture("challenges", "#challengeScreen");
      await open('[data-action="region"][data-id="mastery"]');
      await page.locator(".challenge-path summary").first().click();
      await open('[data-action="start"][data-id="mastery-relay"]');
      await capture("mastery", ".challenge-boards");
      await load();
      if (!(await page.locator("#homeSettings").isVisible())) await open("#homeTools > summary");
      await open("#homeSettings");
      await capture("settings", "#settingsDialog[open]");
      await load();
      await open("#homeTools > summary");
      await open("#advancedLaunch");
      await capture("lab", "#advancedLab[open]");
      for (const demo of ["gravity-lift","seam-switchyard","mirror-signal","reversed-key"]) {
        await page.locator("#advancedPicker").selectOption(demo);
        await capture(demo, "#advancedLab[open]");
      }
      await page.goto(new URL("showcase/", origin).href, { waitUntil: "domcontentloaded" });
      await capture("showcase", ".hero");
    }
    await page.close();
    await writeFile(`${output}/results.json`, JSON.stringify(results, null, 2));
  }
} finally {
  await browser.close();
  await writeFile(`${output}/results.json`, JSON.stringify(results, null, 2));
}
