# Wrap World UI/UX Audit

Audit date: 21 December 2026  
Baseline: production build of `wrap-world` v2.2.0  
Viewports: 1440 × 900 and 390 × 844

## Scope and evidence

I reviewed the README, the application shell, all CSS, and the modules for the campaign, renderer, map/atlas, challenges, Observatory, Creator, topology viewer, basic labs, advanced labs, dialogs, audio, save system, and companion behavior. I built the production app, ran the full automated suite, and inspected the current UI in a fresh Chrome profile.

The baseline build and all automated tests pass. The current game is technically substantial: it already has a 3D board, a 3D Observatory, a topology viewer, keyboard/touch input, reduced-motion support, separate audio controls, and local fonts. The redesign should preserve those strengths.

Current captures are in [`before/`](before/). They cover the main shell and both requested widths for Home, World Map, game/HUD, Topology Explorer, Observatory, Creator, Challenge Constellations, Settings, the victory state, all five advanced lab demos, all fifteen mastery trials, Math Journal, Seam Forge, and Euler Workshop. `capture-nested.mjs` is the reproducible capture harness for the nested states.

## Executive assessment

The title scene has begun to develop a point of view—the editorial serif wordmark and small floating world are memorable—but most screens revert to the same dark navy panel system. The game explains topology in copy and in its 3D models, yet its interface does not behave like topology. Seams are mainly a board rule, not the visual grammar of the product.

The result is an identity split:

- Home feels like a quiet illustrated adventure.
- The game and tools feel like a competent developer dashboard.
- Challenges feel like a generic card hub.
- The map calls itself an atlas, but behaves like a horizontal level selector.
- Creator, labs, and dialogs reuse blue rounded rectangles so heavily that objects, controls, states, and containers lose distinction.

The opportunity is not a cosmetic reskin. A wrap-native system can make navigation, spatial understanding, state, and feedback clearer at the same time.

## What feels generic

### Visual language

- Dark navy covers nearly every surface, with cyan/violet/gold used as interchangeable accents. The familiar “space dashboard” palette fits the constellation framing but does not uniquely communicate folding, gluing, reversal, or re-entry.
- Most UI is made from uniform rounded cards, pills, thin strokes, soft gradients, and glow. This flattens hierarchy: a world, a tool, a stat, a mode, and a dialog can all look like the same component at different sizes.
- The circular gradient brand mark suggests a portal, but the motif is not developed into seams, paired edges, repeating strips, or mirrored states.
- Space Grotesk/Inter/monospace are serviceable, but the body typography and large sans headings resemble many contemporary game dashboards. The serif home title is not carried into chapters, numerals, map landmarks, or victory moments.
- Generic line icons and Unicode glyphs are mixed with bespoke 3D art. Topology types lack a coherent icon family, so important mathematical distinctions are expressed mostly as text.

### Motion and feedback

- Screen changes and dialogs largely appear with fades, vertical translation, or scale. Nothing folds, rolls, stitches, or crosses a seam.
- The physical board is attractive, but its boundary still reads mostly as a frame. The opposite edge is not continuously previewed through ghost echoes, paired-edge marks, or an always-visible re-entry cue.
- Wrap feedback exists in the game logic and effects, but the interface does not make the exit/re-entry relationship legible before the move. This makes topology feel like a surprise rather than a learnable spatial rule.
- Button hover lift, glow, and card reveals are generic digital feedback. They do not yet deliver the requested toy-like squash, spring, weight, snap, and material response.

## Inconsistencies

- Home uses a characterful serif title; most interior pages use oversized heavy sans headings. The transition feels like entering a different product.
- Home’s secondary destinations are simple text/icon links on desktop and an equal grid on mobile. Challenge destinations become large cards; Observatory uses tabs plus a second horizontal control strip; Creator begins with three prominent buttons; the game uses a dense sticky application header. Navigation patterns change by feature.
- Radius, border, and surface rules are repeated across many CSS files with local hard-coded colors and sizes. There are partial variables, but no single authoritative token layer for component states, motion, elevation, or chapter theming.
- Several controls fall below the required 44 px target despite the global rule: Observatory declares 42 px buttons, 37 px workbench tabs, and 34 px hotspots; form fields in Creator use 38 px; some compact utility buttons use 36–38 px.
- State language varies. “Available,” stars, glow, opacity, outlines, disabled buttons, and lock copy are applied differently across campaign, challenges, labs, and Creator.
- The map offers “List view” and “3D atlas” as utilities, but its default constellation strip is neither a strong map nor a compact list. The selected level is mostly a rectangular outline, while locked/unlocked/mastered states lack a shared shape language.
- The game’s high-fidelity 3D pieces, the advanced lab’s flat grids, the challenge grids, and the Creator grid all represent the same world rules with different visual conventions.

