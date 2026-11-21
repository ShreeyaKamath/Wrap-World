let ctx, muted = false;
export const setMuted = m => { muted = m; };
export function tone(freq, dur = 0.08, type = "sine", vol = 0.06, slide = 0) {
  if (muted) return;
  try {
    ctx ||= new (window.AudioContext || window.webkitAudioContext)();
    const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime;
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(freq * slide, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + dur);
  } catch {}
}
export const sfx = {
  move: () => tone(330, 0.06), wrap: () => tone(500, 0.18, "triangle", 0.07, 2),
  bump: () => tone(120, 0.08, "square", 0.04), win: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.2, "triangle", 0.07), i * 110))
};
