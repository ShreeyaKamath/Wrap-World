const outward = [[0, -1], [1, 0], [0, 1], [-1, 0]];
const patterns = [[5, 4], [2, 4], [9, 3, 2, 3]];
const labels = ["top", "right", "bottom", "left"];
export const sideName = index => labels[index];

function line(ctx, points) {
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (const point of points.slice(1)) ctx.lineTo(...point);
  ctx.stroke();
}

function shifted(point, side, distance) {
  return point.map((value, index) => value + outward[side][index] * distance);
}

function star(ctx, x, y, radius) {
  ctx.beginPath();
  ctx.moveTo(x, y - radius);
  ctx.quadraticCurveTo(x + radius * .22, y - radius * .22, x + radius, y);
  ctx.quadraticCurveTo(x + radius * .22, y + radius * .22, x, y + radius);
  ctx.quadraticCurveTo(x - radius * .22, y + radius * .22, x - radius, y);
  ctx.quadraticCurveTo(x - radius * .22, y - radius * .22, x, y - radius);
  ctx.closePath();
}

export class PaperBoard {
  constructor(canvas, palette) {
    this.canvas = canvas;
    this.palette = palette;
    this.ctx = canvas.getContext("2d");
    this.frame = 0;
    this.frameMs = 16;
    this.art = new Image();
    this.art.onload = () => this.paint();
    new ResizeObserver(() => this.paint()).observe(canvas);
  }

  set(view) {
    if (!this.art.hasAttribute("src")) this.art.src = new URL("../../css/art/mochi-atlas.webp", import.meta.url);
    this.view = view;
    if (!this.frame) this.paint();
  }

  animate(from, to, crossing, duration, onEnd) {
    this.stop();
    if (!duration) { this.paint(); onEnd(); return; }
    this.motion = { from, to, crossing, duration, start: performance.now(), onEnd };
    this.paint(0);
    this.frame = requestAnimationFrame(now => this.tick(now));
  }

  stop() {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.motion = null;
    this.lastFrame = null;
  }

  tick(now) {
    this.frame = 0;
    if (this.lastFrame !== null && this.lastFrame !== undefined) {
      this.frameMs = this.frameMs * .83 + Math.min(60, now - this.lastFrame) * .17;
    }
    this.lastFrame = now;
    const motion = this.motion;
    if (!motion) return;
    const progress = Math.min(1, (now - motion.start) / motion.duration);
    this.paint(progress);
    if (progress < 1) {
      this.frame = requestAnimationFrame(time => this.tick(time));
    } else {
      this.stop();
      motion.onEnd();
    }
  }

  pick(clientX, clientY) {
    if (!this.geometry) return null;
    const box = this.canvas.getBoundingClientRect();
    const { x, y, size, columns, rows } = this.geometry;
    const column = Math.floor((clientX - box.left - x) / size);
    const row = Math.floor((clientY - box.top - y) / size);
    return column >= 0 && row >= 0 && column < columns && row < rows ? { x: column, y: row } : null;
  }