## Usability findings

### Hierarchy and navigation

- Home has a clear primary Play/Continue action, which is good, but five secondary destinations still read as a largely undifferentiated menu. Current chapter and star progress are too quiet; the player sees a location label but not a motivating journey summary.
- The persistent desktop header gives World Map and Settings similar weight while progress sits in the center. On mobile it consumes valuable vertical space and can make the first content heading compete with global controls.
- Challenge Constellations presents six equal cards. Daily, weekly, mastery, records, replays, and achievements do not have equal player urgency, but the layout says they do.
- Observatory exposes two navigation layers at once (Room/Sky/Collection/Customize and many scene hotspots). The user must parse feature tabs and camera/object controls before understanding the room’s main activity.
- Creator front-loads palette, document actions, editing history, world management, grid, sizing, metadata, validation, and sharing into a long page. The mobile capture shows a workable grid but poor task staging; first-time creators receive many tools before a simple “make a solvable path” workflow.

### Map and progression

- The level map is a horizontal row inside a very large panel. It does not create a sense of travel through ten worlds, and chapter identity is limited mainly to copy and background tint.
- Level nodes are small relative to the empty panel, while four-star placeholders and status text compete beneath each node. The map spends space without improving glanceability.
- Locked, available, selected, completed, and mastered states rely too much on color, brightness, and text. Shape-plus-color cues should be explicit and consistent.
- Overall campaign progress is visible in the global header, but chapter progress, next reward, and the current route are not composed into one readable summary.

### In-game comprehension

- The 3D board dominates appropriately on desktop, but the topology itself is not equally prominent. “Flat Land” and explanatory copy identify the world; a live topology diagram is not part of the primary HUD.
- Moves and par sit beneath the board, detached from the control cluster. Undo, Hint, Restart, Camera, and Tools have almost equal styling despite very different frequency and consequence.
- The first-level guide is a text bar below the controls. It explains an input rather than using Mochi and the mouse to demonstrate cause and effect on the board.
- The edge legend and topology tools are secondary/disclosure content. Players need paired-edge previews before committing a wrap, especially in the first three levels.
- On mobile, the layout is vertically long. Although the board and direction pad are touch-friendly, status, utilities, learning content, and secondary actions can move below the immediate play area. The one-handed thumb zone is not deliberately designed.

### Topology Explorer

- The Explorer has real 3D value, but opens as a conventional modal with select fields and disclosure rows. The flat diagram and surface model do not stage a dramatic, understandable fold/unfold transformation.
- The initial Plane view is visually sparse, and core learning controls (“Compare 2D / 3D,” camera, overlays, connections) are presented as small utilities. The showpiece interaction is hidden behind ordinary form chrome.
- Explanations are accurate but text-led. Edge pairing, direction reversal, and marker continuity should be animated and directly manipulated.

### Challenges, mastery, and labs

- The five advanced demos and fifteen mastery trials are mechanically varied but visually share nearly identical blue grids and controls. The featured mechanic does not strongly alter the stage’s material or motion.
- Mastery trial headings and instructions are clear, but objective state is not shown as a live goal tracker. Medal thresholds are hidden in “View rules,” weakening mastery motivation.
- Advanced lab dialogs are narrow on mobile and require internal scrolling. Close, experiment selection, instructions, multiple boards, 3D mode, status, movement, and replay controls compete in one column.
- Math Journal’s locked cards use opacity and desaturation; the low-emphasis text becomes hard to read and the locked state is conveyed largely by visual dimming.
- Seam Forge is one of the most on-theme tools, but its boundary pairing is controlled through ordinary selects. The seams themselves should be draggable, stitched, and visibly paired around the board.

### Accessibility

Strengths already present:

- Keyboard movement is supported across game and challenge boards.
- Many icon controls have accessible names.
- Focus-visible styles, reduced-motion handling, audio preferences, semantic dialogs, and touch handling exist.
- Most primary buttons meet or exceed 44 px.

Issues to address:

- Several explicit component sizes are below 44 px, particularly Observatory hotspots/tabs and compact Creator/form controls.
- Muted text on navy cards, disabled text, locked cards, and small metadata appear at risk of failing AA at their rendered sizes. A token-level contrast audit is needed rather than screen-by-screen patches.
- Color remains a major carrier for edge type, selected state, mastery, orientation, portal, and success. Every state needs a redundant symbol, pattern, edge treatment, or label.
- Focus order is long in Creator and Observatory. Progressive disclosure and region landmarks should reduce keyboard travel.
- Some boards use arrows or glyphs as the visible piece/state with small explanatory text. Orientation and facing need a persistent shape cue that survives grayscale and low vision.
- Dense mobile dialogs use internal scrolling with controls below the fold. Sticky action bars and focus restoration should be standardized.
- Sound controls exist, but sound status should be available in the in-game HUD and onboarding without opening Settings.

