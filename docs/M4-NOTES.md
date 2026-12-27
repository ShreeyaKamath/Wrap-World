# Fold Atlas · M4

The first-run route now has **Skip intro** and can be replayed from Settings. At 390 px, the guide removes background graph lines and keeps one active seam preview. Replaying the route retains existing campaign stars.

Desktop shows the grid and curved surface side by side, with Map and 3D focus controls. Mobile starts on the grid and opens the curved view as a sheet with its own movement pad. The surface supports drag, wheel or pinch zoom, flatten and refold, reset, and keyboard orbit and zoom. Its canvas is decorative to assistive technology. The flat board description remains the accessible map, and the phone sheet repeats movement announcements.

The renderer uses the existing pinned [Three.js r180](../src/vendor/three-r180/LICENSE). It imports the module when a surface is needed and precaches it in the background for offline play. The engine's seam table selects the parameterisation and determines which boundary points meet. UV textures carry the same tile coordinates, labels, and stitch patterns as the map. Trails split at the source and destination edges instead of drawing a line through the interior of a surface.

| Surface | Material | Browser captures |
| --- | --- | --- |
| Plane | Vellum | [Desktop](screens/m4-plane-1440.png) · [Mobile](screens/m4-plane-390.png) |
| Cylinder | Blue-grey wax paper | [Desktop](screens/m4-cylinder-1440.png) · [Mobile](screens/m4-cylinder-390.png) |
| Torus | Copper paper | [Desktop](screens/m4-torus-1440.png) · [Mobile](screens/m4-torus-390.png) |
| Möbius strip | Pearl paper | [Desktop fixture](screens/m4-mobius-1440.png) · [Mobile fixture](screens/m4-mobius-390.png) |
| Klein bottle | Green glass | [Desktop fixture](screens/m4-klein-1440.png) · [Mobile fixture](screens/m4-klein-390.png) |

Möbius and Klein screenshots exercise the production renderer with fixtures and do not add campaign levels. The Klein bottle is labelled as an immersion in 3D. Its self-intersections are not portals. The material and information data are available for the later Field Guide. Surfaces outside the supported opposite-edge parameterisations keep their paper maps.

- The intro unfolds in 1.7 seconds. A key or tap skips it. A wrap opens the sheet briefly and brings the paired edges together at arrival over 430 ms. A twisted crossing adds a half turn. The victory card draws the thread knot, lights stars in sequence, and lifts Mochi.
- The quality governor uses smoothed frame time. Low quality lowers the pixel ratio and turns off soft contact shadows, the goal halo, and particles. Settings offers Auto, Low and High. These effects use sprites rather than post-processing.
- Hidden and idle views stop scheduling animated frames. The renderer, textures, and geometry are disposed when leaving a level. Missing WebGL or context loss restores the map and explains what happened.

[Home desktop](screens/m4-home-1440.png) · [Home mobile](screens/m4-home-390.png) · [Intro](screens/m4-intro-mid-1440.png) · [Flatten](screens/m4-flatten-mid-390.png) · [Ordinary wrap](screens/m4-seam-mid-390.png) · [Twisted wrap](screens/m4-twisted-seam-mid-1440.png) · [Outro](screens/m4-outro-mid-390.png)

## Verification

The geometry tests sample both sides of each seam, including reversed offsets and transported orientation on Möbius and Klein cases. Browser verification plays Flat Land and Cylinder levels with the surface open at both sizes, exercises the onboarding torus, and checks the cold offline surface, context loss, and WebGL-disabled fallback.

[Playwright, axe, performance, and memory report](screens/m4-browser-report.json) · [Lighthouse accessibility](screens/m4-lighthouse-accessibility.json)

`npm test` and `npm run build` passed on the workspace. Playwright recorded zero console errors at both sizes, and the 30-run desktop sequence completed every campaign level with the surface open. axe reported zero violations, and Lighthouse accessibility scored 100 on Home and game at both sizes. The offline run installed the service worker on a fresh profile, reloaded with the network disabled, opened 3D for the first time, and won the board.

## Frame time and memory

Chromium 159 on Intel Iris Xe submitted repeated cylinder wraps at 1440×900. The display frame intervals below report median / p95 in ms, with and without CDP CPU throttling. CPU throttling on a desktop is a proxy for a real phone. It does not reproduce the phone's graphics hardware, thermals, or battery behavior.

| CPU throttle | Map only | Split view | Home | Home torus draw CPU |
| --- | ---: | ---: | ---: | ---: |
| 1× | 16.7 / 17.0 | 16.7 / 17.0 | 16.7 / 17.1 | 0.4 / 0.9 |
| 4× | 16.7 / 16.8 | 16.7 / 33.4 | 16.7 / 16.8 | 1.7 / 5.5 |
| 6× | 33.3 / 66.7 | 33.6 / 116.7 | 16.7 / 16.8 | 3.6 / 19.3 |

The separate forced-software WebGL run stalled substantially, including on the map. Its unthrottled split view measured 183.3 / 233.3 ms. Keep it separate from the hardware-accelerated results. With one warm-up level and 30 subsequent completions in one session, post-GC JavaScript heap grew from 3,735,476 to 4,702,704 bytes (+967,228 bytes, 0.92 MiB). Every exit removed the active surface canvas. This is one JS heap sample and excludes GPU memory.

[Default graphics measurements](screens/m4-browser-default-graphics.json)

## Visual trade-offs and open checks

The first mobile unfolding capture pressed against the side of the panel. The camera now backs off during the fold. The phone's surface tools can still wrap to a second row, and the Klein immersion is visually dense at 390 px. The Home model uses a faceted Canvas projection to keep its unthrottled draw within the 1 ms budget. Hardware phone frame rate and GPU memory remain unmeasured. Later chapters and the full Field Guide are outside this milestone.
