# Fold Atlas · M5

The campaign contains 72 boards across seven chapters. The first-run torus is also Torus 01. The 54 new boards cover two-axis wraps, gloved doors, echo plates, geodesic light, named loops, re-stitching, and six hidden-surface exams. The chapter strip and Next action use the existing Home and victory screens.

## Difficulty curve

Each mark is one board, in play order. The bar height encodes minimum actions from 1 to 11. Counts beside the plot are exact. The build checks declared par, lesson bypasses, exhaustive stitch recovery, and mystery uniqueness. Tests reject any adjacent ratio above 2× within a chapter. Explored states include the solver’s short-route check, and par excludes the survey phase.

```text
Flat Land             ▁▁▃▂▃▃▃▄      1, 2, 4, 3, 4, 4, 5, 6
The Cylinder          ▁▁▁▂▂▃▃▃▃▄    1, 2, 2, 3, 3, 4, 4, 4, 5, 6
The Torus             ▁▁▂▃▃▃▂▃▄▂▃▃  1, 2, 3, 4, 5, 5, 3, 4, 6, 3, 4, 5
The Twist             ▁▁▁▃▂▃▃▃▂▃▆█  1, 2, 2, 4, 3, 4, 5, 4, 3, 5, 9, 11
The Bottle            ▁▁▂▂▃▆▃▂▂▃▆▃  2, 2, 3, 3, 5, 9, 5, 3, 3, 5, 9, 5
The Stitcher          ▁▂▁▂▂▂▃▂▃▂▃▃  2, 3, 2, 3, 3, 3, 4, 3, 5, 3, 4, 4
Cartographer’s Exam   ▂▂▁▁▁▁        3, 3, 2, 2, 2, 2
```

## As built

