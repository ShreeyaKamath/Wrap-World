# The Folded Universe

## Repository audit

Fold Atlas starts at `index.html`. Its UI coordinates the pure topology engine and level catalog with a Canvas 2D board and a lazy Three.js surface. The archive starts at `legacy.html` and has its own presentation, puzzles, labs, creator, observatory and challenges. Existing save adapters and the versioned service worker span the two entry points. Baseline tests and the static build passed.

The original title screen led with a small diagram. Campaign regions used nearly identical rectangles, and the legacy shell used a separate green palette. Puzzle playback already had useful stitched seam labels, a handedness marker, survey controls, accessible board descriptions and working 2D/3D synchronization. The redesign builds around those cues.

## Design system

The shared stylesheet defines midnight, ocean, slate, cream, jade, glacier and gold primitives. Semantic aliases assign them to paper, ink, interactive borders, focus and text. Shell width, gutters, hero height, focus width and shadows are component tokens. Fraunces remains the display face. Fold Atlas retains local Inter for controls, and the legacy shell retains its local Atkinson face. The existing motion settings and system preference govern animated illustration and interactions.

- **Title screen.** An original SVG island combines a playable-looking route, paper seam, beacon, Mochi and orbital construction lines. The title and one primary action anchor desktop. On mobile, the island sits above the actions. The optional Canvas torus stays lazy. Subtle pointer parallax runs on fine pointers with motion enabled.
- **World atlas.** Seven chapter colors, contour treatments, circular waypoints and genuine current, recommended and completed styles share one route layout. Native focus, labels, level names and par tooltips expose the same campaign choices.
- **Play and Daily.** Paper terrain has an edge and wall relief. Topographic framing replaces the long worksheet grid. View controls and the control sheet keep the same live game state, and Daily includes the actual UTC puzzle date. Existing move, seam, fold, echo, beacon, deduction and stitching renderers remain the functional foundation.
- **Guide, journal and utility screens.** Guide plates, journal totals, grouped Settings, and native dialog shells use the same paper and ink hierarchy. Pause, victory, recovery and credits inherit shared surfaces, buttons and focus treatments.
- **Legacy archive.** The shell consumes shared color primitives and provides a direct return link to Fold Atlas. Existing legacy screens and their interactions remain available.
- **Audio and motion.** The HUD sound button uses the existing persisted Audio setting. Dialogs reuse the existing paper-and-tone cue. Muted startup remains unchanged, and decorative pointer motion requires a fine pointer and motion enabled.

The SVG is original repository artwork under the project license. The existing Mochi sprite and font and rendering library notices remain in [LICENSES](../LICENSES).

## Scope and limits

This is a working presentation pass across both entry points. The map uses chapter-based paths and direct level launch. A new pan-and-zoom camera, anchored level preview, calendar-style Daily landing page, and interactive 3D field-guide pages are still open. Legacy screens share the palette and retain their existing layouts. The redesign retains the current character animations and procedural sound engine. It does not add character rigs, new world sound recordings, or post-processing shaders.

Campaign assets and save data were preserved at the logic layer. No level, solver, movement, scoring, daily generator, or save schema was changed.

## Verification and files

- `npm test` and `npm run build` passed on the working tree. The build validated all 72 campaign levels and their par targets.
- Chromium layout capture covers 1920×1080, 1440×900, 1366×768, 1024×768, 768×1024, 390×844 and 360×800. At each size the script opens the modern screens, clears a cylinder seam and opens 3D. It captures the additional modern and legacy screens at 1440×900 and 390×844. [Browser results](../design-audit/folded-universe/browser-results.json)
- Chromium, Firefox and WebKit core flows passed at 1440×900 and 390×844 with zero page console errors, including onboarding, stitches, deduction, Daily, settings, save import/export and 3D. [Chromium and WebKit](../design-audit/folded-universe/core-matrix.json) · [Firefox](../design-audit/folded-universe/firefox-matrix.json)
- The Chromium accessibility replay recorded zero scoped axe violations, exercised keyboard navigation, and completed the offline Daily at 1440×900 and 390×844. The flash probe recorded at most one large general pair per second and zero large red pairs across five sampled animation scenarios. [Browser audit](screens/universe-after-browser-report.json) · [Flash report](../design-audit/folded-universe/flash.json)
- A mobile Lighthouse sample of the presentation pass recorded 97 Home performance and 98 game performance, with 100 accessibility and best practices on both. The sample predates the final HUD sound button. [Lighthouse output](../design-audit/folded-universe/lighthouse-mobile.json)
- Chromium rAF measured 16.7 ms median at every sampled tier. At 4× CPU throttle, p95 was 33.3 ms for 2D and 16.8 ms for split view. These are desktop browser samples. [Frame measurements](../design-audit/folded-universe/frame-times.json)

Source changes are concentrated in the two HTML shells, the shared tokens and two stylesheets, the modern screen and renderer modules, and the offline asset manifest. New files are the hero SVG, the responsive Playwright harness, this report and local browser evidence.

## Windows run commands

Run these from the inner `wrap-world` folder.

```powershell
npm.cmd ci
npm.cmd test
npm.cmd run build
npm.cmd start
```

Open `http://localhost:8080/dist/` for the generated build or `http://localhost:8080/dist/?engine=legacy` for the archive.

[Visual reference glossary](https://lucky.graphics/speak-design/glossary/)
