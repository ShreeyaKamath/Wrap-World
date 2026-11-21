const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
export const MARGIN = 22;

export class Renderer {
  constructor(canvas) { this.c = canvas; this.x = canvas.getContext("2d"); }
  resize(w) {
    const avail = Math.min(innerWidth - 32, 560) - 2 * MARGIN;
    this.cell = Math.max(26, Math.min(58, Math.floor(avail / w.W)));
    const cw = w.W * this.cell + 2 * MARGIN, ch = w.H * this.cell + 2 * MARGIN, d = devicePixelRatio || 1;
    Object.assign(this.c, { width: cw * d, height: ch * d });
    this.c.style.width = cw + "px"; this.c.style.height = ch + "px";
    this.x.setTransform(d, 0, 0, d, 0, 0);
  }
  p(v) { return MARGIN + (v + 0.5) * this.cell; }
  edge(w, side, revealed) {
    const X = this.x, cell = this.cell, vert = side === "L" || side === "R", m = vert ? w.t.x : w.t.y, bw = MARGIN - 8, len = (vert ? w.H : w.W) * cell;
    const [x, y, wd, h] = side === "L" ? [3, MARGIN, bw, len] : side === "R" ? [MARGIN + w.W * cell + 5, MARGIN, bw, len] :
      side === "T" ? [MARGIN, 3, len, bw] : [MARGIN, MARGIN + w.H * cell + 5, len, bw];
    if (!revealed) { X.save(); X.strokeStyle = css("--mut"); X.setLineDash([4, 4]); X.strokeRect(x, y, wd, h); X.restore(); return; }
    if (!m) { X.fillStyle = css("--wall"); X.beginPath(); X.roundRect(x, y, wd, h, 4); X.fill(); return; }
    const flip = m === 2 && (side === "R" || side === "B");
    const g = vert ? X.createLinearGradient(0, y, 0, y + h) : X.createLinearGradient(x, 0, x + wd, 0);
    for (let i = 0; i <= 6; i++) g.addColorStop(i / 6, `hsl(${Math.round((flip ? 1 - i / 6 : i / 6) * 300)},75%,55%)`);
    X.fillStyle = g; X.beginPath(); X.roundRect(x, y, wd, h, 4); X.fill();
  }
  ball(px, py, a, sq = 0) {
    const X = this.x, r = this.cell * 0.3;
    X.globalAlpha = a; X.fillStyle = css("--acc"); X.shadowColor = css("--acc"); X.shadowBlur = 14;
    X.beginPath(); X.ellipse(px, py, r * (1 + sq), r * (1 - sq), 0, 0, 7); X.fill(); X.shadowBlur = 0;
    X.fillStyle = "#fff"; X.beginPath(); X.arc(px + r * 0.27, py - r * 0.23, r * 0.23, 0, 7); X.fill(); X.globalAlpha = 1;
  }
  draw(s, now) {
    const { w } = s, X = this.x, cell = this.cell;
    X.clearRect(0, 0, this.c.width, this.c.height);
    for (const side of "LRTB") this.edge(w, side, s.revealed);
    for (let y = 0; y < w.H; y++) for (let x = 0; x < w.W; x++) {
      const wall = w.grid[y][x] === "#";
      X.fillStyle = css(wall ? "--wall" : "--floor"); X.beginPath(); X.roundRect(MARGIN + x * cell + 1, MARGIN + y * cell + 1, cell - 2, cell - 2, wall ? 4 : 6); X.fill();
    }
    X.fillStyle = css("--gold"); X.font = Math.floor(cell * 0.75 * (1 + 0.12 * Math.sin(now / 260))) + "px system-ui"; X.textAlign = "center"; X.textBaseline = "middle";
    X.fillText("★", this.p(w.goal.x), this.p(w.goal.y) + 1);
    X.strokeStyle = css("--mut"); X.lineWidth = 2; X.beginPath(); X.arc(this.p(w.start.x), this.p(w.start.y), cell * 0.36, 0, 7); X.stroke();
    X.save(); X.beginPath(); X.rect(MARGIN, MARGIN, w.W * cell, w.H * cell); X.clip();
    s.trail.forEach((t, i) => { X.globalAlpha = 0.1 + 0.35 * (i + 1) / s.trail.length; X.fillStyle = css("--acc"); X.beginPath(); X.arc(this.p(t.x), this.p(t.y), cell * 0.1, 0, 7); X.fill(); });
    X.globalAlpha = 1;
    if (s.hintDir && !s.anim) {
      X.globalAlpha = 0.5 + 0.5 * Math.sin(now / 150); X.fillStyle = css("--gold");
      X.fillText({ "0,-1": "▲", "0,1": "▼", "-1,0": "◀", "1,0": "▶" }[s.hintDir.join()], this.p(s.pos.x) + s.hintDir[0] * cell * 0.55, this.p(s.pos.y) + s.hintDir[1] * cell * 0.55); X.globalAlpha = 1;
    }
    let ox = 0, oy = 0;
    if (s.bump) { const q = (now - s.bump.t) / 160; if (q >= 1) s.bump = null; else { const a = Math.sin(q * Math.PI) * cell * 0.14; ox = s.bump.dx * a; oy = s.bump.dy * a; } }
    const a = s.anim;
    if (a) {
      const q = Math.min(1, (now - a.t) / 170), e = q * q * (3 - 2 * q);
      if (!a.wrapped) this.ball(this.p(a.fx + (a.tx - a.fx) * e), this.p(a.fy + (a.ty - a.fy) * e), 1, Math.sin(q * Math.PI) * 0.15);
      else { this.ball(this.p(a.fx + a.dx * e), this.p(a.fy + a.dy * e), 1 - e); this.ball(this.p(a.tx - a.dx * (1 - e)), this.p(a.ty - a.dy * (1 - e)), e); }
      if (q >= 1) s.anim = null;
    } else this.ball(this.p(s.pos.x) + ox, this.p(s.pos.y) + oy, 1);
    X.restore();
  }
}
