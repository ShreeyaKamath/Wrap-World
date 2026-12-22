# Paper World Diorama audit

The pre-reset capture ran from the detached source snapshot at commit `22fc2c8`. The follow-up captures use the running source app. The checked sizes were 360×640, 390×844, 768×1024, 1024×600, 1280×720, 1366×768, 1440×900, and 1920×1080.

- [Baseline captures](../before-v3/)
- [Playwright layout, input, and axe results](results.json)
- [Recorded cylinder crossing](wrap.gif)
- [Lighthouse rerun with compressed text assets](lighthouse-compressed/)
- [Firefox and WebKit smoke tests](browser-smoke.json)
- [Final software-rendered 3D frame probe](frame-probe.json)

The Playwright matrix includes Home, Atlas, Cylinder Shortcut, Explorer (torus and projective plane), Observatory, Creator, Challenge Constellations, a representative mastery trial, Settings, all five lab demos, and the showcase. It does not enumerate every puzzle, saved-game condition, or open menu. The screenshots were refreshed during implementation, and some represent intermediate revisions.

The first completed Lighthouse sweep measured desktop Home at 97 and Play at 93 for performance. Mobile Home scored 71 and mobile Play scored 81. Accessibility and best practices scored 100 in those four runs. An uncompressed retry hit a DevTools protocol timeout and its score is invalid. The pilots use desktop headless Chrome and mobile emulation. Field INP and frame rate on a physical phone are unverified.

The first layout pass exposed a clipped desktop dock. The HUD now uses a reserved stage-height budget, and Play puts the opt-in direction pad and actions together at narrow widths. The later small-phone run registered a keyboard wrap and a touch move. The redundant gallery alt text reported by the first axe pass was corrected.

The compressed-server follow-up recorded 99 for desktop Home, 53 for desktop Play, and 56 for mobile Home performance. Those three runs scored 100 for accessibility and best practices. The compressed mobile Play retry did not complete. Mobile Home LCP was 3.18 seconds and CLS was 0.018. Field INP was not measured.

Firefox 135 passed the keyboard wrap and fold-slider smoke tests. Playwright WebKit crashed on navigation. Safari and physical iOS and Android browsers remain unverified.

The final Chrome probe verified that Play fits at both sampled sizes and map zoom targets measure 46×46 CSS px. With the Microsoft Basic Render Driver it recorded 5.0 fps idle and 2.2 fps during the wrap at 1440×900, and 9.5 fps idle and 8.8 fps during the wrap at 360×640. The desktop wrap yielded a single frame interval, so that estimate is especially noisy. An earlier small-viewport run reached 56.1 fps during the wrap, and the runs do not establish stable 60 fps. Hardware performance remains unverified.

Soft-white text on the ten flat sky colors has a minimum contrast of 8.85:1. Muted text on the shared HUD surface measures 9.48:1. Dark ink on the Dawn Meadow primary button measures 11.09:1. These are token-pair checks. The sampled axe runs returned zero remaining violations after the gallery fix.

The [Atlas return check](atlas-return.json) used keyboard to clear Cylinder Shortcut and touch to return to the Atlas. Both runs focused the cleared node. Only the normal-motion run created a flying star. This verifies the return and its reduced-motion behavior. The expedition unlock reveal and the timed mascot hint still need dedicated browser coverage.
