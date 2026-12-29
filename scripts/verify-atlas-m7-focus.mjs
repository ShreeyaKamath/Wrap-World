import { createRequire } from "node:module";
import { writeFile } from "node:fs/promises";
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || "playwright");
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH, args: ["--enable-unsafe-swiftshader"] });
const base = new URL(process.env.WRAP_URL || "http://127.0.0.1:8080/dist/");
base.searchParams.set("view", "map");
const results = {};
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
  await page.goto(base.href);
  const $ = id => page.locator("#atlas-" + id);
  const keyClick = async id => { await $(id).focus(); await page.keyboard.press("Enter"); };
  const survey = async name => {
    const order = [];
    for (let index = 0; index < 120; index++) {
      const label = await page.evaluate(() => {
        const node = document.activeElement;
        return node.id || node.getAttribute("aria-label") || node.innerText.trim().slice(0, 64) || node.tagName;
      });
      if (order.includes(label) && label !== "BUTTON") break;
      order.push(label);
      await page.keyboard.press("Tab");
    }
    results[name] = order;
  };
  await $("continue:enabled").waitFor();
  await page.keyboard.press("Tab");
  await survey("Home");
  for (const [id, title] of [["open-atlas", "Atlas"], ["open-guide", "Field Guide"], ["open-stats", "Stats"], ["settings", "Settings"], ["about-open", "About"]]) {
    await keyClick(id);
    if (title === "About") await page.screenshot({ path: "docs/screens/m7-about-390.jpg", quality: 88 });
    await survey(title);
    await page.keyboard.press("Escape");
  }
  await keyClick("continue");
  await survey("Intro");
  await keyClick("skip-intro");
  await survey("Game");
  await keyClick("pause");
  await survey("Pause");
  await keyClick("resume");
  await keyClick("open-surface");
  await $("surface-canvas").locator("canvas").waitFor();
  await survey("Surface");
  await page.keyboard.press("Escape");
  await $("board").focus();
  await page.keyboard.press("ArrowRight");
  await $("victory").waitFor();
  await survey("Victory");
  await page.keyboard.press("Escape");
  await page.evaluate(() => dispatchEvent(new CustomEvent("atlas-error", { detail: new Error("synthetic screen error") })));
  await $("recovery").waitFor();
  await page.screenshot({ path: "docs/screens/m7-recovery-390.jpg", quality: 88 });
  await survey("Recovery");
} finally {
  await writeFile("docs/screens/m7-focus-order.json", JSON.stringify(results, null, 2) + "\n");
  await browser.close();
}
