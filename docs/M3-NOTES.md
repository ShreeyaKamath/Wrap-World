# Fold Atlas · M3

Fold Atlas is the default browser game. Continue takes a new player through one move, one cylinder wrap, and one torus wrap. Flat Land and The Cylinder offer 18 campaign puzzles with saved stars, victory lessons, and a simple chapter strip. The original game is available through `?engine=legacy`.

The 2D canvas draws from the engine's committed state and a view model for seam previews, paths, echoes, and light. It uses the existing Mochi artwork and a mirrored glove glyph. The seam fold uses a 320 ms squeeze and slide with buffered movement. The frame-time governor suppresses extra particles and glow when the smoothed frame time exceeds 22 ms. Reduced-motion mode presents the move immediately. Onboarding previews the seam named by the cue, which keeps the two routes from competing for space on the torus.

Keyboard, D-pad, swipe, and two-tap path preview use the same action path. Hints progress from a general observation to a direction to a dotted route. Undo was tested across 500 moves. Settings and progress round-trip through the legacy-compatible save adapter.

## Verification

- `npm test` and `npm run build` passed on the real tree. The build checks all 19 distinct boards, including the onboarding-only torus. The earlier dirty distribution was committed before rebuilding.
- Playwright ran against `/dist/` at 1440×900 and 390×844. It completed the introduction and extra Flat Land and Cylinder levels at both sizes, then replayed solutions through the UI for all 18 campaign levels with zero console errors. Navigation to the first wrap took 695 ms on desktop and 425 ms at the phone viewport. A scripted run is faster than a human first run.
- Lighthouse accessibility scored 100 on Home and game at both sizes. axe found zero violations. Key text contrast pairs ranged from 7.44:1 to 13.54:1, and the three tested seam inks exceeded 5.7:1 on vellum. Measured direction targets were 48×48 px.
- With the network disabled after installation, the production service worker returned a 200 response and the game accepted a move. The built legacy route also reached its first board.

[Playwright and axe report](screens/m3-browser-report.json) · [Lighthouse accessibility report](screens/m3-lighthouse-accessibility.json) · [Grayscale seam check](screens/m3-after-torus-grayscale-390.png)

| View | Before | After |
| --- | --- | --- |
| Home at 1440×900 | [Legacy Home](screens/m2-legacy-home-1440.jpg) | [Fold Atlas Home](screens/m3-after-home-1440.png) |
| Game at 1440×900 | [Legacy board](screens/m2-legacy-game-1440.jpg) | [Fold Atlas board](screens/m3-after-game-1440.png) |
| Home at 390×844 | [Legacy Home](screens/m2-legacy-home-390.jpg) | [Fold Atlas Home](screens/m3-after-home-390.png) |
| Game at 390×844 | [Legacy board](screens/m2-legacy-game-390.jpg) | [Fold Atlas board](screens/m3-after-game-390.png) |

## Deferred

The Home illustration is static. The torus is an onboarding board, and a full third chapter, 3D surfaces, and additional screens are outside M3. Echo rendering is available in Canvas, with no echo puzzle in the first two chapters. The mobile torus initially showed two crossing preview paths, and the paper grid competed with the tiles on desktop. The final visuals use one onboarding preview and lighter chart ruling. Real first-run completion time and hardware frame rate remain unmeasured.
