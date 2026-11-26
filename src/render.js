import { goalSatisfied, ruleSatisfied, step, topologyFor } from "./engine.js";

const css = name => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
export const MARGIN = 24;

export class Renderer {
  constructor(canvas) {
    this.c = canvas; this.x = canvas.getContext("2d");
    this.hover = null; this.hoverSeam = null; this.ripple = null; this.idlePhase = 0; this.idleVariant = "seam"; this.seamPreview = null; this.idleStarted = 0; this.forceBlinkUntil = 0;
    this.reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.portalIntensity = "full";
  }

  setHover(cell) { this.hover = cell; }
  setIdlePhase(phase, variant = this.idleVariant) { if (phase !== this.idlePhase) this.idleStarted = performance.now(); this.idlePhase = phase; this.idleVariant = variant; }
  clickRipple(cell) { if (cell) this.ripple = { ...cell, time: performance.now() }; }
  previewSeam(flipped = false) { this.seamPreview = { time: performance.now(), flipped }; }
  previewBlink() { this.forceBlinkUntil = performance.now() + 850; this.setIdlePhase(1); }

  setPointer(clientX, clientY, state) {
    const { w } = state, rect = this.c.getBoundingClientRect();
    const localX = (clientX - rect.left) * this.cssWidth / rect.width;
    const localY = (clientY - rect.top) * this.cssHeight / rect.height;
    const right = MARGIN + w.W * this.cell, bottom = MARGIN + w.H * this.cell;
    let side = null;
    if (localX >= 0 && localX < MARGIN && localY >= MARGIN && localY <= bottom) side = "L";
    else if (localX > right && localX <= this.cssWidth && localY >= MARGIN && localY <= bottom) side = "R";
    else if (localY >= 0 && localY < MARGIN && localX >= MARGIN && localX <= right) side = "T";
    else if (localY > bottom && localY <= this.cssHeight && localX >= MARGIN && localX <= right) side = "B";
    const topology = topologyFor(w, state), mode = side && (side === "L" || side === "R" ? topology.x : topology.y);
    this.hoverSeam = mode && state.revealed ? { side, flipped: mode === 2 } : null;
    this.hover = this.cellAt(clientX, clientY, w);
    return this.hover;
  }

  resize(w) {
    const stage = this.c.closest(".stage");
    const availableWidth = (stage?.clientWidth || innerWidth) - 2 * MARGIN;
    const availableHeight = (stage?.clientHeight || innerHeight) - 2 * MARGIN;
    const widthCell = Math.floor(availableWidth / w.W);
    const heightCell = Math.floor(availableHeight / w.H);
    const nextCell = Math.max(15, Math.min(76, widthCell, heightCell));
    const nextWidth = w.W * nextCell + 2 * MARGIN, nextHeight = w.H * nextCell + 2 * MARGIN;
    const density = Math.min(3, devicePixelRatio || 1);
    if (this.cell === nextCell && this.cssWidth === nextWidth && this.cssHeight === nextHeight && this.c.width === Math.round(nextWidth * density)) return;
    this.cell = nextCell; this.cssWidth = nextWidth; this.cssHeight = nextHeight;
    this.c.width = Math.round(this.cssWidth * density); this.c.height = Math.round(this.cssHeight * density);
    this.c.style.width = `${this.cssWidth}px`; this.c.style.height = `${this.cssHeight}px`;
    this.x.setTransform(density, 0, 0, density, 0, 0);
  }

  p(value) { return MARGIN + (value + 0.5) * this.cell; }

  cellAt(clientX, clientY, w) {
    const rect = this.c.getBoundingClientRect();
    const scaleX = this.cssWidth / rect.width, scaleY = this.cssHeight / rect.height;
    const x = Math.floor(((clientX - rect.left) * scaleX - MARGIN) / this.cell);
    const y = Math.floor(((clientY - rect.top) * scaleY - MARGIN) / this.cell);
    return x >= 0 && y >= 0 && x < w.W && y < w.H ? { x, y } : null;
  }

