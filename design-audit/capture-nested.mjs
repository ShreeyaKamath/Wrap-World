import { mkdir, writeFile } from "node:fs/promises";

const endpoint = "http://127.0.0.1:9233";
const after = process.argv.includes("--after");
const heroOnly = process.argv.includes("--hero");
const base = after ? "http://127.0.0.1:8080/" : "http://127.0.0.1:8080/dist/";
const output = after ? "design-audit/after" : "design-audit/before";
const sizes = [[1440, 900], [390, 844]];
const demos = ["portal-relay", "gravity-lift", "seam-switchyard", "mirror-signal", "reversed-key"];
const trials = ["relay", "junction", "return", "current", "orchard", "rain", "latch", "gate", "weave", "pair", "echo", "duet", "key", "fold", "horizon"];
const labs = [["journalBtn", "math-journal"], ["forgeBtn", "seam-forge"], ["eulerBtn", "euler-workshop"]];

await mkdir(output, { recursive: true });
const target = await fetch(`${endpoint}/json/new?about:blank`, { method: "PUT" }).then(response => response.json());
const socket = new WebSocket(target.webSocketDebuggerUrl);
await new Promise(resolve => socket.addEventListener("open", resolve, { once: true }));
let nextId = 0;
const pending = new Map();
socket.addEventListener("message", ({ data }) => {
  const message = JSON.parse(data);
  const request = pending.get(message.id);
  if (!request) return;
  pending.delete(message.id);
  message.error ? request.reject(new Error(message.error.message)) : request.resolve(message.result);
});
const send = (method, params = {}) => new Promise((resolve, reject) => {
  const id = ++nextId;
  pending.set(id, { resolve, reject });
  socket.send(JSON.stringify({ id, method, params }));
});
const run = async expression => {
  const result = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description);
  return result.result.value;
};
await send("Network.enable");
await send("Network.setBypassServiceWorker", { bypass: true });
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
async function waitFor(selector) {
  for (let attempt = 0; attempt < 60 && !await run(`Boolean(document.querySelector(${JSON.stringify(selector)}))`).catch(() => false); attempt++) await wait(100);
  if (!await run(`Boolean(document.querySelector(${JSON.stringify(selector)}))`)) throw new Error(`Missing selector: ${selector}`);
}
async function boot(width, suffix) {
  await send("Page.navigate", { url: `${base}?audit=${suffix}-${width}` });
  const ready = `location.search === ${JSON.stringify(`?audit=${suffix}-${width}`)} && Boolean(document.querySelector('#continueBtn')?.onclick)`;
  for (let attempt = 0; attempt < 100 && !await run(ready).catch(() => false); attempt++) await wait(100);
  if (!await run(ready)) throw new Error(`App did not load for ${suffix} at ${width}px`);
}
async function shot(name, width) {
  await wait(250);
  const { data } = await send("Page.captureScreenshot", { format: "jpeg", quality: 82 });
  await writeFile(`${output}/${name}${width ? `-${width}` : ""}.jpg`, Buffer.from(data, "base64"));
}
for (const [width, height] of sizes) {
  await send("Emulation.setDeviceMetricsOverride", { width, height, mobile: width < 600, deviceScaleFactor: 1 });
  await send("Emulation.setTouchEmulationEnabled", { enabled: width < 600 });
  if (after) {
    await boot(width, "board");
    await run("document.querySelector('#chooseBtn').click(); document.querySelector('[data-level-id=flat-land]').click(); document.querySelector('#playLevel').click()");
    await wait(800);
    await shot(`after-game-${width}x${height}`, "");
    await boot(width, "wrap");
    await run("document.querySelector('#chooseBtn').click(); document.querySelector('[data-level-id=cylinder-shortcut]').click(); document.querySelector('#playLevel').click()");
    await waitFor("#gameScreen:not([hidden])");
    await shot("wrap-preview", width);
    await run("document.querySelector('[data-d=\"1,0\"]').click()");
    await wait(260);
    const { data } = await send("Page.captureScreenshot", { format: "jpeg", quality: 86 });
    await writeFile(`${output}/wrap-crossing-${width}.jpg`, Buffer.from(data, "base64"));
    await waitFor("#ov[open]");
    await shot(`after-victory-${width}x${height}`, "");
  }
  if (heroOnly) continue;
  for (const id of demos) {
    await boot(width, `lab-${id}`);
    await run(`document.querySelector('#advancedLaunch').click(); const picker = document.querySelector('#advancedPicker'); picker.value = ${JSON.stringify(id)}; picker.dispatchEvent(new Event('change'))`);
    await shot(`lab-${id}`, width);
  }
  for (const id of trials) {
    await boot(width, `mastery-${id}`);
    await run("document.querySelector('#challengeLaunch').click()");
    await waitFor('[data-action="region"][data-id="mastery"]');
    await run("document.querySelector('[data-action=\"region\"][data-id=\"mastery\"]').click()");
    await waitFor(`[data-action="start"][data-id="mastery-${id}"]`);
    await run(`document.querySelector('[data-action="start"][data-id="mastery-${id}"]').click()`);
    await shot(`mastery-${id}`, width);
  }
  for (const [button, name] of labs) {
    await boot(width, name);
    await run(`document.querySelector('#${button}').click()`);
    await shot(name, width);
  }
}
socket.close();
console.log("Nested audit captures complete.");
