import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../src/main.js", import.meta.url), "utf8");
const initialLoad = source.lastIndexOf("load(first < 0 ? 0 : first)");
const animationStart = source.lastIndexOf("loop(performance.now())");

assert.ok(initialLoad >= 0, "the initial level must be loaded");
assert.ok(animationStart > initialLoad, "the initial level must load before rendering starts");
console.log("PASS browser bootstrap order");