  paint(progress = 1) {
    if (!this.view || !this.ctx) return;
    const { state, previews, path, ghost, beam, tone } = this.view;
    const { board, topology } = state;
    const width = this.canvas.clientWidth;
    const height = this.canvas.clientHeight;
    if (!width || !height) return;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const pixelsX = Math.round(width * dpr);
    const pixelsY = Math.round(height * dpr);
    if (this.canvas.width !== pixelsX || this.canvas.height !== pixelsY) {
      this.canvas.width = pixelsX;
      this.canvas.height = pixelsY;
    }
    const ctx = this.ctx;
    const p = { ...this.palette, paper: tone ?? this.palette.paper };
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    const margin = width < 450 ? 34 : 56;
    const size = Math.min(118, (width - margin * 2) / board.width, (height - margin * 2) / board.height);
    if (size <= 0) return;
    const w = board.width * size;
    const h = board.height * size;
    const x = (width - w) / 2;
    const y = (height - h) / 2;
    this.geometry = { x, y, size, columns: board.width, rows: board.height };
    const center = point => [x + (point.x + .5) * size, y + (point.y + .5) * size];
    const sides = [[[x, y], [x + w, y]], [[x + w, y], [x + w, y + h]],
      [[x + w, y + h], [x, y + h]], [[x, y + h], [x, y]]];
    const fold = this.motion?.crossing && progress < 1 ? Math.sin(Math.PI * progress) : 0;
    ctx.save();
    if (fold) {
      const axis = this.motion.crossing.from % 2;
      ctx.translate(width / 2 + (axis ? Math.sin(progress * Math.PI * 2) * 3 : 0), height / 2);
      ctx.scale(axis ? 1 - .045 * fold : 1, axis ? 1 : 1 - .045 * fold);
      ctx.translate(-width / 2, -height / 2);
    }
    ctx.fillStyle = p.ink;
    ctx.fillRect(x - 5, y + 5, w + 10, h + 8);
    ctx.fillStyle = p.inkLine;
    ctx.fillRect(x - 5, y + h + 5, w + 10, 3);
    ctx.fillStyle = p.paper;
    ctx.fillRect(x - 5, y - 5, w + 10, h + 10);
    for (let row = 0; row < board.height; row++) {
      for (let column = 0; column < board.width; column++) {
        const left = x + column * size;
        const top = y + row * size;
        const wall = board.walls.has(`${column},${row}`);
        ctx.fillStyle = wall ? p.ink : p.paper;
        ctx.fillRect(left, top, size, size);
        ctx.strokeStyle = p.rule;
        ctx.lineWidth = .65;
        ctx.strokeRect(left, top, size, size);
        if (wall) {
          ctx.save();
          ctx.beginPath();
          ctx.rect(left + 1, top + 1, size - 2, size - 2);
          ctx.clip();
          ctx.strokeStyle = p.inkLine;
          for (let offset = -size; offset < size; offset += 7) {
            line(ctx, [[left + offset, top + size], [left + offset + size, top]]);
          }
          ctx.restore();
        }
      }
    }
    ctx.strokeStyle = p.sheet;
    ctx.lineWidth = 1;
    line(ctx, [[x - 4, y + h + 4], [x - 4, y - 4], [x + w + 4, y - 4]]);
    const plates = [...board.doors.values(), board.goalRule].flatMap(rule => rule.echo ? [rule.echo] : []);
    for (const plate of plates) {
      const [px, py] = center(plate);
      ctx.strokeStyle = p.rose;
      ctx.lineWidth = 2;
      ctx.strokeRect(px - 12, py - 12, 24, 24);
    }
    for (const [key, rule] of board.doors) {
      const [x, y] = key.split(",").map(Number);
      const [dx, dy] = center({ x, y });
      ctx.fillStyle = p.ink;
      ctx.font = "bold 11px Inter, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(rule.echo ? "ECHO" : rule.orientation === -1 ? "MIRROR" : rule.orientation === 1 ? "ORIGINAL" : "LOCK", dx, dy + size * .32);
    }
    const seamLabels = [...new Set(topology.seams.filter(Boolean).map(seam => seam.label))];
    topology.seams.forEach((seam, index) => {
      if (!seam) return;
      const points = sides[index].map(point => shifted(point, index, 9));
      const color = seam.flip ? p.rose : index % 2 ? p.green : p.blue;
      const pair = seamLabels.indexOf(seam.label);
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.5;
      ctx.setLineDash(patterns[pair % patterns.length]);
      line(ctx, points);
      ctx.setLineDash([]);
      const mid = points[0].map((value, axis) => (value + points[1][axis]) / 2);
      const [mx, my] = shifted(mid, index, 10);
      ctx.fillStyle = p.ink;
      ctx.fillRect(mx - 10, my - 8, 20, 16);
      ctx.fillStyle = p.sheet;
      ctx.font = "600 11px Inter, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(seam.flip ? `${seam.label}×` : seam.label, mx, my);
    });
    for (const preview of previews) this.thread(ctx, center, sides, state.position, preview, size);
    ctx.strokeStyle = p.blue;
    ctx.lineWidth = 2;
    ctx.setLineDash([3, 4]);
    let cursor = state.position;
    for (const segment of path) {
      if (segment.crossed) this.thread(ctx, center, sides, cursor, segment, size);
      else {
        ctx.setLineDash([3, 4]);
        ctx.strokeStyle = p.blue;
        line(ctx, [center(cursor), center(segment.position)]);
      }
      cursor = segment.position;
    }
    ctx.setLineDash([]);
    for (const [key, item] of board.items) {
      if (state.items.includes(item)) continue;
      const [column, row] = key.split(",").map(Number);
      const [cx, cy] = center({ x: column, y: row });
      ctx.fillStyle = p.blue;
      ctx.fillRect(cx - 5, cy - 5, 10, 10);
    }
    if (beam) {
      for (let index = 1; index < beam.points.length; index++) {
        const previous = beam.points[index - 1].position;
        const segment = beam.points[index];
        if (segment.crossed) this.thread(ctx, center, sides, previous, segment, size);
        else {
          ctx.strokeStyle = p.gold;
          ctx.lineWidth = 2;
          line(ctx, [center(previous), center(segment.position)]);
        }
      }
      const [receiverX, receiverY] = center(board.beam.receiver);
      ctx.strokeStyle = p.gold;
      ctx.lineWidth = 2;
      ctx.strokeRect(receiverX - 5, receiverY - 5, 10, 10);
    }
    const [gx, gy] = center(board.goal);
    if (this.frameMs < 22) { ctx.shadowColor = p.saffron; ctx.shadowBlur = 10; }
    star(ctx, gx, gy, Math.min(20, size * .27));
    ctx.fillStyle = p.saffron;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = p.gold;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    if (ghost) this.mochi(ctx, center(ghost), size, state.orientation, .36);
    let position = state.position;
    let orientation = state.orientation;
    if (this.motion && progress < 1) {
      const { from, to, crossing } = this.motion;
      if (crossing) {
        const exit = progress < .5;
        const point = exit ? from : to;
        const vector = outward[exit ? crossing.from : crossing.to];
        const offset = (exit ? progress : 1 - progress) * 1.3;
        position = { x: point.x + vector[0] * offset, y: point.y + vector[1] * offset };
        if (exit && crossing.flip) orientation *= -1;
        if (this.frameMs < 22) this.particles(ctx, center(point), vector, size, progress);
      } else {
        position = { x: from.x + (to.x - from.x) * progress, y: from.y + (to.y - from.y) * progress };
      }
    }
    this.mochi(ctx, center(position), size, orientation);
    ctx.restore();
  }

