let ctx;
let master;
let buses;
let muted = false;
let ambientTimer;
let musicTimer;
let scoreScene = "home", activeScore, scoreBar = 0, scoreAt = 0, scoreQueued = false;
let noiseBuffer;
let ready = false;
let bossAudio = false;
let observatoryAudio = false;
export function setObservatoryAudio(value) { observatoryAudio = Boolean(value); queueScore(); }
let currentChapter = 0;
const chapterAmbience = [
  [73.42,110,146.83], [65.41,103.83,155.56], [82.41,123.47,185],
  [55,82.41,130.81], [61.74,92.50,146.83], [55,77.78,116.54],
  [65.41,98,146.83], [73.42,110,164.81], [69.30,103.83,138.59], [55,82.41,123.47],
];
export function setChapterAudio(id) { currentChapter = Number.isInteger(id) ? id : 0; queueScore(); }
export function setSoundScene(scene) { scoreScene = scene; queueScore(); }
let bossHarmony;
const voices = new Map();
const lastCue = new Map();
const MAX_VOICES = 24;
export const audioDefaults = Object.freeze({ master: 72, effects: 70, ambient: 22, music: 26, mochi: 35, ambience: false, playMusic: false, gentle: false });
let mix = { ...audioDefaults };

export function normalizeAudio(saved) {
  const result = { ...audioDefaults };
  for (const key of ["master", "effects", "ambient", "music", "mochi"]) {
    if (Number.isFinite(saved?.[key])) result[key] = Math.max(0, Math.min(100, Math.round(saved[key])));
  }
  for (const key of ["ambience", "playMusic", "gentle"]) result[key] = saved?.[key] === true;
  return result;
}

function applyMix() {
  if (!ctx) return;
  const ramp = (node, value) => {
    node.gain.cancelScheduledValues(ctx.currentTime);
    node.gain.setTargetAtTime(value, ctx.currentTime, 0.035);
  };
  ramp(master, muted || document.hidden ? 0 : mix.master / 100 * .8);
  ramp(buses.effects, mix.effects / 100 * (mix.gentle ? .58 : 1));
  ramp(buses.mochi, mix.mochi / 100 * (mix.gentle ? .42 : 1));
  ramp(buses.ambient, mix.ambience && !mix.gentle ? mix.ambient / 100 : 0);
  ramp(buses.music, mix.playMusic ? mix.music / 100 * (mix.gentle ? .48 : 1) : 0);
}

export function setAudioPreferences(value) {
  const wasAmbient = mix.ambience && !mix.gentle && mix.ambient > 0;
  mix = normalizeAudio(value);
  applyMix();
  if (wasAmbient && (!mix.ambience || mix.gentle || mix.ambient === 0)) stopVoices("ambient", .15);
  scheduleAmbient();
  scheduleMusic();
}

export function activateAudio() {
  if (muted || typeof window === "undefined" || document.hidden) return;
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    if (!ctx) {
      ctx = new AudioContext();
      master = ctx.createGain();
      const compressor = ctx.createDynamicsCompressor();
      master.gain.value = 0;
      compressor.threshold.value = -22;
      compressor.knee.value = 18;
      compressor.ratio.value = 5;
      compressor.attack.value = 0.004;
      compressor.release.value = 0.2;
      buses = Object.fromEntries(["effects", "ambient", "music", "mochi"].map(key => {
        const bus = ctx.createGain();
        bus.gain.value = 0;
        bus.connect(compressor);
        return [key, bus];
      }));
      compressor.connect(master).connect(ctx.destination);
      applyMix();
    }
    if (!ready) applyMix();
    ready = true;
    const schedule = () => { scheduleAmbient(); scheduleMusic(); };
    if (ctx.state !== "running") ctx.resume().then(schedule, () => { ready = false; });
    else schedule();
  } catch {
    ready = false;
  }
}

export function setMuted(value) {
  muted = Boolean(value);
  applyMix();
  if (muted) stopVoices(null, .15);
  scheduleAmbient();
  scheduleMusic();
}