| ID | Chapter | Domain | Gluing word | Solver lesson check | Role | Par | States explored | Lesson |
| --- | ---: | --- | --- | --- | --- | ---: | ---: | --- |
| flat-01 | 1 | square | `. . . .` | movement | teach | 1 | 2 | A step moves between neighboring tiles. |
| flat-02 | 1 | square | `. . . .` | movement | twist | 2 | 4 | An open edge ends the map. |
| flat-03 | 1 | square | `. . . .` | movement | master | 4 | 6 | A wall changes the shortest available route. |
| flat-04 | 1 | square | `. . . .` | movement | teach | 3 | 5 | Two nearby tiles can be separated by a wall. |
| flat-05 | 1 | square | `. . . .` | movement | twist | 4 | 6 | A route can turn while staying on a flat map. |
| flat-06 | 1 | square | `. . . .` | movement | master | 4 | 11 | Counting steps distinguishes routes that look equally long. |
| flat-07 | 1 | square | `. . . .` | movement | teach | 5 | 10 | A doorway connects parts of the same map. |
| flat-08 | 1 | square | `. . . .` | movement | master | 6 | 8 | An open boundary never provides a shortcut. |
| cyl-01 | 2 | square | `. a . a^-1` | wrap | teach | 1 | 2 | The right and left edges meet on a cylinder. |
| cyl-02 | 2 | square | `. a . a^-1` | wrap | twist | 2 | 4 | A seam crossing can replace several ordinary steps. |
| cyl-03 | 2 | square | `. a . a^-1` | wrap | master | 2 | 4 | The two directions through a seam undo each other. |
| cyl-04 | 2 | square | `. a . a^-1` | wrap | teach | 3 | 6 | An ordinary seam returns you in the same row. |
| cyl-05 | 2 | square | `. a . a^-1` | wrap | twist | 3 | 5 | A wall beside one landing can send you to another row. |
| cyl-06 | 2 | square | `. a . a^-1` | wrap | master | 4 | 7 | A cylinder has two open boundary circles. |
| cyl-07 | 2 | square | `. a . a^-1` | wrap | teach | 4 | 6 | Crossing back through the seam returns you to the original side. |
| cyl-08 | 2 | square | `. a . a^-1` | beam | twist | 4 | 6 | A straight beam keeps heading after crossing an ordinary seam. |
| cyl-09 | 2 | square | `. a . a^-1` | loop | master | 5 | 22 | A loop around a cylinder cannot shrink to a point. |
| cyl-10 | 2 | square | `. a . a^-1` | wrap | master | 6 | 8 | A cylinder route can be traced across copies of the flat map. |
| tor-01 | 3 | square | `a b a^-1 b^-1` | wrap | teach | 1 | 5 | A torus joins the top and bottom as well as the left and right. |
| tor-02 | 3 | square | `a b a^-1 b^-1` | wrap | twist | 2 | 4 | A torus can wrap in either coordinate direction. |
| tor-03 | 3 | square | `a b a^-1 b^-1` | wrap | master | 3 | 5 | The better seam depends on your destination. |
| tor-04 | 3 | square | `a b a^-1 b^-1` | loop | teach | 4 | 24 | A return to the same tile can carry a nonzero winding. |
| tor-05 | 3 | square | `a b a^-1 b^-1` | loop | twist | 5 | 28 | A horizontal lap cannot be shrunk to a point. |
| tor-06 | 3 | square | `a b a^-1 b^-1` | loop | master | 5 | 28 | Vertical winding is independent of horizontal winding. |
| tor-07 | 3 | square | `a b a^-1 b^-1` | echo | teach | 3 | 5 | Your echo follows the tiles you left three steps ago. |
| tor-08 | 3 | square | `a b a^-1 b^-1` | echo | twist | 4 | 26 | A past position can hold a plate while you move. |
| tor-09 | 3 | square | `a b a^-1 b^-1` | echo | master | 6 | 102 | The plate releases when the echo moves on. |
| tor-10 | 3 | square | `a b a^-1 b^-1` | beam | teach | 3 | 8 | The beam returns in the same row on an ordinary seam. |
| tor-11 | 3 | square | `a b a^-1 b^-1` | beam | twist | 4 | 8 | A straight beam can cross a seam without changing direction. |
| tor-12 | 3 | square | `a b a^-1 b^-1` | beam | master | 5 | 8 | Unrolling the torus shows where a seam-crossing beam will go. |
| twist-01 | 4 | square | `. a . a` | flip | teach | 1 | 4 | A twisted seam reverses your handedness. |
| twist-02 | 4 | square | `. a . a` | flip | twist | 2 | 4 | A mirrored glove opens a door marked for that hand. |
| twist-03 | 4 | square | `. a . a` | flip | master | 2 | 4 | A half twist reverses the order of landing tiles. |
| twist-04 | 4 | square | `. a . a` | flip | teach | 4 | 9 | Crossing back through a twisted seam restores your handedness. |
| twist-05 | 4 | square | `. a . a` | flip | twist | 3 | 5 | A handedness lock checks which way your glove faces. |
| twist-06 | 4 | square | `. a . a` | flip | master | 4 | 6 | Either direction through the same twisted seam flips the glove. |
| twist-07 | 4 | square | `. a . a` | flip | teach | 5 | 15 | Two reversals restore your original handedness. |
| twist-08 | 4 | square | `. a . a` | beam | twist | 4 | 5 | The beam arrives in the mirrored row after a twisted crossing. |
| twist-09 | 4 | square | `. a . a` | echo | master | 3 | 18 | A plate reads occupancy even when its traveller is mirrored. |
| twist-10 | 4 | square | `. a . a` | loop | teach | 5 | 28 | A lap can return you to the same tile with a flipped glove. |
| twist-11 | 4 | square | `. a . a` | loop | twist | 9 | 44 | Two laps restore the glove while still winding around the strip. |
| twist-12 | 4 | square | `. a . a` | loop | master | 11 | 52 | Handedness and winding measure different facts about a path. |
| bottle-01 | 5 | square | `a b a^-1 b` | flip | teach | 2 | 4 | A Klein bottle joins both pairs of edges and twists one. |
| bottle-02 | 5 | square | `a b a^-1 b` | flip | twist | 2 | 4 | One of the Klein bottle's two seam pairs flips the traveller. |
| bottle-03 | 5 | square | `a b a^-1 b` | flip | master | 3 | 5 | A route on a closed surface can use an ordinary seam and a reversing seam. |
| bottle-04 | 5 | square | `a b a^-1 b` | beam | teach | 3 | 6 | A beam carries its heading through a seam. |
| bottle-05 | 5 | square | `a b a^-1 b` | loop | twist | 5 | 28 | A closed path with flipped handedness cannot shrink to a point. |
| bottle-06 | 5 | square | `a b a^-1 b` | loop | master | 9 | 44 | Two reversing laps on a Klein bottle keep a nonzero winding. |
| bottle-07 | 5 | square | `a b a^-1 b` | echo | teach | 5 | 26 | An echo can occupy a tile on either side of a twisted seam. |
| bottle-08 | 5 | square | `a b a b` | flip | twist | 3 | 5 | The projective plane pairs both axes with a twist. |
| bottle-09 | 5 | square | `a b a b` | beam | master | 3 | 4 | A beam on the projective plane lands at the reversed edge coordinate. |
| bottle-10 | 5 | square | `a b a b` | loop | teach | 5 | 22 | A single projective-plane lap reverses handedness. |
| bottle-11 | 5 | square | `a b a b` | loop | twist | 9 | 44 | Two laps around the projective generator cancel in its winding parity. |
| bottle-12 | 5 | square | `a b a b` | beam | master | 5 | 11 | A projective seam can return a straight beam to the opposite side of the chart. |
| stitch-01 | 6 | square | `. a . a^-1` | stitch | teach | 2 | 18 | Sewing the open sides of a cylinder can make a closed surface. |
| stitch-02 | 6 | square | `. a . a^-1` | stitch | twist | 3 | 24 | An ordinary second join makes a torus. |
| stitch-03 | 6 | square | `a b a^-1 b^-1` | stitch | master | 2 | 26 | Reversing a seam changes its effect on handedness. |
| stitch-04 | 6 | square | `a b a^-1 b^-1` | stitch | teach | 3 | 40 | One twisted pair and one ordinary pair make a Klein bottle. |
| stitch-05 | 6 | square | `. a . a^-1` | stitch | twist | 3 | 16 | Undo can restore the previous quotient and return the stitch. |
| stitch-06 | 6 | square | `. a . a^-1` | stitch | master | 3 | 30 | You can walk before or after spending a stitch. |
| stitch-07 | 6 | square | `. a . a^-1` | stitch | teach | 4 | 20 | Changing a seam changes which tiles become neighbors. |
| stitch-08 | 6 | square | `. a . a^-1` | stitch | twist | 3 | 24 | A ray follows the new identifications after a stitch. |
| stitch-09 | 6 | square | `. a . a^-1` | stitch | master | 5 | 1492 | A new connection gives your echo a route across the map. |
| stitch-10 | 6 | square | `. a . a^-1` | stitch | teach | 3 | 38 | Closing and twisting a pair are different edits. |
| stitch-11 | 6 | square | `. a . a^-1` | stitch | twist | 4 | 55 | Two edits can turn a cylinder into a Klein bottle. |
| stitch-12 | 6 | square | `a b a^-1 b^-1` | stitch | master | 4 | 58 | Twisting both pairs of a closed chart changes the quotient again. |
| exam-01 | 7 | square | `. a . a^-1` | deduction + wrap | teach | 3 | 22 | A cylinder has one joined pair of edges and one open pair. |
| exam-02 | 7 | square | `a b a^-1 b^-1` | deduction + movement | twist | 3 | 13 | A torus has two ordinary joins. |
| exam-03 | 7 | square | `. a . a` | deduction + wrap | master | 2 | 17 | A Möbius strip has one twisted join and an open boundary. |
| exam-04 | 7 | square | `a b a^-1 b` | deduction + wrap | teach | 2 | 22 | A Klein bottle has one ordinary join and one twisted join. |
| exam-05 | 7 | square | `a b a b` | deduction + wrap | twist | 2 | 18 | Two twisted joins distinguish the projective plane in this atlas. |
| exam-06 | 7 | square | `a b a^-1 b` | deduction + movement | master | 2 | 19 | A useful probe separates surfaces that agree on other crossings. |

