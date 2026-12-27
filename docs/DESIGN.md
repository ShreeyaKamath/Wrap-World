# Wrap World · Fold Atlas

Mochi is a mouse cartographer finding a way home through maps whose edges are sewn together. Each chapter teaches a different way of reading the same marks on the page.

## Design pillars

1. **Insight over reflex.** Each puzzle isolates a property of its surface. The completion card names that property in one sentence.
2. **See the shape.** The grid and curved view share position, trail, and seam data. Mystery puzzles show only observed evidence until the answer is submitted.
3. **Calm and tactile.** Warm paper, ink, and stitched seams carry the information. Motion makes the joins understandable.
4. **Respect the player.** Undo has no limit, restart is immediate, and finishing never requires speed. Each tool is introduced through a safe first use.

## Existing project

The current browser app has 48 campaign levels and 12 optional Field Studies. The legacy engine uses axis flags and coordinates. Expedition rules run through a second engine. Canvas and the physical Three.js board read committed state, and the Topology Explorer already has parametric surfaces and an observation-restricted mode. The Creator, Observatory, challenges, labs, and legacy campaign remain reachable through the archive while the new campaign is built.

The app uses static ES modules, locally bundled Three.js r180, self-hosted fonts, gesture-gated Web Audio, and a scope-specific service worker. Save migration already preserves unknown properties and backs up pre-migration data. Campaign tests cover historical IDs, unlocks, and replays. The build copies source files into `dist/`. The new campaign will add a solver gate before that copy.

Playwright reached the first board from Home at 1440×900 and 390×844 with zero console errors. The current mobile layout keeps the D-pad and first-run prompt below the board, while desktop collapses the pad. The first board teaches enclosed movement and gives no preview of a joined seam. The new first-run route will introduce the joined edge directly. These captures document the starting UI.

| View | 1440×900 | 390×844 |
| --- | --- | --- |
| Home | [Desktop](screens/m1-home-1440.jpg) | [Mobile](screens/m1-home-390.jpg) |
| Game | [Desktop](screens/m1-game-1440.jpg) | [Mobile](screens/m1-game-390.jpg) |

## Domain and rules

An oriented polygon perimeter lists sides in boundary order. Each entry labels a paired side with a generator and a direction, or names an open side. Each generator occurs twice, and matching positive parameter values determines the point correspondence. Opposite signs pair sides with reversed boundary traversal and preserve handedness. Equal signs pair sides with matching boundary traversal and reverse handedness. Compile each pairing into sample-to-sample and direction maps. Reject mismatched sample counts, non-invertible pairings, or vertex links that fail the manifold test.

| Surface | Example perimeter | Euler characteristic | Boundary circles |
| --- | --- | --- | --- |
| Disk | Four open sides | 1 | 1 |
| Cylinder | `a · open · a⁻¹ · open` | 0 | 2 |
| Torus | `a b a⁻¹ b⁻¹` | 0 | 0 |
| Möbius strip | `a · open · a · open` | 0 | 1 |
| Klein bottle | `a b a⁻¹ b` | 0 | 0 |
| Projective plane | `a b a b` | 1 | 0 |
| Sphere | `a a⁻¹` on a digon | 2 | 0 |

Compute χ from vertex equivalence classes, edge classes and one face. Count boundary components in the quotient boundary graph. Classify a connected manifold using orientability, boundary count and χ together. The sphere first appears as an Explorer exhibit with a subdivided digon, independent of the rectangular gameplay grid. A hexagonal torus uses `a b c a⁻¹ b⁻¹ c⁻¹`; the same compiler consumes its side sample lists.

- **Handedness.** Apply the determinant of the seam's frame transform to the traveller's handedness. Carry movement direction separately. The glove glyph reflects handedness and doors draw the glove they accept.
- **Re-stitch.** Spend one stitch to apply a level-authored pairing change. Preview the new seam relation and surface. Commit topology, inventory, and affected path sensors atomically so one Undo restores the whole action.
- **Echoes.** An authored echo replays the previous three committed positions one step behind the traveller as a finite trail. A plate reads current ghost occupancy. Render the route and the active sample with distinct marks.
- **Loops.** Record returns to a marked tile on the same seam configuration. Report frame holonomy separately from non-contractibility. Use signed winding on cylinder and torus, parity for the projective plane, and a Klein-bottle normal form with its conjugation relation. Clear a tracked loop when re-stitching changes the quotient. Author goals only for supported invariants.
- **Deduction.** Show a probe budget and evidence ledger. A correct answer reveals side pairings and animates one witness crossing per seam type. Keep surface labels, hidden seam traces, and hints from revealing the answer early.
- **Beams.** Carry a ray's heading through the same seam transform as movement. Stop at a wall, an unpaired edge, or a repeated cell-and-heading state. Teach straightest paths without promising that a beam is the shortest route.

