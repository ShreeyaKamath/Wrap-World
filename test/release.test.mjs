import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { runInNewContext } from "node:vm";
import { showGameDialog } from "../src/dialogs.js";
import { openSave, SAVE_KEY } from "../src/save.js";

const body = {};
const platform = { hidden: true };
const dialog = new EventTarget();
globalThis.document = { body, activeElement: body, getElementById: () => platform, querySelector: () => null };
dialog.contains = element => element === dialog;
dialog.showModal = () => { dialog.open = true; document.activeElement = dialog; };
const opener = { isConnected: true, closest: () => null, focus: () => { document.activeElement = opener; } };
const close = () => { dialog.open = false; dialog.dispatchEvent(new Event("close")); };
showGameDialog(dialog, opener);
close();
assert.equal(document.activeElement, opener);
showGameDialog(dialog, opener);
const routedControl = {};
document.activeElement = routedControl;
close();
assert.equal(document.activeElement, routedControl);
showGameDialog(new EventTarget(), opener);
assert.equal(platform.hidden, false);
delete globalThis.document;

const values = new Map();
const storage = { getItem: key => values.get(key) ?? null, setItem: (key, data) => values.set(key, data) };
const first = openSave(() => storage), second = openSave(() => storage);
first.save.stars["flat-land"] = 3;
assert(first.persist());
second.save.muted = true;
assert(!second.persist());
assert.equal(JSON.parse(values.get(SAVE_KEY)).stars["flat-land"], 3);
first.save.muted = true;
assert(first.persist());
assert.equal(JSON.parse(values.get(SAVE_KEY)).muted, true);

const origin = "https://example.test", scope = origin + "/demo/";
const events = new Map();
const cacheData = new Map([["other-app", new Set()], [`wrapworld:${scope}:old`, new Set()], [`wrapworld:${origin}/:old`, new Set()]]);
let active;
let online = false;
const caches = {
  open: async name => {
    active = name;
    if (!cacheData.has(name)) cacheData.set(name, new Set());
    const files = cacheData.get(name);
    return {
      addAll: requests => requests.forEach(request => files.add(request.url)),
      match: async url => files.has(url) ? url : undefined,
      put: async url => { files.add(url); }
    };
  },
  keys: async () => [...cacheData.keys()],
  delete: async name => cacheData.delete(name)
};
runInNewContext(await readFile(new URL("../sw.js", import.meta.url), "utf8"), {
  self: { registration: { scope }, location: { origin }, addEventListener: (type, callback) => events.set(type, callback) },
  URL, Request, caches, fetch: request => {
    if (!online) throw Error("offline");
    return { ok: true, clone: () => request.url };
  }
});
const runEvent = (name, request) => {
  let deferred;
  events.get(name)({ request, waitUntil: promise => { deferred = promise; }, respondWith: promise => { deferred = promise; } });
  return deferred;
};
await runEvent("install");
for (const url of cacheData.get(active)) await readFile(new URL("../" + url.slice(scope.length), import.meta.url));
await runEvent("activate");
assert(!cacheData.has(`wrapworld:${scope}:old`));
assert(cacheData.has(`wrapworld:${origin}/:old`));
assert(cacheData.has("other-app"));
assert.equal(await runEvent("fetch", { method: "GET", mode: "navigate", url: scope + "?source=local" }), scope + "index.html");
assert.equal(await runEvent("fetch", { method: "GET", mode: "navigate", url: scope + "legacy.html?engine=legacy" }), scope + "legacy.html");
assert.equal(await runEvent("fetch", new Request(scope + "docs/fold-atlas-icons.svg#beacon")), scope + "docs/fold-atlas-icons.svg");
for (const file of ["src/render3d/scene.js", "src/vendor/three-r180/three.module.min.js"]) {
  const request = new Request(scope + file);
  assert(!cacheData.get(active).has(request.url));
  await assert.rejects(runEvent("fetch", request), /offline/);
  online = true;
  assert.equal((await runEvent("fetch", request)).ok, true);
  online = false;
  assert.equal(await runEvent("fetch", request), request.url);
}
for (const file of ["src/vendor/three-r180/LICENSE"]) {
  assert.equal(await runEvent("fetch", new Request(scope + file)), scope + file);
}
for (const file of ["src/creator-worker.js", "src/challenges.js", "src/topology-viewer.js", "src/observatory.js"]) {
  assert.equal(await runEvent("fetch", new Request(scope + file)), scope + file);
}
assert.equal(runEvent("fetch", new Request(origin + "/src/main.js")), undefined);
console.log("PASS dialog focus and fallback, concurrent save protection, offline app shell and feature modules");
