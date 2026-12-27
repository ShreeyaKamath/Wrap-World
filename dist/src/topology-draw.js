import { cellUV, markerUV, surfacePoint } from "./surfaces.js";
import { connectionId } from "./topology-state.js";

const seamInk = { x: "#ffd486", y: "#ecf5cc" };
const mix = (a, b, t) => a + (b - a) * t;
const lerp3 = (a, b, t) => a.map((n, i) => mix(n, b[i], t));

function camera(width, height, { yaw, pitch, zoom }) {
  const cx = Math.cos(yaw), sx = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
  const size = Math.min(width / 4.6, height / 3.35) * zoom;
  return ([x, y, z]) => {
    const horizontal = x * cx - y * sx, rotated = x * sx + y * cx;
    const vertical = z * cp - rotated * sp, depth = rotated * cp + z * sp;
    const perspective = 7 / (7 - depth);
    return [width / 2 + horizontal * size * perspective, height / 2 - vertical * size * perspective, depth];
  };
}

function stroke(context, points, color, width = 1) {
  context.beginPath();
  points.forEach(([x, y], i) => i ? context.lineTo(x, y) : context.moveTo(x, y));
  context.strokeStyle = color;
  context.lineWidth = width;
  context.stroke();
}

function dot(context, [x, y], radius, color) {
  context.beginPath(); context.arc(x, y, radius, 0, 2 * Math.PI);
  context.fillStyle = color; context.fill();
}

function arrow(context, from, to, color) {
  const [x, y] = to, angle = Math.atan2(y - from[1], x - from[0]);
  stroke(context, [[x - 7 * Math.cos(angle - .5), y - 7 * Math.sin(angle - .5)], to,
    [x - 7 * Math.cos(angle + .5), y - 7 * Math.sin(angle + .5)]], color, 1.5);
}

