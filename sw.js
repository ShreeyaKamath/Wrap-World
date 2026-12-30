const scope = self.registration.scope;
const prefix = `wrapworld:${scope}:`;
const version = `${prefix}90`;
const files = [
  "index.html", "legacy.html", "manifest.webmanifest", "icons/icon.svg", "icons/app-192.png", "icons/app-512.png",
  "docs/fold-atlas-icons.svg", "docs/fold-atlas-tokens.css", "src/ui/atlas.css",
  "css/art/mochi-poses-v3.webp", "css/art/mochi-atlas.webp", "css/art/folded-universe.svg", "LICENSES",
  "src/vendor/three-r180/three.module.min.js", "src/vendor/three-r180/three.core.min.js", "src/vendor/three-r180/LICENSE",
  ...["style", "adventure", "magic", "polish", "identity", "cinematic", "advanced", "topology",
    "creator", "observatory", "challenges", "release", "atelier", "atlas-tokens", "diorama-tokens", "diorama"].map(name => `css/${name}.css`),
  ...["inter", "jetbrains-mono", "space-grotesk", "atkinson", "fraunces"].map(name => `css/fonts/${name}.woff2`),
  ...["browser-entry", "main", "dialogs", "engine", "levels", "expansion", "campaign", "save", "simulation", "field-studies", "advanced", "advanced-ui",
    "render", "physical-world", "diorama-biomes", "diorama-motion", "spatial-scenes", "vfx", "audio", "audio-session", "audio-preferences", "labs", "magic", "mochi", "mochi-3d", "companion", "sky", "chapter-art", "chapter-world", "challenges", "challenge-catalog", "challenge-records",
    "surfaces", "topology-state", "topology-draw", "topology-viewer", "creator-model", "creator-schema", "creator-ui",
    "creator-validation", "creator-worker", "creator-store", "creator-share", "observatory", "observatory-state",
    "observatory-art", "engine/gluing", "engine/index", "engine/solver", "levels/index", "levels/schema",
    "levels/validate", "save/fold-atlas", "save/atlas-progress", "render2d/board", "ui/session", "ui/atlas",
    "render3d/surface", "render3d/paper", "render3d/scene", "render3d/home-torus", "ui/surface-view",
    "engine/deduction", "levels/daily", "levels/late-campaign", "save/atlas-tools", "ui/guide-data", "ui/atlas-screens",
    "render3d/governor", "ui/reliability"].map(name => `src/${name}.js`)
];
const assets = new Set(files.map(path => new URL(path, scope).href));
const onDemand = new Set([
  "src/physical-world.js", "src/render3d/scene.js", "src/render3d/paper.js", "src/render3d/governor.js",
  "src/vendor/three-r180/three.module.min.js", "src/vendor/three-r180/three.core.min.js"
].map(path => new URL(path, scope).href));
const entry = new URL("index.html", scope).href;
const legacy = new URL("legacy.html", scope).href;

self.addEventListener("install", event => {
  // Stage the offline game shell before activation. Existing tabs keep their previous modules.
  event.waitUntil(caches.open(version).then(cache => cache.addAll(
    [...assets].filter(url => !onDemand.has(url)).map(url => new Request(url, { cache: "reload" }))
  )).catch(async error => { await caches.delete(version); throw error; }));
});
self.addEventListener("message", event => {
  if (event.data === "ACTIVATE_UPDATE") event.waitUntil(self.skipWaiting());
});
self.addEventListener("activate", event => {
  event.waitUntil(caches.keys().then(names => Promise.all(names
    .filter(name => name.startsWith(prefix) && name !== version).map(name => caches.delete(name)))));
});
self.addEventListener("fetch", event => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  url.hash = "";
  const entryRequest = request.mode === "navigate" && (url.pathname === new URL(scope).pathname || url.pathname === new URL(entry).pathname);
  const legacyRequest = request.mode === "navigate" && url.pathname === new URL(legacy).pathname;
  const target = entryRequest ? entry : legacyRequest ? legacy : url.href;
  if (!assets.has(target) || url.origin !== self.location.origin) return;
  event.respondWith(caches.open(version).then(async cache => {
    const cached = await cache.match(target);
    if (cached) return cached;
    const response = await fetch(request);
    if (response.ok && onDemand.has(target)) await cache.put(target, response.clone()).catch(() => {});
    return response;
  }));
});
