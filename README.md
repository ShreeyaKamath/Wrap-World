# Wrap World

A puzzle game about navigating strange surfaces. Walk off one edge and you come out the other, but the world's shape (cylinder, torus, Möbius strip, Klein bottle, projective plane) decides where. Matching edge colours are glued together; hidden levels make you deduce the rule by experiment.

## Run
No dependencies. Serve the folder with any static server (ES modules need http, not file://):

    npm start        # python3 -m http.server 8080  ->  http://localhost:8080
    npm test         # verifies every level is solvable and needs the wrapping rule

## Structure
- `src/engine.js`   pure game logic: topology rules, BFS solver, star rating (unit-testable)
- `src/levels.js`   level data (add a level = add an object)
- `src/render.js`   canvas drawing and animation
- `src/audio.js`    WebAudio sound effects
- `src/main.js`     state, input, UI, saved progress (localStorage)
- `sw.js` + `manifest.webmanifest`  offline play and "install to home screen"

## Ship it
Drop the folder on GitHub Pages, Netlify or Cloudflare Pages. For app stores, wrap it with Capacitor (iOS/Android) or Electron/Tauri (desktop).
