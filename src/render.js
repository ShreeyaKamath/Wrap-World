import { goalSatisfied, ruleSatisfied, topologyFor } from "./engine.js";

const css = name => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
export const MARGIN = 24;

export class Renderer {
  constructor(canvas) { this.c = canvas; this.x = canvas.getContext("2d"); }

  resize(w) {
    const panel = document.querySelector(".play-column")?.clientWidth || innerWidth;
    const available = Math.min(panel - 24, 620) - 2 * MARGIN;
    const cap = innerHeight < 850 ? 44 : 50;
    this.cell = Math.max(27, Math.min(cap, Math.floor(available / w.W)));
    this.cssWidth = w.W * this.cell + 2 * MARGIN; this.cssHeight = w.H * this.cell + 2 * MARGIN;
    const density = devicePixelRatio || 1;
    this.c.width = this.cssWidth * density; this.c.height = this.cssHeight * density;
    this.c.style.width = `${this.cssWidth}px`; this.c.style.height = `${this.cssHeight}px`;
    this.x.setTransform(density, 0, 0, density, 0, 0);
  }

  p(value) { return MARGIN + (value + 0.5) * this.cell; }

  cellAt(clientX, clientY, w) {
    const rect = this.c.getBoundingClientRect();
    const x = Math.floor((clientX - rect.left - MARGIN) / this.cell), y = Math.floor((clientY - rect.top - MARGIN) / this.cell);
    return x >= 0 && y >= 0 && x < w.W && y < w.H ? { x, y } : null;
  }

  edge(w, side, revealed, state) {
    const topology = topologyFor(w, state), X = this.x, vertical = side === "L" || side === "R", mode = vertical ? topology.x : topology.y;
    const breadth = MARGIN - 9, length = (vertical ? w.H : w.W) * this.cell;
    const [x, y, width, height] = side === "L" ? [3, MARGIN, breadth, length]
      : side === "R" ? [MARGIN + w.W * this.cell + 6, MARGIN, breadth, length]
      : side === "T" ? [MARGIN, 3, length, breadth]
      : [MARGIN, MARGIN + w.H * this.cell + 6, length, breadth];
    X.save();
    if (!revealed) {
      X.strokeStyle = css("--mut"); X.globalAlpha = .75; X.lineWidth = 2; X.setLineDash([3, 5]);
      X.beginPath(); X.roundRect(x, y, width, height, 5); X.stroke(); X.restore(); return;
    }
    if (!mode) {
      const wall = X.createLinearGradient(x, y, x + width, y + height);
      wall.addColorStop(0, css("--wall2")); wall.addColorStop(1, css("--wall"));
      X.fillStyle = wall; X.shadowColor = css("--wall2"); X.shadowBlur = 7;
      X.beginPath(); X.roundRect(x, y, width, height, 5); X.fill(); X.restore(); return;
    }
    const flip = mode === 2 && (side === "R" || side === "B");
    const gradient = vertical ? X.createLinearGradient(0, y, 0, y + height) : X.createLinearGradient(x, 0, x + width, 0);
    for (let i = 0; i <= 10; i++) {
      const q = flip ? 1 - i / 10 : i / 10;
      gradient.addColorStop(i / 10, `hsl(${Math.round(q * 280 + 170)},86%,58%)`);
    }
    X.fillStyle = gradient; X.shadowColor = css("--cyan"); X.shadowBlur = 10;
    X.beginPath(); X.roundRect(x, y, width, height, 5); X.fill();
    X.shadowBlur = 0; X.strokeStyle = "rgba(255,255,255,.58)"; X.lineWidth = 1;
    X.beginPath(); X.roundRect(x + .5, y + .5, width - 1, height - 1, 4); X.stroke(); X.restore();
  }

