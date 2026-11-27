# Wrap World trailer

Original browser footage and a synthesized score. The output is designed to work on mute, with all titles burned into the video. There is no spoken dialogue.

| Time | Picture and action | On-screen copy |
| --- | --- | --- |
| 0–8s | Constellation map emerges and the camera zooms | WHAT IF THE EDGE WASN’T THE END? |
| 8–18s | A playable cylinder seam crossing, then the game’s fold view | EVERY EDGE HIDES ANOTHER PATH. |
| 18–30s | Cylinder, torus, and Möbius views. A twisted crossing reverses orientation | FOLD SPACE. CHANGE PERSPECTIVE. |
| 30–43s | Portal relay, gravity plate, seam switch, synchronized mirror boards, orientation gate | ONE WORLD. ENDLESS POSSIBILITIES. |
| 43–55s | Paint the Lantern Crossing board, configure the endpoints, validate, test, and generate a share code | CREATE. SOLVE. SHARE. |
| 55–65s | Visit Mochi’s Observatory, use the telescope and window, then put Mochi to sleep | AND FIND A LITTLE MAGIC ALONG THE WAY. |
| 65–75s | Daily route, Mastery Gold, timed run, and recorded route replay | THE UNIVERSE IS YOUR PUZZLE. |
| 75–85s | Home-screen art under the end title | WRAP WORLD · Fold the edges. Rewrite the rules. · Play in your browser. |

## Reproduce locally

1. Run `npm run build` and `npm start`.
2. Start Microsoft Edge with a dedicated temporary user-data directory and `--remote-debugging-port=9337`. Headless mode works. Use a dedicated profile, since DevTools has privileged browser access.
3. Run `node release/trailer/capture.mjs`. The script uses a disposable browser context, records real browser frames, and writes JPGs into `release/screenshots/`. The default raw-frame location is the temporary `wrapworld-trailer-frames` directory. Use `WRAP_FRAMES` to change it and `WRAP_RESTORE_CHAPTER=1` to film a genuinely completed chapter in the Observatory.
4. Run `node release/trailer/assemble.mjs` with FFmpeg on PATH or set `WRAP_FFMPEG` to its executable. The FFmpeg build needs libx264, AAC and drawtext support. `WRAP_TITLE_FONT` can point to a local font if the platform defaults are unavailable.

Edge frames are sampled at 8 fps for capture reliability and duplicated to a 30 fps H.264 output. The music is generated locally by the assembly script. The silent and scored MP4s are excluded from Git staging by default, so review their size and distribution before publishing them.
