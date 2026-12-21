# Folded Atlas verification

Playwright ran against the source app in the local worktree. Screenshot names identify the screen and viewport. The seven viewport sizes cover desktop, short desktop, tablet, and phone. The test opens Home, World Map, Cylinder Shortcut, the two Explorer surfaces, Observatory, and Creator through the interface.

- [Layout, axe, keyboard and frame samples](results.json)
- [Lighthouse scores](lighthouse-scores.json)
- [Playwright runner](../verify-v2.mjs)
- [Lighthouse runner](../lighthouse-v2.mjs)

The rAF probe records 40 frame intervals on the idle board and in a window that includes the keyboard-triggered wrap. This is a headless Chrome measurement with GPU acceleration disabled. It includes time spent on the result presentation when that appears during the sample.

Lighthouse used its standard desktop and mobile configurations. The board run includes navigation to Home and the click on Play. The initial desktop Home performance score was 72 and the mobile score was 54. The renderer and sprite now load when needed. The latest mobile Home report records no requests for the sprite, renderer, or synthesis module during initial navigation. Board performance varied between runs and has not met the 90 target consistently.

The saved Playwright run contains 51 captures, including two locked-chapter views. The recorded screens have zero horizontal overflow, measured board and HUD intersections, or visible enabled buttons below 44 CSS px. Axe returned zero violations in the sampled 1440px and 360px states. The 360×640 run kept the board actions visible and registered one move from a touch tap. Both input probes recorded one keyboard move. Reduced motion reported no screen or guide animations.

| Screen | Performance | Accessibility | Best practices |
| --- | ---: | ---: | ---: |
| Desktop Home | 98 | 100 | 100 |
| Desktop board | 62 | 100 | 100 |
| Mobile Home | 83 | 100 | 100 |
| Mobile board | 66 | 100 | 100 |

The final desktop sample averaged 14.1 fps idle and 14.5 fps around the wrap, with a 166.8 ms wrap p95 frame interval. The 360px sample averaged 60.0 fps idle and 40.0 fps around the wrap, with a 50.0 ms wrap p95. These are software-rendered measurements. The 60 fps target remains open.

Run the two audit scripts from the repository root with `ATLAS_CHROME` set to a local Chrome executable. Pass the absolute path of a directory containing `playwright-core` and `axe-core` to the Playwright runner. Pass a directory containing Lighthouse and its Puppeteer dependency to the Lighthouse runner. Both runners use the local server on port 8080.

## Contrast

| Token pair | WCAG contrast ratio |
| --- | ---: |
| Ink on parchment | 13.14:1 |
| Muted ink on sheet | 8.29:1 |
| White on atlas blue | 8.63:1 |
| Rust on parchment | 5.91:1 |

Locked level labels keep their text and dashed square marker at full opacity. Disabled controls in the tested board, map, Creator, and Explorer use muted ink on parchment. The automated checks cover the sampled interface states. They do not certify conformance across the app.

## Worktree provenance

The initial branch commits isolate the atlas styles and fonts, Home progress, HUD and 2D seam previews, Explorer surfaces, and the design audit. The 3D seam preview depends on the pre-existing untracked physical renderer, so its file remains in the worktree.

Pre-existing changes include the 3D renderer and chapter scenes, bundled Three.js, Mochi assets and animation, Web Audio score updates, physical campaign tests, release captures, deployment assets, generated `dist/` files, the portfolio showcase, and the release-era README rewrite. Several share files with the atlas work, including `index.html`, `src/main.js`, `src/audio.js`, `src/render.js`, `sw.js`, and `README.md`. The audit measures the combined source worktree. Some later changes still share those files and remain unstaged.
