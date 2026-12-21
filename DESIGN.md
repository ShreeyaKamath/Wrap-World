# The Paper World Diorama

Wrap World presents each puzzle as a clay-tile miniature. A warm beacon and paired seams give the board its orientation. A small level label and tactile control dock leave the center of the screen to the puzzle.

[Art direction, biome palettes, and layouts](DESIGN-BRIEF.md)

## System

- `css/diorama-tokens.css` defines the interface palette, Fraunces and Atkinson typography, elevation, sizes, and motion timings. The app uses the existing self-hosted font files.
- `src/diorama-biomes.js` supplies ten palettes. Play and Atlas panels use the sky and horizon colors. The physical renderer uses the clay, wall, and beacon colors with a warm directional light and cool fill.
- The dock uses icon-first controls with visible focus, accessible names, and browser tooltips. Hint has a warm fill. The current topology stays beside Moves and Par. Locked and mastered map stops use different shapes.
- The world reveals a landing ring when the explorer stands beside a known seam. Crossing emits paired rings and instanced paper scraps. The scraps are decorative and do not take part in the simulation.
- The title room loads its 3D scene on interaction. A lightweight illustration stays visible during startup or if WebGL is unavailable. The first three puzzles keep the skippable movement and seam guide.
- Torus, cylinder, and Möbius models can be scrubbed with the Explorer’s fold slider. The projective plane and Klein bottle use connection diagrams. The existing marker-tracing tool follows committed moves.
- Audio starts muted for new players. Settings, saved preferences, chapter palettes, and the lazy Web Audio engine come from the existing audio system.

## Motion

The entry fold, ring and button effects use CSS transforms and opacity. The desktop pointer ring follows a mouse with a short delay. Reduced motion suppresses the entry fold, clouds, pointer ring, input ripples, and shader-side seam effects. The core simulation, keyboard controls, and direction pad remain available.

## Screens and evidence

| Screen | Evidence |
| --- | --- |
| Title | [Desktop](design-audit/after-v3/home-1440x900.jpg) · [Small phone](design-audit/after-v3/home-360x640.jpg) |
| Play | [Short desktop](design-audit/after-v3/board-1024x600.jpg) · [Small phone](design-audit/after-v3/board-360x640.jpg) |
| Explorer | [Torus](design-audit/after-v3/torus-1440x900.jpg) · [Projective plane](design-audit/after-v3/projective-1440x900.jpg) |
| Atlas, Observatory and Creator | [Capture directory](design-audit/after-v3/) |

The browser audits cover Chromium. Other browser engines and physical phones still need testing.