export function setBossAudio(value, motif) {
  bossAudio = Boolean(value);
  bossHarmony = bossAudio && motif ? motif.map(note => note / 4) : undefined;
  queueScore();
}

export function pauseAudio() {
  if (!ctx) return;
  ready = false;
  clearTimeout(ambientTimer);
  ambientTimer = undefined;
  clearTimeout(musicTimer);
  musicTimer = undefined;
  scoreAt = 0;
  stopVoices();
  applyMix();
  if (ctx.state === "running") ctx.suspend().catch(() => {});
}

function available(bus) {
  return ready && !muted && !document.hidden && mix.master > 0 && mix[bus] > 0 && voices.size < MAX_VOICES;
}

function stopVoices(bus, fade = 0) {
  if (!ctx) return;
  for (const [source, voice] of voices) {
    if (bus && voice.bus !== bus) continue;
    const stop = Math.min(voice.stop, ctx.currentTime + fade);
    if (fade) {
      const gain = voice.envelope.gain;
      if (typeof gain.cancelAndHoldAtTime === "function") gain.cancelAndHoldAtTime(ctx.currentTime);
      else gain.cancelScheduledValues(ctx.currentTime);
      gain.setTargetAtTime(0.0001, ctx.currentTime, fade / 5);
    }
    source.stop(stop);
    voice.stop = stop;
    if (!fade) voice.cleanup();
  }
}

function track(source, bus, stop, envelope, ...nodes) {
  function cleanup() {
    if (!voices.has(source)) return;
    voices.delete(source);
    for (const node of [source, envelope, ...nodes]) node.disconnect();
  }
  source.onended = cleanup;
  voices.set(source, { bus, stop, envelope, cleanup });
}

function cooldown(key, interval) {
  const now = performance.now();
  if (now - (lastCue.get(key) ?? -Infinity) < interval) return false;
  lastCue.set(key, now);
  return true;
}

function voice({ freq, end = freq, duration = 0.1, type = "sine", gain = 0.05, delay = 0, attack = 0.006, pan = 0, bus = "effects" }) {
  if (!available(bus)) return;
  const audio = ctx;
  const start = audio.currentTime + delay;
  const stop = start + duration;
  const oscillator = audio.createOscillator();
  const envelope = audio.createGain();
  const panner = typeof audio.createStereoPanner === "function" ? audio.createStereoPanner() : null;
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(Math.max(1, freq), start);
  oscillator.frequency.exponentialRampToValueAtTime(Math.max(1, end), stop);
  envelope.gain.setValueAtTime(0.0001, start);
  envelope.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), start + Math.min(attack, duration / 2));
  envelope.gain.exponentialRampToValueAtTime(0.0001, stop);
  if (panner) {
    panner.pan.value = pan;
    oscillator.connect(envelope).connect(panner).connect(buses[bus]);
  } else {
    oscillator.connect(envelope).connect(buses[bus]);
  }
  oscillator.start(start);
  oscillator.stop(stop + 0.02);
  track(oscillator, bus, stop + .02, envelope, ...(panner ? [panner] : []));
}

