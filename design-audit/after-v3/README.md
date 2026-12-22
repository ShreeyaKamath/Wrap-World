# Paper World Diorama audit

The pre-reset capture ran from the detached source snapshot at commit `22fc2c8`. The follow-up captures use the running source app. The checked sizes were 360×640, 390×844, 768×1024, 1024×600, 1280×720, 1366×768, 1440×900, and 1920×1080.

- [Baseline captures](../before-v3/)
- [Playwright layout, input, and axe results](results.json)
- [Recorded cylinder crossing](wrap.gif)
- [Lighthouse rerun with compressed text assets](lighthouse-compressed/)

The Playwright matrix includes Home, Atlas, Cylinder Shortcut, Explorer (torus and projective plane), Observatory, Creator, Challenge Constellations, a representative mastery trial, Settings, all five lab demos, and the showcase. It does not enumerate every puzzle, saved-game condition, or open menu. The screenshots were refreshed during implementation, and some represent intermediate revisions.

The first completed Lighthouse sweep measured desktop Home at 97 and Play at 93 for performance. Mobile Home scored 71 and mobile Play scored 81. Accessibility and best practices scored 100 in those four runs. An uncompressed retry hit a DevTools protocol timeout and its score is invalid. The pilots use desktop headless Chrome and mobile emulation. Field INP and frame rate on a physical phone are unverified.

The first layout pass exposed a clipped desktop dock. The HUD now uses a reserved stage-height budget, and Play puts the opt-in direction pad and actions together at narrow widths. The later small-phone run registered a keyboard wrap and a touch move. The redundant gallery alt text reported by the first axe pass was corrected.
