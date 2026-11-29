import { mkdir, writeFile } from "node:fs/promises";

const [label, base = "http://127.0.0.1:8080/"] = process.argv.slice(2);
const endpoint = process.env.WRAP_QA_EDGE || "http://127.0.0.1:9233";
const output = "release/phase-13";
if (!["before", "after"].includes(label)) throw new Error("Specify before or after");
await mkdir(output, { recursive: true });
const target = await fetch(endpoint + "/json/new?about:blank", { method: "PUT" }).then(r => r.json());
const socket = new WebSocket(target.webSocketDebuggerUrl);
await new Promise(resolve => socket.addEventListener("open", resolve, { once: true }));
let id = 0;
const pending = new Map();
socket.addEventListener("message", ({ data }) => {
  const message = JSON.parse(data);
  if (!pending.has(message.id)) return;
  const { resolve, reject } = pending.get(message.id);
  pending.delete(message.id);
  if (message.error) reject(new Error(message.error.message));
  else resolve(message.result);
});
function send(method, params = {}) {
  const request = ++id;
  return new Promise((resolve, reject) => {
    pending.set(request, { resolve, reject });
    socket.send(JSON.stringify({ id: request, method, params }));
  });
}
async function run(expression) {
  const result = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description);
  return result.result.value;
}
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
const flatland = "document.querySelector('[data-level-id=flat-land]').click(); document.querySelector('#playLevel').click()";
const captureSizes = [[1440,900],[390,844],[320,568]];
const screenFilter = process.env.WRAP_QA_SCREEN;
const sizes = label === "before" || screenFilter ? captureSizes : [...captureSizes,[1920,1080],[1366,768],[1280,720],[1024,768],[768,1024],[360,800],[960,540],[844,390]];
async function key(value, code) {
  await send("Input.dispatchKeyEvent", { type: "keyDown", key: value, code: value, windowsVirtualKeyCode: code });
  await send("Input.dispatchKeyEvent", { type: "keyUp", key: value, code: value, windowsVirtualKeyCode: code });
}
try {
  await send("Page.bringToFront");
  await send("Runtime.enable");
  socket.addEventListener("message", ({ data }) => {
    const message = JSON.parse(data);
    if (message.method === "Runtime.exceptionThrown") console.error(message.params.exceptionDetails.exception?.description);
  });
  await send("Network.enable");
  await send("Network.setBypassServiceWorker", { bypass: true });
  for (const [width, height] of sizes) {
    const mobile = width < 600;
    await send("Emulation.setDeviceMetricsOverride", { width, height, mobile, deviceScaleFactor: 1 });
    await send("Emulation.setTouchEmulationEnabled", { enabled: mobile });
    const screens = [["home",null,"#homeScreen:not([hidden])"],["map","#chooseBtn","#mapScreen:not([hidden])"],
      ["game","#chooseBtn","#gameScreen:not([hidden])"],["topology","#topologyExplorerLaunch","#topologyExplorer[open] canvas"],
      ["mochi","#observatoryLaunch","#observatoryScreen:not([hidden])"],["creator","#creatorLaunch","#creatorScreen:not([hidden])"],
      ["challenges","#challengeLaunch","#challengeScreen:not([hidden])"],["settings","#settingsBtn","#settingsDialog[open]"],
      ["lab","#advancedLaunch","#advancedLab[open]"],["victory","#chooseBtn","#ov[open]"]];
    for (const [screen, selector, visible] of (width === 1440 || width === 390 ? screens : screens.slice(0, 3))) {
      if (screenFilter && screen !== screenFilter) continue;
      await send("Page.navigate", { url: `${base}?capture=${screen}-${width}` });
      for (let attempt = 0; attempt < 60; attempt++) {
        if (await run(`location.search === '?capture=${screen}-${width}' && Boolean(document.querySelector('#continueBtn')?.onclick)`).catch(() => false)) break;
        await wait(100);
      }
      if (selector) await run(`document.querySelector('${selector}').click()`);
      if (screen === "game" || screen === "victory") await run(flatland);
      if (screen === "victory") {
        await run("document.querySelector('#tutorialSkip').click()");
        for (const [direction, code] of [...Array(6).fill(["ArrowDown",40]), ...Array(7).fill(["ArrowRight",39])]) {
          await key(direction, code);
          await wait(220);
        }
      }
      for (let attempt = 0; attempt < 40 && !await run(`Boolean(document.querySelector('${visible}'))`); attempt++) await wait(100);
      if (!await run(`Boolean(document.querySelector('${visible}'))`)) {
        throw new Error(`Could not open ${screen}: ${await run("document.querySelector('#levelTitle').textContent + ', moves ' + document.querySelector('#st').textContent")}`);
      }
      await wait(380);
      if (screen === "game" && !await run("document.querySelector('#c').getContext('2d').getImageData(28, 28, 1, 1).data[3] > 0")) {
        throw new Error(`Board did not paint at ${width}×${height}`);
      }
      const metrics = await run("({ overflow: document.documentElement.scrollWidth - innerWidth, title: document.title })");
      if (metrics.overflow > 0) console.log(width, height, screen, metrics);
      if (width === 1440 || width === 390 || width === 320) {
        const { data } = await send("Page.captureScreenshot", { format: "jpeg", quality: 84 });
        await writeFile(`${output}/${label}-${screen}-${width}.jpg`, Buffer.from(data, "base64"));
      }
      if (label === "after" && screen === "game" && width === 1440) {
        await run("document.querySelector('.learning-dock').open = true; document.querySelector('#viewTopology').click()");
        for (let attempt = 0; attempt < 40 && !await run("Boolean(document.querySelector('#liveTopologyDialog[open] canvas'))"); attempt++) await wait(100);
        if (!await run("Boolean(document.querySelector('#liveTopologyDialog[open] canvas')?.clientHeight)")) throw new Error("Live topology did not open");
        await key("Escape", 27);
        if (await run("document.querySelector('#liveTopologyDialog').open")) throw new Error("Escape did not close live topology");
      }
      if (label === "after" && screen === "game" && width === 390) {
        const point = await run(`(() => {
          const button = document.querySelector('[data-d="0,1"]');
          button.scrollIntoView({block:"center"});
          const { x, y, width, height } = button.getBoundingClientRect();
          return { x: x + width / 2, y: y + height / 2 };
        })()`);
        await send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [point] });
        await send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
        await wait(270);
        if (await run("document.querySelector('#st').textContent") !== "1") throw new Error("Touch direction pad did not move");
      }
      if (label === "after" && screen === "map" && width === 1440) {
        const count = await run(`(() => {
          const menu = document.querySelector('#chapters');
          menu.value = 'all';
          menu.dispatchEvent(new Event('change'));
          return document.querySelectorAll('.atlas-overview [data-chapter]:not([hidden])').length;
        })()`);
        if (count !== 10) throw new Error("Atlas overview does not show all ten constellations");
        const { data } = await send("Page.captureScreenshot", { format: "jpeg", quality: 84 });
        await writeFile(`${output}/after-atlas-overview-1440.jpg`, Buffer.from(data, "base64"));
        if (!await run("document.querySelector('#atlasMode').click(); Boolean(document.querySelector('.atlas-list'))")) throw new Error("Atlas list did not open");
      }
    }
  }
  console.log(`${label} completed at ${sizes.length} Edge viewport sizes`);
} finally {
  socket.close();
  await fetch(endpoint + "/json/close/" + target.id);
}
