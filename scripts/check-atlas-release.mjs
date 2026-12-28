import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { createServer } from "node:http";
import { readFile, readdir, stat, writeFile } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || "playwright");
const root = resolve("dist");
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json",
  ".svg": "image/svg+xml", ".webmanifest": "application/manifest+json", ".woff2": "font/woff2", ".webp": "image/webp", ".png": "image/png" };
let release = "original";
const worker = await readFile(resolve(root, "sw.js"), "utf8");
const server = createServer(async (request, response) => {
  const path = new URL(request.url, "http://localhost").pathname;
  if (!path.startsWith("/games/wrap/")) { response.writeHead(404).end(); return; }
  const relative = path.slice("/games/wrap/".length) || "index.html";
  const file = resolve(root, relative);
  if (!file.startsWith(root + sep)) { response.writeHead(404).end(); return; }
  try {
    const bytes = relative === "sw.js" && release !== "original"
      ? worker.replace("${prefix}87", release === "broken" ? "${prefix}broken" : "${prefix}updated")
        .replace('  "index.html",', release === "broken" ? '  "missing-m7-asset.js", "index.html",' : '  "index.html",')
      : await readFile(file);
    response.writeHead(200, { "Content-Type": types[extname(file)] ?? "application/octet-stream", "Cache-Control": "no-store" }).end(bytes);
  } catch { response.writeHead(404).end(); }
});
await new Promise(resolveListen => server.listen(0, "127.0.0.1", resolveListen));
const local = `http://127.0.0.1:${server.address().port}/games/wrap/`;
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH, args: ["--enable-unsafe-swiftshader"] });
const report = {};
try {
  const context = await browser.newContext({ reducedMotion: "reduce" });
  const page = await context.newPage();
  await page.goto(local);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  const onDemandOnly = await page.evaluate(async () => {
    const cache = await caches.open(`wrapworld:${(await navigator.serviceWorker.ready).scope}:87`);
    return !(await cache.match(new URL("src/vendor/three-r180/three.module.min.js", location.href)));
  });
  assert.equal(onDemandOnly, true);
  release = "broken";
  await page.evaluate(async () => {
    const registration = await navigator.serviceWorker.getRegistration();
    const state = new Promise(resolveState => {
      registration.addEventListener("updatefound", () => {
        const candidate = registration.installing;
        candidate.addEventListener("statechange", () => { if (candidate.state === "redundant") resolveState(); });
      }, { once: true });
    });
    await registration.update();
    await state;
  });
  await context.setOffline(true);
  const offline = await page.reload();
  assert.equal(offline.fromServiceWorker(), true);
  await page.locator("#atlas-continue").click();
  assert.match(await page.locator("#atlas-chapter").textContent(), /First crossing/);
  await context.setOffline(false);
  release = "updated";
  await page.evaluate(async () => (await navigator.serviceWorker.getRegistration()).update());
  await page.waitForFunction(async () => Boolean((await navigator.serviceWorker.getRegistration()).waiting));
  assert.equal(await page.locator("#atlas-update").isHidden(), true);
  await page.locator("#atlas-home").click();
  await page.locator("#atlas-update").waitFor({ state: "visible" });
  await Promise.all([page.waitForEvent("load"), page.locator("#atlas-update").click()]);
  const caches = await page.evaluate(() => window.caches.keys());
  assert.ok(caches.some(key => key.endsWith(":updated")));
  assert.ok(caches.every(key => !key.endsWith(":broken") && !key.endsWith(":87")));
  report.worker = { subPath: local, failedUpdateKeptOldVersion: true, waitedDuringLevel: true, activatedOnRequest: true, threeExcludedFromInstall: onDemandOnly };

  await page.evaluate(() => {
    localStorage.setItem("wrapworld.v2.pre-migration", JSON.stringify({ saveVersion: 1, stars: { "flat-land": 3 } }));
    localStorage.setItem("wrapworld.v2", "{broken");
  });
  await page.reload();
  await page.locator("#atlas-restore-save").waitFor({ state: "visible" });
  await Promise.all([page.waitForEvent("load"), page.locator("#atlas-restore-save").click()]);
  await page.waitForFunction(() => JSON.parse(localStorage.getItem("wrapworld.v2")).stars["flat-land"] === 3);
  await page.evaluate(() => dispatchEvent(new CustomEvent("atlas-error", { detail: new TypeError("private example") })));
  await page.locator("#atlas-recovery[open]").waitFor();
  await page.locator("#atlas-simple").click();
  await page.locator("#atlas-continue").click();
  await page.keyboard.press("ArrowRight");
  await page.locator("#atlas-victory[open]").waitFor();
  report.recovery = { offeredBackup: true, restoredStars: true, simpleModePlayable: true };
  const install = await context.newCDPSession(page);
  report.installability = await install.send("Page.getInstallabilityErrors").catch(error => ({ unavailable: error.message }));
  await context.close();

  const mobile = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true,
    reducedMotion: "reduce", serviceWorkers: "block" });
  const startup = await mobile.newPage();
  const cdp = await mobile.newCDPSession(startup);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  const host = process.env.WRAP_URL ?? "http://127.0.0.1:8080/dist/";
  await startup.goto(host + "?view=map");
  await startup.locator("#atlas-continue:enabled").waitFor();
  const interactiveMs = Math.round(await startup.evaluate(() => performance.now()));
  const usage = () => startup.evaluate(() => {
    const files = [...performance.getEntriesByType("navigation"), ...performance.getEntriesByType("resource")];
    return { transferBytes: files.reduce((sum, entry) => sum + entry.transferSize, 0),
      loadedThree: files.some(entry => entry.name.includes("/three-r180/")) };
  });
  await startup.locator("#atlas-continue").click();
  await startup.waitForFunction(() => performance.getEntriesByType("resource").some(entry => entry.name.includes("mochi-atlas.webp")));
  const first = await usage();
  assert.equal(first.loadedThree, false);
  await startup.locator("#atlas-open-surface").click();
  await startup.locator("#atlas-surface-canvas canvas").waitFor();
  const with3D = await usage();
  assert.equal(with3D.loadedThree, true);
  const files = await readdir(root, { recursive: true, withFileTypes: true });
  const sizes = await Promise.all(files.filter(entry => entry.isFile()).map(entry => stat(resolve(entry.parentPath, entry.name))));
  report.budget = { interactiveMs, first2D: first, with3D, staticBytes: sizes.reduce((sum, file) => sum + file.size, 0) };
  assert.ok(first.transferBytes < 400_000);
  assert.ok(report.budget.staticBytes < 4_000_000);
  assert.ok(interactiveMs < 3_000);
  await startup.emulateMedia({ forcedColors: "active" });
  await startup.screenshot({ path: "docs/screens/m7-forced-colors-390.png" });
  await mobile.close();
} finally {
  await writeFile("docs/screens/m7-release-report.json", JSON.stringify(report, null, 2) + "\n");
  await browser.close();
  server.close();
}
console.log(JSON.stringify(report));
