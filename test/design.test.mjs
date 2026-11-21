import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const css = await readFile(new URL("../css/style.css", import.meta.url), "utf8");
const renderer = await readFile(new URL("../src/render.js", import.meta.url), "utf8");

for (const token of ["--floor2", "--wall2", "--acc2", "--acc-dark", "--danger2", "--lens"]) {
  assert.ok(css.includes(token), `refined palette must define ${token}`);
}
for (const method of ["drawBeacon", "drawKey", "drawCrystal", "drawDoor", "drawPrediction", "drawGhost", "drawEnemy"]) {
  assert.ok(renderer.includes(`${method}(`), `renderer must include ${method}`);
}
assert.ok(css.includes("prefers-reduced-motion"), "refined motion must respect reduced-motion preferences");

console.log("PASS refined palette, controls, characters, and motion design");