export function drawTopology(context, board, size, options) {
  const { width, height } = size, { fold, grid, seams, orientation, selected, selectedLink, now } = options;
  const { W, H, spec, motion } = board, projected = camera(width, height, options);
  const graph = spec.kind === "graph";
  const shape = (u, v) => surfacePoint(spec, u, v, fold);
  const point = (u, v) => projected(shape(u, v));
  const cellPoint = cell => shape(...cellUV(board, cell));
  context.clearRect(0, 0, width, height);
  const background = context.createRadialGradient(width * .53, height * .42, 0, width * .53, height * .42, width * .72);
  background.addColorStop(0, "#36594a"); background.addColorStop(1, "#152a23");
  context.fillStyle = background; context.fillRect(0, 0, width, height);
  for (let i = 1; i <= 36; i++) {
    dot(context, [((i * 71) % 113) / 113 * width, ((i * 41) % 109) / 109 * height], i % 7 ? .55 : 1.15, i % 7 ? "#e6f5d75e" : "#ffdfa296");
  }

  const bend = !graph && spec.kind !== "plane";
  const subX = bend ? Math.max(2, Math.ceil(25 / W)) : 1;
  const subY = bend ? Math.max(2, Math.ceil(16 / H)) : 1;
  const nx = W * subX, ny = H * subY;
  const projectedGrid = Array.from({ length: ny + 1 }, (_, y) => Array.from({ length: nx + 1 }, (_, x) => point(x / nx, y / ny)));
  const layers = [];
  for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
    const quad = [projectedGrid[y][x], projectedGrid[y][x + 1], projectedGrid[y + 1][x + 1], projectedGrid[y + 1][x]];
    const depth = quad.reduce((sum, p) => sum + p[2], 0) / 4;
    const wall = board.grid[Math.floor(y / subY)][Math.floor(x / subX)] === "#";
    layers.push({ depth, draw() {
      context.beginPath(); quad.forEach(([px, py], i) => i ? context.lineTo(px, py) : context.moveTo(px, py)); context.closePath();
      const shade = Math.round(10 * depth + ((x + y) % 2) * 2);
      context.fillStyle = wall ? `rgb(${34 + shade} ${63 + shade} ${49 + shade})` : `rgb(${111 + shade} ${158 + shade} ${124 + shade})`;
      context.fill();
      context.strokeStyle = context.fillStyle; context.lineWidth = .65; context.stroke();
      if (grid && (x % subX === 0 || y % subY === 0)) {
        if (x % subX === 0) stroke(context, [quad[0], quad[3]], "#b8e6ef6b", .8);
        if (y % subY === 0) stroke(context, [quad[0], quad[1]], "#b8e6ef6b", .8);
      }
    } });
  }
  const marker = (p, color, size, text, direction, explorer = false) => {
    const coords = projected(p);
    layers.push({ depth: coords[2] + .09, draw() {
      const [x, y] = coords;
      dot(context, coords, size + 3, "#0e182ec7");
      if (explorer) {
        context.fillStyle = "#cf684d";
        context.strokeStyle = "#ffe1bb";
        context.lineWidth = 1;
        context.beginPath();
        context.roundRect(x - size, y - size, size * 2, size * 2, [size, size, 3, 3]);
        context.fill();
        context.stroke();
        context.fillStyle = "#172536";
        context.beginPath();
        context.roundRect(x - 4.5, y - 3.5, 9, 6, 2.5);
        context.fill();
        dot(context, [x - 2, y - .5], .9, "#e3ffff");
        dot(context, [x + 2, y - .5], .9, "#e3ffff");
      } else dot(context, coords, size, color);
      if (text) {
        context.font = "700 10px system-ui"; context.textAlign = "center"; context.textBaseline = "middle";
        context.fillStyle = explorer ? "#fff3d5" : "#142137";
        context.fillText(text, x, y + (explorer ? size + 7 : .5));
      }
      if (direction) arrow(context, coords, direction, color);
    } });
  };
  marker(cellPoint(board.goal), "#ffd58c", 6, "★");
  for (const crate of board.blocks) marker(cellPoint(crate), "#dfb086", 5, "□");
  for (const plate of board.switches) marker(cellPoint(plate), "#c9b5ee", 4, "◇");
  const t = motion ? Math.max(0, Math.min(1, (now - motion.start) / Math.max(1, motion.duration))) : 1;
  const continuous = bend && fold >= .9999;
  let uv = t < 1 ? markerUV(board, motion, t, continuous) : cellUV(board, board.pos);
  let traveller = shape(...uv);
  if (motion?.chain?.length && t < 1) {
    const route = [motion.from, ...motion.chain];
    const g = t * (route.length - 1), i = Math.floor(g), fractional = g - i;
    traveller = lerp3(cellPoint(route[i]), cellPoint(route[i + 1]), fractional);
    traveller[2] += Math.sin(Math.PI * fractional) * .42;
  }
  const facing = board.facing || (motion?.dx < 0 ? "left" : motion?.dx > 0 ? "right" : motion?.dy < 0 ? "up" : "down");
  const [du, dv] = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }[facing] || [0, 0];
  const arrowTo = graph && motion?.chain?.length && t < 1 ? undefined : point(uv[0] + .045 * du, uv[1] + .045 * dv);
  const sign = motion?.flipped && t < .5 ? -board.orientation : board.orientation;
  marker(traveller, "#ffb894", 7, orientation ? (sign < 0 ? "−" : "+") : "", arrowTo, true);
  layers.sort((a, b) => a.depth - b.depth).forEach(layer => layer.draw());
  for (const segment of board.trail || []) {
    const pieces = segment.wrapped && !continuous ? [[0, .499], [.501, 1]] : [[0, 1]];
    for (const [a, b] of pieces) {
      const trace = Array.from({ length: 13 }, (_, index) => point(...markerUV(board, segment, mix(a, b, index / 12), continuous)));
      stroke(context, trace, "#ffe0aaad", 1.7);
    }
  }
  if (motion?.wrapped && t > .45 && t < 1) {
    const [x, y] = projected(traveller);
    context.beginPath(); context.arc(x, y, 6 + (t - .45) * 23, 0, 2 * Math.PI);
    context.strokeStyle = `rgba(255,219,149,${(1 - t) * .75})`;
    context.lineWidth = 1.3; context.stroke();
  }

  const hits = [];
  if (seams && !board.spec.restricted) {
    if (graph) {
      const links = [...board.edges, ...board.portals];
      const delta = board.edgeDelta && now - board.edgeDelta.start < 480 ? board.edgeDelta : null;
      if (delta) links.push(...delta.removed.map(edge => ({ ...edge, retiring: true })));
      links.forEach(({ from, to, flip, axis, enabled, retiring }, i) => {
        const [a, b] = [cellPoint(from), cellPoint(to)];
        const points = Array.from({ length: 17 }, (_, n) => {
          const j = n / 16, p = lerp3(a, b, j);
          p[2] += Math.sin(Math.PI * j) * (.32 + (i % 4) * .09);
          return projected(p);
        });
        const id = connectionId({ from, to, flip, axis });
        const active = selectedLink === id || (!axis && motion?.chain?.some(cell => cell.x === to.x && cell.y === to.y) && t < 1);
        const added = delta?.added.some(edge => edge.axis === axis && edge.from.x === from.x && edge.from.y === from.y &&
          edge.to.x === to.x && edge.to.y === to.y);
        if (retiring) context.setLineDash([3, 4]);
        const color = retiring ? "#fba5ba88" : enabled === false ? "#7986a18c" : active || added ? "#ffdc91" : axis ? seamInk[axis] : "#b8ecea";
        stroke(context, points, color, active ? 2.4 : 1);
        if (retiring) { context.setLineDash([]); return; }
        arrow(context, points[11], points[12], color);
        const edgeName = axis ? `${axis.toUpperCase()} boundary` : "Portal";
        hits.push({ points, id, label: `${edgeName} (${from.x + 1}, ${from.y + 1}) → (${to.x + 1}, ${to.y + 1}) · ${enabled === false ? "inactive" : flip ? "reverses orientation" : "preserves orientation"}` });
      });
    } else {
      for (const axis of ["x", "y"]) {
        const mode = board.topology[axis];
        if (!mode) continue;
        for (const endpoint of [0, 1]) {
          const points = Array.from({ length: 33 }, (_, index) => axis === "x" ? point(endpoint, index / 32) : point(index / 32, endpoint));
          const live = motion?.wrapped && t < 1 && (axis === "x" ? motion.dx : motion.dy);
          stroke(context, points, live ? "#ffdb95" : seamInk[axis], selected === axis || live ? 3 : 1.45);
          const [from, to] = mode === 2 && endpoint ? [20, 17] : [13, 16];
          arrow(context, points[from], points[to], seamInk[axis]);
          hits.push({ points, axis });
        }
      }
    }
  }
  return hits;
}
