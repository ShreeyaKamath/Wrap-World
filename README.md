# Wrap World

**Fold the edges. Rewrite the rules. Find your way home.**

Wrap World is a browser puzzle adventure about spaces that connect in unexpected ways. Walk off an edge, appear somewhere else, and learn to use the shape of the world to reach the beacon. The campaign spans **48 puzzles across ten chapters**, with experimental mechanics, a puzzle editor, and optional challenges.

![Wrap World home screen with a floating puzzle board and Mochi](release/screenshots/home.jpg)

[Portfolio showcase](showcase/) · [Case study](release/portfolio/case-study.md) · [Trailer and transcript](release/trailer/README.md) · [Local setup](#getting-started) · [Release preparation](release/deployment/README.md)

## Gameplay preview

| Crossing a boundary | Exploring a surface |
| --- | --- |
| ![Cylinder Shortcut campaign board](release/screenshots/puzzle.jpg) | ![Torus visualization with grid and connection indicators](release/screenshots/torus.jpg) |

## What makes Wrap World different?

- **Boundaries are routes.** Pair one set of edges to get a cylinder or both pairs to get a torus. Reverse an edge pairing on a Möbius strip and the crossing reverses the traveller’s local frame.
- **The rules combine.** Portals can relay through several endpoints, gravity settles crates, and switches change which edges connect. Mirror puzzles send one command to two worlds that may move differently.
- **Routes are verifiable.** Search includes relevant state such as position, orientation, keys, phase, and winding. Dedicated validators check campaign clears, patrol-safe routes, and mastery medal objectives.

## Explore the universe

| Mode | What you do |
| --- | --- |
| Campaign | Trace paths through ten chapters of increasingly unfamiliar geometry. |
| Topology Explorer | Compare a flat board with a corresponding surface and inspect its seams. |
| Advanced Mechanics Lab | Try five focused experiments in portals, gravity, switches, mirrored movement, and orientation. |
| Puzzle Creator | Paint a board, configure mechanics, validate it in a worker, and share a WW1 code or link. |
| Mochi’s Observatory | Restore constellations, inspect keepsakes, and customize Mochi’s room. |
| Challenge Constellations | Play daily or weekly puzzles, earn medals in 15 mastery trials, and race personal ghosts on six time-trial courses. |

## Technology and architecture

Vanilla JavaScript ES modules, Canvas 2D, CSS, Web Audio, a Web Worker, and a service worker. The project has no npm dependencies. The build copies static files to `dist/`.

The engine and simulator define movement and victory. Campaign, Creator, and challenge controllers build on these rules. Replay stores completed action traces and validates them by re-simulation. The topology viewer renders snapshots without affecting puzzle state. [Architecture diagram](release/portfolio/architecture.svg)

## Getting started

Use Node.js 22 or newer and npm.

```sh
npm start
```

Open [the local game](http://localhost:8080/) or [the local showcase](http://localhost:8080/showcase/). To try the release build, run `npm run build` and open [the static preview](http://localhost:8080/dist/). Use an HTTP server so modules, workers, and share links resolve. The game artifact is `dist/`. The showcase and media are separate local deliverables.

### Controls

| Input | Action |
| --- | --- |
| Arrow keys, WASD, on-screen pad, or board swipe | Move |
| Z / R / H | Undo / restart / hint |
| Mouse or touch | Select prediction tiles, paint in Creator, and drag or pinch the topology view |
| Tab / Enter / Space / Escape | Navigate controls, activate a focused item, or dismiss a dialog |

In prediction levels, choose and confirm a landing before attempting the crossing. Daily IDs follow UTC dates and weekly IDs follow ISO weeks. Resets appear in local time.

The campaign quick guide teaches movement, wrapping, and prediction during play. Skip it at any time, or replay it from Settings. Guide choices are stored separately from campaign progress.

## Testing and validation

```sh
npm test
npm run build
npm run validate:legacy
npm run validate:advanced
npm run validate:campaign
npm run validate:challenges
git diff --check
```

The legacy validator reports static distances alongside patrol-aware routes. Effective par is **8** for Enemy Geometry and **11** for Anomaly Core. A future qualifying clear can improve a score. Historical results receive no automatic upgrades. The challenge validator verifies distinct Bronze, Silver, and Gold routes across all 15 mastery trials.

## Project structure

```text
src/       Rules, rendering, creator, viewer, challenges, and save modules
css/       Game UI and local fonts
test/      Engine, saves, replay, creator, offline, and UI regressions
scripts/   Static server, build, and validators
dist/      Static game build
showcase/  Local portfolio page
release/   Deployment instructions, captures, trailer, case study, and QA
```

## Screenshots and demo

[Screenshot collection](release/screenshots/README.md) · [Trailer storyboard and reproduction steps](release/trailer/README.md) · [Engineering case study](release/portfolio/case-study.md)

## Storage, privacy, and limitations

- Campaign progress, settings, creator drafts, Observatory choices, and challenge records live in separate browser storage keys. The game has no accounts, application analytics, or backend. Static hosts can have their own request logs.
- A share code contains the puzzle configuration and any author-entered metadata. A shared link places that data in the URL fragment. Sharing can disclose that information to anyone who receives the link.
- Offline play requires an initial successful visit over HTTPS or localhost. Close all game tabs to activate a waiting update. A different origin or browser profile starts with separate saves.
- Local validation is bounded. A timed-out check reports an unknown result. Personal time-trial records are local and depend on the browser and device.
- Browser review used Edge with emulated mobile viewports. Physical-device QA and a full screen-reader audit remain open.

## Credits and licensing

Wrap World is developed by Shreeya Kamath. Inter, Space Grotesk, and JetBrains Mono are bundled locally with their respective SIL Open Font License 1.1 notices in [the font directory](css/fonts/). The package metadata declares MIT. Confirm and include the project license text before public distribution.