## Layout revisions and scope

- Torus 08–09 were rebuilt around a plate the echo can reach on the third beat. Torus 11 was rebuilt so the beam must cross a seam. The hexagonal net was replaced by a square torus beam board. A hexagon would need a new cell adjacency model, edge sampling, and input and surface mapping for three pairs; the four-sided engine cannot validate it as a playable map today.
- Twist 04 and 07 gained a thread pickup or lock to prevent the short route from skipping the flip. Bottle 11 now requires two signed laps with zero projective-plane winding parity. Bottle 07–09 and 12 were tuned to keep the solution-length jumps within 2×. Exam 02 and 06 teach classification through the survey and allow ordinary walking after the reveal.
- The exam gives two authored survey probes from marked coordinates. The observation budget applies before travel; guesses can be retried. The solver compares the experiment against six candidate surface models. The visual proof reveals the sewn edges alongside the evidence ledger.
- The projective plane uses a flat stitched 3D diagram. A true immersion is deferred. On the phone, the curved Klein chart still has visible overlap from the immersion, and the evidence and stitch controls make those pages longer than an ordinary board.
- The daily chart grows from a short corridor to a longer seam route across the UTC week. Offline mode selects a certified preset. Tests cover 500 dates in each mode, compare consecutive layouts, and check the weekly ramp. Day gaps pause the saved streak. Fold Atlas save format v2 adds stitch bests and daily progress while preserving the outer legacy save.

