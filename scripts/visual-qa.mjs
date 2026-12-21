import { mkdir, writeFile } from "node:fs/promises";

const [label, base = "http://127.0.0.1:8080/"] = process.argv.slice(2);
const endpoint = process.env.WRAP_QA_EDGE || "http://127.0.0.1:9233";
if (process.env.WRAP_QA_EXPEDITIONS && !process.env.WRAP_QA_EDGE) throw new Error("Expedition QA needs a disposable browser profile");
if (process.env.WRAP_QA_RESTORATION && !process.env.WRAP_QA_EDGE) {
  throw new Error("Restoration QA needs a dedicated disposable browser profile with its own debugging endpoint");
}
const output = process.env.WRAP_QA_OUTPUT || "release/phase-13";
const layoutCheck = output !== "release/phase-13";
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
const sizes = process.env.WRAP_QA_SKIP_LAYOUTS ? [] : process.env.WRAP_QA_DESKTOP_SMOKE ? [[1440,900]] : process.env.WRAP_QA_MATRIX ?
  [[1920,1080],[1440,900],[1366,768],[1280,720],[768,1024],[390,844],[320,568]] :
  process.env.WRAP_QA_ZOOM ? [[1152,720],[960,600],[720,450]] :
  label === "before" || screenFilter && !process.env.WRAP_QA_FULL_SIZES ? [...captureSizes, ...(layoutCheck ? [[1366,650],[1280,600]] : [])] :
    [...captureSizes,[1920,1080],[1366,768],[1280,720],[1024,768],[768,1024],[360,800],[1366,650],[1280,600]];
