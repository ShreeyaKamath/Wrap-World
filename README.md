# Wrap World

![The Dawn Meadow board as the explorer crosses the right seam and reappears beside the left beacon](design-audit/after-v3/wrap.gif)

**A topology puzzle adventure for the browser.** Fold Atlas opens with three short boards that teach movement and wrapping. The campaign has 72 puzzles across seven chapters, plus a daily chart keyed to the UTC date. Use the keyboard, D-pad, swipe, or tap a tile twice to preview and follow a route. The original 48-puzzle game, shown below, is available with `?engine=legacy`.

**Play online** · Public link pending deployment  
[Portfolio case study and interactive demo](showcase/index.html) · [Release trailer](release/final/media/trailer.mp4) · [Gameplay with sound](release/final/media/gameplay-with-audio.webm) · [Deployment guide](release/final/DEPLOYMENT.md)

| Physical puzzle board | Constellation Atlas |
| --- | --- |
| ![Three-dimensional puzzle board and camera controls](release/final/media/gameplay.jpg) | ![Chapter landmarks in the 3D Atlas](release/final/media/atlas.jpg) |

## What you can play

- Fold Atlas includes a flat map and an optional curved surface, stitched seam previews, undo, and three stages of hints. Use **Map**, **Split**, or **3D** on desktop. On a phone, **3D view** opens the surface in a sheet. **Settings → Replay intro** revisits the first three boards.
- The legacy game includes a 48-level campaign with ordinary and twisted seams, prediction, portals, gravity, crates, phase switches, and coupled mirror worlds.
- A Topology Explorer for inspecting quotient surfaces and a Creator for designing, validating, and sharing puzzles.
- Challenges and replays, plus Mochi’s Observatory and the chapter Atlas.

## Rules V3 Field Studies

In the legacy game, open **Extras → How to play**, choose a Field Study, and select **Open study**. The 12 optional boards cover temporary wall and one-way pins, three-move departure echoes, winding loops, and surface identification with a move budget. Use the arrow keys, WASD, the direction pad, or swipe to move. Press **Z** to undo a move or pin placement.

[Desktop screenshot](docs/screens/field-study-1440.png) · [Mobile screenshot](docs/screens/field-study-390.png) · [Rules and solver notes](docs/RULES_V3.md)

## Mathematics and engineering

The board models discrete edge identifications. Pairing one axis produces a cylinder; pairing both without twists produces a torus. A reversed pairing changes the landing coordinate and the traveller’s local orientation. The game uses the same rules to animate crossings, validate predicted landings, and test orientation-dependent gates.

| Area | Implementation |
| --- | --- |
| Simulation | [Engine](src/engine.js), [committed moves](src/simulation.js), and [expedition rules](src/advanced.js) hold rules separately from rendering. Given the same starting state and actions, a replay follows the same transitions. |
| Search | Breadth-first search expands legal states in move-count order, tracks visited state, and reconstructs routes. Advanced searches have budgets and time limits. A budget-limited result does not prove a puzzle unsolvable. |
| Creator | [Schema](src/creator-schema.js) and [validation worker](src/creator-worker.js) check authored boards away from the UI thread. [Share links](src/creator-share.js) carry a versioned, checksummed puzzle in the URL fragment. |
| Rendering | [Canvas 2D](src/render.js) and [Three.js](src/physical-world.js) render committed state. An orthographic camera and raycasting handle 3D picking. [Mochi](src/mochi-3d.js) uses procedural meshes, a skinned tail, and articulated legs. |
| Audio and saves | [Web Audio](src/audio.js) synthesizes the score and cues. [Save storage](src/save.js) keeps progress in the browser, while a [scoped service worker](sw.js) caches the game shell. |

The stack is HTML, CSS, JavaScript modules, Canvas, locally bundled Three.js r180, Web Audio, Web Workers, and Node.js scripts.

## Run locally

Use Node.js 22 or later. The game has no package installation step.

```sh
npm start
```

Open `http://localhost:8080/` for the source game or `http://localhost:8080/showcase/` for the playable showcase. Run `npm run build` to regenerate the production copy served at `http://localhost:8080/dist/`.

## Test

```sh
npm test
npm run validate:legacy
npm run validate:advanced
npm run validate:campaign
npm run validate:challenges
node test/physical-campaign.test.mjs
git diff --check
```

The physical-scene tests cover all 48 levels, including solver replays, rotated and top-down picking, and scene disposal.

## Access and offline play

Play with arrow keys, WASD, or the touch pad. The game offers a 2D fallback, a top-down camera, a list-style Atlas, reduced-motion settings, and separate audio controls. Offline play is available after an initial successful visit on HTTPS or localhost. Saved progress is local to the browser and hosting origin.

Sound starts muted. Use the in-game sound switch to opt in, and Menu to adjust music and ambience. The first three puzzles include a skippable guide. See [the design notes](DESIGN.md) and [browser captures](design-audit/after-v3/) for the Paper World Diorama.

## License and credits

Wrap World is by Shreeya Kamath and contributors. The project is [MIT licensed](LICENSE). See [Third-party notices](THIRD_PARTY_NOTICES.md) for Three.js and the bundled fonts. The shipped audio is generated by the game.

