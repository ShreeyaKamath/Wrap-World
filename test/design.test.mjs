import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { applyChapterArt } from "../src/chapter-art.js";
import { CAMPAIGN_CHAPTERS } from "../src/campaign.js";
import { BoardEffects, QUALITY, resolveQuality } from "../src/vfx.js";
import { explorerPose, islandExplorerPose, supportsPhysicalBoard } from "../src/physical-world.js";
import { makeMochi, makeCelestialSpirit, mochiGait, steerMochi, springMotion, MOCHI_PATH } from "../src/mochi-3d.js";
const spring = { position: 0, velocity: 0 };
assert.ok(springMotion(spring, .25, .016) > 0 && spring.position < .25);
for (let i = 0; i < 150; i++) springMotion(spring, .25, .016);
assert.ok(Math.abs(spring.position - .25) < .005);
const spirit = makeCelestialSpirit();
assert.equal(spirit.tail.skeleton.bones.length, 5);
assert.ok(spirit.triangles > 1000);
spirit.play("Sleep");
spirit.frame(.02, 1, false, false);
assert.equal(spirit.state, "Sleep");

const rest = { x: MOCHI_PATH.rest, speed: 0, yaw: 0, face: 0 };
assert.equal(steerMochi(rest, 20, .05, true).x, rest.x);
let following = rest;
for (let i = 0; i < 180; i++) following = steerMochi(following, 20, .016);
assert.ok(following.x <= MOCHI_PATH.right && following.x > MOCHI_PATH.right - .2);
assert.ok(Math.abs(following.speed) < .1);
const reverse = steerMochi(following, MOCHI_PATH.left, .016);
assert.ok(reverse.yaw > 0 && reverse.yaw < Math.PI);
assert.deepEqual([0,.1,.5,1,2].map(mochiGait), ["Idle","Slow walk","Walk","Trot","Run"]);
const mouse = makeMochi();
assert.equal(mouse.tail.skeleton.bones.length, 5);
assert.equal(mouse.body.skeleton.bones.length, 4);
assert.equal(mouse.clips.length, 16);
mouse.play("Walk");
mouse.frame(.25, .25, false, false);
assert.notEqual(mouse.root.getObjectByName("MochiLeg0").rotation.z, mouse.root.getObjectByName("MochiLeg1").rotation.z);
const held = mouse.root.getObjectByName("MochiLeg0").rotation.z;
mouse.frame(.25, .5, false, true);
assert.equal(mouse.root.getObjectByName("MochiLeg0").rotation.z, held);

assert.ok(islandExplorerPose(3099).x < 0);
assert.ok(islandExplorerPose(3100).x > 6);
assert.equal(islandExplorerPose(3100).z, islandExplorerPose(3099).z);
assert.equal(islandExplorerPose(3100).scale, 0);

assert.ok(supportsPhysicalBoard({ id: "cylinder-shortcut" }));
assert.ok(supportsPhysicalBoard({ id: "anomaly-core" }));
const seam = Object.freeze({ t: 0, dx: 1, dy: 0, fx: 8, fy: 3, tx: 0, ty: 3, wrapped: true });
const physicalState = Object.freeze({ pos: Object.freeze({ x: 0, y: 3 }), anim: seam });
assert.ok(explorerPose(physicalState, 200, 480).x > 8);
assert.ok(explorerPose(physicalState, 260, 480).x < 0);
assert.deepEqual(explorerPose(physicalState, 480, 480), { x: 0, z: 3, lift: 0, scale: 1 });
assert.deepEqual(explorerPose(physicalState, 0, 480, true), { x: 0, z: 3, lift: 0, scale: 1 });

assert.equal(resolveQuality("auto", true), "low");
assert.equal(resolveQuality("auto", false), "balanced");
assert.equal(resolveQuality("invalid", false), "balanced");
const effects = new BoardEffects();
effects.quality = QUALITY.low;
const ink = {
  calls: 0, save() {}, restore() {}, beginPath() {}, arc() {}, moveTo() {}, lineTo() {},
  stroke() { this.calls++; },
};
effects.emit(0, 0, 10, { color: "#fff", count: 100, delay: 30 });
effects.draw(ink, 39, 24, 60, false);
assert.equal(ink.calls, 0);
effects.draw(ink, 50, 24, 60, true);
assert.equal(ink.calls, 1);
ink.calls = 0;
effects.draw(ink, 50, 24, 60, false);
assert.equal(ink.calls, QUALITY.low.particles);
ink.calls = 0;
effects.draw(ink, 700, 24, 60, false);
assert.equal(ink.calls, 0);
effects.emit(1, 1, 710, { color: "#fff", count: 4 });
effects.clear();
effects.draw(ink, 720, 24, 60, false);
assert.equal(ink.calls, 0);

const properties = new Map();
const themedElement = { style: {
  setProperty: (name, value) => properties.set(name, value),
  removeProperty: name => properties.delete(name),
} };
const chapterNames = new Set(), cloudColors = new Set(), landscapes = new Set();
for (const chapter of CAMPAIGN_CHAPTERS) {
  chapterNames.add(applyChapterArt(themedElement, chapter.id));
  cloudColors.add(properties.get("--chapter-cloud"));
  landscapes.add(properties.get("--chapter-scenery"));
  assert.match(properties.get("--chapter-light"), /^#[\da-f]{6}$/);
}
assert.equal(chapterNames.size, 10);
assert.equal(cloudColors.size, 10);
assert.equal(landscapes.size, 10);
assert.equal(applyChapterArt(themedElement, null), "");
assert.equal(properties.size, 0);

const css = await readFile(new URL("../css/style.css", import.meta.url), "utf8");
const renderer = await readFile(new URL("../src/render.js", import.meta.url), "utf8");
const page = await readFile(new URL("../legacy.html", import.meta.url), "utf8");

for (const token of ["--floor2", "--wall2", "--acc2", "--acc-dark", "--danger2", "--lens"]) {
  assert.ok(css.includes(token), `refined palette must define ${token}`);
}
for (const token of ["--font-display", "--font-body", "--font-mono"]) {
  assert.ok(css.includes(token), `typography system must define ${token}`);
}
assert.ok(css.includes("text-rendering:optimizeLegibility"), "interface typography must enable legibility rendering");
assert.ok(css.includes("background-clip:text"), "level titles must use the refined display treatment");
for (const method of ["drawBeacon", "drawKey", "drawCrystal", "drawDoor", "drawPhaseSwitch", "drawPrediction", "drawScanTarget", "drawGhost", "drawEnemy"]) {
  assert.ok(renderer.includes(`${method}(`), `renderer must include ${method}`);
}
assert.ok(css.includes("prefers-reduced-motion"), "refined motion must respect reduced-motion preferences");
assert.ok(page.includes('id="mapScreen"') && page.includes('id="levelPreview"'), "campaign navigation must have a dedicated map and level preview");
assert.ok(page.includes('<details class="learning-dock"'), "learning content must be in a collapsible drawer");
assert.ok(page.includes('id="scanBtn"'), "tactical topology scanning must be available");
assert.ok(page.includes('id="rankName"'), "persistent player rank must be visible");

console.log("PASS refined palette, typography, characters, motion, and spacious focus layout");
await import("./physical-campaign.test.mjs");
