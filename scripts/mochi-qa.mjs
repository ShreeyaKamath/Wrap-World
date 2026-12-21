import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";

const endpoint = process.env.WRAP_QA_EDGE || "http://127.0.0.1:9233";
const base = process.argv[2] || "http://127.0.0.1:8080/dist/";
const target = await fetch(endpoint + "/json/new?about:blank", { method: "PUT" }).then(r => r.json());
const socket = new WebSocket(target.webSocketDebuggerUrl);
await new Promise(resolve => socket.addEventListener("open", resolve, { once: true }));
let id = 0;
const pending = new Map();
const errors = [];
socket.addEventListener("message", ({ data }) => {
  const message = JSON.parse(data);
  if (message.method === "Runtime.exceptionThrown") errors.push(message.params.exceptionDetails.exception?.description);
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
async function evaluate(expression) {
  const result = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description);
  return result.result.value;
}
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
async function until(test, timeout = 6000) {
  const start = Date.now();
  do {
    if (await evaluate(test).catch(() => false)) return;
    await wait(75);
  } while (Date.now() - start < timeout);
  throw new Error(`Browser condition timed out: ${test}`);
}
const mouse = (x, y) => send("Input.dispatchMouseEvent", { type: "mouseMoved", x, y });
const out = process.env.WRAP_QA_OUTPUT || "release/mochi";
const pet = "document.querySelector('.mochi')";
const illustrated = `Boolean(${pet}?.hasAttribute('data-illustrated'))`;
const state = name => `${pet}.dataset.pose === '${name}'`;
const frames = [];
const poses = new Set();
async function capture(name, record = false) {
  const { data } = await send("Page.captureScreenshot", { format: "jpeg", quality: 82 });
  if (name) await writeFile(`${out}/${name}.jpg`, Buffer.from(data, "base64"));
  if (record) frames.push(data);
}
async function position() {
  return evaluate(`(() => { const {x,y,width,height} = ${pet}.getBoundingClientRect(); return {x,y,width,height}; })()`);
}
async function sample(name) {
  poses.add(await evaluate(`${pet}.dataset.pose`));
  await capture(name, true);
}
async function video() {
  await send("Page.navigate", { url: "about:blank" });
  await until("location.href === 'about:blank'");
  await evaluate(`(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 960; canvas.height = 600;
    document.body.append(canvas);
    const stream = canvas.captureStream(0);
    const record = new MediaRecorder(stream, {mimeType:'video/webm;codecs=vp8'});
    const chunks = [];
    record.ondataavailable = event => chunks.push(event.data);
    window.videoResult = new Promise(resolve => record.onstop = () => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result.split(',')[1]);
      reader.readAsDataURL(new Blob(chunks, {type:'video/webm'}));
    });
    window.videoFrame = async data => {
      const image = new Image();
      image.src = 'data:image/jpeg;base64,' + data;
      await image.decode();
      canvas.getContext('2d').drawImage(image,0,0,960,600);
      stream.getVideoTracks()[0].requestFrame();
    };
    window.finishVideo = () => record.stop();
    record.start();
  })()`);
  for (const frame of frames) {
    await evaluate(`videoFrame(${JSON.stringify(frame)})`);
    await wait(92);
  }
  const data = await evaluate("finishVideo(); videoResult");
  await writeFile(`${out}/mochi-follow.webm`, Buffer.from(data, "base64"));
}

try {
  await mkdir(out, { recursive: true });
  await send("Page.bringToFront");
  await send("Runtime.enable");
  await send("Network.enable");
  await send("Network.setBypassServiceWorker", { bypass: true });
  await send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, mobile: false, deviceScaleFactor: 1 });
  await send("Page.navigate", { url: base });
  await until(illustrated);
  await until(`Boolean(${pet}?.hasAttribute('data-follow'))`);
  await wait(400);
  await capture("after-home");
  const initial = await position();
  // QA marker shows the pointer location in recorded frames, since CDP captures omit the native pointer.
  await evaluate(`(() => {
    const dot = document.createElement('i');
    dot.id = 'recording-pointer';
    dot.style = 'position:fixed;width:12px;height:12px;border:1px solid white;border-radius:50%;pointer-events:none;z-index:20;display:none';
    document.body.append(dot);
    addEventListener('pointermove', event => {
      dot.style.display = 'block'; dot.style.left = (event.clientX - 6) + 'px'; dot.style.top = (event.clientY - 6) + 'px';
    });
  })()`);
  const px = initial.x > 120 ? initial.x - 80 : initial.x + 120;
  const py = Math.max(175, initial.y + 30);
  await mouse(px, py);
  for (let n = 0; n < 12; n++) {
    await mouse(Math.max(45, px - n * 6), py - n * 3);
    await sample();
  }
  await mouse(90, 745);
  for (let n = 0; n < 13; n++) await sample(n === 3 ? "after-follow" : undefined);
  await mouse(270, 620);
  for (let n = 0; n < 8; n++) await sample();
  await mouse(680, 650);
  await wait(600);
  const overlaps = await evaluate(`(() => {
    const p = ${pet}.getBoundingClientRect();
    return [...document.querySelectorAll('.home-actions,.home-destinations,.topbar,.mini-world')].some(el => {
      const r = el.getBoundingClientRect();
      return p.left < r.right && p.right > r.left && p.top < r.bottom && p.bottom > r.top;
    });
  })()`);
  assert.equal(overlaps, false, "Mochi overlaps protected home controls");
  assert.ok(Math.hypot(initial.x - (await position()).x, initial.y - (await position()).y) > 20, "Mochi did not travel");
  await until(state("GROOM"), 19000);
  for (let n = 0; n < 7; n++) await sample(n === 1 ? "after-groom" : undefined);
  await until(state("SLEEP"), 17000);
  for (let n = 0; n < 8; n++) await sample(n === 1 ? "after-sleep" : undefined);
  await mouse(150, 510);
  await until(state("WAKE"));
  for (let n = 0; n < 8; n++) await sample();
  await evaluate("document.querySelector('#recording-pointer')?.remove(); document.querySelector('#settingsBtn').click()");
  await until("document.querySelector('#settingsDialog').open");
  assert.equal(await evaluate(`getComputedStyle(${pet}).visibility`), "hidden");
  await evaluate(`document.querySelector('#companionSize').value = 'large'; document.querySelector('#companionSize').dispatchEvent(new Event('change'));
    document.querySelector('#closeSettings').click();`);
  await send("Page.reload");
  await until(illustrated);
  assert.equal(await evaluate("document.querySelector('#companionSize').value"), "large");
  await evaluate("document.querySelector('#chooseBtn').click()");
  await until("!document.querySelector('#mapScreen').hidden");
  await mouse(40, 580);
  await evaluate("document.documentElement.dispatchEvent(new PointerEvent('pointerleave'))");
  await evaluate("document.querySelector('.brand').click()");
  await until("!document.querySelector('#homeScreen').hidden");
  await send("Emulation.setEmulatedMedia", { media: "screen", features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
  await send("Page.reload");
  await until(illustrated);
  assert.equal(await evaluate("matchMedia('(prefers-reduced-motion: reduce)').matches"), true);
  await until(`!${pet}.hasAttribute('data-follow')`);
  await send("Emulation.setEmulatedMedia", { media: "screen", features: [] });
  await send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, mobile: true, deviceScaleFactor: 1 });
  await send("Emulation.setTouchEmulationEnabled", { enabled: true });
  await send("Page.reload");
  await until(illustrated);
  await until(`!${pet}.hasAttribute('data-follow')`);
  await capture("after-mobile");
  await evaluate("document.querySelector('#continueBtn').click()");
  await until("!document.querySelector('#gameScreen').hidden");
  await capture("after-game-mobile");
  assert.equal(await evaluate(`${pet}.parentElement.id`), "gameMagic");
  assert.equal(await evaluate(`getComputedStyle(${pet}).pointerEvents`), "none");
  assert.ok(poses.has("WALK") || poses.has("TURN"));
  assert.ok(poses.has("RUN"));
  assert.equal(errors.length, 0, errors.join("\n"));
  await video();
  console.log("Mochi browser QA passed. Recorded poses:", [...poses].join(", "));
} catch (error) {
  if (frames.length) await video().catch(recordingError => console.error(recordingError));
  throw error;
} finally {
  socket.close();
  await fetch(endpoint + "/json/close/" + target.id);
}
