let ctx;
let master;
let compressor;
let muted = false;

function ensureAudio() {
  if (muted || typeof window === "undefined") return null;
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return null;
    if (!ctx) {
      ctx = new AudioContext();
      master = ctx.createGain();
      compressor = ctx.createDynamicsCompressor();
      master.gain.value = 0.72;
      compressor.threshold.value = -22;
      compressor.knee.value = 18;
      compressor.ratio.value = 5;
      compressor.attack.value = 0.004;
      compressor.release.value = 0.2;
      compressor.connect(master).connect(ctx.destination);
    }
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
    return ctx;
  } catch {
    return null;
  }
}

export function setMuted(value) {
  muted = value;
  if (ctx && master) master.gain.setTargetAtTime(muted ? 0 : 0.72, ctx.currentTime, 0.02);
}

function voice({ freq, end = freq, duration = 0.1, type = "sine", gain = 0.05, delay = 0, attack = 0.006, pan = 0 }) {
  const audio = ensureAudio();
  if (!audio) return;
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
    oscillator.connect(envelope).connect(panner).connect(compressor);
  } else {
    oscillator.connect(envelope).connect(compressor);
  }
  oscillator.start(start);
  oscillator.stop(stop + 0.02);
}

function noise({ duration = 0.12, gain = 0.025, delay = 0, frequency = 900, end = frequency, type = "bandpass" }) {
  const audio = ensureAudio();
  if (!audio) return;
  const start = audio.currentTime + delay;
  const frames = Math.ceil(audio.sampleRate * duration);
  const buffer = audio.createBuffer(1, frames, audio.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < frames; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / frames);
  const source = audio.createBufferSource();
  const filter = audio.createBiquadFilter();
  const envelope = audio.createGain();
  source.buffer = buffer;
  filter.type = type;
  filter.Q.value = type === "bandpass" ? 1.8 : 0.7;
  filter.frequency.setValueAtTime(frequency, start);
  filter.frequency.exponentialRampToValueAtTime(Math.max(20, end), start + duration);
  envelope.gain.setValueAtTime(Math.max(0.0002, gain), start);
  envelope.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  source.connect(filter).connect(envelope).connect(compressor);
  source.start(start);
  source.stop(start + duration + 0.02);
}

function chord(notes, { delay = 0, duration = 0.32, gain = 0.026, type = "triangle" } = {}) {
  notes.forEach((freq, index) => voice({ freq, end: freq * 1.012, duration, type, gain, delay: delay + index * 0.012, pan: (index - (notes.length - 1) / 2) * 0.25 }));
}

// Kept as a small public primitive for backwards compatibility and quick sound prototyping.
export function tone(freq, duration = 0.08, type = "sine", gain = 0.06, slide = 1) {
  voice({ freq, end: freq * (slide || 1), duration, type, gain });
}

export const sfx = {
  move() {
    voice({ freq: 245, end: 330, duration: 0.065, type: "sine", gain: 0.024, pan: -0.08 });
    voice({ freq: 490, end: 420, duration: 0.045, type: "triangle", gain: 0.012, delay: 0.015, pan: 0.1 });
  },
  wrap() {
    noise({ duration: 0.24, gain: 0.032, frequency: 420, end: 2600 });
    voice({ freq: 260, end: 1040, duration: 0.24, type: "sine", gain: 0.052, pan: -0.22 });
    voice({ freq: 520, end: 1560, duration: 0.2, type: "triangle", gain: 0.027, delay: 0.025, pan: 0.24 });
  },
  bump() {
    noise({ duration: 0.09, gain: 0.04, frequency: 180, end: 70, type: "lowpass" });
    voice({ freq: 145, end: 62, duration: 0.13, type: "square", gain: 0.032 });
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
    voice({ freq: 185, end: 1480, duration: 0.44, type: "sawtooth", gain: 0.025, pan: -0.6 });
    voice({ freq: 1480, end: 185, duration: 0.44, type: "triangle", gain: 0.032, pan: 0.6 });
    chord([293.66, 440, 587.33], { delay: 0.32, duration: 0.42, gain: 0.022 });
  },
  unlock() {
    chord([392, 523.25, 659.25, 783.99], { duration: 0.48, gain: 0.03 });
    voice({ freq: 1046.5, end: 1567.98, duration: 0.36, type: "sine", gain: 0.025, delay: 0.12 });
  },
  lose() {
    noise({ duration: 0.36, gain: 0.045, frequency: 650, end: 75, type: "lowpass" });
    voice({ freq: 220, end: 55, duration: 0.48, type: "sawtooth", gain: 0.038 });
    voice({ freq: 138.59, end: 69.3, duration: 0.52, type: "triangle", gain: 0.035, delay: 0.05 });
  },
  win() {
    [523.25, 659.25, 783.99, 1046.5, 1318.51].forEach((freq, index) => voice({ freq, end: freq * 1.015, duration: 0.3, type: index < 3 ? "triangle" : "sine", gain: 0.038, delay: index * 0.095, pan: -0.5 + index * 0.25 }));
    chord([523.25, 659.25, 783.99, 1046.5], { delay: 0.42, duration: 0.72, gain: 0.026 });
    noise({ duration: 0.75, gain: 0.014, delay: 0.18, frequency: 1700, end: 6200, type: "highpass" });
  }
};
