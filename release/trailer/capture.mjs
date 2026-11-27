import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { daily, mastery, speedTrials } from "../../src/challenge-catalog.js";
import { DIRS, initialState, parse, solve as findRoute, step } from "../../src/engine.js";
import { legacyLevel } from "../../src/campaign.js";
import { applyMove } from "../../src/simulation.js";

const debuggerUrl = process.env.EDGE_DEBUG_URL || "http://localhost:9337";
const gameUrl = process.env.WRAP_GAME_URL || "http://localhost:8080/dist/";
const frames = process.env.WRAP_FRAMES || join(tmpdir(), "wrapworld-trailer-frames");
const shots = new URL("../screenshots/", import.meta.url);
await mkdir(shots, { recursive: true });
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
async function connect(url) {
  const ws = new WebSocket(url);
  await new Promise((resolve, reject) => {
    ws.addEventListener("open", resolve, { once: true });
    ws.addEventListener("error", reject, { once: true });
  });
  const pending = new Map(), errors = [];
  let sequence = 0;
  ws.addEventListener("message", event => {
    const message = JSON.parse(event.data);
    if (message.method === "Runtime.exceptionThrown") errors.push(message.params.exceptionDetails);
    if (!pending.has(message.id)) return;
    const [resolve, reject] = pending.get(message.id);
    pending.delete(message.id);
    if (message.error) reject(new Error(message.error.message)); else resolve(message.result);
  });
  return {
    errors, close: () => ws.close(),
    call(method, params = {}) {
      return new Promise((resolve, reject) => {
        pending.set(++sequence, [resolve, reject]);
        ws.send(JSON.stringify({ id: sequence, method, params }));
      });
    }
  };
}
const meta = await (await fetch(`${debuggerUrl}/json/version`)).json();
const browser = await connect(meta.webSocketDebuggerUrl);
const { browserContextId } = await browser.call("Target.createBrowserContext");
let edge;
try {
  const { targetId } = await browser.call("Target.createTarget", { url: gameUrl, browserContextId });
  const tab = (await (await fetch(`${debuggerUrl}/json/list`)).json()).find(item => item.id === targetId);
  edge = await connect(tab.webSocketDebuggerUrl);
  const send = edge.call;
  await send("Page.enable"); await send("Runtime.enable"); await send("Page.bringToFront");
  const run = async expression => {
    const result = await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description || expression);
    return result.result.value;
  };
  const until = async expression => {
    for (let i = 0; i < 80; i++) {
      if (await run(expression)) return;
      await sleep(75);
    }
    throw new Error(`Timed out: ${expression}`);
  };
  const click = selector => run(`document.querySelector(${JSON.stringify(selector)}).click()`);
  const field = (selector, value) => run(`(() => {
    const field = document.querySelector(${JSON.stringify(selector)});
    field.value = ${JSON.stringify(value)};
    field.dispatchEvent(new Event("input", { bubbles: true }));
    field.dispatchEvent(new Event("change", { bubbles: true }));
  })()`);
  const size = (width, height) => send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: false });
  const screenshot = async name => {
    await sleep(200);
    const { data } = await send("Page.captureScreenshot", { format: "jpeg", quality: 86 });
    await writeFile(new URL(`${name}.jpg`, shots), Buffer.from(data, "base64"));
  };
  const record = async (name, seconds, actions = async () => {}) => {
    if (process.env.WRAP_STILLS_ONLY || (process.env.WRAP_ONLY && !process.env.WRAP_ONLY.split(",").some(prefix => name.startsWith(prefix)))) {
      await actions(); return;
    }
    const folder = join(frames, name);
    await mkdir(folder, { recursive: true });
    const started = performance.now();
    const work = Promise.resolve().then(actions).then(() => null, error => error);
    for (let index = 0; index < seconds * 8; index++) {
      const wait = started + index * 125 - performance.now();
      if (wait > 0) await sleep(wait);
      const { data } = await send("Page.captureScreenshot", { format: "jpeg", quality: 76 });
      await writeFile(join(folder, `${String(index).padStart(4, "0")}.jpg`), Buffer.from(data, "base64"));
    }
    const error = await work;
    if (error) throw error;
    console.log(`Captured ${name} (${seconds}s)`);
  };
  const home = async () => { await click(".brand"); await until('!document.querySelector("#homeScreen").hidden'); };
  const tools = () => run('document.querySelector("#homeTools").open = true');
  const map = async () => { await click("#levelsBtn"); await until('!document.querySelector("#mapScreen").hidden'); };
  const level = async id => {
    await map(); await click(`[data-level-id="${id}"]`); await click("#playLevel");
    await until('!document.querySelector("#gameScreen").hidden');
  };
  const challenge = (action, id = "") => click(`#challengeRoot [data-action="${action}"]${id ? `[data-id="${id}"]` : ""}`);
  const advance = direction => click(`#advancedControls [aria-label="Move ${direction}"]`);
  const solve = async (trial, ms = 175) => {
    for (const action of trial.objective.trace) { await challenge("move", action); await sleep(ms); }
    await until('!!document.querySelector(".challenge-result h2")');
  };
  async function campaignClear(id) {
    if (await run('document.querySelector("#ov").open')) await click("#resultLevels");
    await level(id);
    if (await run('!document.querySelector("#bossScene").hidden')) await click("#skipBossScene");
    const board = parse(legacyLevel(id));
    let state = initialState(board);
    for (const direction of findRoute(board).path) {
      const landing = step(board, state.pos.x, state.pos.y, ...direction, state);
      const prediction = board.predict && landing.wrapped ? landing : undefined;
      if (prediction) {
        await click("#predictBtn");
        const position = await run(`(() => {
          const rect = document.querySelector("#c").getBoundingClientRect(), cell = (rect.width - 48) / ${board.W};
          return { x:rect.x+24+(${prediction.x}+.5)*cell,y:rect.y+24+(${prediction.y}+.5)*cell };
        })()`);
        for (const type of ["mousePressed", "mouseReleased"]) await send("Input.dispatchMouseEvent", { type, ...position, button: "left", clickCount: 1 });
        await click("#predictBtn");
      }
      assert(Object.values(DIRS).some(candidate => candidate === direction));
      await click(`[data-d="${direction.join(",")}"]`);
      state = applyMove(board, state, direction, prediction).next;
      await sleep(525);
    }
    await until('document.querySelector("#ov").open');
  }

  await size(1920, 1080);
  await until('!!document.querySelector("#continueBtn")?.onclick');
  await screenshot("home");
  await size(390, 844); await screenshot("mobile-home");
  await size(1920, 1080); await map(); await screenshot("campaign");
  await record("01", 8, async () => { await sleep(1500); await click("#zoomIn"); await sleep(1700); await click("#resetSky"); });
  await level("cylinder-shortcut"); await screenshot("puzzle");
  await record("02a", 5, async () => { await sleep(1100); await click('[data-d="1,0"]'); await until('document.querySelector("#ov").open'); });
  await level("cylinder-shortcut");
  await click("#viewTopology"); await until('!!document.querySelector("#liveTopology canvas")');
  await record("02b", 5, async () => { await click('#liveTopology [data-act="fold"]'); await sleep(1850); await click('#liveTopology [data-act="fold"]'); });
  await home(); await tools(); await click("#topologyExplorerLaunch");
  await until('document.querySelector("#topologyExplorer").open && !!document.querySelector("[data-explore]")');
  for (const [name, scene] of [["cylinder", "03a"], ["torus", "03b"], ["mobius", "03c"]]) {
    await field("[data-explore]", name);
    if (name !== "cylinder") await screenshot(name);
    await record(scene, 4, async () => {
      await sleep(350); await click('#topologyExplorer [data-move="left"]');
      await sleep(900); await click('#topologyExplorer [data-act="right"]');
    });
  }
  await run('document.querySelector("#topologyExplorer").close()');
  await click("#advancedLaunch");
  await until('document.querySelector("#advancedLab").open');
  await screenshot("advanced");
  for (const [scene, id, route, duration] of [
    ["04a","portal-relay",["right"],3], ["04b","gravity-lift",["right","down","down"],3],
    ["04c","seam-switchyard",["right","left","left"],2], ["04d","mirror-signal",["right","right","right"],3],
    ["04e","reversed-key",["left","left"],2]
  ]) {
    await field("#advancedPicker", id);
    await record(scene, duration, async () => {
      await sleep(380); for (const action of route) { await advance(action); await sleep(320); }
    });
  }
  await click("#advancedClose"); await click("#creatorLaunch"); await until('!document.querySelector("#creatorScreen").hidden');
  await field("[data-meta=title]", "Lantern Crossing");
  await record("05a", 5, async () => {
    await click('[data-palette] [data-tool="#"]');
    for (const index of [1, 2, 3]) { await click(`[data-cell="${index}"]`); await sleep(235); }
    await click('[data-palette] [data-tool="P"]');
    await click('[data-cell="6"]'); await click('[data-cell="8"]');
    await click('[data-action="inspect"]'); await click('[data-cell="6"]');
    await run(`(() => {
      const target = [...document.querySelectorAll("[data-object] label")].find(label => label.textContent.includes("Destination"));
      const select = target?.querySelector("select");
      if (!select) throw new Error("Portal target control missing");
      select.value = "P2"; select.dispatchEvent(new Event("change", { bubbles: true }));
      const terminal = [...document.querySelectorAll("[data-object] label")].find(label => label.textContent.includes("Arrival only"))?.querySelector("input");
      if (terminal?.checked) terminal.click();
    })()`);
  });
  await click('[data-action="validate"]'); await until('/Solvable|Verified/.test(document.querySelector("[data-status]").textContent)');
  await screenshot("creator");
  await record("05b", 4, async () => {
    await click('[data-action="test"]'); await until('document.querySelector("#advancedLab").open');
    await advance("right"); await sleep(450); await advance("right");
  });
  await click("#advancedClose");
  await click('[data-action="share"]'); await until('document.querySelector("[data-transfer]").open');
  assert(await run('document.querySelector("[data-code]").value.startsWith("WW1.")'));
  await record("05c", 3);
  await click('[data-action="close-transfer"]'); await click('#creatorRoot [data-action="home"]');
  if (process.env.WRAP_RESTORE_CHAPTER) {
    for (const id of ["flat-land", "torus-signal", "predictive-seam"]) await campaignClear(id);
    await click("#resultLevels"); await home();
  }
  await click("#observatoryLaunch"); await until('!document.querySelector("#observatoryScreen").hidden');
  await screenshot("observatory");
  await record("06", 10, async () => {
    await sleep(500); await click('.obs-room-controls [data-room="sky"]');
    await sleep(2000); await click('.obs-room-controls [data-room="window"]');
    await sleep(2200); await click('.obs-room-controls [data-room="sleep"]');
  });
  await size(390, 844); await screenshot("mobile-observatory"); await size(1920, 1080);
  await click('.obs-heading [data-room="home"]'); await click("#challengeLaunch"); await until('!!document.querySelector(".challenge-map")');
  await screenshot("challenges"); await size(390, 844); await screenshot("mobile-challenges"); await size(1920, 1080);
  await challenge("region", "daily"); await challenge("start", daily().id); await record("07a", 3, () => solve(daily()));
  await challenge("hub"); await challenge("region", "mastery");
  const selected = mastery()[0];
  await run('document.querySelector(".challenge-path").open = true');
  await challenge("start", selected.id);
  await record("07b", 3, () => solve(selected, 230)); await screenshot("mastery");
  await challenge("hub"); await challenge("region", "speed");
  const speed = speedTrials()[1];
  await challenge("start", speed.id); await sleep(950); await solve(speed);
  await challenge("hub"); await challenge("region", "speed"); await challenge("start", speed.id);
  await record("07c", 4, async () => {
    await sleep(1200); await solve(speed); await challenge("watch", speed.id); await challenge("toggle-replay");
  });
  await challenge("hub"); await challenge("home");
  await record("08", 10);
  assert.deepEqual(edge.errors, []);
  console.log(`Screenshots saved in ${shots.pathname}`);
} finally {
  edge?.close();
  await browser.call("Target.disposeBrowserContext", { browserContextId });
  browser.close();
}
