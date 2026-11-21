import { goalSatisfied, ruleSatisfied } from "./engine.js";

const css = name => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
export const MARGIN = 24;

export class Renderer {
  constructor(canvas) { this.c = canvas; this.x = canvas.getContext("2d"); }

  resize(w) {
    const panel = document.querySelector(".play-column")?.clientWidth || innerWidth;
    const avail = Math.min(panel - 24, 620) - 2 * MARGIN;
    const cap = innerHeight < 850 ? 44 : 50;
    this.cell = Math.max(27, Math.min(cap, Math.floor(avail / w.W)));
    this.cssWidth = w.W * this.cell + 2 * MARGIN;
    this.cssHeight = w.H * this.cell + 2 * MARGIN;
    const d = devicePixelRatio || 1;
    this.c.width = this.cssWidth * d; this.c.height = this.cssHeight * d;
    this.c.style.width = `${this.cssWidth}px`; this.c.style.height = `${this.cssHeight}px`;
    this.x.setTransform(d, 0, 0, d, 0, 0);
  }

  p(value) { return MARGIN + (value + 0.5) * this.cell; }

  cellAt(clientX, clientY, w) {
    const rect = this.c.getBoundingClientRect();
    const x = Math.floor((clientX - rect.left - MARGIN) / this.cell);
    const y = Math.floor((clientY - rect.top - MARGIN) / this.cell);
    return x >= 0 && y >= 0 && x < w.W && y < w.H ? { x, y } : null;
  }

  edge(w, side, revealed) {
    const X = this.x, cell = this.cell, vertical = side === "L" || side === "R";
    const mode = vertical ? w.t.x : w.t.y, breadth = MARGIN - 9, length = (vertical ? w.H : w.W) * cell;
    const [x, y, width, height] = side === "L" ? [3, MARGIN, breadth, length]
      : side === "R" ? [MARGIN + w.W * cell + 6, MARGIN, breadth, length]
      : side === "T" ? [MARGIN, 3, length, breadth]
      : [MARGIN, MARGIN + w.H * cell + 6, length, breadth];
    if (!revealed) {
      X.save(); X.strokeStyle = css("--mut"); X.lineWidth = 2; X.setLineDash([4, 5]);
      X.strokeRect(x, y, width, height); X.restore(); return;
    }
    if (!mode) {
      X.fillStyle = css("--wall"); X.beginPath(); X.roundRect(x, y, width, height, 4); X.fill(); return;
    }
    const flip = mode === 2 && (side === "R" || side === "B");
    const gradient = vertical ? X.createLinearGradient(0, y, 0, y + height) : X.createLinearGradient(x, 0, x + width, 0);
    for (let i = 0; i <= 8; i++) {
      const q = flip ? 1 - i / 8 : i / 8;
      gradient.addColorStop(i / 8, `hsl(${Math.round(q * 290 + 15)},82%,58%)`);
    }
    X.fillStyle = gradient; X.beginPath(); X.roundRect(x, y, width, height, 4); X.fill();
  }

  token(px, py, alpha = 1, squash = 0) {
    const X = this.x, radius = this.cell * 0.29;
    X.globalAlpha = alpha; X.fillStyle = css("--acc"); X.shadowColor = css("--acc"); X.shadowBlur = 14;
    X.beginPath(); X.ellipse(px, py, radius * (1 + squash), radius * (1 - squash), 0, 0, Math.PI * 2); X.fill();
    X.shadowBlur = 0; X.fillStyle = "#fff"; X.beginPath(); X.arc(px + radius * 0.25, py - radius * 0.22, radius * 0.22, 0, Math.PI * 2); X.fill();
    X.globalAlpha = 1;
  }

  glyph(text, x, y, color, scale = 0.62) {
    const X = this.x; X.fillStyle = color; X.font = `700 ${Math.floor(this.cell * scale)}px system-ui`;
    X.textAlign = "center"; X.textBaseline = "middle"; X.fillText(text, this.p(x), this.p(y) + 1);
  }