  token(px, py, alpha = 1, squash = 0, orientation = 1, now = 0) {
    const X = this.x, radius = this.cell * .29;
    X.save(); X.translate(px, py); X.globalAlpha = alpha;
    // Ground shadow and rotating orbit ring.
    X.fillStyle = "rgba(3,8,20,.25)"; X.beginPath(); X.ellipse(0, radius * .8, radius * 1.05, radius * .34, 0, 0, Math.PI * 2); X.fill();
    X.rotate(now / 1300); X.strokeStyle = css("--cyan"); X.globalAlpha = alpha * .78; X.lineWidth = 1.4;
    X.beginPath(); X.ellipse(0, 0, radius * 1.25, radius * .62, .55, 0, Math.PI * 2); X.stroke();
    X.fillStyle = css("--gold"); X.beginPath(); X.arc(radius * 1.08, 0, Math.max(1.5, radius * .1), 0, Math.PI * 2); X.fill();
    X.rotate(-now / 1300); X.globalAlpha = alpha;
    // Luminous body.
    const body = X.createRadialGradient(-radius * .34, -radius * .38, radius * .08, 0, 0, radius);
    body.addColorStop(0, "#fff8ef"); body.addColorStop(.18, css("--acc2")); body.addColorStop(.72, css("--acc")); body.addColorStop(1, css("--acc-dark"));
    X.fillStyle = body; X.shadowColor = css("--acc"); X.shadowBlur = 15;
    X.beginPath(); X.ellipse(0, 0, radius * (1 + squash), radius * (1 - squash), 0, 0, Math.PI * 2); X.fill(); X.shadowBlur = 0;
    X.strokeStyle = "rgba(255,255,255,.62)"; X.lineWidth = 1.2; X.stroke();
    // Expressive lens and orientation indicator.
    X.fillStyle = css("--lens"); X.beginPath(); X.ellipse(orientation * radius * .18, -radius * .08, radius * .28, radius * .34, 0, 0, Math.PI * 2); X.fill();
    X.fillStyle = "#fff"; X.beginPath(); X.arc(orientation * radius * .11, -radius * .17, radius * .095, 0, Math.PI * 2); X.fill();
    X.strokeStyle = "rgba(255,255,255,.85)"; X.lineWidth = 1.5; X.beginPath();
    X.moveTo(-orientation * radius * .2, radius * .42); X.lineTo(orientation * radius * .28, radius * .42); X.lineTo(orientation * radius * .16, radius * .3); X.stroke();
    X.restore();
  }

  drawStart(w, now) {
    const X = this.x, px = this.p(w.start.x), py = this.p(w.start.y), radius = this.cell * .34;
    X.save(); X.translate(px, py); X.rotate(-now / 2600); X.strokeStyle = css("--cyan"); X.globalAlpha = .55; X.lineWidth = 1.5; X.setLineDash([3, 4]);
    X.beginPath(); X.arc(0, 0, radius, 0, Math.PI * 2); X.stroke(); X.setLineDash([]);
    for (let i = 0; i < 3; i++) { const angle = i * Math.PI * 2 / 3; X.fillStyle = css("--cyan"); X.beginPath(); X.arc(Math.cos(angle) * radius, Math.sin(angle) * radius, 1.8, 0, Math.PI * 2); X.fill(); }
    X.restore();
  }

  drawBeacon(w, open, now) {
    const X = this.x, px = this.p(w.goal.x), py = this.p(w.goal.y), pulse = .9 + .1 * Math.sin(now / 260), radius = this.cell * .28;
    X.save(); X.translate(px, py); X.globalAlpha = open ? 1 : .55;
    X.strokeStyle = open ? css("--gold") : css("--mut"); X.lineWidth = 1.4;
    for (let i = 1; i <= 2; i++) { X.globalAlpha = (open ? .45 : .2) / i; X.beginPath(); X.arc(0, 0, radius * pulse * (1 + i * .45), 0, Math.PI * 2); X.stroke(); }
    X.globalAlpha = open ? 1 : .6; X.fillStyle = open ? css("--gold") : css("--mut"); X.shadowColor = X.fillStyle; X.shadowBlur = open ? 14 : 0;
    X.beginPath();
    for (let i = 0; i < 10; i++) { const angle = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? radius * .44 : radius; const x = Math.cos(angle) * r, y = Math.sin(angle) * r; i ? X.lineTo(x, y) : X.moveTo(x, y); }
    X.closePath(); X.fill(); X.shadowBlur = 0;
    if (!open) { X.fillStyle = css("--panel"); X.fillRect(-radius * .11, -radius * .05, radius * .22, radius * .35); X.strokeStyle = css("--mut"); X.beginPath(); X.arc(0, -radius * .06, radius * .16, Math.PI, 0); X.stroke(); }
    X.restore();
  }

