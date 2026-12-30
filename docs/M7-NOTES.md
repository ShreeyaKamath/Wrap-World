# M7 · Fold Atlas 3.0.0

M7 hardened local saves, offline updates and recovery without adding levels or mechanics. The static build lives in `dist/`. GitHub Actions runs installation, tests and build verification for pull requests and main. Publishing is manual.

## Reliability and release budgets

| Check | Result |
| --- | --- |
| Save safety | Verified stage and read-back before promotion. The preceding record is available as a backup. Corrupt primary data is retained while the UI offers recovery or session play. Storage quota and restricted storage have a session fallback. |
| Update | A deliberately broken worker install left the previous version playable under `/games/wrap/`. A good update stayed pending during a level and activated on request from Home. The worker leaves Three.js out of its initial install and caches it after the first protected online request. |
| Error recovery | After a synthetic runtime error the recovery dialog opened and 2D play resumed in simple mode. Diagnostics contain the version, browser, selected settings and an error class. |
| First meaningful 2D play | 261,803 transferred bytes with gzip and no Three.js. |
| After opening 3D | 452,196 cumulative transferred bytes. |
| Static output | About 2.56 MB raw for the game artifact. The optional promotional showcase is excluded. |
| Cold mobile readiness proxy | 2,051 ms until Continue enabled at 390×844 with 4× CPU throttling on localhost. |
| PWA | A persistent Chromium profile reported no installability errors. Its Home and introductory game flow recorded no external requests. |

[Worker, recovery and transfer evidence](screens/m7-release-report.json) · [Persistent-profile and reflow evidence](screens/m7-installability-layout.json)

## Browser and accessibility

- The core matrix covers first run, seven chapters including stitching and deduction, daily, Settings and save import/export. Chromium and WebKit passed at both viewports with zero console errors. Firefox remained unverified because the downloaded executable disappeared from both install paths. [Browser matrix](screens/m7-browser-matrix.json)
- Chromium recorded zero scoped axe violations or console errors in the checked states at 1440×900 and 390×844. The scripted pass includes keyboard navigation, audio gesture gating and starting and finishing an offline daily puzzle. [Axe, focus and offline results](screens/m7-browser-report.json)
- Atlas Continue and Close and Settings Close were visible upon opening at 390×844. Both screens retain their content. [Measurements](screens/m7-mobile-actions.json) · [Atlas](screens/m7-sticky-atlas-390.png) · [Settings](screens/m7-sticky-settings-390.png)
- Chromium forced-colors was captured with the surface sheet open. A 720×450 CSS viewport approximated the available space at 200% zoom from 1440×900. Home and Large Text gameplay had no horizontal overflow and keyboard play reached victory. This is a reflow proxy. Browser zoom and system text scaling need manual checks. [Forced colors](screens/m7-forced-colors-390.png)
- Chromium touch emulation distinguished a tap from a swipe without scrolling or changing zoom. A board remained playable after rotating the viewport. Deuteranopia simulations cover representative straight and reversing seam pairs, a glove door and the echo board. Stitches are patterned and lettered. A formal flash-threshold measurement and an exhaustive palette-by-board pass remain open. [Touch and palette results](screens/m7-touch-palette.json)
- [Mobile navigation Lighthouse](screens/m7-lighthouse-mobile.json) measured Performance at 70 on Home and 76 in game on the final run. Both scored 100 in Accessibility and Best Practices. Earlier mobile performance runs ranged from 68 to 97 on Home and 62 to 78 in game. The 90 performance target remains open. [Lighthouse screen snapshots](screens/m7-lighthouse-accessibility.json) scored 100 in Accessibility and Best Practices in all 24 captured states.

## Performance

The governor lowers quality after sustained poor frame times and recovers after four seconds of sustained headroom. A simulated frame clock verifies the downshift deadline and hysteresis. Klein automatically uses a lighter mesh and lower backing resolution in the narrow or low-memory auto profile. At 390 px the live debug overlay reported two draw calls and the canvas backing store was 0.718 times the CSS width. Use `?perf=1` to display frame time, tier, draw calls and heap on supported browsers. [Klein low tier](screens/m7-klein-low-390.png)

Frame intervals below are median / p95 in milliseconds. Tests ran in Chromium on a desktop with CPU throttling, which is a proxy for phones. M7 samples overlapped browser QA and a soak session. Large tails occurred and the results do not establish a 25 ms target or a 10% regression bound.

| Workload | M4 | M5 | M6 | M7 |
| --- | ---: | ---: | ---: | ---: |
| Desktop Home 4× | 16.7 / 16.8 | — | 16.7 / 16.8 | 16.8 / 85.5 |
| Desktop 2D 4× | 16.7 / 16.8 | — | 16.7 / 16.7 | 16.8 / 99.1 |
| Desktop split 4× | 16.7 / 33.4 | — | 16.7 / 16.8 | 16.7 / 50.1 |
| Cylinder 4×, traced split | — | — | 16.7 / 16.8 | 16.7 / 113.8 |
| Klein 4×, traced split | — | — | 16.7 / 33.4 | 16.7 / 116.9 |
| Mobile sheet Klein 4× | — | 16.7 / 34.8 | 16.7 / 16.8 | 16.7 / 17.4 |
| Mobile sheet Möbius 4× | — | 16.7 / 18.5 | 16.7 / 16.8 | 16.7 / 20.4 |

[Desktop 1×, 4× and 6×](screens/m7-desktop-graphics.json) · [Traced Cylinder and Klein](screens/m6-msevenfinal-profile.json) · [390 px, 4×](screens/m6-msevenmobilefinal-profile.json) · [390 px, 1×](screens/m6-msevenmobileone-profile.json). Mobile Cylinder measured 16.7 / 16.9 ms at 4×. The desktop traces varied substantially between runs. The desktop traces sampled paint, 2D strokes and 3D rendering. They lack isolated evidence attributing the tails to one bottleneck.

## Soak checkpoint

The initial soak recorded 183 play cycles. The last sample was at 48m 53s wall time and followed a 17m 29s collection gap. Although the original runner marked the attempt complete after a longer host interruption, the evidence does not establish an hour of active play. Between the first and last samples, post-GC JavaScript heap grew from 4.46 MB to 5.89 MB, median frame interval rose from 16.7 to 17.9 ms, and sampled p95 changed from 32.1 to 18.4 ms. There were zero recorded console errors. These endpoints include warm-up and omit GPU memory. The runner now counts active cycles separately and a repeat has started. [Initial soak samples](screens/m7-soak.json)

## Content and remaining checks

- `npm test` checked all 72 campaign boards and 500 UTC dates with their fallback variants. The level data is unchanged. `npm run build` validates the campaign and authored pars.
- [Player copy](COPY.md) inventories the campaign lessons and guide copy. A human read-aloud pass over every cue, hint and lesson remains open.
- Before publishing, follow the [release checklist](RELEASE-CHECKLIST.md) for a physical notched phone in both orientations, gestures, standalone installation, share clipboard, and a human stopwatch test from Home to first wrap. Follow the [NVDA and VoiceOver script](A11Y.md) for navigation, live announcements and recovery. The scripted browser runs do not replace those checks.
