# Fold Atlas · M6

The Atlas, Field Guide, and Stats open from the masthead during play. The Atlas carries the seven material palettes, shows the current and recommended boards, and lets players preview every chapter. Guide pages open as surfaces are encountered, with **Show all** for browsing every page. The projective-plane page is a **stitched diagram**. The sphere uses a two-sided diagram.

Stats shows charted boards, stars, daily streak, favourite chapter by completions, play time, and per-level bests when recorded. JSON export is local. Imports validate the format and records before replacing Fold Atlas data. Typing **RESET** clears Fold Atlas while preserving legacy progress. Victory result sharing copies only the board name, stars, and moves.

Settings apply live. Fold mode and system motion can be controlled separately. The high-contrast palette retains seam labels and patterns. Synthetic Web Audio uses the existing cue engine with gesture-only activation, separate volume controls, optional chapter ambience and music, and effects ducking during rapid moves. It downloads zero bytes of audio recordings. Device silent-switch behavior depends on the browser and operating system.

## Performance

Chrome's 4× CPU profile pointed to repeated CPU surface-point evaluation, vertex-normal recomputation, and buffer uploads during folds. Canvas 2D painting remains a cost. Fold geometry and normals now use baked GPU morph targets. Low quality uses a smaller mesh and a settled surface during seam crossings. The narrow Klein texture drops the grid and hatch lines and thickens the stitched seams.

Sample counts for the surface-point function dropped from 117 to 20 on Cylinder and 546 to 84 on Klein. Vertex-normal recomputation dropped out of the top 25 sampled functions after the change. The phone sheet also stops painting the map underneath it and redraws that map when the sheet closes.

| Matched 4× desktop split probe | Before median / p95 | After median / p95 |
| --- | ---: | ---: |
| Cylinder 10 | 16.7 / 33.3 ms | 16.7 / 16.8 ms |
| Bottle 07 (Klein) | 16.7 / 50.0 ms | 16.7 / 33.4 ms |

[Before trace summary](screens/m6-before-profile.json) · [After trace summary](screens/m6-after-profile.json). The gzipped Chrome traces are in the screenshots directory. Decompress a trace and open it in Chrome DevTools Performance. The timings are Chromium proxies. They do not measure actual phone frame rate or device thermals.

### M4 workload, re-measured

Values are median / p95 frame intervals in ms. Each cell shows M4 → M6 in the same desktop benchmark. This run found no regression above 10%.

| CPU | 2D only | Split view | Home |
| --- | --- | --- | --- |
| 1× | 16.7 / 17.0 → 16.7 / 16.9 | 16.7 / 17.0 → 16.7 / 16.9 | 16.7 / 17.1 → 16.7 / 16.8 |
| 4× | 16.7 / 16.8 → 16.7 / 16.7 | 16.7 / 33.4 → 16.7 / 16.8 | 16.7 / 16.8 → 16.7 / 16.8 |
| 6× | 33.3 / 66.7 → 16.7 / 18.0 | 33.6 / 116.7 → 16.7 / 33.3 | 16.7 / 16.8 → 16.7 / 16.8 |

[Desktop benchmark results](screens/m6-browser-default-graphics.json)

### M5 mobile workload, re-measured

Median / p95 in ms at 390×844. The 4× comparison uses the same uninstrumented frame probe as M5. The 1× M6 values use the traced repeat.

| Workload | CPU | M5 | M6 |
| --- | ---: | ---: | ---: |
| Cylinder 10 | 4× | 16.7 / 33.5 | 16.7 / 16.8 |
| Klein with echo | 1× | 16.7 / 16.8 | 16.7 / 16.9 |
| Klein with echo | 4× | 16.7 / 34.8 | 16.7 / 16.8 |
| Möbius with echo | 1× | 16.7 / 17.0 | 16.7 / 16.8 |
| Möbius with echo | 4× | 16.7 / 18.5 | 16.7 / 16.8 |

The separate 4× trace run recorded an occasional Möbius stall at 33.3 ms p95. The matching uninstrumented run met the M5 comparison. [Mobile frame probe](screens/m6-mobileplain-profile.json) · [Mobile trace summary](screens/m6-mobile-profile.json)

## Focus and keyboard

1. Home tabs from the wordmark through Atlas, Field guide, Stats, and Settings, then the play and secondary actions.
2. Atlas, guide, and stats put their Close buttons first. Atlas follows region order and ascending level numbers. The guide continues through the surface selector, Show all, Trace a seam, then Glossary.
3. Choosing a board focuses the paper map. Arrow keys move Mochi. Focusing the surface controls gives those controls priority. The phone surface sheet keeps movement and view controls available as labelled buttons.
4. Escape dismisses a dialog. Continue and Next focus the new board. Victory starts on Next, followed by Copy result and Return to atlas.
5. Settings starts with Done, then audio, motion, presentation, and Replay intro. Save issues are announced next to the Stats controls.

## First-wrap stopwatch checklist

- Ask a first-time player to open a fresh browser profile at the game URL. Give them a keyboard or a phone and avoid explaining seams in advance.
- Start the stopwatch when they activate Continue. Stop at the first seam crossing, when Mochi reappears across the board and the game announces **Wrapped**.
- Record elapsed time, input device, whether they asked for help, and the instruction or control that caused the first hesitation. Mark any skipped run as skipped.
- Repeat with at least three first-time players. Compare the median and the slowest completed time to 60 seconds. Afterward ask the player to point out the departure and arrival edges.

Human timing remains to be collected. The scripted onboarding timings in M3 are a separate measurement.

## Browser evidence and trade-offs

The Atlas uses illustrated region cards. Its complete list and Settings both scroll on a short phone viewport. The guide uses interactive diagrams for all pages, keeping the glossary and seam labels available without WebGL. Full 3D guide models and image sharing are outside this implementation.

Playwright tested keyboard navigation, the settings, local JSON export and import, invalid JSON feedback, result sharing, native audio activation and mute, and an offline daily clear at both 1440×900 and 390×844. axe found zero violations and both browser runs recorded zero console errors. Lighthouse accessibility scored 100 on all 11 audited screens at both viewports. Initial Home layout shift was 0 on desktop and 0.00016 on mobile. The colour-blind-safe palette was checked under Chrome’s deuteranopia simulation. Hardware audio mute behavior and a manual assistive-technology session are still unmeasured.

[Browser and axe report](screens/m6-browser-report.json) · [Lighthouse report](screens/m6-lighthouse-accessibility.json) · [Mobile Atlas](screens/m6-atlas-390.jpg) · [Field Guide](screens/m6-guide-1440.jpg) · [Mobile Settings](screens/m6-settings-390.jpg) · [Stats](screens/m6-stats-1440.jpg) · [Narrow Klein](screens/m6-klein-narrow-390.jpg) · [Deuteranopia simulation](screens/m6-palette-deuteranopia-390.jpg)