  drawKey(item) {
    const X = this.x, px = this.p(item.x), py = this.p(item.y), r = this.cell * .17;
    X.save(); X.translate(px, py); X.rotate(-.45); X.strokeStyle = css("--gold"); X.lineWidth = Math.max(2.4, this.cell * .075); X.lineCap = "round"; X.lineJoin = "round"; X.shadowColor = css("--gold"); X.shadowBlur = 9;
    X.beginPath(); X.arc(-r * .65, 0, r * .55, 0, Math.PI * 2); X.moveTo(-r * .1, 0); X.lineTo(r * 1.45, 0); X.lineTo(r * 1.45, r * .5); X.moveTo(r * .78, 0); X.lineTo(r * .78, r * .43); X.stroke(); X.restore();
  }

  drawCrystal(item, now) {
    const X = this.x, px = this.p(item.x), py = this.p(item.y), r = this.cell * .25, bob = Math.sin(now / 340) * this.cell * .035;
    X.save(); X.translate(px, py + bob); X.fillStyle = css("--cyan"); X.strokeStyle = "rgba(255,255,255,.8)"; X.lineWidth = 1; X.shadowColor = css("--cyan"); X.shadowBlur = 12;
    X.beginPath(); X.moveTo(0, -r); X.lineTo(r * .72, -r * .25); X.lineTo(r * .5, r * .72); X.lineTo(0, r); X.lineTo(-r * .5, r * .72); X.lineTo(-r * .72, -r * .25); X.closePath(); X.fill(); X.stroke();
    X.shadowBlur = 0; X.globalAlpha = .48; X.fillStyle = "#fff"; X.beginPath(); X.moveTo(0, -r); X.lineTo(0, r); X.lineTo(r * .5, r * .72); X.closePath(); X.fill(); X.restore();
  }

  drawDoor(door, open) {
    const X = this.x, px = this.p(door.x), py = this.p(door.y), size = this.cell * .48;
    X.save(); X.translate(px, py); X.strokeStyle = css("--violet"); X.lineWidth = 2; X.shadowColor = css("--violet"); X.shadowBlur = open ? 5 : 11;
    X.beginPath(); X.roundRect(-size / 2, -size / 2, size, size, 5);
    if (open) X.stroke(); else { X.fillStyle = css("--violet"); X.fill(); }
    X.shadowBlur = 0;
    X.fillStyle = open ? css("--violet") : "#fff"; X.beginPath(); X.arc(0, -size * .06, size * .09, 0, Math.PI * 2); X.fill(); X.fillRect(-size * .035, 0, size * .07, size * .18); X.restore();
  }

  drawPhaseSwitch(phaseSwitch, phase, now) {
    const X = this.x, px = this.p(phaseSwitch.x), py = this.p(phaseSwitch.y), radius = this.cell * .25;
    X.save(); X.translate(px, py); X.rotate(now / 850); X.strokeStyle = css("--violet"); X.lineWidth = 2; X.shadowColor = css("--violet"); X.shadowBlur = 12;
    X.beginPath(); X.arc(0, 0, radius, .2, Math.PI * 1.55); X.stroke();
    X.fillStyle = css("--violet"); X.beginPath(); X.moveTo(-radius * .12, -radius * 1.08); X.lineTo(radius * .42, -radius * .8); X.lineTo(-radius * .08, -radius * .58); X.closePath(); X.fill();
    X.rotate(-now / 850); X.shadowBlur = 0; X.fillStyle = css("--panel"); X.beginPath(); X.arc(0, 0, radius * .58, 0, Math.PI * 2); X.fill();
    X.fillStyle = css("--violet"); X.font = `900 ${Math.floor(this.cell * .26)}px system-ui`; X.textAlign = "center"; X.textBaseline = "middle"; X.fillText(String(phase + 1), 0, 1); X.restore();
  }

