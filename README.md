# Wrap World

![Cylinder Shortcut as the explorer wraps from the right edge to the left beacon](design-audit/after/wrap-crossing-1440.jpg)

**Fold the edges. Rewrite the rules. Find your way home.**

Take one step off the board and land on the other side. Twist the connection and your traveller comes back reversed. **Wrap World** is a browser puzzle adventure about learning the shape of a world by moving through it.

[Play locally](#play-locally) · [Watch the trailer](release/trailer/wrap-world-trailer.mp4) · [Explore the showcase](#showcase) · [Read the engineering case study](release/portfolio/case-study.md)

![Wrap World home screen with floating puzzle tiles, a constellation trail, and Mochi](release/phase-12/after-home.jpg)

**48 campaign puzzles · 10 chapters · 5 lab demos · 15 mastery trials**

## Play locally

From the project directory, with **Node.js 22 or newer** and npm:

```sh
npm start
```

Open [localhost:8080](http://localhost:8080/) and choose **Play Adventure**. The optional quick guide teaches movement, seams, and predictions during play. You can skip it or replay it from Settings.

| Action | Controls |
| --- | --- |
| Move | Arrow keys, WASD, on-screen arrows, or swipe on the board |
| Undo, restart, hint | `Z`, `R`, `H` |
| Predict a seam landing | Choose **Predict landing**, select a tile by pointer or arrow keys, and confirm before crossing |
| Navigate controls | Tab to focus, Enter or Space to activate, Escape to dismiss dialogs |

## Explore Wrap World

- **Campaign and Constellation Atlas** — reach the beacon across ten chapters. Browse connected chapter stars or switch to the compact level list.
- **Topology Explorer and Mechanics Lab** — compare flat boards with cylinders, tori, and Möbius strips. Try five experiments covering portal chains, gravity, seam switches, mirrored movement, and orientation.
- **Puzzle Creator** — paint tiles, configure seams and mechanics, validate a puzzle in a Web Worker, and share it by code or link.
- **Mochi’s Observatory** — meet the storybook mouse, see constellations restored by your campaign clears, and collect keepsakes and accessories.
- **Challenge Constellations** — play UTC daily puzzles and ISO-week trials, earn mastery medals, and compare replays or personal ghosts on six time-trial courses.

| Campaign | Topology viewer |
| --- | --- |
| ![Cylinder Shortcut with the mission above the board and movement controls beside it](release/phase-12/after-game.jpg) | ![The same board shown as a cylinder with its seam marked and camera tools grouped below](release/phase-12/after-topology.jpg) |

## Under the hood

Wrap World uses **native JavaScript modules, Canvas 2D, CSS, Web Audio, Web Workers, and a service worker**. It has no npm dependencies or backend.

| System | Implementation |
| --- | --- |
| Movement and topology | [Engine](src/engine.js) and [simulator](src/simulation.js) resolve edge pairings, orientation, inventory, and goals. [Advanced rules](src/advanced.js) handle portals, gravity, switches, and mirrored boards. |
| Verification | Breadth-first search treats position, orientation, and other relevant puzzle data as part of the state. The legacy validator also tracks patrol routes. Enemy Geometry and Anomaly Core use patrol-safe pars of **8** and **11**. |
| Creator and replay | [Share codes](src/creator-share.js) validate version, size, schema, and checksum. [Challenge replays](src/challenge-records.js) re-simulate recorded actions before playback. Ghosts leave the current run untouched. |
| Offline play | The [service worker](sw.js) caches the game and its feature modules as a scoped release. [Campaign saves](src/save.js), drafts, Observatory choices, and challenge records use separate browser storage keys. |

[Architecture diagram](release/portfolio/architecture.svg) · [Case study](release/portfolio/case-study.md) · [Release QA notes](release/reports/qa.md)

### Build and verify

```sh
npm test
npm run build
npm run validate:legacy
npm run validate:advanced
npm run validate:campaign
npm run validate:challenges
git diff --check
```

`npm run build` writes the static game to [`dist/`](dist/). With the local server running, open [localhost:8080/dist/](http://localhost:8080/dist/). The validators cover campaign routes, advanced demos, and all 45 mastery medal outcomes. See the [deployment guide](release/deployment/README.md) for HTTPS hosting and repository-subpath checks.

## Showcase

With the local server running, open the [portfolio showcase](http://localhost:8080/showcase/) for the trailer, gallery, and engineering overview. The showcase and media live outside the game build.

[85-second trailer](release/trailer/wrap-world-trailer.mp4) · [Silent trailer](release/trailer/wrap-world-trailer-silent.mp4) · [Storyboard and transcript](release/trailer/README.md) · [Latest desktop and mobile screenshots](release/phase-12/README.md)

## Saves, privacy, and limits

- Progress and preferences stay in the current browser profile and origin. The game has no accounts or application analytics. A static host may keep request logs.
- Share links put the puzzle and any author-entered metadata in the URL fragment. Anyone who receives the link can read that information.
- Offline play needs a successful first load over HTTPS or localhost. Close all game tabs to activate a waiting release.
- Solver checks have time and state budgets. A timeout is reported as unknown. Speedrun records are local to the device and browser.
- Mobile layouts were checked with Edge emulation. Physical-device performance and a full screen-reader audit remain open.

## Credits and licensing

Developed by **Shreeya Kamath**. The [local font directory](css/fonts/) includes the SIL Open Font License notices for Inter, Space Grotesk, and JetBrains Mono. The package metadata declares MIT. A root license file has yet to be added.

Sound starts muted. Use the in-game sound switch to opt in. The first three puzzles include a skippable guide. See [the design notes](DESIGN.md) and [the browser audit](design-audit/after-v2/) for the Folded Atlas changes.
