import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFile, writeFile } from "node:fs/promises";
import { LEVELS } from "../src/levels/index.js";
import { proveCampaign } from "../src/levels/validate.js";
import { validateLevel } from "../src/levels/schema.js";
const playwright = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || "playwright");
const report = [];
const base = new URL(process.env.WRAP_URL || "http://127.0.0.1:8080/dist/");
base.searchParams.set("view", "map");
const arrows = { east: "ArrowRight", west: "ArrowLeft", north: "ArrowUp", south: "ArrowDown" };
const chapters = ["flat", "cylinder", "torus", "twist", "bottle", "stitch", "exam"];
const proofs = new Map(proveCampaign().map(proof => [proof.id, proof]));
const ids = ["flat-03", "cyl-08", "tor-09", "twist-09", "bottle-07", "stitch-09", "exam-05"];
const viewports = [[1440, 900], [390, 844]];
for (const engine of (process.env.WRAP_BROWSER_MATRIX || "chromium,firefox,webkit").split(",")) {
  let browser;
  try {
    browser = await playwright[engine].launch(engine === "chromium" ? {
      executablePath: process.env.CHROME_PATH, args: ["--enable-unsafe-swiftshader"]
    } : engine === "firefox" && process.env.FIREFOX_PATH ? { executablePath: process.env.FIREFOX_PATH } : {});
  } catch (error) {
    for (const [width, height] of viewports) {
      report.push({ engine, width, height, status: "unavailable", reason: error.message.split("\n")[0] });
    }
    continue;
  }
  try {
    for (const [width, height] of viewports) {
      const context = await browser.newContext({ viewport: { width, height }, reducedMotion: "reduce" });
      const page = await context.newPage();
      page.setDefaultTimeout(9000);
      const errors = [];
      page.on("pageerror", error => errors.push(error.message));
      page.on("console", message => { if (message.type() === "error") errors.push(message.text()); });
      const $ = id => page.locator(`#atlas-${id}`);
      const cases = [];
      try {
        await page.goto(base.href);
        await $("continue").click();
        for (const move of ["east", "west", "north"]) {
          await page.keyboard.press(arrows[move]);
          await $("victory").waitFor();
          await $("next").click();
        }
        cases.push("first run");
        await $("home").click();
        for (const id of ids) {
          await $("open-atlas").click();
          const level = LEVELS.find(board => board.id === id);
          await $(chapters[level.chapter - 1]).locator("button").nth(Number(id.split("-")[1]) - 1).click();
          if (level.mystery) {
            for (let i = 0; i < level.mystery.budget; i++) await $("probes").locator("button:enabled").first().click();
            await $("suspect").selectOption(validateLevel(level).topology.surface);
            await $("guess").locator("button").click();
          }
          for (const action of proofs.get(id).path) {
            if (action.stitch) await $("stitch-tools").getByRole("button", { name: action.stitch }).click();
            else await page.keyboard.press(arrows[action.move]);
          }
          await $("victory").waitFor();
          await page.keyboard.press("Escape");
          cases.push(id);
        }
        await $("settings").click();
        await $("fold-mode").selectOption("short");
        await $("text").check();
        assert.equal(await page.locator("html").getAttribute("data-large-text"), "");
        await $("close-settings").click();
        await $("open-stats").click();
        const downloaded = page.waitForEvent("download");
        await $("export").click();
        const file = await readFile(await (await downloaded).path());
        await $("save-file").setInputFiles({ name: "atlas.json", mimeType: "application/json", buffer: file });
        await $("save-note").getByText("Save imported.").waitFor();
        await page.keyboard.press("Escape");
        await $("settings").click();
        assert.equal(await $("fold-mode").inputValue(), "short");
        assert.equal(await $("text").isChecked(), true);
        await $("close-settings").click();
        cases.push("settings and save round trip");
        await $("daily").click();
        const moves = await page.evaluate(async () => {
          const { dailyPuzzle } = await import(new URL("src/levels/daily.js", location.href));
          const { solve } = await import(new URL("src/engine/solver.js", location.href));
          return solve(dailyPuzzle()).path.map(action => action.move);
        });
        for (const move of moves) await page.keyboard.press(arrows[move]);
        await $("victory").waitFor();
        cases.push("daily");
        await page.keyboard.press("Escape");
        await $("open-atlas").click();
        await $("cylinder").locator("button").first().click();
        await $(width < 740 ? "open-surface" : "view-surface").click();
        await $("surface-canvas").locator("canvas").waitFor({ state: "visible", timeout: 7000 });
        cases.push("3D open");
        assert.deepEqual(errors, []);
        report.push({ engine, width, height, status: "passed", cases, errors });
      } catch (error) {
        report.push({ engine, width, height, status: "failed", cases, errors, reason: error.message.split("\n")[0] });
      }
      await context.close().catch(() => {});
      console.log(JSON.stringify(report.at(-1)));
    }
  } catch (error) {
    for (const [width, height] of viewports) {
      if (!report.some(row => row.engine === engine && row.width === width)) {
        report.push({ engine, width, height, status: "unavailable", reason: error.message.split("\n")[0] });
      }
    }
  } finally { await browser.close().catch(() => {}); }
}
await writeFile(process.env.WRAP_MATRIX_FILE || "docs/screens/m7-browser-matrix.json", JSON.stringify(report, null, 2) + "\n");
if (report.some(result => result.status !== "passed")) process.exitCode = 1;