  edge(w, side, revealed, state, now, active) {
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
    X.fillStyle = gradient; X.shadowColor = css(vertical ? "--cyan" : "--violet");
    X.shadowBlur = this.portalIntensity === "off" ? 0 : active ? 13 : 5;
    X.globalAlpha = active ? .94 : .68;
    X.beginPath(); X.roundRect(x, y, width, height, 5); X.fill();
    X.shadowBlur = 0; X.strokeStyle = "rgba(255,255,255,.58)"; X.lineWidth = 1;
    X.beginPath(); X.roundRect(x + .5, y + .5, width - 1, height - 1, 4); X.stroke();
    if (this.portalIntensity !== "off" && !this.reducedMotion && (!this.effectsPaused || active)) {
      const count = this.portalIntensity === "soft" ? 3 : 6;
      X.fillStyle = "#f3ecff";
      X.globalAlpha = active ? .85 : .31;
      for (let i = 0; i < count; i++) {
        const offset = ((now / (active ? 1450 : 2900) + i / count) % 1) * length;
        const flow = flip ? length - offset : offset;
        const strand = Math.sin(i + now / 470) * 3;
        X.beginPath();
        X.ellipse(vertical ? x + width / 2 + strand : x + flow, vertical ? y + flow : y + height / 2 + strand,
          vertical ? 1.5 : 3.4, vertical ? 3.4 : 1.5, 0, 0, Math.PI * 2);
        X.fill();
      }
    }
    X.restore();
  }