## Campaign

| Chapter | Levels | Teaching → twist → mastery | Material |
| --- | ---: | --- | --- |
| Flat Land | 8 | Move → read walls → undo a deliberate detour | Vellum |
| The Cylinder | 10 | First shortcut → identify open edges → route around a wall | Blue-grey wax paper |
| The Torus | 12 | Join both axes → revisit an echo → close a loop on a square or hexagon | Copper |
| The Twist | 12 | Cross once → read a glove lock → plan consecutive reversals | Pearl |
| The Bottle | 12 | Compare two claims about a seam → track holonomy → contrast Klein and projective loops | Green glass |
| The Stitcher | 12 | Open a seam → change its sign → choose the useful surface with a limited budget | Tailor's paper and rose thread |
| Cartographer’s Exam | 6 | Compare evidence → conserve probes → explain the quotient | Ink chart |

First run visits three tiny campaign boards in order: `flat-01` (one movement), `cyl-01` (one cylinder wrap), then `tor-01` (one torus wrap). A visible direction cue and immediate advance put the first wrap two movement inputs from launch. M3 must verify the under-60-second target with a real first-run session.

A level may declare up to two stitches and a list of directed edits. Each edit names an exact source word, target word and two distinct side indices. Those sides must either be open in the source and paired in the target, or already paired with the same label in both words with exactly one occurrence changing sign. Other sides must match byte for byte after token normalization. Use one stitch per edit and reject edits that leave an invalid surface or have no effect. Boards outside the Stitcher chapter have zero stitches. Stitcher boards 01–08 have one stitch each, and 09–12 have two. Undo restores the prior word, budget and all other state in one action. For each reachable action that leaves a stitch spent, the validator checks that the destination can reach a goal or its immediate predecessor can reach a goal after one undo. This includes moves made after stitching, remaining charges, positions, locks and other active rules.

Each campaign declaration includes a stable ID, domain shape and sides, tiles, item and goal rules, expected par, and lesson. The deterministic solver replays its own solution through the public action API. A versioned UTC date seed selects a daily board from validated templates with a bounded retry count and a guaranteed solvable fallback.

### Level plan

Side order on squares is north, east, south, west. A dot marks an open side. The Exam words are author-only. Targets for chapters 3–7 are provisional until their layouts are authored and proved.

