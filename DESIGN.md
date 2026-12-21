# The Folded Atlas

Wrap World uses parchment and ink for reading, atlas blue for primary actions and connected edges, and persimmon for warm markers. Fraunces sets display text. Atkinson Hyperlegible Next sets interface text. Both fonts and their licenses ship locally.

## Shared components

`css/atlas-tokens.css` defines the colors, spacing unit, corner radius, elevation, timing, and seam pattern. `css/folded-atlas.css` applies them to controls, sheets, dialogs, route nodes, and the game HUD.

- **Seam strip.** The recurring blue and persimmon pattern marks page and board boundaries. Board echoes use the current edge mapping and appear only on revealed connected edges. Dark echoes indicate blocked destinations.
- **Topology badge.** Paired arrows show connected axes. An extra opposing arrowhead marks a reversed pairing. The surface name stays visible beside the diagram.
- **Route nodes.** A dashed square marks a lock, a double ring marks a perfect clear, and an outline shows the current stop. Text identifies each state.
- **Motion.** Pages turn around a shallow hinge. Existing board motion carries the explorer off one edge and back in through the paired edge. Reduced motion removes page movement while keeping the seam and topology cues visible.

## Screen changes

| Screen | Change and purpose |
| --- | --- |
| Home | Play stays prominent. Chapter and star totals show where the player is on the journey. |
| Puzzle | The diagram, move count, and sound toggle sit together. Echo strips preview edge destinations. |
| World Map | Distinct route marker shapes and an inked current stop help players scan progression. |
| Explorer | The torus opens first so the fold control is immediately available. |
| Observatory | The controls use the shared sheet and seam treatment. The room stays interactive. |
| Creator | The edit tools use the shared controls and paper surfaces. The selected brush uses atlas blue. |
| Challenges and labs | The Daily Star receives a stronger treatment. Lab and trial controls share the atlas palette. |

Baseline and updated browser captures are in `design-audit/before/` and `design-audit/after/`.

## Second pass

The first three campaign boards use a compact guide with Mochi and a mouse crossing a paired seam. Level 1 introduces movement on a flat board. Levels 2 and 3 show the wrap. A skip or a seam crossing on level 3 records `onboardingSeen`. Reduced motion keeps the guide still.

Each chapter has an ink color and a ruled board surround with its own angle and spacing. The map uses matching chapter ink. Ambient audio uses ten existing Web Audio chord palettes. Sound defaults to muted and the player’s preference persists. The synthesis module loads on the first sound-enabled gesture.

The follow-up report and its browser measurements live in [after-v2](design-audit/after-v2/).
