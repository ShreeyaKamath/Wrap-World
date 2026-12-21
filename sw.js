const scope = self.registration.scope;
const prefix = `wrapworld:${scope}:`;
const version = `${prefix}76`;
const files = [
  "index.html", "manifest.webmanifest", "icons/icon.svg",
  "css/art/mochi-poses.png",
  ...["style", "adventure", "magic", "polish", "identity", "cinematic", "advanced", "topology",
    "creator", "observatory", "challenges", "release", "atelier", "atlas-tokens", "folded-atlas"].map(name => `css/${name}.css`),
  ...["inter", "jetbrains-mono", "space-grotesk", "atkinson", "fraunces"].map(name => `css/fonts/${name}.woff2`),
  ...["main", "dialogs", "engine", "levels", "expansion", "campaign", "save", "simulation", "advanced", "advanced-ui",
    "render", "audio", "audio-session", "audio-preferences", "labs", "magic", "mochi", "companion", "sky", "challenges", "challenge-catalog", "challenge-records",
    "surfaces", "topology-state", "topology-draw", "topology-viewer", "creator-model", "creator-schema", "creator-ui",
    "creator-validation", "creator-worker", "creator-store", "creator-share", "observatory", "observatory-state",
    "observatory-art"].map(name => `src/${name}.js`)
];
const assets = new Set(files.map(path => new URL(path, scope).href));
const onDemand = new Set(["src/audio.js", "css/art/mochi-poses.png"].map(path => new URL(path, scope).href));
const entry = new URL("index.html", scope).href;

self.addEventListener("install", event => {
  // Stage a complete release before activation. Existing tabs keep their previous modules.
  event.waitUntil(caches.open(version).then(cache => cache.addAll(
    [...assets].filter(url => !onDemand.has(url)).map(url => new Request(url, { cache: "reload" }))
  )));
});
self.addEventListener("activate", event => {
  event.waitUntil(caches.keys().then(names => Promise.all(names
    .filter(name => name.startsWith(prefix) && name !== version).map(name => caches.delete(name)))));
});
self.addEventListener("fetch", event => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  const entryRequest = request.mode === "navigate" && (url.pathname === new URL(scope).pathname || url.pathname === new URL(entry).pathname);
  const target = entryRequest ? entry : request.url;
  if (!assets.has(target) || url.origin !== self.location.origin) return;
  event.respondWith(caches.open(version).then(async cache => {
    const cached = await cache.match(target);
    if (cached) return cached;
    const response = await fetch(request);
    if (response.ok && onDemand.has(target)) await cache.put(target, response.clone()).catch(() => {});
    return response;
  }));
});
