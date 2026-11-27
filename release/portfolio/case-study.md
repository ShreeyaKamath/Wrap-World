# Wrap World · A topology-based puzzle universe

## The idea

In most grid puzzles a boundary stops the player. In Wrap World it can be a connection. Identify the left and right edges of a rectangle and it behaves like a cylinder. Connect both pairs and it behaves like a torus. Reverse one pairing and the crossing changes the traveller’s local orientation, as on a Möbius strip. The playable board stays flat while the viewer depicts the corresponding surface or graph.

## The engineering challenge

Two players on the same cell may have different legal futures because they have different orientation, inventory, switch phases, winding, or portal state. In mirror rooms a single command advances two boards, with a blocked move on one board allowed to leave that traveller in place. The simulator must account for those differences consistently in play, authoring, and verification.

## How it works

[Architecture diagram](architecture.svg)

- `engine.js` describes edge identification and local state transitions. `simulation.js` handles legal moves, predictions, and goal checks. `advanced.js` adds joint boards, portal chains, directional crate settling, and seam switches.
- Breadth-first search verifies shortest routes in the modeled state space. The patrol-aware validator includes patrol positions and phases. Its counterexamples explain why two legacy best-case distances differ from their effective pars. Creator checks run in a Web Worker and can report an unknown result when the search budget expires.
- Creator compiles bounded draft data into simulator inputs. WW1 share codes carry versioned JSON and a CRC-32 for corruption detection. The browser validates size, schema, and references before importing. The checksum provides no authenticity.
- Challenge replay stores ordered actions and game-relative timings with a puzzle identity and hash. Playback re-simulates actions and checks the terminal result. A speedrun ghost draws a second route without entering the current simulation.
- Campaign progress, drafts, Observatory preferences, and challenge records use separate local keys. Campaign migration retains a pre-migration backup. The service worker stages a complete release before activation to keep old tabs on a consistent asset version.

## What shipped in the build

48 campaign puzzles in ten chapters, five mechanics demos, fifteen mastery trials, six time-trial courses, and a browser-based editor with share codes. The verification suite checks all 45 mastery medal outcomes. [Gameplay screenshots](../screenshots/) · [Trailer and transcript](../trailer/README.md)

## Tradeoffs and next steps

Vanilla ES modules, Canvas 2D, CSS, Web Audio, and a Worker kept the build dependency-free. Maintaining separate state models for presentation and simulation protects correctness and makes validation easier to reproduce. Local saves and records are convenient offline and remain scoped to the browser origin. Physical-device checks, screen-reader testing, and a formal contrast review remain useful next steps before a public launch.