## Proposed design principles

1. **The seam is the system.** Paired-edge marks, repeated strips, ghost echoes, stitches, folds, and reversals should appear in navigation, containers, loading, and play—not just on the board.
2. **Worlds are places, not color swaps.** Each chapter gets a material, ambient motion, palette shift, landmark silhouette, and music mood derived from one shared token system.
3. **Show the rule before the move.** Opposite-edge ghosts, a live topology badge, and preview paths make wrapping predictable. The first three levels should be a silent demonstration led by Mochi and the mouse.
4. **Build a tactile hierarchy.** Primary actions feel like large physical controls; frequent game controls sit in the thumb zone; secondary utilities fold into a seam drawer; destructive actions are spatially separated.
5. **Characters carry instruction.** Mochi demonstrates, reacts, and offers a hint in-world. The mouse can run across paired edges to preview re-entry. Text becomes a fallback, not the first teaching device.
6. **Shape plus color.** Edge patterns, node silhouettes, lock shapes, medal notches, and orientation marks make every state readable without relying on hue.
7. **One system, several materials.** Tokens and components remain consistent while chapter themes change texture, illustration, ambient motion, and sound.

## Three direction options

### Option A — The Folded Atlas

**Palette:** dominant parchment `#F2E6CA`, sharp atlas blue `#1746A2`, warm persimmon `#E85D3F`, with ink `#18212A` for text and deep surfaces.  
**Type:** Fraunces for titles, chapter numerals, and scores; Atkinson Hyperlegible Next for UI and body. Both self-hosted.  
**Motion language:** maps crease open, route strips roll across seams, paired edges stitch together, and screen changes turn like connected map panels. Reduced motion uses a crisp seam wipe.  
**Rationale:** Makes topology feel like a hand-built explorer’s atlas where every screen is part of one continuously folded map.

Visual character: printed cartography, linen-backed maps, deckled paper, enamel pins, inked boundary marks, tiny stamped topology diagrams. Mochi and the mouse feel like travellers leaving marks and annotations. This is the clearest fit for chapter travel and an educational-but-magical tone.

### Option B — Loopworks Toy Company

**Palette:** dominant workshop green `#173D35`, sharp signal coral `#FF5A36`, warm saffron `#F2C14E`, with cream `#FFF3D6` for high-contrast text and labels.  
**Type:** Bricolage Grotesque for expressive titles and large numerals; Source Sans 3 for UI and body. Both self-hosted.  
**Motion language:** spring-loaded slides, belt-like repeating strips, squash-and-stretch pieces, magnetic snaps, and hinged panels that physically fold into the next screen. Reduced motion uses short stepped translations.  
**Rationale:** Turns every topology rule into a legible mechanical toy, maximizing tactility, mascot personality, and satisfying play feedback.

Visual character: painted wood, rubber edges, brass pins, fabric belts, embossed symbols, chunky controls. Chapter worlds become different toy sets or workshop benches. This is the most playful and tactile option.

### Option C — Ribbon Theatre

**Palette:** dominant oxblood `#552B3A`, sharp chartreuse `#C7F464`, warm peach `#FFB38A`, with near-black plum `#1B151A` and ivory `#FFF5E8`.  
**Type:** Yeseva One for theatrical titles and numerals; Public Sans for UI and body. Both self-hosted.  
**Motion language:** continuous ribbons pass behind and in front of the viewport, scenery flips like stage flats, seams zip together, and re-entry follows a visible ribbon path. Reduced motion uses a patterned curtain cut.  
**Rationale:** Gives Wrap World a bold storybook identity in which non-orientable surfaces read as ribbons that visibly twist and return.

Visual character: cut paper, lacquered theatre props, stitched ribbon borders, spotlighted mascots, strong silhouettes. Chapter changes can be dramatic set changes. This is the most distinctive and art-directed option.

## Recommendation

**The Folded Atlas** is the strongest overall direction. It naturally supports the campaign’s travel structure, gives the world map a real organizing metaphor, makes edge identification visually explicit, and can scale from quiet onboarding to advanced mathematical tools without becoming childish. **Loopworks Toy Company** is the best choice if tactile play and mascot charm should dominate. **Ribbon Theatre** is the boldest brand statement and best emphasizes twists and orientation reversal.

## Decision gate

No production UI has been redesigned in this step. Choose **A — The Folded Atlas**, **B — Loopworks Toy Company**, or **C — Ribbon Theatre** before implementation begins.