  token(px, py, alpha = 1, squash = 0, orientation = 1, now = 0, direction = 0, mood = "", flip = 0) {
    const X = this.x, breathing = this.idlePhase ? 1 + Math.sin(now / 520) * .025 : 1;
    const radius = this.cell * .29 * breathing;
    X.save(); X.translate(px, py); X.rotate(flip * Math.PI);
    if (this.idlePhase && !direction) X.rotate(Math.sin(now / 850) * (this.idlePhase >= 3 && this.idleVariant === "stretch" ? .11 : .035));
    X.globalAlpha = alpha;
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
    // Expressive face: directional gaze, occasional idle blink, and a victory smile.
    const facing = direction || (this.idlePhase ? (Math.sin(now / 680) > 0 ? 1 : -1) : orientation), sleepy = this.idlePhase >= 2;
    const blink = now < this.forceBlinkUntil || this.idlePhase && now % 4200 > 3880;
    X.fillStyle = css("--lens"); X.beginPath(); X.roundRect(-radius * .43, -radius * .33, radius * .86, radius * .62, radius * .24); X.fill();
    X.fillStyle = "#fff";
    for (const side of [-1, 1]) {
      X.beginPath(); X.ellipse(side * radius * .17 + facing * radius * .035, -radius * .12, radius * .075, blink ? radius * .018 : radius * (sleepy ? .055 : .105), 0, 0, Math.PI * 2); X.fill();
    }
    X.strokeStyle = "rgba(255,255,255,.9)"; X.lineWidth = 1.4; X.lineCap = "round"; X.beginPath();
    if (mood === "happy") X.arc(0, radius * .02, radius * .16, .15, Math.PI - .15);
    else { X.moveTo(-radius * .1, radius * .1); X.lineTo(radius * .1, radius * .1); }
    X.stroke();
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

  drawSeamFlash(w, animation, progress) {
    if (!animation.wrapped || this.portalIntensity === "off" || this.reducedMotion) return;
    const X = this.x, fade = Math.sin(progress * Math.PI), left = MARGIN, top = MARGIN;
    const right = left + w.W * this.cell, bottom = top + w.H * this.cell;
    X.save(); X.strokeStyle = animation.flipped ? css("--violet") : css("--cyan");
    X.shadowColor = X.strokeStyle; X.shadowBlur = this.portalIntensity === "soft" ? 7 : 18; X.globalAlpha = fade * .9; X.lineWidth = 4;
    const drawBoundary = (dx, dy, arrival = false) => {
      X.beginPath();
      if (dx < 0) { X.moveTo(left, top); X.lineTo(left, bottom); }
      else if (dx > 0) { X.moveTo(right, top); X.lineTo(right, bottom); }
      else if (dy < 0) { X.moveTo(left, top); X.lineTo(right, top); }
      else { X.moveTo(left, bottom); X.lineTo(right, bottom); }
      const pulse = arrival ? Math.max(0, (progress - .35) / .65) : Math.min(1, (1 - progress) * 2);
      X.globalAlpha = fade * pulse; X.stroke();
    };
    drawBoundary(animation.dx, animation.dy);
    drawBoundary(-animation.dx, -animation.dy, true);
    const sourceX = this.p(animation.fx), sourceY = this.p(animation.fy), targetX = this.p(animation.tx), targetY = this.p(animation.ty);
    X.globalAlpha = fade * .8; X.lineWidth = 2;
    X.beginPath(); X.arc(sourceX, sourceY, this.cell * (.32 + progress * .3), 0, Math.PI * 2); X.stroke();
    X.globalAlpha = fade * .55; X.beginPath(); X.arc(targetX, targetY, this.cell * (.18 + progress * .38), 0, Math.PI * 2); X.stroke();
    if (animation.surprise && progress > .45) {
      X.globalAlpha = fade;
      X.fillStyle = "#ffe6a4";
      X.font = `${this.cell * .44}px system-ui`;
      X.textAlign = "center";
      X.fillText("✦", targetX - animation.dx * progress * 16, targetY - 8 - progress * 12);
    }
    X.restore();
  }

  drawHoverSeam(w, now, seam) {
    if (!seam) return;
    const X = this.x, { side, flipped } = seam, opposite = { L: "R", R: "L", T: "B", B: "T" }[side];
    const left = MARGIN, top = MARGIN, right = left + w.W * this.cell, bottom = top + w.H * this.cell;
    const line = which => {
      X.beginPath();
      if (which === "L") { X.moveTo(left, top); X.lineTo(left, bottom); }
      else if (which === "R") { X.moveTo(right, top); X.lineTo(right, bottom); }
      else if (which === "T") { X.moveTo(left, top); X.lineTo(right, top); }
      else { X.moveTo(left, bottom); X.lineTo(right, bottom); }
      X.stroke();
    };
    X.save(); X.strokeStyle = flipped ? css("--violet") : css("--cyan"); X.shadowColor = X.strokeStyle; X.shadowBlur = 16; X.lineWidth = 4; X.globalAlpha = .78; X.setLineDash([18, 12]); X.lineDashOffset = -now / 28; line(side);
    X.globalAlpha = .45; X.lineWidth = 3; X.lineDashOffset = (flipped ? 1 : -1) * now / 35; line(opposite);
    if (seam.x !== undefined) {
      const direction = { L: [-1, 0], R: [1, 0], T: [0, -1], B: [0, 1] }[side];
      const [dx, dy] = direction;
      const px = dx < 0 ? left - 10 : dx > 0 ? right + 10 : this.p(seam.departure.x);
      const py = dy < 0 ? top - 10 : dy > 0 ? bottom + 10 : this.p(seam.departure.y);
      X.globalAlpha = .92; X.setLineDash([]); X.shadowBlur = 0;
      X.beginPath();
      X.moveTo(px - dx * 4 + dy * 5, py - dy * 4 - dx * 5);
      X.lineTo(px + dx * 3, py + dy * 3);
      X.lineTo(px - dx * 4 - dy * 5, py - dy * 4 + dx * 5);
      X.stroke();
    }
    X.restore();
  }

  draw(s, now) {
    const { w } = s, X = this.x, cell = this.cell;
    X.clearRect(0, 0, this.cssWidth, this.cssHeight);
    const candidates = [["L", -1, 0], ["R", 1, 0], ["T", 0, -1], ["B", 0, 1]];
    const adjacentSeams = s.revealed && !s.anim && !s.won
      ? candidates.flatMap(([side, dx, dy]) => {
          const move = step(w, s.pos.x, s.pos.y, dx, dy, s);
          return move?.wrapped ? [{ ...move, side, departure: s.pos }] : [];
        })
      : [];
    const activeSeams = this.hoverSeam ? [this.hoverSeam] : adjacentSeams;
    const pair = { L: "R", R: "L", T: "B", B: "T" };
    for (const side of "LRTB") this.edge(w, side, s.revealed, s, now, activeSeams.some(seam => seam.side === side || pair[seam.side] === side));
    const portalTime = this.reducedMotion || this.portalIntensity !== "full" ? 0 : now;
    for (const seam of activeSeams) this.drawHoverSeam(w, portalTime, seam);
    if (this.idlePhase >= 3) {
      X.save(); X.strokeStyle = css("--violet"); X.globalAlpha = .12 + .08 * Math.sin(now / 700); X.lineWidth = 3; X.shadowColor = css("--violet"); X.shadowBlur = 14;
      X.strokeRect(MARGIN - 3, MARGIN - 3, w.W * cell + 6, w.H * cell + 6); X.restore();
    }

    const floor = X.createLinearGradient(MARGIN, MARGIN, MARGIN + w.W * cell, MARGIN + w.H * cell);
    floor.addColorStop(0, css("--floor2")); floor.addColorStop(1, css("--floor"));
    const wall = X.createLinearGradient(MARGIN, MARGIN, MARGIN + w.W * cell, MARGIN + w.H * cell);
    wall.addColorStop(0, css("--wall2")); wall.addColorStop(1, css("--wall"));
    for (let y = 0; y < w.H; y++) for (let x = 0; x < w.W; x++) {
      const blocked = w.grid[y][x] === "#", hovered = !blocked && this.hover?.x === x && this.hover?.y === y;
      const left = MARGIN + x * cell + 1.5, top = MARGIN + y * cell + 1.5, visualTop = top - (hovered ? 2.5 : 0);
      X.save();
      if (hovered) { X.shadowColor = css("--cyan"); X.shadowBlur = 13; X.shadowOffsetY = 4; }
      X.fillStyle = blocked ? wall : floor; X.beginPath(); X.roundRect(left, visualTop, cell - 3, cell - 3, blocked ? 6 : 9); X.fill();
      X.strokeStyle = css("--gridline"); X.lineWidth = .8; X.stroke();
      X.restore();
      if (!blocked) { X.fillStyle = css("--grid-dot"); X.beginPath(); X.arc(this.p(x), this.p(y) - (hovered ? 2.5 : 0), 1, 0, Math.PI * 2); X.fill(); }
      if (hovered) {
        const pulse = .2 + .08 * Math.sin(now / 220);
        X.fillStyle = css("--cyan"); X.globalAlpha = .1; X.beginPath(); X.roundRect(left + 2, visualTop + 2, cell - 7, cell - 7, 8); X.fill();
        X.strokeStyle = css("--cyan"); X.globalAlpha = .5; X.lineWidth = 1.5; X.stroke();
        X.globalAlpha = pulse; X.beginPath(); X.arc(this.p(x), this.p(y) - 2.5, cell * (.22 + .05 * Math.sin(now / 260)), 0, Math.PI * 2); X.stroke(); X.globalAlpha = 1;
      }
      if (!blocked && s.predicting) {
        X.strokeStyle = css("--violet"); X.globalAlpha = .2; X.lineWidth = 1; X.setLineDash([2, 5]); X.strokeRect(left + 4, top + 4, cell - 8, cell - 8); X.setLineDash([]); X.globalAlpha = 1;
      }
    }

    if (this.ripple) {
      const elapsed = now - this.ripple.time, q = elapsed / 420;
      if (q >= 1) this.ripple = null;
      else { X.strokeStyle = css("--cyan"); X.globalAlpha = (1 - q) * .7; X.lineWidth = 2; X.beginPath(); X.arc(this.p(this.ripple.x), this.p(this.ripple.y), cell * (.16 + q * .55), 0, Math.PI * 2); X.stroke(); X.globalAlpha = 1; }
    }
    if (this.idlePhase >= 3 && this.idleVariant === "star") {
      const pulse = .25 + .65 * Math.max(0, Math.sin(now / 430)); X.save(); X.translate(this.cssWidth * .72, this.cssHeight * .2); X.rotate(now / 1800); X.strokeStyle = css("--gold"); X.globalAlpha = pulse; X.lineWidth = 1.6; X.beginPath(); X.moveTo(-8, 0); X.lineTo(8, 0); X.moveTo(0, -8); X.lineTo(0, 8); X.stroke(); X.restore();
    }
    if (this.idlePhase >= 3 && this.idleVariant === "ripple") {
      const q = (now % 2200) / 2200; X.strokeStyle = css("--violet"); X.globalAlpha = (1 - q) * .22; X.lineWidth = 2; X.beginPath(); X.arc(this.p(s.pos.x), this.p(s.pos.y), cell * (.5 + q * 2.2), 0, Math.PI * 2); X.stroke(); X.globalAlpha = 1;
    }

    this.drawStart(w, now); this.drawBeacon(w, goalSatisfied(w, s), now);
    for (const item of w.items) if (!s.collected.includes(item.id)) item.kind === "key" ? this.drawKey(item) : this.drawCrystal(item, now);
    for (const door of w.doors) this.drawDoor(door, ruleSatisfied(door.rule, s));
    for (const phaseSwitch of w.switches) this.drawPhaseSwitch(phaseSwitch, s.phase || 0, now);
    if (s.predictionDraft || s.prediction) this.drawPrediction(s.predictionDraft || s.prediction, now);
    if (s.missedLanding?.until > now) {
      const x = this.p(s.missedLanding.x), y = this.p(s.missedLanding.y), radius = cell * .2;
      X.save(); X.strokeStyle = "#ff8c91"; X.lineWidth = 3; X.beginPath();
      X.moveTo(x - radius, y - radius); X.lineTo(x + radius, y + radius);
      X.moveTo(x + radius, y - radius); X.lineTo(x - radius, y + radius);
      X.stroke(); X.restore();
    }
    if (!w.predict && !s.predicting) {
      for (const seam of adjacentSeams) {
        X.save();
        X.strokeStyle = css(seam.flipped ? "--violet" : "--cyan");
        X.globalAlpha = .55;
        X.setLineDash([3, 4]);
        X.strokeRect(this.p(seam.x) - cell * .36, this.p(seam.y) - cell * .36, cell * .72, cell * .72);
        X.restore();
      }
    }
    for (const target of s.scanTargets || []) this.drawScanTarget(target, now);
    if (s.ghostPos) this.drawGhost(s.ghostPos, now);
    for (const enemy of s.enemies) this.drawEnemy(enemy, now);

    X.save(); X.beginPath(); X.rect(MARGIN, MARGIN, w.W * cell, w.H * cell); X.clip();
    if (this.idlePhase >= 2 && !s.anim && !s.won) {
      const elapsed = Math.max(0, now - this.idleStarted), angle = elapsed / 900, vertical = s.pos.y < 2 ? 1 : -1;
      const fx = this.p(s.pos.x) + (.8 + Math.cos(angle) * .25) * cell, fy = this.p(s.pos.y) + vertical * cell * .72 + Math.sin(angle * 1.7) * cell * .2;
      const glow = X.createRadialGradient(fx, fy, 0, fx, fy, cell * .28); glow.addColorStop(0, "rgba(255,244,178,.95)"); glow.addColorStop(.25, "rgba(85,221,210,.62)"); glow.addColorStop(1, "rgba(85,221,210,0)"); X.fillStyle = glow; X.globalAlpha = .45 + .4 * Math.sin(now / 280) ** 2; X.beginPath(); X.arc(fx, fy, cell * .28, 0, Math.PI * 2); X.fill(); X.globalAlpha = 1; X.fillStyle = "#fff3a8"; X.beginPath(); X.arc(fx, fy, Math.max(2, cell * .045), 0, Math.PI * 2); X.fill(); X.strokeStyle = "#fff3a8"; X.globalAlpha = .72; X.lineWidth = 1; X.beginPath(); X.moveTo(fx - 6, fy); X.lineTo(fx + 6, fy); X.moveTo(fx, fy - 6); X.lineTo(fx, fy + 6); X.stroke(); X.globalAlpha = 1;
    }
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
    if (this.seamPreview) {
      const elapsed = now - this.seamPreview.time;
      if (elapsed > 900) this.seamPreview = null;
      else { const q = .25 + .45 * (.5 + .5 * Math.sin(elapsed / 150)); this.drawSeamFlash(w, { fx: s.pos.x, fy: s.pos.y, tx: w.W - 1, ty: s.pos.y, dx: -1, dy: 0, wrapped: true, flipped: this.seamPreview.flipped }, q); }
    }
    if (animation) {
      const duration = this.reducedMotion ? 1 : animation.wrapped ? this.portalIntensity === "off" ? 180 : 480 : 180;
      const q = Math.max(0, Math.min(1, (now - animation.t) / duration)), ease = q * q * (3 - 2 * q);
      this.drawSeamFlash(w, animation, q);
      if (!animation.wrapped) this.token(this.p(animation.fx + (animation.tx - animation.fx) * ease), this.p(animation.fy + (animation.ty - animation.fy) * ease), 1, Math.sin(q * Math.PI) * .14, s.orientation, now, animation.dx || animation.dy);
      else {
        const departure = Math.min(1, ease / .57), arrival = Math.max(0, (ease - .38) / .62);
        this.token(this.p(animation.fx + animation.dx * departure), this.p(animation.fy + animation.dy * departure), 1 - departure, Math.sin(departure * Math.PI) * .42, animation.oldOrientation ?? s.orientation, now, animation.dx || animation.dy, "surprised", animation.flipped ? departure : 0);
        this.token(this.p(animation.tx - animation.dx * (1 - arrival)), this.p(animation.ty - animation.dy * (1 - arrival)), arrival, Math.sin(arrival * Math.PI) * .3, s.orientation, now, animation.dx || animation.dy, "surprised", animation.flipped ? arrival - 1 : 0);
      }
      if (q >= 1) { s.anim = null; s.landedAt = now; }
    } else {
      if (s.landedAt && now - s.landedAt < 420) { const q = (now - s.landedAt) / 420; X.strokeStyle = s.won ? css("--gold") : css("--cyan"); X.globalAlpha = (1 - q) * .55; X.lineWidth = 2; X.beginPath(); X.ellipse(this.p(s.pos.x), this.p(s.pos.y) + cell * .23, cell * (.18 + q * .35), cell * (.07 + q * .1), 0, 0, Math.PI * 2); X.stroke(); X.globalAlpha = 1; }
      this.token(this.p(s.pos.x) + offsetX, this.p(s.pos.y) + offsetY, 1, 0, s.orientation, now, 0, s.won ? "happy" : "");
    }
    X.restore();
  }
}