| ID | Chapter | Domain | Gluing word | New idea | Role | Par target | Lesson |
| --- | ---: | --- | --- | --- | --- | ---: | --- |
| flat-01 | 1 | Square | `· · · ·` | First run · Step beside the beacon | teach | 1 | A step moves between neighboring tiles. |
| flat-02 | 1 | Square | `· · · ·` | Turn a corner | twist | 2 | An open edge ends the map. |
| flat-03 | 1 | Square | `· · · ·` | Take a wall detour | master | 4 | A wall changes the shortest available route. |
| flat-04 | 1 | Square | `· · · ·` | Choose an opening | teach | 3 | Two nearby tiles can be separated by a wall. |
| flat-05 | 1 | Square | `· · · ·` | Follow a bent passage | twist | 4 | A route can turn while staying on a flat map. |
| flat-06 | 1 | Square | `· · · ·` | Compare two corridors | master | 4 | Counting steps distinguishes routes that look equally long. |
| flat-07 | 1 | Square | `· · · ·` | Cross a divided room | teach | 5 | A doorway connects parts of the same map. |
| flat-08 | 1 | Square | `· · · ·` | Read the whole map | master | 6 | An open boundary never provides a shortcut. |
| cyl-01 | 2 | Square | `· a · a^-1` | First run · Cross once | teach | 1 | The right and left edges meet on a cylinder. |
| cyl-02 | 2 | Square | `· a · a^-1` | Wrap and turn | twist | 2 | A seam crossing can replace several ordinary steps. |
| cyl-03 | 2 | Square | `· a · a^-1` | Wrap from either side | master | 2 | The two directions through a seam undo each other. |
| cyl-04 | 2 | Square | `· a · a^-1` | Find a useful row | teach | 3 | An ordinary seam returns you in the same row. |
| cyl-05 | 2 | Square | `· a · a^-1` | Route around an obstruction | twist | 3 | A wall beside one landing can send you to another row. |
| cyl-06 | 2 | Square | `· a · a^-1` | Compare open and joined edges | master | 4 | A cylinder has two open boundary circles. |
| cyl-07 | 2 | Square | `· a · a^-1` | Read the return trip | teach | 4 | Crossing back through the seam returns you to the original side. |
| cyl-08 | 2 | Square | `· a · a^-1` | Trace a beam | twist | 4 | A straight beam keeps heading after crossing an ordinary seam. |
| cyl-09 | 2 | Square | `· a · a^-1` | Wind around the tube | master | 5 | A loop around a cylinder cannot shrink to a point. |
| cyl-10 | 2 | Square | `· a · a^-1` | Unroll the route | master | 6 | A cylinder route can be traced across copies of the flat map. |
| tor-01 | 3 | Square | `a b a^-1 b^-1` | First run · First torus wrap | teach | 1 | A torus joins a second pair of edges. |
| tor-02 | 3 | Square | `a b a^-1 b^-1` | Wrap in two directions | twist | 3 | A torus can wrap in either coordinate direction. |
| tor-03 | 3 | Square | `a b a^-1 b^-1` | Compare two shortcuts | master | 4 | The better seam depends on your destination. |
| tor-04 | 3 | Square | `a b a^-1 b^-1` | Return to the same tile | teach | 4 | Returning to a tile does not reveal how you got there. |
| tor-05 | 3 | Square | `a b a^-1 b^-1` | Wind horizontally | twist | 5 | A horizontal lap cannot be shrunk to a point. |
| tor-06 | 3 | Square | `a b a^-1 b^-1` | Wind vertically | master | 5 | Vertical winding is independent of horizontal winding. |
| tor-07 | 3 | Square | `a b a^-1 b^-1` | Echo the first crossing | teach | 6 | An echo marks a place you visited earlier. |
| tor-08 | 3 | Square | `a b a^-1 b^-1` | Hold a plate | twist | 6 | A past position can hold a plate while you move. |
| tor-09 | 3 | Square | `a b a^-1 b^-1` | Replace an echo | master | 7 | A moving echo holds a plate only while it occupies it. |
| tor-10 | 3 | Square | `a b a^-1 b^-1` | Combine two windings | teach | 7 | Two winding counts distinguish routes around a torus. |
| tor-11 | 3 | Hexagon | `a b c a^-1 b^-1 c^-1` | Read a hexagonal net | twist | 8 | A hexagonal net can represent the same surface as a square. |
| tor-12 | 3 | Square | `a b a^-1 b^-1` | Prove a shortest route | master | 8 | Unrolling a torus into repeated copies reveals shortcuts. |
| twist-01 | 4 | Square | `· a · a` | Meet the mirror | teach | 3 | A twisted seam reverses your handedness. |
| twist-02 | 4 | Square | `· a · a` | Read the glove | twist | 3 | The glove shows what a mirrored traveller can open. |
| twist-03 | 4 | Square | `· a · a` | Find the mirrored row | master | 4 | A half twist reverses the order of landing tiles. |
| twist-04 | 4 | Square | `· a · a` | Undo a twist | teach | 4 | Crossing back restores both your tile and handedness. |
| twist-05 | 4 | Square | `· a · a` | Walk through a glove door | twist | 5 | A handedness lock checks which way your glove faces. |
| twist-06 | 4 | Square | `· a · a` | Choose a crossing direction | master | 5 | Either direction through the same twisted seam flips the glove. |
| twist-07 | 4 | Square | `· a · a` | Flip twice | teach | 6 | Two reversals restore your original handedness. |
| twist-08 | 4 | Square | `· a · a` | Trace a reversed beam | twist | 6 | A beam's heading is transported with the local frame. |
| twist-09 | 4 | Square | `· a · a` | Use an echo on the strip | master | 7 | A plate reads occupancy even when its traveller is mirrored. |
| twist-10 | 4 | Square | `· a · a` | Close a one-sided loop | teach | 7 | One lap can return you to the same tile with a flipped glove. |
| twist-11 | 4 | Square | `· a · a` | Compare two laps | twist | 8 | Two laps restore the glove while still winding around the strip. |
| twist-12 | 4 | Square | `· a · a` | Restore your handedness | master | 8 | Route and handedness both matter on a Möbius strip. |
| bottle-01 | 5 | Square | `a b a^-1 b` | Read the two pairings | teach | 3 | A Klein bottle joins both pairs of edges and twists one. |
| bottle-02 | 5 | Square | `a b a^-1 b` | Choose the reversing seam | twist | 3 | Only one of its two seams flips the traveller. |
| bottle-03 | 5 | Square | `a b a^-1 b` | Combine ordinary and twisted crossings | master | 4 | A closed surface can support ordinary and reversing paths. |
| bottle-04 | 5 | Square | `a b a^-1 b` | Follow a transported beam | teach | 4 | A beam follows its local straight direction after a crossing. |
| bottle-05 | 5 | Square | `a b a^-1 b` | Close a reversing loop | twist | 5 | A closed path with flipped handedness cannot shrink to a point. |
| bottle-06 | 5 | Square | `a b a^-1 b` | Compare the order of loops | master | 5 | Going around a reversing loop can reverse another loop's winding. |
| bottle-07 | 5 | Square | `a b a^-1 b` | Use an echo after a twist | teach | 6 | An echo can occupy a tile on either side of a twisted seam. |
| bottle-08 | 5 | Square | `a b a b` | Enter the projective plane | twist | 6 | The projective plane pairs both axes with a twist. |
| bottle-09 | 5 | Square | `a b a b` | Compare two twists | master | 7 | Two twists restore handedness. |
| bottle-10 | 5 | Square | `a b a b` | Test loop parity | teach | 7 | On the projective plane, twice around a generator can shrink to a point. |
| bottle-11 | 5 | Square | `a b a b` | Compare Klein and projective loops | twist | 8 | Two laps around a Klein generator can remain non-contractible. |
| bottle-12 | 5 | Square | `a b a b` | Prove the surface | master | 8 | Crossing behavior reveals properties that the flat map cannot show. |
| stitch-01 | 6 | Square | `· a · a^-1` | Join the open pair | teach | 3 | Sewing the open circles of a cylinder makes a closed surface. |
| stitch-02 | 6 | Square | `· a · a^-1` | Preview a torus | twist | 3 | An ordinary second join makes a torus. |
| stitch-03 | 6 | Square | `a b a^-1 b^-1` | Reverse a pairing | master | 4 | Reversing a seam changes its effect on handedness. |
| stitch-04 | 6 | Square | `a b a^-1 b^-1` | Make a Klein bottle | teach | 4 | One twisted pair and one ordinary pair give a Klein bottle. |
| stitch-05 | 6 | Square | `· a · a^-1` | Undo a stitch | twist | 5 | Undo can restore a previous quotient and refund its stitch. |
| stitch-06 | 6 | Square | `· a · a^-1` | Save a stitch for later | master | 5 | The same edit can be useful at different points along a route. |
| stitch-07 | 6 | Square | `· a · a^-1` | Pair around a blocked landing | teach | 6 | Changing a seam changes which tiles become neighbors. |
| stitch-08 | 6 | Square | `· a · a^-1` | Change a beam route | twist | 6 | A ray follows the new identifications after a stitch. |
| stitch-09 | 6 | Square | `· a · a^-1` | Use a stitched echo plate | master | 7 | A new connection lets you place an echo where it was unreachable. |
| stitch-10 | 6 | Square | `· a · a^-1` | Compare two legal edits | teach | 7 | Different valid pairings can offer different routes. |
| stitch-11 | 6 | Square | `· a · a^-1` | Sequence two stitches | twist | 8 | Two local edits can change the surface in different ways. |
| stitch-12 | 6 | Square | `· a · a^-1` | Choose the quotient | master | 8 | The right surface can make a route shorter than any walk on the original board. |
| exam-01 | 7 | Square | `· a · a^-1` | Identify a cylinder | teach | 3 | A cylinder has one joined pair of edges and one open pair. |
| exam-02 | 7 | Square | `a b a^-1 b^-1` | Identify a torus | twist | 3 | A torus has two ordinary joined pairs. |
| exam-03 | 7 | Square | `· a · a` | Identify a Möbius strip | master | 4 | A Möbius strip has one twisted join and an open boundary. |
| exam-04 | 7 | Square | `a b a^-1 b` | Identify a Klein bottle | teach | 4 | A Klein bottle has one ordinary join and one twisted join. |
| exam-05 | 7 | Square | `a b a b` | Identify the projective plane | twist | 5 | Two twisted joins distinguish the projective plane in this atlas. |
| exam-06 | 7 | Square | `a b a^-1 b` | Explain the distinguishing clue | master | 5 | The most informative probe is one that separates the remaining possibilities. |

