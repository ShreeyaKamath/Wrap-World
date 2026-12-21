export const QUALITY = Object.freeze({
  low: Object.freeze({ particles: 28, density: 1, detail: .45 }),
  balanced: Object.freeze({ particles: 72, density: 1.75, detail: 1 }),
  high: Object.freeze({ particles: 128, density: 2.5, detail: 1.5 }),
});

export function resolveQuality(setting, constrained) {
  if (setting === "auto") return constrained ? "low" : "balanced";
  return Object.hasOwn(QUALITY, setting) ? setting : "balanced";
}

export class BoardEffects {
  constructor() {
    this.pool = Array.from({ length: QUALITY.high.particles }, () => ({ end: -Infinity }));
    this.quality = QUALITY.balanced;
  }

  clear() {
    for (const item of this.pool) item.end = -Infinity;
  }

  emit(x, y, now, { color, count = 0, wave = 1, speed = 1, direction = 0, spread = Math.PI * 2, delay = 0 }) {
    const { particles, detail } = this.quality;
    const at = now + delay;
    const amount = Math.min(particles - 1, Math.round(count * detail));
    let index = 0;
    for (let slot = 0; slot < particles && index <= amount; slot++) {
      const item = this.pool[slot];
      if (item.end > now) continue;
      const pulse = index === 0;
      const angle = direction + ((index * .61803398875) % 1 - .5) * spread;
      const velocity = speed * (.55 + (index % 5) * .22);
      const duration = pulse ? 550 : 390 + (index % 5) * 35;
      Object.assign(item, { x, y, color, pulse, wave, at, duration, end: at + duration,
        vx: Math.cos(angle) * velocity, vy: Math.sin(angle) * velocity });
      index++;
    }
  }

  draw(ctx, now, margin, cell, reduced) {
    ctx.save();
    ctx.lineCap = "round";
    for (let i = 0; i < this.quality.particles; i++) {
      const item = this.pool[i];
      if (item.end <= now || item.at > now || (reduced && !item.pulse)) continue;
      const q = (now - item.at) / item.duration, t = q * item.duration / 1000;
      const x = margin + (item.x + .5) * cell, y = margin + (item.y + .5) * cell;
      ctx.strokeStyle = item.color;
      ctx.globalAlpha = .68 * (1 - q) ** 2;
      ctx.lineWidth = Math.max(1, cell * (item.pulse ? .043 : .035) * (1 - q));
      ctx.beginPath();
      if (item.pulse) {
        const radius = cell * (reduced ? .36 : .16 + item.wave * (1 - (1 - q) ** 2));
        ctx.arc(x, y, radius, 0, 2 * Math.PI);
      } else {
        ctx.moveTo(x + cell * item.vx * t * .68, y + cell * (item.vy * t * .68 + t * t * .65));
        ctx.lineTo(x + cell * item.vx * t, y + cell * (item.vy * t + t * t * 1.2));
      }
      ctx.stroke();
    }
    ctx.restore();
  }
}
