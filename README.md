# Wrap World

A puzzle game about navigating strange surfaces. Walk off one edge and you come out the other, but the world's shape (cylinder, torus, Möbius strip, Klein bottle, projective plane) decides where. Matching edge colours are glued together; hidden levels make you deduce the rule by experiment.

## Run
No dependencies. Serve the folder with any static server (ES modules need http, not file://):

    npm start        # dependency-free Node server -> http://localhost:8080
    npm test         # verifies the engine, star rules, level roster, and solvability

## Included game
- Nine levels: Flat Land, Cylinder, Donut, Twist, Twisted Wall, Klein Bottle, Double Twist, Mystery I, and Mystery II.
- Normal and flipped edge gluing for cylinders, tori, Möbius strips, Klein bottles, and the projective plane.
- A breadth-first solver that calculates the true par and supplies best-next-move hints.
- Three-star scoring; using a hint caps the result at two stars.
- Keyboard (arrows/WASD, Z, R, H, Enter), on-screen pad, and touch swipe controls.
- Per-level saved stars, resume-at-first-unfinished progress, sound effects, and mute state.
- Responsive light/dark presentation plus an installable, offline-capable web app manifest and service worker.

## Structure
- `src/engine.js`   pure game logic: topology rules, BFS solver, star rating (unit-testable)
- `src/levels.js`   level data (add a level = add an object)
- `src/render.js`   canvas drawing and animation
- `src/audio.js`    WebAudio sound effects
- `src/main.js`     state, input, UI, saved progress (localStorage)
- `sw.js` + `manifest.webmanifest`  offline play and "install to home screen"

## Ship it
Drop the folder on GitHub Pages, Netlify or Cloudflare Pages. For app stores, wrap it with Capacitor (iOS/Android) or Electron/Tauri (desktop).
