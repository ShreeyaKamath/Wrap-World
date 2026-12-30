import { CanvasTexture, SRGBColorSpace } from "../vendor/three-r180/three.module.min.js";
import { edgeUV } from "./surface.js";

function texture(canvas) {
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  return map;
}

export function paperMap(state, palette, tone) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 512;
  const c = canvas.getContext("2d");
  const size = canvas.width;
  const { board, topology } = state;
  const cellW = size / board.width;
  const cellH = size / board.height;
  const sparseKlein = topology.surface === "Klein bottle" && innerWidth <= 740;
  c.fillStyle = tone;
  c.fillRect(0, 0, size, size);
  for (let i = 0; !sparseKlein && i < 2400; i++) {
    c.fillStyle = i % 3 ? "#18232a13" : "#ffffff28";
    c.fillRect((i * 149 + i * i * 37) % size, (i * 113 + i * i * 19) % size, 1 + i % 3, 1);
  }
  for (let y = 0; y < board.height; y++) {
    for (let x = 0; x < board.width; x++) {
      const left = x * cellW;
      const top = y * cellH;
      c.strokeStyle = palette.rule;
      c.lineWidth = 1.2;
      if (!sparseKlein) {
        c.strokeRect(left, top, cellW, cellH);
      }
      if (!board.walls.has(`${x},${y}`)) continue;
      c.save();
      c.beginPath();
      c.rect(left + 1, top + 1, cellW - 2, cellH - 2);
      c.clip();
      c.fillStyle = palette.ink;
      c.fillRect(left, top, cellW, cellH);
      c.strokeStyle = palette.inkLine;
      c.lineWidth = 2;
      for (let i = -cellH; !sparseKlein && i < cellW; i += 8) {
        c.beginPath();
        c.moveTo(left + i, top + cellH);
        c.lineTo(left + i + cellH, top);
        c.stroke();
      }
      c.restore();
      c.strokeStyle = palette.inkLine;
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(left + 2, top + cellH - 2);
      c.lineTo(left + 2, top + 2);
      c.lineTo(left + cellW - 2, top + 2);
      c.stroke();
    }
  }
  for (const [key, item] of board.items) {
    if (state.items.includes(item)) continue;
    const [x, y] = key.split(",").map(Number);
    c.fillStyle = palette.blue;
    c.fillRect((x + .5) * cellW - 7, (y + .5) * cellH - 7, 14, 14);
  }
  for (const rule of [...board.doors.values(), board.goalRule]) {
    if (!rule.echo) continue;
    const [x, y] = [(rule.echo.x + .5) * cellW, (rule.echo.y + .5) * cellH];
    c.strokeStyle = palette.rose;
    c.lineWidth = 3;
    c.strokeRect(x - 12, y - 12, 24, 24);
  }
  const goalX = (board.goal.x + .5) * cellW;
  const goalY = (board.goal.y + .5) * cellH;
  const star = Math.min(cellW, cellH) * .23;
  c.fillStyle = palette.saffron;
  c.strokeStyle = palette.gold;
  c.lineWidth = 2.5;
  c.beginPath();
  c.moveTo(goalX, goalY - star);
  c.quadraticCurveTo(goalX + star * .24, goalY - star * .24, goalX + star, goalY);
  c.quadraticCurveTo(goalX + star * .24, goalY + star * .24, goalX, goalY + star);
  c.quadraticCurveTo(goalX - star * .24, goalY + star * .24, goalX - star, goalY);
  c.quadraticCurveTo(goalX - star * .24, goalY - star * .24, goalX, goalY - star);
  c.fill();
  c.stroke();

  const labels = [...new Set(topology.seams.filter(Boolean).map(seam => seam.label))];
  topology.seams.forEach((seam, side) => {
    if (!seam) return;
    const drawOffset = offset => edgeUV(side, offset).map(value => value * (size - 16) + 8);
    const [ax, ay] = drawOffset(.015);
    const [bx, by] = drawOffset(.985);
    c.strokeStyle = seam.flip ? palette.rose : side % 2 ? palette.green : palette.blue;
    c.shadowColor = c.strokeStyle;
    c.shadowBlur = sparseKlein ? 0 : 4;
    c.lineWidth = sparseKlein ? 8 : 5;
    c.setLineDash(labels.indexOf(seam.label) % 2 ? [4, 7] : [10, 6]);
    c.beginPath();
    c.moveTo(ax, ay);
    c.lineTo(bx, by);
    c.stroke();
    c.shadowBlur = 0;
    c.setLineDash([]);
    const [x, y] = edgeUV(side, .5).map(value => value * (size - 36) + 18);
    c.fillStyle = palette.ink;
    c.fillRect(x - 13, y - 10, 26, 20);
    c.fillStyle = palette.sheet;
    c.font = "bold 15px Inter, sans-serif";
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText(seam.flip ? `${seam.label}×` : seam.label, x, y);
  });
  const map = texture(canvas);
  map.flipY = false;
  return map;
}

export function travellerMap(art, palette) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const c = canvas.getContext("2d");
  c.fillStyle = palette.rose;
  c.beginPath();
  c.ellipse(57, 64, 27, 20, 0, 0, Math.PI * 2);
  if (!art?.naturalWidth) c.fill();
  else c.drawImage(art, 0, 0, art.naturalWidth / 3, art.naturalHeight / 3, 5, 18, 115, 93);
  c.fillStyle = palette.ink;
  c.beginPath();
  c.arc(94, 86, 21, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = palette.sheet;
  c.lineWidth = 2.6;
  c.beginPath();
  const points = [[86, 96], [84, 86], [80, 83], [84, 79], [89, 84], [89, 73], [93, 73],
    [93, 81], [96, 71], [99, 74], [98, 82], [102, 76], [106, 79], [104, 89], [100, 96], [86, 96]];
  for (const [index, [x, y]] of points.entries()) {
    if (index === 0) c.moveTo(x, y);
    else c.lineTo(x, y);
  }
  c.lineJoin = "round";
  c.stroke();
  return texture(canvas);
}

export function haloMap(color) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const c = canvas.getContext("2d");
  const gradient = c.createRadialGradient(32, 32, 1, 32, 32, 31);
  gradient.addColorStop(0, color);
  gradient.addColorStop(1, "transparent");
  c.fillStyle = gradient;
  c.fillRect(0, 0, 64, 64);
  return texture(canvas);
}
