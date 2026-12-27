import assert from "node:assert/strict";
import { activateAudio, audioDefaults, normalizeAudio, pauseAudio, setAudioPreferences, setChapterAudio, setMuted, setSoundScene, sfx } from "../src/audio.js";

class Parameter {
  setValueAtTime(value) { this.value = value; }
  setTargetAtTime(value) { this.value = value; }
  exponentialRampToValueAtTime(value) { this.value = value; }
  cancelScheduledValues() {}
}
class Node {
  connect(next) { return next; }
  disconnect() { this.disconnected = true; }
}
class Source extends Node {
  frequency = new Parameter();
  start(when) { this.startAt = when; }
  stop(when) { this.stopAt = when; }
}
class AudioContext {
  static instances = [];
  destination = new Node();
  state = "running";
  sampleRate = 8000;
  currentTime = 1;
  gains = [];
  sources = [];
  constructor() { AudioContext.instances.push(this); }
  createGain() {
    const node = Object.assign(new Node(), { gain: new Parameter() });
    this.gains.push(node);
    return node;
  }
  createDynamicsCompressor() {
    return Object.assign(new Node(), Object.fromEntries(
      ["threshold", "knee", "ratio", "attack", "release"].map(key => [key, new Parameter()])
    ));
  }
  createOscillator() {
    const source = new Source();
    this.sources.push(source);
    return source;
  }
  createStereoPanner() { return Object.assign(new Node(), { pan: new Parameter() }); }
  createBuffer(_channels, size) { return { getChannelData: () => new Float32Array(size) }; }
  createBufferSource() { return this.createOscillator(); }
  createBiquadFilter() { return Object.assign(new Node(), { Q: new Parameter(), frequency: new Parameter() }); }
  async suspend() { this.state = "suspended"; }
  async resume() { this.state = "running"; }
}
globalThis.window = { AudioContext };
globalThis.document = { hidden: false };

assert.deepEqual(normalizeAudio(), audioDefaults);
assert.deepEqual(normalizeAudio({ master: 200, effects: -10, mochi: NaN, ambience: 1 }), {
  ...audioDefaults, master: 100, effects: 0
});
sfx.goal();
assert.equal(AudioContext.instances.length, 0, "cue calls cannot initialize audio");
activateAudio();
const [context] = AudioContext.instances;
assert.equal(context.sources.length, 0, "ambience starts disabled");
for (const [cue, argument] of [
  ["move"], ["bump"], ["wrap", { flipped: true, duration: .48 }], ["seam"], ["pulse"],
  ["predict"], ["missed"], ["goal"], ["win", "boss"], ["unlock"], ["constellation"],
  ["button"], ["tile"], ["menu", true], ["mochi", "HAPPY"], ["collect"], ["scan"], ["phase"], ["lose"], ["bossIntro"],
  ["landing"], ["hint"], ["restart"], ["preview"], ["portal"], ["hover"],
  ["observatory", "telescope"], ["observatory", "star"], ["observatory", "steps"], ["observatory", "sleep"]
]) {
  const before = context.sources.length;
  sfx[cue](argument);
  const started = context.sources.slice(before);
  assert.ok(started.length > 0, `${cue} should schedule a voice`);
  if (cue === "wrap") assert.ok(started.some(node => node.startAt >= context.currentTime + .2), "portal exit is delayed to meet the animation");
  if (cue === "win") assert.ok(started.some(node => node.stopAt - context.currentTime >= 2), "victory score lasts at least two seconds");
  for (const source of started) {
    source.onended();
    assert.ok(source.disconnected, `${cue} voice must disconnect`);
  }
}

const initial = context.sources.length;
for (let i = 0; i < 30; i++) sfx.wrap();
assert.equal(context.sources.length - initial, 24, "rapid sound calls are bounded by the voice cap");
for (const source of context.sources.slice(initial)) source.onended();
setMuted(true);
const silent = context.sources.length;
sfx.goal();
assert.equal(context.sources.length, silent);
assert.equal(context.gains[0].gain.value, 0);
setMuted(false);
setAudioPreferences({ master: 50, effects: 0, mochi: 0 });
sfx.goal();
assert.equal(context.sources.length, silent);
assert.equal(context.gains[0].gain.value, .4);
setAudioPreferences({ ...audioDefaults, ambience: true });
assert.ok(context.sources.length > silent, "explicitly enabled ambience schedules a phrase");
document.hidden = true;
pauseAudio();
assert.equal(context.state, "suspended");
document.hidden = false;
const paused = context.sources.length;
sfx.goal();
assert.equal(context.sources.length, paused, "visibility alone does not resume audio");
setAudioPreferences(audioDefaults);
activateAudio();
await Promise.resolve();
assert.equal(AudioContext.instances.length, 1);
assert.equal(context.state, "running");
sfx.goal();
assert.ok(context.sources.length > paused);
const beforeMusic = context.sources.length;
setAudioPreferences({ ...audioDefaults, ambience: false, playMusic: true });
assert.equal(context.sources.length - beforeMusic, 10, "music can start with ambience disabled");
const firstPhrase = context.sources.slice(beforeMusic);
setSoundScene("game");
setChapterAudio(1);
await Promise.resolve();
assert.ok(firstPhrase.every(source => source.stopAt <= context.currentTime + .65), "previous score fades on scene change");
const campaignPhrase = context.sources.length;
setChapterAudio(2);
await Promise.resolve();
activateAudio();
assert.equal(context.sources.length, campaignPhrase, "levels sharing a theme never restart it");
setAudioPreferences(audioDefaults);
pauseAudio();
console.log("PASS audio cues, mix defaults, cleanup, polyphony, and gesture-gated resume");