## Visual identity and screen map

Use ink night around the board and warm vellum inside it. Saffron marks the next action or goal, verdigris marks a regular seam, and rose thread marks a twist. Give regular, twisted, and open sides solid, cross-stitched, and broken strokes plus distinct SVG marks. Set titles and counters in Fraunces and controls in Inter. Use 48px minimum hit areas. Consolidate new styles around one tokens file as screens migrate. Preserve the existing character art and expressive poses.

[Proposed tokens](fold-atlas-tokens.css) · [Icon studies](fold-atlas-icons.svg)

- **Home** shows one Continue action beside rotating folded paper. Secondary routes lead to Atlas, Daily, Field Guide, Settings, Stats, and Archive.
- **Atlas and level picker** show the seven regions, chapter progress, and symbol-labelled lock and mastery states. A list view offers the same destinations.
- **Game** pairs flat and curved views with one quiet status panel. On phones the flat board comes first and the curved view is one tap away. Pause exposes restart, settings, and return to Atlas. Keyboard, D-pad, swipe, and tap-preview share the action API. A handed-layout preference swaps the tool rail.
- **Victory** shows moves versus par, stars, the lesson, and one Next action. **Field Guide** offers labelled diagrams, replay examples, and a three-step hint ladder from observation through a concrete next action.
- **Settings, Stats, and Daily** include labelled empty, loading, offline, and error states as applicable. Offer text scale, volume, calm motion, and visible focus.

