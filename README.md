# Wrap World

Wrap World is a browser puzzle adventure about navigating spaces whose opposite edges are connected. Walking off one side of the board can return you from another side, reverse your orientation, or shift your landing position depending on the shape of the world.

The game contains 24 levels across six chapters. Each puzzle introduces new ideas through movement, prediction, keys, patrols, winding paths, hidden surfaces, and changing seam rules. It is built with vanilla JavaScript, ES modules, CSS, and the Canvas API, with no third-party runtime dependencies.

## Running the game

You need a recent version of Node.js and npm.

```bash
npm start
```

Open [http://localhost:8080](http://localhost:8080) in your browser. The game uses ES modules, so it should be opened through this local server rather than directly as a `file://` page.

Run the automated checks with:

```bash
npm test
```

Create a deployable copy in `dist/` with:

```bash
npm run build
```

## The math and logic behind the game

Wrap World turns ideas from **topology** into movement rules. Topology studies properties of spaces that remain meaningful when those spaces are stretched or bent without being torn.

The puzzle board begins as a rectangle. Its boundary edges can then be identified, or “glued,” in different ways:

- **Cylinder:** the left and right edges connect.
- **Torus:** both pairs of opposite edges connect.
- **Möbius strip:** one pair of edges connects with a flip, reversing orientation.
- **Klein bottle:** one direction wraps normally while the other includes a twist.
- **Projective plane:** opposite boundaries are identified with orientation-reversing rules.

The movement engine applies these identifications whenever the player crosses a boundary. It tracks position, orientation, winding numbers, keys, changing seam states, and other level conditions. Patrols and solver ghosts follow the same topology rules as the player, so every challenge is governed by one consistent system.

Some puzzles also use shortest-path logic. A breadth-first search explores valid game states to verify that levels are solvable and to calculate efficient routes. Because orientation, inventory, seam phases, and winding can change what moves are possible, these values form part of the search state rather than position alone.

## Features

- 24 topology puzzles across six chapters
- Cylinder, torus, Möbius, Klein-bottle, projective-plane, and shifted-seam worlds
- Predict-and-commit challenges for anticipating seam landings
- Keys, locks, orientation crystals, artifacts, patrols, and phase-changing boundaries
- Geodesic races against shortest-path ghosts
- Hidden-surface investigations and an evidence log
- Math Journal, Seam Forge, and Euler characteristic activities
- Persistent progress, earned stars, XP, ranks, medals, and achievements
- Animated canvas artwork, seam transitions, character reactions, and victory rewards
- Keyboard, touch, swipe, and responsive desktop/mobile controls
- Light and dark themes, reduced-motion support, sound controls, and accessible focus states
- Installable PWA support with offline caching

## Project structure

```text
Wrap-World/
├── index.html              Main game interface and dialogs
├── css/
│   └── style.css           Responsive layout, themes, and UI animation
├── src/
│   ├── main.js             Game flow, controls, UI state, and persistence
│   ├── engine.js           Movement rules, topology state, solver, and scoring
│   ├── levels.js           Chapters and level definitions
│   ├── render.js           Canvas rendering and board animation
│   ├── labs.js             Math Journal, Seam Forge, and Euler Workshop
│   └── audio.js            Procedural Web Audio effects
├── test/                   Engine, level, design, audio, and UI regression tests
├── scripts/
│   ├── serve.mjs           Dependency-free local development server
│   └── build.mjs           Production build script
├── icons/                  Application icon assets
├── manifest.webmanifest    PWA metadata
├── sw.js                   Offline service worker
├── package.json            Commands and project metadata
└── dist/                   Generated deployable build
```
