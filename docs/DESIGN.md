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

A first-run side route teaches one wrap within 60 seconds. Each campaign declaration includes a stable ID, domain shape and sides, tiles, item and goal rules, expected par, and lesson. The deterministic solver replays its own solution through the public action API. A versioned UTC date seed selects a daily board from validated templates with a bounded retry count and a guaranteed solvable fallback.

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