## Browser evidence

[Desktop split and mobile surface captures](screens/) · [Browser results](screens/m5-browser-report.json) · [Lighthouse accessibility](screens/m5-lighthouse-accessibility.json)

| Chapter | Desktop split | Mobile map | Mobile surface |
| --- | --- | --- | --- |
| Flat Land | [Flat 03](screens/m5-flat-03-surface-1440.jpg) | [Map](screens/m5-flat-03-map-390.jpg) | [Surface](screens/m5-flat-03-surface-390.jpg) |
| The Cylinder | [Cylinder 08](screens/m5-cyl-08-surface-1440.jpg) | [Map](screens/m5-cyl-08-map-390.jpg) | [Surface](screens/m5-cyl-08-surface-390.jpg) |
| The Torus | [Torus 09](screens/m5-tor-09-surface-1440.jpg) | [Map](screens/m5-tor-09-map-390.jpg) | [Surface](screens/m5-tor-09-surface-390.jpg) |
| The Twist | [Twist 09](screens/m5-twist-09-surface-1440.jpg) | [Map](screens/m5-twist-09-map-390.jpg) | [Surface](screens/m5-twist-09-surface-390.jpg) |
| The Bottle | [Bottle 06](screens/m5-bottle-06-surface-1440.jpg) | [Map](screens/m5-bottle-06-map-390.jpg) | [Surface](screens/m5-bottle-06-surface-390.jpg) |
| The Stitcher | [Stitch 09](screens/m5-stitch-09-surface-1440.jpg) | [Map](screens/m5-stitch-09-map-390.jpg) | [Surface](screens/m5-stitch-09-surface-390.jpg) |
| Cartographer’s Exam | [Exam 05](screens/m5-exam-05-surface-1440.jpg) | [Map](screens/m5-exam-05-map-390.jpg) | [Surface](screens/m5-exam-05-surface-390.jpg) |

## Performance and release checks

Frame intervals below are median / p95 in ms. Chromium used a 390×844 viewport and its default graphics path. The mobile surface sheet is the narrow-screen equivalent of the split view. CPU throttling is a desktop proxy for phone performance.

| Surface workload | CPU | Median / p95 |
| --- | --- | ---: |
| Cylinder 10, before mobile quality change | 4× | 16.7 / 33.4 |
| Cylinder 10, after lower mesh density and pixel ratio | 4× | 16.7 / 33.5 |
| Klein bottle with echo, Bottle 07 | 1× | 16.7 / 16.8 |
| Klein bottle with echo, Bottle 07 | 4× | 16.7 / 34.8 |
| Möbius strip with echo, Twist 09 | 1× | 16.7 / 17.0 |
| Möbius strip with echo, Twist 09 | 4× | 16.7 / 18.5 |

The Cylinder p95 did not improve in this sample. The default mobile quality now uses a smaller mesh and a pixel ratio capped at 0.85. The manual High setting is available. Surface tools fit in one row at 390 px, the Short preset is 150 ms on both views, and four rapid wraps committed without an animation queue in both browser runs. Hardware phone performance is unmeasured.

`npm test` and `npm run build` passed on the real tree. Browser play covered 10 representative boards at each viewport with the surface open and zero console errors. Lighthouse accessibility scored 100 on Home and game at both sizes, and axe reported zero violations. The offline run reloaded from the service worker, opened 3D and finished the pre-generated daily. A separate browser run completed all 72 boards in order, verified 72 star records, and checked that Undo restored the cylinder and its stitch budget. [Campaign evidence](screens/m5-campaign-continuity.json)