async function key(value, code) {
  const event = { key: value === "Space" ? " " : value, code: value, windowsVirtualKeyCode: code };
  await send("Input.dispatchKeyEvent", { type: "keyDown", ...event, ...(value === "Enter" ? { text: "\r" } : {}) });
  await send("Input.dispatchKeyEvent", { type: "keyUp", ...event });
}
try {
  await send("Page.bringToFront");
  await send("Runtime.enable");
  socket.addEventListener("message", ({ data }) => {
    const message = JSON.parse(data);
    if (message.method === "Runtime.exceptionThrown") console.error(message.params.exceptionDetails.exception?.description);
  });
  await send("Network.enable");
  const offlineCheck = Boolean(process.env.WRAP_QA_OFFLINE);
  await send("Network.setBypassServiceWorker", { bypass: !offlineCheck });
  const restorationCheck = Boolean(process.env.WRAP_QA_RESTORATION);
  if (restorationCheck) {
    await send("Page.navigate", { url: base });
    const origin = JSON.stringify(new URL(base).origin);
    for (let attempt = 0; attempt < 50 && !await run(`location.origin === ${origin}`).catch(() => false); attempt++) await wait(100);
    await run(`(() => {
      if (location.origin !== ${origin}) throw new Error("Test origin did not load");
      localStorage.setItem('wrapworld.v2', JSON.stringify({
        saveVersion: 1, tutorialSeen: true, stars: { 'flat-land': 3, 'torus-signal': 3, 'predictive-seam': 3 },
        achievements: { first_world: true }
      }));
    })()`);
  }
  for (const [width, height] of sizes) {
    const mobile = width < 600;
    await send("Emulation.setDeviceMetricsOverride", { width, height, mobile, deviceScaleFactor: 1 });
    await send("Emulation.setTouchEmulationEnabled", { enabled: mobile });
    const screens = [["home",null,"#homeScreen:not([hidden])"],["map","#chooseBtn","#mapScreen:not([hidden])"],
      ["game","#chooseBtn","#gameScreen:not([hidden])"],
      ...(layoutCheck && label === "after" ? [["predict","#chooseBtn","#gameScreen:not([hidden])"]] : []),
      ["topology","#topologyExplorerLaunch","#topologyExplorer[open] canvas"],
      ["mochi","#observatoryLaunch","#observatoryScreen:not([hidden])"],["creator","#creatorLaunch","#creatorScreen:not([hidden])"],
      ["challenges","#challengeLaunch","#challengeScreen:not([hidden])"],["settings","#settingsBtn","#settingsDialog[open]"],
      ["lab","#advancedLaunch","#advancedLab[open]"],["victory","#chooseBtn","#ov[open]"]];
    for (const [screen, selector, visible] of (width === 1440 || width === 390 ? screens : screens.slice(0, layoutCheck && label === "after" ? 4 : 3))) {
      if (screenFilter && !screenFilter.split(",").includes(screen)) continue;
      await send("Page.navigate", { url: `${base}?capture=${screen}-${width}` });
      const bootstrapped = `location.search === '?capture=${screen}-${width}' && Boolean(document.querySelector('#continueBtn')?.onclick)`;
      for (let attempt = 0; attempt < 100 && !await run(bootstrapped).catch(() => false); attempt++) await wait(125);
      if (!await run(bootstrapped)) throw new Error(`Preview did not bootstrap at ${screen} ${width}×${height}`);
      if (selector === "#settingsBtn") await run("(document.querySelector('#homeSettings') || document.querySelector('#settingsBtn')).click()");
      else if (selector) await run(`document.querySelector('${selector}').click()`);
      if (screen === "game" || screen === "victory") await run(flatland);
      if (screen === "predict") {
        await run(flatland.replace("flat-land", "predictive-seam"));
        await run("document.querySelector('#skipBossScene').click()");
      }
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
      if (screen === "home" && (process.env.WRAP_QA_TIMING || process.env.WRAP_QA_GATEWAY_SMOKE)) {
        await wait(450);
      }
      if (process.env.WRAP_QA_PHASE12_AUDIO && screen === "home" && width === 1440) {
        await run("document.querySelector('#homeSettings').focus()");
        await key("Enter", 13);
        await wait(140);
        if (!await run("document.querySelector('#settingsDialog').open")) await run("document.querySelector('#homeSettings').click()");
        if (!await run("document.querySelector('#settingsDialog').open")) throw new Error("Settings did not open");
        await run(`(() => {
          const ambient = document.querySelector('#playAmbience'), music = document.querySelector('#playMusic');
          if (ambient.checked) ambient.click();
          if (music.checked) music.click();
          const slider = document.querySelector('#vol-music');
          slider.value = '32';
          slider.dispatchEvent(new Event('input'));
          slider.dispatchEvent(new Event('change'));
          music.click();
        })()`);
        if (!await run(`(() => { const a = JSON.parse(localStorage.getItem('wrapworld.v2')).audio;
          return a.playMusic && a.music === 32 && !a.ambience; })()`)) throw new Error("Music settings interfered with ambience");
        await run("document.querySelector('#playMusic').click()");
        await key("Escape", 27);
        if (await run("document.querySelector('#settingsDialog').open")) throw new Error("Escape did not close Settings");
        console.log("Settings verified separate music and ambience preferences");
      }
      if (process.env.WRAP_QA_SPATIAL && screen === "map") {
        const toggle = "Boolean(document.querySelector('#atlas3dToggle:not([hidden])'))";
        for (let i = 0; i < 100 && !await run(toggle); i++) await wait(125);
        if (!await run(toggle)) throw new Error("3D atlas renderer unavailable");
        await run("document.querySelector('#atlas3dToggle').click()");
        await wait(400);
        if (!await run("Boolean(document.querySelector('#atlas3dView .physical-world')?.getContext('webgl2'))")) throw new Error("3D atlas not rendered");
      }
      if (process.env.WRAP_QA_SPATIAL && screen === "mochi") {
        const room = "Boolean(document.querySelector('.obs-room .physical-world')?.getContext('webgl2'))";
        for (let i = 0; i < 100 && !await run(room); i++) await wait(125);
        if (!await run(room)) throw new Error("3D observatory not rendered");
        await run("document.querySelector('.obs-room-controls [data-room=sleep]').click()");
        if (!await run("document.querySelector('[data-obs-action]').textContent.includes('cushion')")) throw new Error("3D observatory lost its interaction controls");
      }
      if (process.env.WRAP_QA_PORTAL && width === 1440 && screen === "lab") {
        const result = await run(`(() => {
          document.querySelector('#advancedControls [aria-label="Move right"]').click();
          return {
            status: document.querySelector('#advancedStatus').textContent,
            trail: document.querySelectorAll('#advancedBoards [data-motion="portal"]').length,
          };
        })()`);
        if (!result.status.includes("Portal chain") || result.trail < 1) throw new Error("Portal relay did not animate a committed hop");
        const { data } = await send("Page.captureScreenshot", { format: "jpeg", quality: 90 });
        await writeFile(`${output}/portal-relay.jpg`, Buffer.from(data, "base64"));
        console.log("Portal Relay committed a real portal move");
      }
      if (process.env.WRAP_QA_PHYSICAL && screen === "home") {
        for (let attempt = 0; attempt < 40 && !await run("Boolean(document.querySelector('#physicalMenu .physical-world'))"); attempt++) await wait(100);
        if (!await run("Boolean(document.querySelector('#physicalMenu .physical-world')?.getContext('webgl2'))")) throw new Error("3D menu did not initialize");
      }
      if (screen === "game") {
        const boardPainted = `(() => {
          if (document.querySelector('.stage .physical-world')?.getContext('webgl2')) return true;
          const canvas = document.querySelector('#c');
          return canvas.getContext('2d').getImageData(canvas.width >> 1, canvas.height >> 1, 1, 1).data[3] > 0;
        })()`;
        for (let attempt = 0; attempt < 20 && !await run(boardPainted); attempt++) await wait(100);
        if (!await run(boardPainted)) throw new Error(`Board did not paint at ${width}×${height}`);
      }
      const metrics = await run("({ overflow: document.documentElement.scrollWidth - innerWidth, title: document.title })");
      if (metrics.overflow > 0) console.log(width, height, screen, metrics);
      if (layoutCheck && ["home","map","game","predict"].includes(screen)) {
        const defects = await run(`(() => {
          const failures = [];
          const rect = q => document.querySelector(q).getBoundingClientRect();
          const within = r => r.left >= -1 && r.right <= innerWidth + 1;
          if (document.documentElement.scrollWidth > innerWidth + 1) failures.push('document overflow');
          for (const el of document.querySelectorAll('.topbar .brand,.topbar button,.top-progress')) {
            if (!within(el.getBoundingClientRect())) failures.push('header clipping: ' + el.textContent.trim());
          }
          if ('${screen}' === 'home' && rect('#continueBtn').bottom > innerHeight) failures.push('Play below fold');
          if ('${screen}' === 'home') {
            const nav = [...document.querySelectorAll('.home-destinations button')];
            if (!nav.every(button => within(button.getBoundingClientRect()))) failures.push('home destination clipping');
            const heights = nav.map(button => Math.round(button.getBoundingClientRect().height));
            if (Math.max(...heights) - Math.min(...heights) > 1) failures.push('unequal home button heights');
          }
          if (['game','predict'].includes('${screen}')) {
            if (!within(rect('#c'))) failures.push('board clipping');
            if (innerWidth >= 1024 && Math.max(rect('#c').bottom, rect('.action-row').bottom,
                rect('#predictBtn').bottom) > innerHeight + 1) failures.push('board or actions below fold');
            const heights = [...document.querySelectorAll('.action-row > button, .camera-menu > summary')]
              .map(b => Math.round(b.getBoundingClientRect().height));
            if (Math.max(...heights) - Math.min(...heights) > 1) failures.push('unequal utility button heights');
          }
          return failures;
        })()`);
        if (defects.length) {
          console.log(label, width, height, screen, defects.join(', '));
          if (label === "after") process.exitCode = 1;
        }
      }
      if (width === 1440 || width === 390 || width === 320 || layoutCheck && (height === 650 || height === 600)) {
        const { data } = await send("Page.captureScreenshot", { format: "jpeg", quality: 84 });
        await writeFile(`${output}/${label}-${screen}-${width}${layoutCheck ? "x" + height : ""}.jpg`, Buffer.from(data, "base64"));
      }
      if (screen === "game" && (width === 1440 || width === 390) && process.env.WRAP_QA_CAMERA_DOCK) {
        await run("document.querySelector('.camera-menu summary').focus()");
        if (!await run("document.activeElement.matches('.camera-menu summary')")) throw new Error("Camera menu could not receive focus");
        await key("Enter", 13);
        await wait(100);
        const cameraOpen = await run("document.querySelector('.camera-menu').open");
        if (!cameraOpen) throw new Error("Camera menu did not open from the keyboard");
        const overlapsBoard = await run(`(() => {
          const options = document.querySelector('.camera-options').getBoundingClientRect();
          const board = document.querySelector('.stage').getBoundingClientRect();
          return !options.height || options.top < board.bottom;
        })()`);
        if (overlapsBoard) throw new Error("Camera controls overlap the playable board");
        const { data } = await send("Page.captureScreenshot", { format: "jpeg", quality: 90 });
        await writeFile(`${output}/camera-dock-${width}.jpg`, Buffer.from(data, "base64"));
        await key("Enter", 13);
        await wait(100);
        if (await run("document.querySelector('.camera-menu').open")) throw new Error("Camera menu did not close from the keyboard");
        if (await run("Boolean(document.querySelector('#actionTools'))")) {
          await run("document.querySelector('#actionTools').focus()");
          await key("Enter", 13);
          await wait(100);
          if (!await run("document.querySelector('#fieldTools').open && document.activeElement.matches('#fieldTools > summary')")) {
            throw new Error("Tools did not open and focus the field notes from the keyboard");
          }
          await key("Enter", 13);
          await wait(100);
          if (await run("document.querySelector('#fieldTools').open")) throw new Error("Field notes did not close from the keyboard");
          await run("window.scrollTo(0, 0)");
        }
      }
      if (screen === "home" && width === 1440 && process.env.WRAP_QA_GATEWAY_SMOKE) {
        await run("document.querySelector('#homeTools').open = true; document.querySelector('#homeLightGateway').focus()");
        await run("document.querySelector('#homeLightGateway').click()");
        await wait(280);
        if (await run("document.documentElement.scrollWidth > innerWidth + 1")) throw new Error("Open title field guide overflows horizontally");
        const { data } = await send("Page.captureScreenshot", { format: "jpeg", quality: 89 });
        await writeFile(`${output}/title-gateway.jpg`, Buffer.from(data, "base64"));
      }
      if (process.env.WRAP_QA_TIMING && width === 1440 && ["home", "game"].includes(screen)) {
        const timing = await run(`new Promise(resolve => {
          const samples = [];
          let last;
          function frame(now) {
            if (last !== undefined) samples.push(now - last);
            last = now;
            if (samples.length < 120) return requestAnimationFrame(frame);
            samples.sort((a, b) => a - b);
            const navigation = performance.getEntriesByType("navigation")[0];
            resolve({ screen: "${screen}", medianFrameMs: samples[60], p95FrameMs: samples[113],
              domReadyMs: navigation.domContentLoadedEventEnd, heapBytes: performance.memory?.usedJSHeapSize });
          }
          requestAnimationFrame(frame);
        })`);
        console.log("timing", timing);
      }
      if (process.env.WRAP_QA_VISUAL_SETTINGS && width === 1440 && screen === "home") {
        await send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
        const preferences = await run(`(() => {
          const menu = document.querySelector('#visualQuality');
          const original = menu.value;
          menu.value = "low";
          menu.dispatchEvent(new Event("change"));
          const quality = document.body.dataset.visualQuality;
          const stored = localStorage.getItem("wrap-world:visual-quality");
          const motion = getComputedStyle(document.querySelector('.island-explorer')).animationName;
          menu.value = original;
          menu.dispatchEvent(new Event("change"));
          return { quality, stored, motion };
        })()`);
        await send("Emulation.setEmulatedMedia", { features: [] });
        if (preferences.quality !== "low" || preferences.stored !== "low" || preferences.motion !== "none") {
          throw new Error("Visual quality or reduced-motion check failed");
        }
        console.log("Quality preference and system reduced motion passed");
      }
      if (label === "after" && screen === "game" && width === 1440) {
        await run("document.querySelector('.learning-dock').open = true; document.querySelector('#viewTopology').click()");
        for (let attempt = 0; attempt < 40 && !await run("Boolean(document.querySelector('#liveTopologyDialog[open] canvas'))"); attempt++) await wait(100);
        if (!await run("Boolean(document.querySelector('#liveTopologyDialog[open] canvas')?.clientHeight)")) throw new Error("Live topology did not open");
        await key("Escape", 27);
        if (await run("document.querySelector('#liveTopologyDialog').open")) throw new Error("Escape did not close live topology");
        if (process.env.WRAP_QA_PHYSICAL) {
          await run("document.querySelector('#physicalToggle[aria-pressed=false]')?.click()");
          await wait(350);
          if (!await run("Boolean(document.querySelector('.stage .physical-world')?.getContext('webgl2'))")) throw new Error("Physical board did not initialize");
          const physicalShot = await send("Page.captureScreenshot", { format: "jpeg", quality: 90 });
          await writeFile(`${output}/physical-board.jpg`, Buffer.from(physicalShot.data, "base64"));
          if (process.env.WRAP_QA_TIMING) {
            const frames = await run(`new Promise(resolve => {
              const intervals = [];
              let last;
              function frame(now) {
                if (last !== undefined) intervals.push(now - last);
                last = now;
                if (intervals.length < 120) return requestAnimationFrame(frame);
                intervals.sort((a, b) => a - b);
                resolve({ medianMs: intervals[60], p95Ms: intervals[113], heapBytes: performance.memory?.usedJSHeapSize });
              }
              requestAnimationFrame(frame);
            })`);
            console.log("physical board timing", frames);
          }
          for (const [control, name] of [["physicalRotate", "rotated"], ["physicalTop", "top-down"]]) {
            await run(`document.getElementById('${control}').click()`);
            await wait(180);
            const shot = await send("Page.captureScreenshot", { format: "jpeg", quality: 90 });
            await writeFile(`${output}/physical-${name}.jpg`, Buffer.from(shot.data, "base64"));
          }
          await run("document.querySelector('#physicalReset').click()");
        }
        if (restorationCheck) {
          await run("document.querySelector('#levelsBtn').click(); " + flatland.replace("flat-land", "cylinder-shortcut"));
          await wait(400);
          await run("document.querySelector('[data-d=\"1,0\"]').click()");
          for (let attempt = 0; attempt < 35 && !await run("Boolean(document.querySelector('#ov[open] #chapterRestoration:not([hidden])'))"); attempt++) await wait(100);
          const reward = await run(`(() => {
            const save = JSON.parse(localStorage.getItem('wrapworld.v2'));
            return { xp: save.xp, levelXp: save.levelXp['cylinder-shortcut'], earned: save.achievements.chapter_1 };
          })()`);
          if (!reward.earned || reward.xp - reward.levelXp !== 150) {
            const board = await run("document.querySelector('#levelTitle').textContent + ', moves ' + document.querySelector('#st').textContent");
            throw new Error(`Chapter restoration reward is incorrect: ${JSON.stringify(reward)} at ${board}`);
          }
          if (!await run("Boolean(document.querySelector('#ov[open] #chapterRestoration:not([hidden])'))")) throw new Error("Restoration panel did not open");
          const shot = await send("Page.captureScreenshot", { format: "jpeg", quality: 88 });
          await writeFile(`${output}/chapter-restoration.jpg`, Buffer.from(shot.data, "base64"));
          await run("document.querySelector('#chapterRestoration button').click(); document.querySelector('#again').click()");
          await wait(400);
          await run("document.querySelector('[data-d=\"1,0\"]').click()");
          await wait(1300);
          if (!await run(`document.querySelector('#ov').open && document.querySelector('#chapterRestoration').hidden &&
            JSON.parse(localStorage.getItem('wrapworld.v2')).xp === ${reward.xp}`)) throw new Error("Replay repeated the chapter reward");
          console.log("Earned chapter restoration and replay reward integrity passed");
        }
        if (process.env.WRAP_QA_RECORD) {
          await run("document.querySelector('#levelsBtn').click(); " + flatland.replace("flat-land", "cylinder-shortcut"));
          await wait(420);
          if (process.env.WRAP_QA_PHYSICAL) {
            const shown = "Boolean(document.querySelector('.stage .physical-world')?.getContext('webgl2'))";
            for (let i = 0; i < 45 && !await run(shown); i++) await wait(100);
            if (!await run(shown)) throw new Error("Physical Cylinder Shortcut did not mount before recording");
          }
          await run(`(() => {
            document.querySelector('#tutorialSkip').click();
            const active = document.querySelector('.stage .physical-world') || document.querySelector('#c');
            const videoStream = active.captureStream(30);
            const recorder = new MediaRecorder(videoStream, { mimeType: "video/webm" });
            const chunks = [];
            recorder.ondataavailable = event => chunks.push(event.data);
            window.seamRecording = new Promise(resolve => {
              recorder.onstop = () => {
                videoStream.getTracks().forEach(track => track.stop());
                const reader = new FileReader();
                reader.onload = () => resolve(reader.result.split(",")[1]);
                reader.readAsDataURL(new Blob(chunks, { type: "video/webm" }));
              };
            });
            recorder.start();
            setTimeout(() => recorder.stop(), 1850);
          })()`);
          await wait(200);
          await key("ArrowRight", 39);
          const video = await run("window.seamRecording");
          if (await run("document.querySelector('#st').textContent") !== "1") throw new Error("Seam video did not record a committed move");
          const footage = Buffer.from(video, "base64");
          if (footage.length < 1024) throw new Error("Seam recorder did not return video frames");
          await writeFile(`${output}/seam-crossing.webm`, footage);
        }
      }
      if (label === "after" && screen === "game" && width === 390) {
        if (process.env.WRAP_QA_PHYSICAL) {
          const boardReady = "Boolean(document.querySelector('.stage .physical-world'))";
          for (let i = 0; i < 45 && !await run(boardReady); i++) await wait(100);
          await run("document.querySelector('#physicalToggle[aria-pressed=false]')?.click()");
          await wait(250);
          if (!await run(boardReady)) throw new Error("Mobile 3D board did not initialize");
          const shot = await send("Page.captureScreenshot", { format: "jpeg", quality: 90 });
          await writeFile(`${output}/physical-mobile.jpg`, Buffer.from(shot.data, "base64"));
        }
        await run("document.querySelector('[data-d=\"0,1\"]').scrollIntoView({block:'center'})");
        await wait(150);
        const point = await run(`(() => {
          const button = document.querySelector('[data-d="0,1"]');
          const { x, y, width, height } = button.getBoundingClientRect();
          return { x: x + width / 2, y: y + height / 2 };
        })()`);
        await send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [point] });
        await send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
        for (let i = 0; i < 14 && await run("document.querySelector('#st').textContent") !== "1"; i++) await wait(100);
        if (await run("document.querySelector('#st').textContent") !== "1") throw new Error("Touch direction pad did not move");
      }
      if (process.env.WRAP_QA_PHYSICAL && screen === "predict" && width === 1440) {
        await run("document.querySelector('#physicalToggle[aria-pressed=false]')?.click(); document.querySelector('#physicalTop').click(); document.querySelector('#predictBtn').click()");
        await wait(250);
        const point = await run(`(() => {
          const r = document.querySelector('.stage .physical-world').getBoundingClientRect();
          const pixelsPerTile = r.height / Math.max(8 * r.height / r.width, 6);
          return { x: r.left + r.width / 2 + 3 * pixelsPerTile, y: r.top + r.height / 2 };
        })()`);
        await send("Input.dispatchMouseEvent", { type: "mousePressed", button: "left", clickCount: 1, ...point });
        await send("Input.dispatchMouseEvent", { type: "mouseReleased", button: "left", clickCount: 1, ...point });
        if (!await run("document.querySelector('#toast').textContent.includes('column 7, row 3')")) throw new Error("Raycast did not select the expected landing tile");
        console.log("Top-down raycast selected column 7, row 3");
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
        if (process.env.WRAP_QA_CHAPTERS) {
          for (let chapter = 1; chapter <= count; chapter++) {
            const visible = await run(`(() => {
              const menu = document.querySelector('#chapters');
              menu.value = '${chapter}';
              menu.dispatchEvent(new Event('change'));
              const region = document.querySelector('[data-chapter="${chapter}"]:not([hidden])');
              return Boolean(region?.style.getPropertyValue('--chapter-cloud'));
            })()`);
            if (!visible) throw new Error(`Chapter ${chapter} atmosphere is missing`);
            await wait(100);
            const shot = await send("Page.captureScreenshot", { format: "jpeg", quality: 84 });
            await writeFile(`${output}/after-chapter-${chapter}.jpg`, Buffer.from(shot.data, "base64"));
          }
        }
        if (!await run("document.querySelector('#atlasMode').click(); Boolean(document.querySelector('.atlas-list'))")) throw new Error("Atlas list did not open");
      }
    }
  }
  if (process.env.WRAP_QA_PHYSICAL && (!screenFilter || process.env.WRAP_QA_CONTEXT_LOSS) && !offlineCheck) {
    await send("Page.navigate", { url: base + "?context-loss-check" });
    const active = "Boolean(document.querySelector('#physicalMenu .physical-world'))";
    for (let attempt = 0; attempt < 160 && !await run(active).catch(() => false); attempt++) await wait(125);
    if (!await run(`(() => {
      const extension = document.querySelector('#physicalMenu .physical-world')?.getContext('webgl2')?.getExtension('WEBGL_lose_context');
      if (!extension) return false;
      extension.loseContext();
      return true;
    })()`)) throw new Error("Could not simulate WebGL loss");
    for (let attempt = 0; attempt < 30 && await run(active); attempt++) await wait(100);
    if (await run(active) || !await run("getComputedStyle(document.querySelector('.mini-world-art')).visibility === 'visible'")) {
      throw new Error("2D menu fallback did not recover after WebGL loss");
    }
    console.log("WebGL context loss recovered the 2D menu");
  }
  if (process.env.WRAP_QA_MOCHI3D || process.env.WRAP_QA_FOLLOW) {
    await send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, mobile: false, deviceScaleFactor: 1 });
    await send("Emulation.setTouchEmulationEnabled", { enabled: false });
    const labReady = "document.querySelector('#mochi3dStats')?.textContent.includes('triangles')";
    const useLab = async () => {
      await send("Page.navigate", { url: base + "?mochi3d=1" });
      for (let attempt = 0; attempt < 80 && !await run(labReady).catch(() => false); attempt++) await wait(100);
      if (!await run(labReady)) throw new Error("Mochi lab did not initialize");
    };
    const setClip = name => run(`(() => {
      const select = document.querySelector('#mochi3dClip');
      select.value = ${JSON.stringify(name)};
      select.dispatchEvent(new Event('change'));
    })()`);
    const shot = async file => {
      const { data } = await send("Page.captureScreenshot", { format: "jpeg", quality: 89 });
      await writeFile(`${output}/${file}.jpg`, Buffer.from(data, "base64"));
    };
    const startRecording = () => run(`(() => {
      const stream = document.querySelector('#physicalMenu .physical-world').captureStream(30);
      const recorder = new MediaRecorder(stream, {mimeType:'video/webm'});
      const chunks = [];
      recorder.ondataavailable = event => chunks.push(event.data);
      window.mochiVideo = new Promise(resolve => recorder.onstop = () => {
        stream.getTracks().forEach(track => track.stop());
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result.split(',')[1]);
        reader.readAsDataURL(new Blob(chunks, {type:'video/webm'}));
      });
      window.stopMochiVideo = () => recorder.stop();
      recorder.start();
    })()`);
    const stopRecording = async file => {
      const data = await run("stopMochiVideo(); mochiVideo");
      const footage = Buffer.from(data ?? "", "base64");
      if (footage.length < 1024) throw new Error("Mochi recorder did not return video frames");
      await writeFile(`${output}/${file}.webm`, footage);
    };
    if (process.env.WRAP_QA_MOCHI3D) {
    await useLab();
    console.log(await run("document.querySelector('#mochi3dStats').textContent"));
    for (const angle of ["front", "side", "rear", "elevated"]) {
      await run(`document.querySelector('[data-mochi-view="${angle}"]').click()`);
      await wait(250);
      await shot("mochi-" + angle);
    }
    await startRecording();
    await run("document.querySelector('#mochiTurntable').click()");
    await wait(8250);
    await stopRecording("mochi-turntable");
    await run("document.querySelector('[data-mochi-view=side]').click()");
    await startRecording();
    for (const clip of ["Walk", "Trot", "Run", "Turn around", "Sit", "Groom", "Sleep", "Celebrate"]) {
      await setClip(clip);
      await wait(1200);
      if (!await run(`document.querySelector('#mochi3dStats').textContent.includes(${JSON.stringify("· " + clip + " ·")})`)) {
        throw new Error("Mixer did not switch to " + clip);
      }
      await shot("mochi-" + clip.toLowerCase().replaceAll(" ", "-"));
    }
    await stopRecording("mochi-animation-clips");
    }
    await send("Page.navigate", { url: base + "?mochi-follow-capture" });
    const menuCanvas = "location.search === '?mochi-follow-capture' && Boolean(document.querySelector('#physicalMenu .physical-world')?.dataset.mochiTargets)";
    for (let attempt = 0; attempt < 160 && !await run(menuCanvas).catch(() => false); attempt++) await wait(125);
    if (!await run(menuCanvas)) throw new Error("Menu canvas did not initialize");
    const sampleMochi = () => run(`(() => {
      const { mochiX, mochiSpeed, mochiYaw, mochiClip, mochiBehavior } = document.querySelector('#physicalMenu .physical-world').dataset;
      return { x: Number(mochiX), speed: Number(mochiSpeed), yaw: Number(mochiYaw), clip: mochiClip, behavior: mochiBehavior };
    })()`);
    await startRecording();
    const stopped = [];
    for (const index of [1, 0]) {
      const points = await run("JSON.parse(document.querySelector('#physicalMenu .physical-world').dataset.mochiTargets)");
      const point = points[index];
      const hit = await run(`document.elementFromPoint(${point.x}, ${point.y})?.matches('#physicalMenu canvas')`);
      if (!hit) throw new Error("Projected pointer target is outside the interactive scene");
      const samples = [];
      for (let attempt = 0; attempt < 44; attempt++) {
        await send("Input.dispatchMouseEvent", { type: "mouseMoved", x: point.x + (attempt % 2) * .2, y: point.y });
        await wait(250);
        const pose = await sampleMochi();
        samples.push(pose);
        if (pose.x < .94 || pose.x > 5.06) throw new Error("Mochi left its walkable path");
        const arrived = index ? pose.x > 4.3 && pose.yaw < .35 : pose.x < 2.2 && pose.yaw > 2.8;
        if (arrived && pose.speed === 0 && pose.behavior === "follow") break;
      }
      const pose = samples.at(-1);
      if (!(index ? pose.x > 4.3 && pose.yaw < .35 : pose.x < 2.2 && pose.yaw > 2.8) ||
          pose.speed !== 0 || pose.behavior !== "follow" || !samples.some(item => Math.abs(item.speed) > .25)) {
        throw new Error("Mochi did not walk, turn and settle at projected target: " + JSON.stringify(samples.slice(-4)));
      }
      stopped.push(pose);
    }
    await send("Input.dispatchMouseEvent", { type: "mouseMoved", x: 3, y: 3 });
    let idle;
    for (let attempt = 0; attempt < 36; attempt++) {
      await wait(550);
      idle = await sampleMochi();
      if (["Sit", "Sleep"].includes(idle.clip) && Math.abs(idle.speed) < .035) break;
    }
    if (!["Sit", "Sleep"].includes(idle.clip)) throw new Error("Mochi did not enter an inactive rest pose");
    await stopRecording("mochi-island-follow");
    console.log("Mochi followed, turned and stopped at both world targets, then rested:", stopped, idle);
    if (process.env.WRAP_QA_GATEWAY) {
      await run("document.querySelector('#homeTools').open = true; document.querySelector('#homeLightGateway').focus()");
      if (!await run("document.activeElement.id === 'homeLightGateway'")) throw new Error("Gateway action is not keyboard focusable");
      await startRecording();
      await key("Enter", 13);
      await wait(350);
      await shot("title-gateway");
      await wait(1650);
      await stopRecording("title-interaction");
    }
  }
  if (process.env.WRAP_QA_EXPEDITIONS) {
    const { CAMPAIGN_LEVELS } = await import("../src/campaign.js");
    const { EXPANSION_LEVELS } = await import("../src/expansion.js");
    const { prepareDemo, solveDemo } = await import("../src/advanced.js");
    await send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, mobile: false, deviceScaleFactor: 1 });
    await send("Emulation.setTouchEmulationEnabled", { enabled: false });
    const ready = "Boolean(document.querySelector('#continueBtn')?.onclick)";
    await send("Page.navigate", { url: base + "?seed-expeditions" });
    const seededPage = `location.search === '?seed-expeditions' && ${ready}`;
    for (let i = 0; i < 160 && !await run(seededPage).catch(() => false); i++) await wait(125);
    if (!await run(seededPage)) throw new Error("Test page did not load");
    const save = { saveVersion: 1, tutorialSeen: true, stars: Object.fromEntries(CAMPAIGN_LEVELS.map(spec => [spec.id, 3])) };
    await run(`localStorage.setItem('wrapworld.v2', ${JSON.stringify(JSON.stringify(save))})`);
    if (process.env.WRAP_QA_ENVIRONMENTS) {
      for (let chapter = 1; chapter <= 6; chapter++) {
        const spec = CAMPAIGN_LEVELS.find(level => level.chapter === chapter);
        await send("Page.navigate", { url: base + "?chapter-capture=" + chapter });
        const chapterReady = `location.search === '?chapter-capture=${chapter}' && ${ready}`;
        for (let i = 0; i < 80 && !await run(chapterReady).catch(() => false); i++) await wait(100);
        await run("document.querySelector('#chooseBtn').click(); " + flatland.replace("flat-land", spec.id));
        const drawn = "Boolean(document.querySelector('.stage .physical-world')?.getContext('webgl2'))";
        for (let i = 0; i < 80 && !await run(drawn).catch(() => false); i++) await wait(100);
        if (!await run(drawn)) throw new Error("Physical chapter failed: " + chapter);
        const frame = await send("Page.captureScreenshot", { format: "jpeg", quality: 91 });
        await writeFile(`${output}/chapter-${chapter}.jpg`, Buffer.from(frame.data, "base64"));
      }
    }
    for (const chapter of [7, 8, 9, 10]) {
      const spec = EXPANSION_LEVELS.find(level => level.chapter === chapter);
      const demo = prepareDemo(spec), solution = solveDemo(demo, { budget: 100000, timeoutMs: 4500 });
      if (solution.status !== "SOLVABLE") throw new Error("Missing QA route for " + spec.id);
      const query = "?physical-test=" + spec.id;
      const newReady = `location.search === ${JSON.stringify(query)} && ${ready}`;
      await send("Page.navigate", { url: base + query });
      for (let i = 0; i < 80 && !await run(newReady).catch(() => false); i++) await wait(100);
      if (!await run(newReady)) throw new Error("Expedition navigation failed");
      await run("document.querySelector('#chooseBtn').click(); " + flatland.replace("flat-land", spec.id));
      const drawn = "Boolean(document.querySelector('#advancedPhysical .physical-world')?.getContext('webgl2'))";
      for (let i = 0; i < 80 && !await run(drawn).catch(() => false); i++) await wait(100);
      if (!await run(drawn)) throw new Error("WebGL expedition did not initialize: " + spec.id);
      const frame = await send("Page.captureScreenshot", { format: "jpeg", quality: 91 });
      await writeFile(`${output}/${spec.id}.jpg`, Buffer.from(frame.data, "base64"));
      if (process.env.WRAP_QA_ENVIRONMENTS) await writeFile(`${output}/chapter-${chapter}.jpg`, Buffer.from(frame.data, "base64"));
      for (const direction of solution.trace) {
        await run(`document.querySelector('#advancedControls [aria-label="Move ${direction}"]').click()`);
        await wait(160);
      }
      if (!await run("!document.querySelector('#expeditionResult').hidden")) throw new Error("Expedition route did not win: " + spec.id);
      console.log("Browser WebGL expedition solved:", spec.id);
    }
    if (process.env.WRAP_QA_ENVIRONMENTS) {
      const demo = EXPANSION_LEVELS.find(level => level.chapter === 8);
      await send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, mobile: true, deviceScaleFactor: 1 });
      await send("Emulation.setTouchEmulationEnabled", { enabled: true });
      await send("Page.navigate", { url: base + "?mobile-expedition" });
      const loaded = `location.search === '?mobile-expedition' && ${ready}`;
      for (let i = 0; i < 80 && !await run(loaded).catch(() => false); i++) await wait(100);
      await run("document.querySelector('#chooseBtn').click(); " + flatland.replace("flat-land", demo.id));
      const mounted = "Boolean(document.querySelector('#advancedPhysical .physical-world'))";
      for (let i = 0; i < 70 && !await run(mounted).catch(() => false); i++) await wait(100);
      if (!await run(mounted)) throw new Error("Mobile expedition renderer not visible");
      const shot = await send("Page.captureScreenshot", { format: "jpeg", quality: 89 });
      await writeFile(`${output}/mobile-expedition.jpg`, Buffer.from(shot.data, "base64"));
      await run("document.querySelector('#advancedPhysicalToggle').click()");
      if (!await run("!document.querySelector('#advancedBoards').hidden")) throw new Error("Expedition 2D fallback did not reopen");
    }
  }
  if (process.env.WRAP_QA_PACKAGE) {
    await send("Page.navigate", { url: base + "showcase/" });
    const showcaseLoaded = "Boolean(document.querySelector('#load-demo'))";
    for (let i = 0; i < 100 && !await run(showcaseLoaded).catch(() => false); i++) await wait(100);
    if (!await run(showcaseLoaded)) throw new Error("Deployed showcase did not load");
    await run("document.querySelector('#load-demo').click()");
    const embedded = "Boolean(document.querySelector('#game-demo').contentDocument?.querySelector('#continueBtn')?.onclick)";
    for (let i = 0; i < 100 && !await run(embedded).catch(() => false); i++) await wait(100);
    if (!await run(embedded)) throw new Error("Showcase game did not load under the repository path");
    const shared = await run(`(async () => {
      const game = document.querySelector('#game-demo').contentWindow;
      const { newPuzzle } = await import(new URL('src/creator-model.js', game.location.href));
      const { shareCode, shareLink } = await import(new URL('src/creator-share.js', game.location.href));
      localStorage.setItem('wrapworld.v2', JSON.stringify({saveVersion:1, tutorialSeen:true, stars:{'flat-land':3}}));
      return shareLink(shareCode(newPuzzle()), game.location.href);
    })()`);
    if (new URL(shared).pathname !== new URL(base).pathname) throw new Error("Share URL lost its repository subdirectory");
    await send("Page.navigate", { url: shared });
    const creator = "Boolean(document.querySelector('#creatorScreen:not([hidden])'))";
    for (let i = 0; i < 100 && !await run(creator).catch(() => false); i++) await wait(100);
    if (!await run(creator) || !await run("JSON.parse(localStorage.getItem('wrapworld.v2')).stars['flat-land'] === 3")) {
      throw new Error("Shared puzzle navigation or existing save failed");
    }
    console.log("Showcase embed, repository-relative share import, and seeded save preservation passed");
    if (offlineCheck) await send("Page.navigate", { url: base });
  }
  if (offlineCheck) {
    const controlled = "Boolean(navigator.serviceWorker.controller)";
    if (!await run(controlled)) {
      const ready = await run(`Promise.race([navigator.serviceWorker.ready.then(() => true),
        new Promise(resolve => setTimeout(() => resolve(false), 9000))])`);
      if (ready) await send("Page.navigate", { url: base + "?worker-control-check" });
    }
    for (let attempt = 0; attempt < 70 && !await run(controlled).catch(() => false); attempt++) await wait(100);
    if (!await run(controlled)) throw new Error("Service worker did not take control");
    await send("Network.emulateNetworkConditions", { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 });
    await send("Page.navigate", { url: base + "?offline-check" });
    const loaded = "location.search === '?offline-check' && Boolean(document.querySelector('#continueBtn')?.onclick)";
    for (let attempt = 0; attempt < 50 && !await run(loaded).catch(() => false); attempt++) await wait(100);
    if (!await run(loaded)) throw new Error("Offline app did not bootstrap");
    const verified = await run(`Promise.all(['src/vfx.js','src/audio.js','css/art/mochi-poses-v3.png','src/creator-worker.js',
      'src/physical-world.js','src/chapter-world.js','src/spatial-scenes.js','src/mochi-3d.js','src/vendor/three-r180/three.module.min.js','src/vendor/three-r180/three.core.min.js'].map(url => fetch(url).then(response => response.ok)))`);
    if (!verified.every(Boolean)) throw new Error("A production cache asset is missing");
    await run("document.querySelector('#chooseBtn').click(); " + flatland);
    await wait(450);
    await key("ArrowDown", 40);
    if (await run("document.querySelector('#st').textContent") !== "1") throw new Error("Offline gameplay input failed");
    console.log("Offline reload, cached assets, and gameplay input passed");
  }
  if (process.env.WRAP_QA_AUDIBLE) {
    await send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, mobile: false, deviceScaleFactor: 1 });
    await send("Page.navigate", { url: base + "?audible-gameplay" });
    const ready = "location.search === '?audible-gameplay' && Boolean(document.querySelector('#continueBtn')?.onclick)";
    for (let i = 0; i < 120 && !await run(ready).catch(() => false); i++) await wait(125);
    if (!await run(ready)) throw new Error("Audio QA page did not initialize");
    await run("document.querySelector('#homeSettings').click(); document.querySelector('#mute[aria-pressed=true]')?.click(); document.querySelector('#soundPreview').focus()");
    await key("Enter", 13);
    const tracks = await run(`(async () => {
      const audio = await import(new URL('src/audio.js', location.href));
      window.audioCapture = audio.captureGameAudio();
      return audioCapture?.stream.getAudioTracks().length;
    })()`);
    if (tracks !== 1) throw new Error("Game mixer did not expose an audio track after a trusted gesture");
    await run(`(() => {
      window.previewPeak = 0;
      const timer = setInterval(() => { previewPeak = Math.max(previewPeak, audioCapture.level()); }, 20);
      window.stopPeak = () => { clearInterval(timer); return previewPeak; };
      document.querySelector('#soundPreview').click();
    })()`);
    await wait(850);
    const peak = await run("stopPeak()");
    if (peak < .001) throw new Error("Settings preview produced no measurable signal");
    const toggleMute = async () => { await run("document.querySelector('#mute').focus()"); await key("Enter", 13); };
    await toggleMute();
    await wait(500);
    await run("document.querySelector('#soundPreview').focus()");
    await key("Enter", 13);
    if (await run("audioCapture.level()") > .0005) throw new Error("Mute leaked a signal");
    await toggleMute();
    await run("document.querySelector('#playMusic:not(:checked)')?.click(); document.querySelector('#closeSettings').click(); document.querySelector('#chooseBtn').click(); " +
      flatland.replace("flat-land", "cylinder-shortcut"));
    await run("document.querySelector('#tutorialSkip').click()");
    const board = "Boolean(document.querySelector('.stage .physical-world'))";
    for (let i = 0; i < 120 && !await run(board); i++) await wait(125);
    if (!await run(board)) throw new Error("Physical board missing before audible recording");
    await run(`(async () => {
      const source = document.querySelector('.stage .physical-world').captureStream(30);
      const video = document.createElement('video');
      video.srcObject = source;
      video.muted = true;
      await video.play();
      const canvas = document.createElement('canvas');
      canvas.width = 960;
      canvas.height = 720;
      const paint = canvas.getContext('2d');
      const mixed = canvas.captureStream(30);
      mixed.addTrack(audioCapture.stream.getAudioTracks()[0]);
      const codec = ['video/webm;codecs=vp8,opus', 'video/webm'].find(type => MediaRecorder.isTypeSupported(type));
      const recorder = new MediaRecorder(mixed, { mimeType: codec });
      const chunks = [];
      let animation, mixPeak = 0;
      const draw = () => {
        paint.fillStyle = '#141a2c'; paint.fillRect(0,0,960,720);
        const width = Math.min(890, video.videoWidth * 515 / video.videoHeight);
        paint.drawImage(video, (960-width)/2, 72, width, width * video.videoHeight / video.videoWidth);
        const result = document.querySelector('#ov').open;
        paint.textAlign = 'center'; paint.fillStyle = '#e6edf8'; paint.font = '26px system-ui';
        paint.fillText(document.querySelector(result ? '#resultTitle' : '#levelTitle').textContent, 480, 49);
        paint.fillStyle = '#ffe2a0';
        paint.fillText(result ? document.querySelector('#stars').textContent :
          'Moves ' + document.querySelector('#st').textContent + '  ·  Par ' + document.querySelector('#par').textContent, 480, 629);
        if (result) {
          paint.font = '19px system-ui';
          paint.fillText(document.querySelector('#res').textContent, 480, 662);
        }
        mixPeak = Math.max(mixPeak, audioCapture.level());
        animation = requestAnimationFrame(draw);
      };
      recorder.ondataavailable = event => chunks.push(event.data);
      window.demoRecording = new Promise(resolve => recorder.onstop = () => {
        cancelAnimationFrame(animation);
        source.getTracks().forEach(track => track.stop());
        mixed.getVideoTracks().forEach(track => track.stop());
        audioCapture.release();
        const reader = new FileReader();
        reader.onload = () => resolve({ data: reader.result.split(',')[1], mixPeak });
        reader.readAsDataURL(new Blob(chunks, { type: 'video/webm' }));
      });
      window.stopDemo = () => recorder.stop();
      draw();
      recorder.start();
    })()`);
    for (const [direction, code, count] of [["ArrowDown",40,1], ["ArrowUp",38,2], ["ArrowRight",39,3]]) {
      await key(direction, code);
      for (let i = 0; i < 30 && Number(await run("document.querySelector('#st').textContent")) !== count; i++) await wait(100);
      if (Number(await run("document.querySelector('#st').textContent")) !== count) throw new Error("Gameplay recording move did not commit");
      await wait(850);
    }
    for (let i = 0; i < 40 && !await run("document.querySelector('#ov').open"); i++) await wait(100);
    if (!await run("document.querySelector('#ov').open")) throw new Error("Recorded seam did not complete the level");
    const { data: victory } = await send("Page.captureScreenshot", { format: "jpeg", quality: 90 });
    await writeFile(`${output}/victory.jpg`, Buffer.from(victory, "base64"));
    await wait(1700);
    const { data, mixPeak } = await run("stopDemo(); demoRecording");
    const footage = Buffer.from(data, "base64");
    if (footage.length < 4096 || mixPeak < .001) throw new Error("Recording did not contain gameplay video and mixer signal");
    await writeFile(`${output}/audible-gameplay.webm`, footage);
    console.log("Settings preview produced signal, mute silenced it, and the recording captured movement, seam crossing and victory with one audio track.");
  }
  const browser = await fetch(endpoint + "/json/version").then(response => response.json());
  console.log(`${label} completed at ${sizes.length} viewport sizes in ${browser.Browser}`);
} finally {
  socket.close();
  await fetch(endpoint + "/json/close/" + target.id);
}
