const V = "wrapworld-v13", FILES = ["./", "index.html", "css/style.css", "css/adventure.css", "css/magic.css", "src/main.js", "src/engine.js", "src/levels.js", "src/render.js", "src/audio.js", "src/labs.js", "src/magic.js", "src/sky.js", "icons/icon.svg", "manifest.webmanifest"];
self.addEventListener("install", e => e.waitUntil(caches.open(V).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== V).map(x => caches.delete(x))))));
self.addEventListener("fetch", e => e.respondWith(fetch(e.request).catch(() => caches.match(e.request))));
