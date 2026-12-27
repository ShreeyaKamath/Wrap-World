# Fold Atlas engine · M2

The new engine runs as ES modules in Node. The browser continues to boot the legacy game by default and at `?engine=legacy`. The migration adapter is covered by tests and is ready for the new campaign's browser entry point.

## Data model

A level declares its domain, gluing word, rectangular tile sample grid, par target, teaching event and lesson. A square domain lists sides clockwise in **north, east, south, west** order. Each paired label occurs twice. `a^-1` means the opposite label direction and `.` means an open edge. The rectangular grid samples the four-sided domain and is allowed to have unequal row and column counts. Paired sides must have the same sample count.

`compileGluing(word, sideCount)` builds the seam table and assigns quotient vertex classes by matching paired side endpoints. The engine computes χ = vertex classes − edge classes + 1, counts open boundary circles, and combines those values with orientability to name the surface. A two-sided word `a a^-1` classifies as a sphere. M2 gameplay uses four-sided domains. The sphere digon is classification-only, and Klein gameplay uses opposite side pairs.

`initialState(board)` creates a run. `step(state, direction)` returns the next state or `null` when a crossing, wall, or door blocks it. A successful step returns `position`, `heading`, `orientation` (+1 or −1), and `crossed` with the source and destination side indices. Each transition leaves its input intact. A run keeps one predecessor per committed action for unlimited undo.

## Worked seam tables

Offsets increase clockwise around the perimeter. If an offset is reversed, offset *i* on a side of length *n* lands at perimeter offset *n − 1 − i* on its partner. The direction of travel becomes the partner side's inward normal.

### Torus · `a b a^-1 b^-1`

| Exit | Partner | Label | Reverse perimeter offset | Flip glove | Heading on arrival |
| --- | --- | --- | --- | --- | --- |
| North | South | a | Yes | No | North |
| East | West | b | Yes | No | East |
| South | North | a | Yes | No | South |
| West | East | b | Yes | No | West |

On a 5×3 grid, stepping east from (4, 0) lands at (0, 0). Five east steps return to the original tile with the same glove and a nonzero winding. The quotient has 1 vertex class and 2 edge classes, so χ = 0.

### Möbius strip · `. a . a`

| Exit | Partner | Label | Reverse perimeter offset | Flip glove | Heading on arrival |
| --- | --- | --- | --- | --- | --- |
| North | Open | | | | |
| East | West | a | No | Yes | East |
| South | Open | | | | |
| West | East | a | No | Yes | West |

On a 5×3 grid, stepping east from (4, 0) lands at (0, 2), mirrored. A lap along the middle row returns to the starting tile with the glove flipped. The quotient has 2 vertex classes and 3 edge classes, so χ = 0, with one boundary circle.

## Rules and proof

- **Loop survey.** The run tracks a marked anchor, initially the start tile. It reports contractibility separately from handedness on returning to that anchor. Cylinder, torus, and Möbius boards track signed winding. The Klein normal form keeps signed winding on both generators and reverses ordinary winding after an odd number of twisted crossings. Projective-plane winding is parity. A stitch resets the survey anchor and accumulated lift.
- **Stitches.** Each edit consumes one charge and applies only to its declared source word. It can join two open sides or toggle the sign of one occurrence in an existing pair. Undo restores the precise pre-edit state. The validator explores every forward-reachable transition after a stitch and uses reverse reachability from winning states. For a losing destination, its immediate predecessor must have a winning route.
- **Echo and light.** Every successful movement samples the departure tile. On echo boards the active ghost is the oldest of the last three samples. A beam walks the same seam table with a transported heading. It terminates at an obstruction or repeated tile-and-heading state.
- **Par.** BFS counts each committed movement or stitch as one. It keeps tile, orientation, topology, stitch budget, collected items, echo queue and any required loop state in the search key. The lesson check flags routes that finish at par or one move over par without the teaching event. Counts saturate at two. A search that hits the state budget fails validation. The build proves and replays all authored solutions before writing production files.

Run `npm run solve -- cyl-09` to print a route and its par, or `npm test` for the engine, solver, legacy save, and browser bootstrap checks.

The save adapter copies stars from the 24 original lesson IDs into the namespaced `foldAtlas` record. It retains every original star, including the expansion boards, and preserves XP, medals, preferences, and other save fields. Two fixtures come from Chrome runs of the legacy campaign. A third comes from the repository's legacy visual QA seed.

## Browser verification

Playwright completed the legacy first level and checked the saved stars at 1440×900 and 390×844 with zero console errors. A separate offline reload of `?engine=legacy` returned HTTP 200 from the service worker and accepted a keyboard move.

| View | Desktop | Mobile |
| --- | --- | --- |
| Legacy Home | [1440×900](screens/m2-legacy-home-1440.jpg) | [390×844](screens/m2-legacy-home-390.jpg) |
| Legacy game | [1440×900](screens/m2-legacy-game-1440.jpg) | [390×844](screens/m2-legacy-game-390.jpg) |