  drawPrediction(prediction, now) {
    const X = this.x, px = this.p(prediction.x), py = this.p(prediction.y), radius = this.cell * (.29 + .025 * Math.sin(now / 180));
    X.save(); X.translate(px, py); X.rotate(now / 700); X.strokeStyle = css("--cyan"); X.lineWidth = 2; X.shadowColor = css("--cyan"); X.shadowBlur = 8;
    for (let i = 0; i < 4; i++) { X.rotate(Math.PI / 2); X.beginPath(); X.moveTo(radius * .62, 0); X.lineTo(radius, 0); X.stroke(); }
    X.beginPath(); X.arc(0, 0, radius * .72, 0, Math.PI * 2); X.stroke(); X.restore();
  }

  drawScanTarget(target, now) {
    const X = this.x, px = this.p(target.x), py = this.p(target.y), radius = this.cell * (.31 + .025 * Math.sin(now / 150));
    X.save(); X.translate(px, py); X.strokeStyle = css("--violet"); X.fillStyle = css("--violet"); X.lineWidth = 2; X.shadowColor = css("--violet"); X.shadowBlur = 10; X.setLineDash([2, 4]);
    X.beginPath(); X.arc(0, 0, radius, 0, Math.PI * 2); X.stroke(); X.setLineDash([]);
    for (let i = 0; i < 3; i++) { const angle = now / 700 + i * Math.PI * 2 / 3; X.beginPath(); X.arc(Math.cos(angle) * radius, Math.sin(angle) * radius, 2, 0, Math.PI * 2); X.fill(); }
    X.restore();
  }

  drawGhost(position, now) {
    const X = this.x, px = this.p(position.x), py = this.p(position.y), radius = this.cell * .24;
    X.save(); X.translate(px, py); X.globalAlpha = .7; X.strokeStyle = css("--cyan"); X.lineWidth = 1.7; X.setLineDash([3, 3]); X.rotate(-now / 1000);
    X.beginPath(); X.arc(0, 0, radius * 1.35, 0, Math.PI * 2); X.stroke(); X.setLineDash([]); X.rotate(now / 1000);
    const glow = X.createRadialGradient(-radius * .25, -radius * .3, 0, 0, 0, radius); glow.addColorStop(0, "rgba(255,255,255,.9)"); glow.addColorStop(.4, css("--cyan")); glow.addColorStop(1, "rgba(30,220,210,0)");
    X.fillStyle = glow; X.beginPath(); X.arc(0, 0, radius, 0, Math.PI * 2); X.fill(); X.restore();
  }

  drawEnemy(enemy, now) {
    const X = this.x, px = this.p(enemy.x), py = this.p(enemy.y), radius = this.cell * .26;
    X.save(); X.translate(px, py); X.rotate(now / 900); X.fillStyle = css("--danger"); X.shadowColor = css("--danger"); X.shadowBlur = 11;
    X.beginPath();
    for (let i = 0; i < 16; i++) { const angle = i * Math.PI / 8, r = i % 2 ? radius * .82 : radius * 1.2; const x = Math.cos(angle) * r, y = Math.sin(angle) * r; i ? X.lineTo(x, y) : X.moveTo(x, y); }
    X.closePath(); X.fill(); X.rotate(-now / 900); X.shadowBlur = 0;
    const core = X.createRadialGradient(-radius * .25, -radius * .25, 0, 0, 0, radius * .75); core.addColorStop(0, "#ffedf2"); core.addColorStop(.35, css("--danger2")); core.addColorStop(1, css("--danger"));
    X.fillStyle = core; X.beginPath(); X.arc(0, 0, radius * .72, 0, Math.PI * 2); X.fill();
    X.fillStyle = css("--lens"); X.beginPath(); X.roundRect(-radius * .43, -radius * .2, radius * .86, radius * .38, radius * .16); X.fill();
    X.fillStyle = "#fff"; X.beginPath(); X.arc(-radius * .19, -radius * .01, radius * .09, 0, Math.PI * 2); X.arc(radius * .19, -radius * .01, radius * .09, 0, Math.PI * 2); X.fill(); X.restore();
  }

