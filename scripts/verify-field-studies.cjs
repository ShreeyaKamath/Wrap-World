const assert = require("node:assert/strict");
const fs = require("node:fs");
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");

async function verify() {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH,
    args: ["--enable-unsafe-swiftshader"]
  });
  try {
    fs.mkdirSync("docs/screens", { recursive: true });
    for (const [width, height] of [[1440, 900], [390, 844]]) {
      const page = await browser.newPage({ viewport: { width, height }, serviceWorkers: "block", reducedMotion: "reduce" });
      const errors = [];
      page.on("pageerror", error => errors.push(error.message));
      page.on("console", message => {
        if (message.type() === "error") errors.push(message.text());
      });
      await page.goto(process.env.WRAP_URL || "http://127.0.0.1:8080/");
      await page.locator("#homeTools summary").click();
      await page.locator("#howBtn").click();
      assert.equal(await page.locator("#fieldStudy option").count(), 12);
      await page.locator("#fieldStudy").selectOption("0");
      await page.locator("#playFieldStudy").click();
      await page.locator("#studyPinX").click();
      await page.keyboard.press("ArrowLeft");
      assert.match(await page.locator("#studyStatus").textContent(), /0 pin charges.*pin for 3 more moves/);
      await page.screenshot({ path: `docs/screens/field-study-${width}.png` });
      await page.keyboard.press("z");
      assert.match(await page.locator("#studyStatus").textContent(), /1 pin charge/);
      await page.keyboard.press("ArrowLeft");
      await page.waitForFunction(() => document.querySelector("#studyStatus").textContent.includes("Facing left"));
      await page.locator("#studyPinX").click();
      await page.locator("#stars").waitFor({ timeout: 5000 });
      assert.deepEqual(errors, []);
      console.log(`PASS ${width}×${height}: study launch, wall pin, undo, keyboard wrap and victory; 0 console errors`);
      await page.close();
    }
  } finally {
    await browser.close();
  }
}

verify().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
