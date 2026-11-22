import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const audio = await readFile(new URL("../src/audio.js", import.meta.url), "utf8");
const main = await readFile(new URL("../src/main.js", import.meta.url), "utf8");

for (const cue of ["move", "wrap", "bump", "predict", "collect", "scan", "phase", "unlock", "lose", "win"]) {
  assert.match(audio, new RegExp(`\\b${cue}\\(\\)`), `audio palette must define the ${cue} cue`);
}
for (const primitive of ["createDynamicsCompressor", "createBufferSource", "createBiquadFilter", "createStereoPanner"]) {
  assert.ok(audio.includes(primitive), `audio engine must use ${primitive}`);
}
for (const cue of ["predict", "collect", "scan", "phase", "unlock", "lose", "win"]) {
  assert.ok(main.includes(`sfx.${cue}()`), `gameplay must trigger the ${cue} cue`);
}

console.log("PASS layered procedural sound palette and gameplay cue wiring");