## Technical plan

Use `src/engine/` for pure seam compilation, state transitions and bounded search, `src/levels/` for declarations and daily generation, `src/render2d/` and `src/render3d/` for shared view-model consumers, and `src/ui/`, `src/audio/`, and `src/save/` for browser services. Keep legacy entry points until equivalent routes ship. Extend `wrapworld.v2` with a namespaced campaign record, preserve existing IDs and settings, and test legacy, fresh, malformed, and future-version data. Keep old and new daily records distinct.

Use vendored Three.js for fold, orbit, zoom, and flatten. Render movement immediately and cancel or retarget in-flight presentation when another action commits. Fall back to labelled 2D seam diagrams if WebGL is unavailable. Calm mode uses fades and static outlines. Govern pixel ratio, contact shadows and particle counts from measured frame time. Keep audio sparse, locally delivered, and activated by a gesture. Cache every runtime file required for a fresh offline reload.

## Milestones and acceptance

1. **Design.** Review this brief, token proposal, and vector icon studies. Capture the current browser baseline.
2. **Engine.** Compile gluing words, validate pairings, test movement and orientation round trips, Euler characteristic, and deterministic solver replays.
3. **First chapters.** Ship a complete 2D route from first run to Flat Land and Cylinder victory. Test keyboard, touch and undo.
4. **3D.** Ship synchronized views, short interruptible folds and intro/outro motion, with static and reduced-motion paths.
5. **Campaign.** Author and prove all 72 levels and the daily generator. Introduce each rule with teaching, twist and mastery puzzles.
6. **Screens.** Ship Atlas, Field Guide, Settings, Stats, onboarding and audio. Check shallow viewport and small-phone layouts.
7. **Release.** Measure Home and game with Lighthouse, target performance and accessibility ≥90, audit contrast and focus, measure frame time on a representative device, verify installed offline play, and update README and CHANGELOG.

Each milestone gets a reviewable commit and Playwright captures at 1440×900 and 390×844. Check console errors and inspect images before closing the milestone.