  draw(s, now) {
    const { w } = s, X = this.x, cell = this.cell;
    X.clearRect(0, 0, this.cssWidth, this.cssHeight);
    for (const side of "LRTB") this.edge(w, side, s.revealed);

    for (let y = 0; y < w.H; y++) for (let x = 0; x < w.W; x++) {
      const wall = w.grid[y][x] === "#";
      X.fillStyle = css(wall ? "--wall" : "--floor");
      X.beginPath(); X.roundRect(MARGIN + x * cell + 1, MARGIN + y * cell + 1, cell - 2, cell - 2, wall ? 5 : 8); X.fill();
    }

    // Start, beacon, collectibles, and stateful doors.
    X.strokeStyle = css("--mut"); X.lineWidth = 2; X.beginPath();
    X.arc(this.p(w.start.x), this.p(w.start.y), cell * 0.34, 0, Math.PI * 2); X.stroke();
    const beaconOpen = goalSatisfied(w, s);
    this.glyph(beaconOpen ? "★" : "⌾", w.goal.x, w.goal.y, css(beaconOpen ? "--gold" : "--mut"), 0.7);
    for (const item of w.items) if (!s.collected.includes(item.id)) {
      this.glyph(item.kind === "key" ? "◆" : "◩", item.x, item.y, css(item.kind === "key" ? "--gold" : "--cyan"), 0.48);
    }
    for (const door of w.doors) this.glyph(ruleSatisfied(door.rule, s) ? "◇" : "▣", door.x, door.y, css("--violet"), 0.52);

    // Prediction target and solver ghost.
    if (s.prediction) {
      X.save(); X.strokeStyle = css("--cyan"); X.lineWidth = 3; X.setLineDash([5, 4]);
      X.beginPath(); X.arc(this.p(s.prediction.x), this.p(s.prediction.y), cell * 0.34, 0, Math.PI * 2); X.stroke(); X.restore();
    }
    if (s.ghostPos) {
      X.save(); X.strokeStyle = css("--cyan"); X.globalAlpha = 0.75; X.lineWidth = 3;
      X.beginPath(); X.arc(this.p(s.ghostPos.x), this.p(s.ghostPos.y), cell * 0.24, 0, Math.PI * 2); X.stroke(); X.restore();
    }
    for (const enemy of s.enemies) {
      X.fillStyle = css("--danger"); X.shadowColor = css("--danger"); X.shadowBlur = 8;
      X.beginPath(); X.arc(this.p(enemy.x), this.p(enemy.y), cell * 0.25, 0, Math.PI * 2); X.fill(); X.shadowBlur = 0;
      X.fillStyle = "#fff"; X.beginPath(); X.arc(this.p(enemy.x) - cell * 0.08, this.p(enemy.y) - cell * 0.03, 2, 0, 7); X.arc(this.p(enemy.x) + cell * 0.08, this.p(enemy.y) - cell * 0.03, 2, 0, 7); X.fill();
    }

    X.save(); X.beginPath(); X.rect(MARGIN, MARGIN, w.W * cell, w.H * cell); X.clip();
    s.trail.forEach((point, index) => {
      X.globalAlpha = 0.08 + 0.3 * (index + 1) / Math.max(1, s.trail.length);
      X.fillStyle = css("--acc"); X.beginPath(); X.arc(this.p(point.x), this.p(point.y), cell * 0.09, 0, Math.PI * 2); X.fill();
    });
    X.globalAlpha = 1;
    if (s.hintDir && !s.anim) {
      const symbols = { "0,-1": "↑", "0,1": "↓", "-1,0": "←", "1,0": "→" };
      X.globalAlpha = 0.55 + 0.4 * Math.sin(now / 160); X.fillStyle = css("--gold"); X.font = `700 ${Math.floor(cell * 0.55)}px system-ui`;
      X.textAlign = "center"; X.textBaseline = "middle";
      X.fillText(symbols[s.hintDir.join()], this.p(s.pos.x) + s.hintDir[0] * cell * 0.53, this.p(s.pos.y) + s.hintDir[1] * cell * 0.53); X.globalAlpha = 1;
    }

    let offsetX = 0, offsetY = 0;
    if (s.bump) {
      const q = (now - s.bump.t) / 180;
      if (q >= 1) s.bump = null;
      else { const amount = Math.sin(q * Math.PI) * cell * 0.14; offsetX = s.bump.dx * amount; offsetY = s.bump.dy * amount; }
    }
    const animation = s.anim;
    if (animation) {
      const q = Math.min(1, (now - animation.t) / 180), ease = q * q * (3 - 2 * q);
      if (!animation.wrapped) this.token(this.p(animation.fx + (animation.tx - animation.fx) * ease), this.p(animation.fy + (animation.ty - animation.fy) * ease), 1, Math.sin(q * Math.PI) * 0.14);
      else {
        this.token(this.p(animation.fx + animation.dx * ease), this.p(animation.fy + animation.dy * ease), 1 - ease);
        this.token(this.p(animation.tx - animation.dx * (1 - ease)), this.p(animation.ty - animation.dy * (1 - ease)), ease);
      }
      if (q >= 1) s.anim = null;
    } else this.token(this.p(s.pos.x) + offsetX, this.p(s.pos.y) + offsetY);
    X.restore();
  }
}
