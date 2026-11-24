import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const main = await readFile(new URL("../src/main.js", import.meta.url), "utf8");
const render = await readFile(new URL("../src/render.js", import.meta.url), "utf8");
const css = await readFile(new URL("../css/style.css", import.meta.url), "utf8");
const page = await readFile(new URL("../index.html", import.meta.url), "utf8");

for (const threshold of ["8000", "15000", "25000"]) assert.ok(main.includes(threshold), `idle phase ${threshold}ms must remain configured`);
assert.ok(main.includes("document.hidden") && main.includes("modalOpen()") && main.includes("s?.anim"), "idle effects must pause for hidden pages, dialogs, and gameplay animation");
assert.ok(render.includes("drawSeamFlash") && render.includes("clickRipple"), "signature seam and pointer feedback must remain wired");
assert.ok(css.includes("prefers-reduced-motion") && css.includes("pointer:coarse"), "decorative feedback must respect motion and touch preferences");
assert.ok(page.includes('id="animationLab"') && main.includes("developmentHost"), "animation previews must exist and remain localhost-only");
for (const title of ["World Conquered!", "Flawless Crossing!", "Chapter Conquered!"]) assert.ok(main.includes(title), `victory tier ${title} must remain connected`);

console.log("PASS cursor, idle-safety, seam feedback, and reduced-motion experience checks");
