const TAU = Math.PI * 2;

export function mountHomeTorus(canvas, fallback, calm, palette) {
  const context = canvas.getContext("2d");
  if (!context) return () => {};
  canvas.hidden = false;
  fallback.setAttribute("hidden", "");
  const rings = 18;
  const bands = 6;
  const vertices = [];
  const facets = [];
  for (let ring = 0; ring < rings; ring++) {
    const a = ring / rings * TAU;
    for (let band = 0; band < bands; band++) {
      const b = band / bands * TAU;
      const radius = 1.24 + .45 * Math.cos(b);
      vertices.push([radius * Math.cos(a), .45 * Math.sin(b), radius * Math.sin(a)]);
      facets.push([ring * bands + band, ((ring + 1) % rings) * bands + band,
        ((ring + 1) % rings) * bands + (band + 1) % bands, ring * bands + (band + 1) % bands]);
    }
  }
  const projected = vertices.map(() => [0, 0, 0]);
  const ordered = facets.map((corners, index) => ({ corners, index, depth: 0 }));
  let visible = false;
  let frame = 0;
  let previous = -Infinity;
  let turn = .15;
  const costs = [];

  function draw(now) {
    const started = performance.now();
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return;
    const ratio = Math.min(devicePixelRatio || 1, 1.5);
    if (canvas.width !== Math.round(w * ratio) || canvas.height !== Math.round(h * ratio)) {
      canvas.width = Math.round(w * ratio);
      canvas.height = Math.round(h * ratio);
    }
    if (!calm() && Number.isFinite(previous)) turn += Math.min(60, now - previous) * .00018;
    previous = now;
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.clearRect(0, 0, w, h);
    const scale = Math.min(w * .235, h * .249);
    const cos = Math.cos(turn);
    const sin = Math.sin(turn);
    for (let i = 0; i < vertices.length; i++) {
      const [x, y, z] = vertices[i];
      const sweep = -x * sin + z * cos;
      const point = projected[i];
      point[0] = w / 2 + (x * cos + z * sin) * scale;
      point[1] = h / 2 - (y * .7 - sweep * .63) * scale;
      point[2] = y * .63 + sweep * .7;
    }
    for (const entry of ordered) {
      const [a, b, c, d] = entry.corners;
      entry.depth = projected[a][2] + projected[b][2] + projected[c][2] + projected[d][2];
    }
    ordered.sort((a, b) => a.depth - b.depth);
    for (const { corners, index } of ordered) {
      const [a, b, c, d] = corners;
      context.beginPath();
      context.moveTo(projected[a][0], projected[a][1]);
      context.lineTo(projected[b][0], projected[b][1]);
      context.lineTo(projected[c][0], projected[c][1]);
      context.lineTo(projected[d][0], projected[d][1]);
      context.closePath();
      context.fillStyle = index % bands > 3 ? palette["paper-copper"] : palette.paper;
      context.fill();
      context.strokeStyle = index % bands === 0 ? palette.green : palette.rule;
      context.lineWidth = index % bands === 0 ? 1.4 : .63;
      context.stroke();
    }
    costs.push(performance.now() - started);
    if (costs.length > 120) costs.shift();
    canvas.drawCosts = costs;
  }

  function tick(now) {
    frame = 0;
    if (!visible || document.hidden) return;
    if (now - previous >= 40 || calm()) draw(now);
    if (!calm()) frame = requestAnimationFrame(tick);
  }

  function invalidate() {
    cancelAnimationFrame(frame);
    frame = 0;
    if (visible && !document.hidden) frame = requestAnimationFrame(tick);
  }
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; invalidate(); }).observe(canvas);
  new ResizeObserver(invalidate).observe(canvas);
  document.addEventListener("visibilitychange", invalidate);
  return invalidate;
}