  draw(s, now) {
    const { w } = s, X = this.x, cell = this.cell;
    X.clearRect(0, 0, this.cssWidth, this.cssHeight);
    for (const side of "LRTB") this.edge(w, side, s.revealed, s);

    const floor = X.createLinearGradient(MARGIN, MARGIN, MARGIN + w.W * cell, MARGIN + w.H * cell);
    floor.addColorStop(0, css("--floor2")); floor.addColorStop(1, css("--floor"));
    const wall = X.createLinearGradient(MARGIN, MARGIN, MARGIN + w.W * cell, MARGIN + w.H * cell);
    wall.addColorStop(0, css("--wall2")); wall.addColorStop(1, css("--wall"));
    for (let y = 0; y < w.H; y++) for (let x = 0; x < w.W; x++) {
      const blocked = w.grid[y][x] === "#", left = MARGIN + x * cell + 1.5, top = MARGIN + y * cell + 1.5;
      X.fillStyle = blocked ? wall : floor; X.beginPath(); X.roundRect(left, top, cell - 3, cell - 3, blocked ? 6 : 9); X.fill();
      X.strokeStyle = css("--gridline"); X.lineWidth = .8; X.stroke();
      if (!blocked) { X.fillStyle = css("--grid-dot"); X.beginPath(); X.arc(this.p(x), this.p(y), 1, 0, Math.PI * 2); X.fill(); }
    }

    this.drawStart(w, now); this.drawBeacon(w, goalSatisfied(w, s), now);
    for (const item of w.items) if (!s.collected.includes(item.id)) item.kind === "key" ? this.drawKey(item) : this.drawCrystal(item, now);
    for (const door of w.doors) this.drawDoor(door, ruleSatisfied(door.rule, s));
    for (const phaseSwitch of w.switches) this.drawPhaseSwitch(phaseSwitch, s.phase || 0, now);
    if (s.prediction) this.drawPrediction(s.prediction, now);
    for (const target of s.scanTargets || []) this.drawScanTarget(target, now);
    if (s.ghostPos) this.drawGhost(s.ghostPos, now);
    for (const enemy of s.enemies) this.drawEnemy(enemy, now);

    X.save(); X.beginPath(); X.rect(MARGIN, MARGIN, w.W * cell, w.H * cell); X.clip();
    s.trail.forEach((point, index) => {
      X.globalAlpha = .08 + .3 * (index + 1) / Math.max(1, s.trail.length); X.fillStyle = css("--acc");
      X.beginPath(); X.arc(this.p(point.x), this.p(point.y), cell * .085, 0, Math.PI * 2); X.fill();
    });
    X.globalAlpha = 1;
    if (s.hintDir && !s.anim) {
      const symbols = { "0,-1": "↑", "0,1": "↓", "-1,0": "←", "1,0": "→" };
      X.globalAlpha = .58 + .36 * Math.sin(now / 160); X.fillStyle = css("--gold"); X.font = `800 ${Math.floor(cell * .5)}px system-ui`; X.textAlign = "center"; X.textBaseline = "middle";
      X.fillText(symbols[s.hintDir.join()], this.p(s.pos.x) + s.hintDir[0] * cell * .53, this.p(s.pos.y) + s.hintDir[1] * cell * .53); X.globalAlpha = 1;
    }

    let offsetX = 0, offsetY = 0;
    if (s.bump) { const q = (now - s.bump.t) / 180; if (q >= 1) s.bump = null; else { const amount = Math.sin(q * Math.PI) * cell * .14; offsetX = s.bump.dx * amount; offsetY = s.bump.dy * amount; } }
    const animation = s.anim;
    if (animation) {
      const q = Math.min(1, (now - animation.t) / 180), ease = q * q * (3 - 2 * q);
      if (!animation.wrapped) this.token(this.p(animation.fx + (animation.tx - animation.fx) * ease), this.p(animation.fy + (animation.ty - animation.fy) * ease), 1, Math.sin(q * Math.PI) * .14, s.orientation, now);
      else {
        this.token(this.p(animation.fx + animation.dx * ease), this.p(animation.fy + animation.dy * ease), 1 - ease, 0, s.orientation, now);
        this.token(this.p(animation.tx - animation.dx * (1 - ease)), this.p(animation.ty - animation.dy * (1 - ease)), ease, 0, s.orientation, now);
      }
      if (q >= 1) s.anim = null;
    } else this.token(this.p(s.pos.x) + offsetX, this.p(s.pos.y) + offsetY, 1, 0, s.orientation, now);
    X.restore();
  }
}
