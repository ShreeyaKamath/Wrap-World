# Wrap World: Topology Lab

Wrap World is a topology detective puzzle game. Boundary points are identified to create cylinders, tori, Möbius strips, Klein bottles, and projective planes. The player predicts seam crossings, carries orientation, records winding numbers, avoids topology-aware patrols, and infers hidden surfaces from experiments.

## Run and test

No third-party dependencies are required.

```text
npm start   # local Node server at http://localhost:8080
npm test    # engine, campaign, solver, scoring, and bootstrap checks
npm build   # copies the deployable game into dist/
```

The game uses ES modules, so open it through the local server rather than as a `file://` URL.

## Advanced edition

- Twenty-four solvable levels across six chapters: Edgewalker, The Twisted Side, Loop Logic, Surface Detective, Seam Architect, and Anomaly Engine.
- Predict & Commit: mark a seam landing before crossing to earn Insight.
- Stateful topology locks based on keys, orientation, winding numbers, loop words, and experimental conclusions.
- Orientation crystals that reverse across flipped seams.
- Patrol enemies that obey the same quotient-space movement rules as the player.
- Geodesic races against a breadth-first-search ghost.
- Rechargeable topology scans that reveal exact seam landings from an edge cell.
- Persistent XP, five topology ranks, chapter-boss rewards, prediction streaks, and optional mission medals.
- Dynamic phase switches that change edge gluing while a level is in progress.
- Shifted seams that translate the landing row or column as part of the boundary identification.
- Two-sheet visualization for orientation double covers.
- Hidden-surface investigations with an evidence log and hypothesis testing.
- Math Journal covering boundary, orientability, and Euler characteristic.
- Seam Forge for editing walls, choosing edge identifications, calculating par, and playing a custom world.
- Euler Workshop for interactive `χ = V − E + F` challenges.
- Saved stars, discoveries, workshop progress, and sound preference.
- Layered procedural Web Audio cues for movement, seam warps, predictions, scans, artifacts, phase changes, collisions, and victories.
- Refined responsive typography with distinct display, body, and numeric styles, improved contrast, and larger interface labels.
- Keyboard, touch, swipe, responsive layouts, light/dark palettes, offline caching, and installable PWA metadata.

## Project structure

- `src/engine.js` — pure movement, topology state, locks, advanced BFS solver, and scoring.
- `src/levels.js` — chapter and level data.
- `src/render.js` — canvas board, seams, items, predictions, ghosts, patrols, and animation.
- `src/labs.js` — Math Journal, Seam Forge, and Euler Workshop.
- `src/audio.js` — Web Audio sound effects.
- `src/main.js` — campaign state, controls, persistence, experiments, enemies, and UI.
- `test/` — engine, all-level solvability, feature coverage, and startup regression tests.
- `sw.js` and `manifest.webmanifest` — offline and installable web-app support.
