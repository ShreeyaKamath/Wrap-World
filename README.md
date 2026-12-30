# Wrap World

**A topology puzzle game where the edges are part of the map.**

Walk off one side and land on another. Follow a twist and arrive mirrored. In Fold Atlas, you can re-stitch the map itself to open a route that did not exist before.

![Fold Atlas in split view, with a vellum puzzle map beside its curved torus](docs/screens/m5-tor-09-surface-1440.jpg)

**72 puzzles across 7 chapters** · **Daily puzzles keyed to UTC** · **Offline play**

## Play locally

Requires Node.js 22 or later.

```sh
npm start
```

Open [localhost:8080](http://localhost:8080/). Move with arrows, WASD, the D-pad, or a swipe. On touch, tap a tile to preview a route and tap again to follow it. **Z** undoes a move, **H** gives a hint, and **R** restarts the board.

Use **Split** on desktop or **3D view** on mobile to see how the map folds. The 2D board works without WebGL. Progress is saved in your browser, and the game works offline after the first successful load.

## Engineering

The deterministic [puzzle engine](src/engine/) interprets gluing words independently of the [Canvas 2D renderer](src/render2d/) and [Three.js surface view](src/render3d/). The build solves all 72 campaign boards and checks that mystery clues uniquely identify their surfaces.

```sh
npm test
npm run build
npm run solve -- bottle-11
```

The build outputs static files to `dist/`. The original campaign, Creator, and Topology Explorer are available at [`?engine=legacy`](http://localhost:8080/?engine=legacy).

To add a puzzle, follow the [level schema](src/levels/schema.js) and chapter examples in `src/levels/`. Register the level, solve it with the CLI and use the verified par. `src/ui/` wires controls and screens, and `src/save/` handles campaign progress and migration.

## Credits

Wrap World uses Three.js and the fonts credited in [LICENSES](LICENSES). The game is released under the [MIT license](LICENSE).

[Design](docs/DESIGN.md) · [Engine](docs/ENGINE.md) · [Release checklist](docs/RELEASE-CHECKLIST.md) · [M7.1 verification](docs/M7.1-NOTES.md)