function noise({ duration = 0.12, gain = 0.025, delay = 0, frequency = 900, end = frequency, type = "bandpass" }) {
  if (!available("effects")) return;
  const audio = ctx;
  const start = audio.currentTime + delay;
  if (!noiseBuffer) {
    noiseBuffer = audio.createBuffer(1, audio.sampleRate, audio.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  const source = audio.createBufferSource();
  const filter = audio.createBiquadFilter();
  const envelope = audio.createGain();
  source.buffer = noiseBuffer;
  filter.type = type;
  filter.Q.value = type === "bandpass" ? 1.8 : 0.7;
  filter.frequency.setValueAtTime(frequency, start);
  filter.frequency.exponentialRampToValueAtTime(Math.max(20, end), start + duration);
  envelope.gain.setValueAtTime(Math.max(0.0002, gain), start);
  envelope.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  source.connect(filter).connect(envelope).connect(buses.effects);
  source.start(start, Math.random() * Math.max(0, .96 - duration));
  source.stop(start + duration + 0.02);
  track(source, "effects", start + duration + .02, envelope, filter);
}

function chord(notes, { delay = 0, duration = 0.32, gain = 0.026, type = "triangle", attack, bus } = {}) {
  notes.forEach((freq, index) => voice({ freq, end: freq * 1.012, duration, type, gain, delay: delay + index * 0.012, pan: (index - (notes.length - 1) / 2) * 0.25, attack, bus }));
}

function scheduleAmbient() {
  const enabled = ready && ctx?.state === "running" && !document.hidden && !muted && mix.master > 0 && mix.ambience && mix.ambient > 0 && !mix.gentle;
  if (!enabled) {
    clearTimeout(ambientTimer);
    ambientTimer = undefined;
    return;
  }
  if (ambientTimer !== undefined) return;
  const notes = bossHarmony ?? (bossAudio ? [73.42, 110, 146.83, 219.99]
    : observatoryAudio ? [65.41, 98, 130.81, 164.81] : chapterAmbience[currentChapter - 1] ?? [82.41, 123.47, 164.81, 246.94]);
  chord(notes, { duration: 11, attack: 4, gain: .022, type: "sine", bus: "ambient" });
  if (Math.random() < .45) voice({ freq: 493.88, duration: 4, attack: 1.8, gain: .009, delay: 3, bus: "ambient" });
  ambientTimer = setTimeout(() => {
    ambientTimer = undefined;
    scheduleAmbient();
  }, 9000);
}

// Original eight-bar scores. Chord degrees use semitones relative to the tonic.
const scores = {
  home: { tonic: 48, bar: 4.6, chords: [[0,7,16],[9,16,24],[5,12,21],[7,14,23]], tune: [2,1,0,1], color: "piano" },
  campaign: { tonic: 45, bar: 5.2, chords: [[0,7,16],[5,12,19],[2,9,17],[7,14,21]], tune: [1,2,1,0], color: "piano" },
  advanced: { tonic: 45, bar: 5.2, chords: [[0,7,15],[3,10,17],[5,12,20],[7,14,22]], tune: [1,0,2,1], color: "glass" },
  boss: { tonic: 43, bar: 5.6, chords: [[0,7,15],[8,15,22],[5,12,19],[7,14,20]], tune: [0,2,1,2], color: "glass" },
  observatory: { tonic: 55, bar: 4.1, chords: [[0,7,16],[4,11,19],[5,12,21],[7,14,23]], tune: [2,0,1,2], color: "box" },
  map: { tonic: 46, bar: 5.4, chords: [[0,7,16],[5,12,22],[9,16,23],[2,9,19]], tune: [2,1,2,0], color: "glass" },
  victory: { tonic: 48, bar: 5, chords: [[0,7,16],[5,12,21],[7,14,23],[0,12,19]], tune: [0,1,2,1], color: "piano" },
};
const frequency = note => 440 * 2 ** ((note - 69) / 12);
function scoreName() {
  if (scoreScene === "victory") return "victory";
  if (bossAudio) return "boss";
  if (observatoryAudio || scoreScene === "observatory") return "observatory";
  if (scoreScene === "game" || currentChapter > 0) return currentChapter >= 7 ? "advanced" : "campaign";
  return scoreScene === "map" || scoreScene === "challenge" || scoreScene === "creator" ? "map" : "home";
}
function queueScore() {
  if (scoreQueued) return;
  scoreQueued = true;
  queueMicrotask(() => { scoreQueued = false; scheduleMusic(); });
}

function scheduleMusic() {
  if (!mix.playMusic || !ready || ctx?.state !== "running" || document.hidden || muted || !mix.master || !mix.music) {
    clearTimeout(musicTimer);
    musicTimer = undefined;
    if (activeScore) stopVoices("music", .12);
    activeScore = undefined;
    scoreAt = 0;
    return;
  }
  const next = scoreName();
  if (activeScore !== next) {
    clearTimeout(musicTimer);
    musicTimer = undefined;
    stopVoices("music", .65);
    activeScore = next;
    scoreBar = 0;
    scoreAt = ctx.currentTime;
  }
  if (musicTimer !== undefined) return;
  const { tonic, bar, chords, tune, color } = scores[next];
  const delay = Math.max(0, scoreAt - ctx.currentTime);
  const voicing = chords[scoreBar % 4], variation = scoreBar % 8 >= 4;
  const pad = { bus: "music", delay, duration: bar + .35, attack: .8, gain: .037 };
  voice({ ...pad, freq: frequency(tonic - 12 + voicing[0]), pan: -.16 });
  voice({ ...pad, freq: frequency(tonic + voicing[1]), type: "triangle", gain: .019, pan: .16 });
  for (const [index, beat] of (variation ? [.07,.31,.65] : [.06,.26,.49,.76]).entries()) {
    const freq = frequency(tonic + voicing[tune[index]] + (color === "box" ? 12 : 0));
    const note = { bus: "music", delay: delay + beat * bar, pan: index % 2 ? .26 : -.22 };
    voice({ ...note, freq, duration: color === "box" ? 1.02 : 1.65, attack: .018, gain: .053 });
    if (!mix.gentle) voice({ ...note, freq: freq * (color === "glass" ? 2.76 : 2), duration: .51, attack: .021, gain: .015 });
  }
  scoreBar++;
  scoreAt = Math.max(scoreAt, ctx.currentTime) + bar;
  musicTimer = setTimeout(() => { musicTimer = undefined; scheduleMusic(); },
    Math.max(25, (scoreAt - ctx.currentTime - .11) * 1000));
}

export function captureGameAudio() {
  if (!ctx || typeof ctx.createMediaStreamDestination !== "function") return null;
  const destination = ctx.createMediaStreamDestination();
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 1024;
  const samples = new Float32Array(analyser.fftSize);
  master.connect(analyser).connect(destination);
  return { stream: destination.stream, level() {
    analyser.getFloatTimeDomainData(samples);
    let peak = 0;
    for (const sample of samples) peak = Math.max(peak, Math.abs(sample));
    return peak;
  }, release() {
    master.disconnect(analyser);
    analyser.disconnect();
    destination.stream.getTracks().forEach(track => track.stop());
  } };
}

// Kept as a small public primitive for backwards compatibility and quick sound prototyping.
export function tone(freq, duration = 0.08, type = "sine", gain = 0.06, slide = 1) {
  voice({ freq, end: freq * (slide || 1), duration, type, gain });
}

export const sfx = {
  move() {
    if (!cooldown("move", 65)) return;
    const pitch = .94 + Math.random() * .12;
    noise({ duration: .077, gain: .017, frequency: 680 * pitch, end: 260, type: "bandpass" });
    voice({ freq: 196 * pitch, end: 163 * pitch, duration: .093, attack: .013, gain: .014 });
  },
  landing(pan = 0) {
    if (!cooldown("land", 90)) return;
    voice({ freq: 172, end: 123, duration: .10, attack: .013, gain: .016, pan });
  },
  hint() {
    chord([392, 587.33], { duration: .27, attack: .027, gain: .019, type: "sine" });
  },
  restart() {
    noise({ duration: .18, gain: .013, frequency: 940, end: 370 });
    voice({ freq: 329.63, end: 261.63, duration: .22, attack: .036, gain: .017 });
  },
  preview() {
    chord([261.63, 392, 523.25], { duration: .65, attack: .08, gain: .035, type: "sine", bus: "effects" });
    if (mix.playMusic) voice({ freq: 659.25, delay: .27, duration: .62, gain: .045, bus: "music" });
    if (mix.ambience && !mix.gentle) voice({ freq: 196, delay: .1, duration: .9, attack: .31, gain: .055, bus: "ambient" });
    voice({ freq: 478, end: 431, delay: .49, duration: .15, attack: .02, gain: .028, bus: "mochi" });
  },
  undo() {
    voice({ freq: 523.25, duration: .115, attack: .016, gain: .014 });
    voice({ freq: 392, duration: .17, attack: .024, gain: .021, delay: .05 });
  },
  gravity() {
    voice({ freq: 293.66, end: 196, duration: .22, attack: .035, gain: .025 });
    noise({ duration: .095, gain: .012, frequency: 360, end: 190, type: "lowpass", delay: .1 });
  },
  crate() {
    if (!cooldown("crate", 110)) return;
    voice({ freq: 147, end: 120, duration: .1, attack: .013, gain: .02 });
  },
  wrap({ flipped = false, direction = 0, duration = .48 } = {}) {
    const pan = direction * .24;
    noise({ duration: .18, gain: .022, frequency: flipped ? 1800 : 410, end: flipped ? 330 : 2080 });
    voice({ freq: flipped ? 720 : 303, end: flipped ? 229 : 620, duration: .19, gain: .036, pan });
    voice({ freq: flipped ? 392 : 659.25, end: flipped ? 760 : 695, duration: .24, gain: .034, attack: .025, delay: duration * .42, pan: -pan });
    voice({ freq: flipped ? 587.33 : 987.77, duration: .23, gain: .014, delay: duration * .49, pan: -pan });
  },
  bump() {
    if (!cooldown("bump", 130)) return;
    noise({ duration: .065, gain: .019, frequency: 240, end: 130, type: "lowpass" });
    voice({ freq: 177, end: 116, duration: .082, gain: .017 });
  },
  seam() {
    if (mix.gentle || !available("effects") || !cooldown("seam", 880)) return;
    voice({ freq: 440, end: 660, duration: .22, attack: .075, gain: .016 });
  },
  portal() {
    if (!cooldown("portal", 160)) return;
    voice({ freq: 196, end: 98, duration: .23, attack: .032, gain: .025, pan: -.28 });
    chord([392, 587.33, 880], { delay: .18, duration: .34, attack: .034, gain: .019, type: "sine" });
  },
  hover() {
    if (mix.gentle || !available("effects") || !cooldown("hover", 160)) return;
    voice({ freq: 539, end: 506, duration: .086, attack: .019, gain: .008 });
  },
  pulse() {
    if (!cooldown("pulse", 500)) return;
    chord([146.83, 220, 293.66], { duration: .59, attack: .19, gain: .033, type: "sine" });
    voice({ freq: 880, duration: .38, delay: .26, gain: .025 });
  },
  missed() {
    voice({ freq: 440, end: 410, duration: .19, gain: .026 });
    voice({ freq: 329.63, end: 307, duration: .27, delay: .088, gain: .021 });
  },
  goal() {
    chord([392, 587.33, 783.99], { duration: .47, attack: .034, gain: .022, type: "sine" });
  },
  tile() {
    if (mix.gentle || !cooldown("tile", 120)) return;
    voice({ freq: 440, end: 345, duration: .046, gain: .014 });
  },
  button() {
    if (mix.gentle || !cooldown("button", 100)) return;
    voice({ freq: 392, duration: .062, attack: .009, gain: .014 });
  },
  menu(open) {
    if (mix.gentle || !cooldown("menu", 130)) return;
    noise({ duration: .16, gain: .017, frequency: open ? 470 : 1200, end: open ? 1700 : 390 });
    voice({ freq: open ? 277 : 392, end: open ? 392 : 260, duration: .18, attack: .03, gain: .014 });
  },
  constellation() {
    [392, 493.88, 587.33, 783.99].forEach((freq, index) => voice({ freq, duration: .29, attack: .026, gain: .024, delay: index * .11 }));
  },
  bossIntro(motif = [293.66, 349.23, 440, 587.33]) {
    if (!cooldown("boss-intro", 1000)) return;
    voice({ freq: 110, end: 146.83, duration: 1.16, attack: .23, gain: .032 });
    chord(motif.slice(0, 3), { delay: .22, duration: .81, attack: .09, gain: .026, type: "sine" });
    voice({ freq: motif.at(-1), duration: .56, delay: .63, attack: .045, gain: .017 });
  },
  observatory(cue) {
    if (!cooldown(`observatory-${cue}`, 750)) return;
    if (cue === "steps") {
      voice({ freq: 155, end: 105, duration: .075, gain: .009, bus: "mochi" });
      voice({ freq: 174, end: 110, duration: .085, delay: .21, gain: .008, bus: "mochi" });
    } else if (cue === "sleep") {
      voice({ freq: 261.63, end: 196, duration: .38, attack: .08, gain: .014, bus: "mochi" });
    } else {
      chord(cue === "star" ? [523.25, 659.25, 783.99] : [329.63, 493.88], {
        duration: .35, attack: .055, gain: .015, type: "sine"
      });
    }
  },
  mochi(reaction) {
    const pitch = { HAPPY: 478, CONFUSED: 322, SURPRISED: 442, WAKE: 293, CELEBRATE: 523 }[reaction];
    if (!pitch || !available("mochi") || !cooldown("mochi", 3600)) return;
    voice({ freq: pitch, end: pitch * .86, duration: .13, attack: .018, gain: .023, bus: "mochi" });
    if (reaction === "CELEBRATE" || reaction === "HAPPY") {
      voice({ freq: pitch * 1.2, end: pitch, duration: .16, attack: .024, delay: .10, gain: .018, bus: "mochi" });
    }
  },
  predict() {
    voice({ freq: 620, end: 760, duration: 0.11, type: "sine", gain: 0.035, pan: -0.18 });
    voice({ freq: 930, end: 1240, duration: 0.18, type: "triangle", gain: 0.032, delay: 0.07, pan: 0.18 });
    chord([523.25, 659.25, 783.99], { delay: 0.15, duration: 0.24, gain: 0.018 });
  },
  collect() {
    [659.25, 987.77, 1318.51].forEach((freq, index) => voice({ freq, end: freq * 1.05, duration: 0.16, type: "sine", gain: 0.03 - index * 0.004, delay: index * 0.055, pan: index - 1 }));
    noise({ duration: 0.2, gain: 0.014, delay: 0.04, frequency: 1800, end: 5200, type: "highpass" });
  },
  scan() {
    [330, 495, 742].forEach((freq, index) => voice({ freq, end: freq * 1.18, duration: 0.13, type: "sine", gain: 0.028, delay: index * 0.08, pan: -0.55 + index * 0.55 }));
    noise({ duration: 0.3, gain: 0.018, frequency: 300, end: 3200, type: "bandpass" });
  },
  phase() {
    noise({ duration: 0.46, gain: 0.035, frequency: 180, end: 4200 });
    voice({ freq: 185, end: 740, duration: 0.44, type: "sine", gain: 0.020, pan: -0.25 });
    voice({ freq: 1480, end: 185, duration: 0.44, type: "triangle", gain: 0.032, pan: 0.6 });
    chord([293.66, 440, 587.33], { delay: 0.32, duration: 0.42, gain: 0.022 });
  },
  unlock() {
    chord([392, 523.25, 659.25, 783.99], { duration: 0.48, gain: 0.03 });
    voice({ freq: 1046.5, end: 1567.98, duration: 0.36, type: "sine", gain: 0.025, delay: 0.12 });
  },
  lose() {
    noise({ duration: 0.36, gain: 0.045, frequency: 650, end: 75, type: "lowpass" });
    voice({ freq: 220, end: 82, duration: 0.48, type: "sine", gain: 0.025 });
    voice({ freq: 138.59, end: 69.3, duration: 0.52, type: "triangle", gain: 0.035, delay: 0.05 });
  },
  win(tier = "clear", motif) {
    if (!cooldown("win", 750)) return;
    const notes = motif ? [...motif, motif.at(-1) * 1.25, motif.at(-1) * 1.5]
      : tier === "boss" ? [293.66, 440, 587.33, 698.46, 880, 1174.66]
      : tier === "perfect" ? [392, 493.88, 587.33, 739.99, 880, 1174.66]
        : [349.23, 440, 523.25, 698.46, 880];
    notes.forEach((freq, index) => voice({ freq, duration: .46, attack: .016, gain: .038, delay: index * .19, pan: (index % 3 - 1) * .15 }));
    chord(notes.slice(-3).map(freq => freq / 2), { delay: 1.12, duration: 1.24, attack: .095, gain: .029, type: "sine" });
    if (tier === "boss") voice({ freq: 146.83, duration: 2.45, attack: .34, gain: .035 });
  }
};
