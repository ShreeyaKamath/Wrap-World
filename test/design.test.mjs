import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const css = await readFile(new URL("../css/style.css", import.meta.url), "utf8");
const renderer = await readFile(new URL("../src/render.js", import.meta.url), "utf8");
const page = await readFile(new URL("../index.html", import.meta.url), "utf8");

for (const token of ["--floor2", "--wall2", "--acc2", "--acc-dark", "--danger2", "--lens"]) {
  assert.ok(css.includes(token), `refined palette must define ${token}`);
}
for (const method of ["drawBeacon", "drawKey", "drawCrystal", "drawDoor", "drawPhaseSwitch", "drawPrediction", "drawScanTarget", "drawGhost", "drawEnemy"]) {
  assert.ok(renderer.includes(`${method}(`), `renderer must include ${method}`);
}
assert.ok(css.includes("prefers-reduced-motion"), "refined motion must respect reduced-motion preferences");
assert.ok(page.includes('<details class="campaign-panel"'), "campaign navigation must be collapsible");
assert.ok(page.includes('class="learning-dock"'), "learning content must be separated from the gameplay cockpit");
assert.ok(page.includes('id="scanBtn"'), "tactical topology scanning must be available");
assert.ok(page.includes('id="rankName"'), "persistent player rank must be visible");

console.log("PASS refined palette, characters, motion, and spacious focus layout");