  thread(ctx, center, sides, from, next, size) {
    const { crossed } = next;
    const start = center(from);
    const end = center(next.position);
    const distance = size / 2 + 22;
    const exit = shifted(start, crossed.from, distance);
    const entry = shifted(end, crossed.to, distance);
    const [topLeft, topRight] = sides[0];
    ctx.strokeStyle = crossed.flip ? this.palette.rose : crossed.from % 2 ? this.palette.green : this.palette.blue;
    ctx.lineWidth = 1.8;
    ctx.setLineDash([3, 4]);
    ctx.beginPath();
    ctx.moveTo(...start);
    if (crossed.from % 2 && crossed.to % 2) {
      const rail = topLeft[1] - 24;
      ctx.quadraticCurveTo(exit[0], start[1], exit[0], Math.min(exit[1], rail + 7));
      ctx.bezierCurveTo(exit[0], rail, entry[0], rail, entry[0], Math.min(entry[1], rail + 7));
      ctx.quadraticCurveTo(entry[0], end[1], ...end);
    } else if (!(crossed.from % 2) && !(crossed.to % 2)) {
      const rail = topRight[0] + 24;
      ctx.quadraticCurveTo(start[0], exit[1], Math.max(exit[0], rail - 7), exit[1]);
      ctx.bezierCurveTo(rail, exit[1], rail, entry[1], Math.max(entry[0], rail - 7), entry[1]);
      ctx.quadraticCurveTo(end[0], entry[1], ...end);
    } else {
      ctx.quadraticCurveTo(exit[0], exit[1], ...entry);
      ctx.lineTo(...end);
    }
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.arc(...end, Math.min(size * .34, 22), 0, Math.PI * 2);
    ctx.stroke();
  }

  mochi(ctx, [x, y], size, orientation, alpha = 1) {
    const radius = Math.min(30, size * .38);
    ctx.save();
    ctx.translate(x, y);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = this.palette.ink;
    ctx.beginPath();
    ctx.ellipse(0, radius * .61, radius * .8, radius * .23, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.scale(orientation, 1);
    if (this.art.naturalWidth) {
      ctx.drawImage(this.art, 0, 0, this.art.naturalWidth / 3, this.art.naturalHeight / 3,
        -radius * 1.25, -radius, radius * 2.36, radius * 1.74);
    } else {
      ctx.fillStyle = this.palette.rose;
      ctx.beginPath();
      ctx.ellipse(0, 0, radius * .76, radius * .65, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    const badge = Math.max(8, radius * .45);
    ctx.translate(radius * .66, radius * .55);
    ctx.fillStyle = this.palette.ink;
    ctx.beginPath();
    ctx.arc(0, 0, badge, 0, Math.PI * 2);
    ctx.fill();
    ctx.scale(badge / 10, badge / 10);
    ctx.strokeStyle = this.palette.sheet;
    ctx.lineWidth = 1.3;
    ctx.lineJoin = "round";
    line(ctx, [[-4, 6], [-5, 0], [-7, -2], [-5, -4], [-2, -1], [-2, -6], [0, -6],
      [0, -2], [1, -7], [3, -6], [3, -2], [5, -4], [6, -3], [5, 2], [3, 6], [-4, 6]]);
    ctx.restore();
  }

  particles(ctx, [x, y], [dx, dy], size, progress) {
    ctx.save();
    ctx.globalAlpha = Math.sin(Math.PI * progress);
    ctx.fillStyle = this.palette.saffron;
    for (let index = 0; index < 7; index++) {
      const spread = (index - 3) * size * .082;
      const advance = size * (.5 + progress * .25);
      ctx.fillRect(x + dx * advance - dy * spread, y + dy * advance + dx * spread, 2, 2);
    }
    ctx.restore();
  }
}
