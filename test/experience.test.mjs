import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { drawLinks } from "../src/sky.js";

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

globalThis.document = {
  createElementNS(_namespace, name) {
    return {
      name, attributes: {}, children: [],
      setAttribute(key, value) { this.attributes[key] = String(value); },
      append(child) { this.children.push(child); }
    };
  }
};
try {
  const chapter = ["one", "two", "three", "four"].map(id => ({ id }));
  assert.equal(drawLinks(chapter, {}).children.length, 0);
  const lines = drawLinks(chapter, { one: 3, three: 1, four: 2 }).children;
  assert.deepEqual(lines.map(line => [line.attributes.x1, line.attributes.x2]), [["0", "100"], ["200", "300"]]);
} finally {
  delete globalThis.document;
}

console.log("PASS cursor, idle-safety, seam feedback, and reduced-motion experience checks");
