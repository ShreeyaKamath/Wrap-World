import * as THREE from "../vendor/three-r180/three.module.min.js";
import { echoPosition, traceBeam } from "../engine/index.js";
import { alongMove, cellUV, chapterPapers, MATERIALS, surfacePoint, surfaceSpec } from "./surface.js";
import { createGovernor } from "./governor.js";
import { haloMap, paperMap, travellerMap } from "./paper.js";

const ease = value => value * value * (3 - 2 * value);
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const contextOptions = { alpha: false, antialias: true, powerPreference: "low-power" };

function sheetGeometry(columns = 40, rows = 26) {
  const uv = [];
  const indices = [];
  for (let y = 0; y <= rows; y++) {
    for (let x = 0; x <= columns; x++) {
      uv.push(x / columns, y / rows);
      if (x === columns || y === rows) continue;
      const cell = y * (columns + 1) + x;
      indices.push(cell, cell + columns + 1, cell + 1, cell + 1, cell + columns + 1, cell + columns + 2);
    }
  }
  return new THREE.BufferGeometry()
    .setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(uv.length / 2 * 3), 3))
    .setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2))
    .setIndex(indices);
}

function bakedSheet(spec, low) {
  const geometry = low ? (spec.kind === "Klein bottle" ? sheetGeometry(18, 13) : sheetGeometry(23, 16)) : sheetGeometry(36, 24);
  const uv = geometry.getAttribute("uv");
  const samples = low ? [0, 1] : [0, .25, .5, .75, 1];
  const positions = [];
  const normals = [];
  for (const amount of samples) {
    const position = new THREE.Float32BufferAttribute(new Float32Array(uv.count * 3), 3);
    for (let index = 0; index < uv.count; index++) {
      position.setXYZ(index, ...surfacePoint(spec, uv.getX(index), uv.getY(index), amount));
    }
    geometry.setAttribute("position", position);
    geometry.deleteAttribute("normal");
    geometry.computeVertexNormals();
    positions.push(position);
    normals.push(geometry.getAttribute("normal"));
  }
  geometry.setAttribute("position", positions.shift());
  geometry.setAttribute("normal", normals.shift());
  geometry.morphAttributes.position = positions;
  geometry.morphAttributes.normal = normals;
  return geometry;
}

export function createSurface(host, state, palette, options) {
  const spec = surfaceSpec(state.topology);
  if (!spec) throw new Error("This board uses a seam arrangement that has no curved preview.");
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("webgl2", contextOptions);
  if (!context) throw new Error("3D is unavailable. The paper map still works.");
  const renderer = new THREE.WebGLRenderer({ ...contextOptions, canvas, context });
  return new SurfaceScene(host, renderer, state, spec, palette, options);
}

class SurfaceScene {
  constructor(host, renderer, state, spec, palette, options) {
    this.host = host;
    this.renderer = renderer;
    this.state = state;
    this.spec = spec;
    this.palette = palette;
    this.options = options;
    this.visible = true;
    this.fold = options.calm() ? 1 : 0;
    this.flattened = false;
    this.quality = options.quality() === "low" ? "low" : "high";
    this.governor = createGovernor(this.quality);
    this.frameMs = 16;
    this.roll = 0;
    this.frame = 0;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(palette.ink);
    this.root = new THREE.Group();
    this.scene.add(this.root, new THREE.HemisphereLight(palette.sheet, palette.inkLine, 2));
    const key = new THREE.DirectionalLight("#fff7e6", 1.45);
    key.position.set(2, 4, 5);
    this.scene.add(key);
    this.camera = new THREE.PerspectiveCamera(39, 1, .1, 40);
    const material = MATERIALS[spec.kind];
    this.tone = palette[chapterPapers[state.board.chapter - 1]] ?? palette[material.tone];
    const geometry = bakedSheet(spec, this.quality === "low");
    this.sheet = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({
      map: paperMap(state, palette, this.tone),
      side: THREE.DoubleSide, roughness: material.roughness, metalness: .02
    }));
    this.root.add(this.sheet);
    this.sheet.frustumCulled = false;
    this.meshMode = options.quality();
    const artMap = travellerMap(null, palette);
    this.player = this.sprite(artMap, .64);
    this.echo = this.sprite(artMap, .58, .38);
    this.shadow = this.sprite(haloMap("#18232a90"), .31, .58);
    this.goal = this.sprite(haloMap("#efb7529b"), .38, .6);
    this.trail = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({
      color: palette.green, transparent: true, opacity: .92
    }));
    this.root.add(this.trail);
    this.ray = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: palette.gold }));
    this.root.add(this.ray);
    const sparksGeometry = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(18), 3));
    this.sparks = new THREE.Points(sparksGeometry, new THREE.PointsMaterial({
      color: palette.saffron, size: .026, transparent: true, depthWrite: false
    }));
    this.sparks.frustumCulled = false;
    this.root.add(this.sparks);
    this.geometryFold = -1;
    this.positions = [];
    this.rayPositions = [];
    this.rebuildRay();
    this.handlers = new AbortController();
    this.image = new Image();
    this.image.onload = () => {
      if (this.disposed) return;
      const replacement = travellerMap(this.image, palette);
      this.player.material.map.dispose();
      this.player.material.map = this.echo.material.map = replacement;
      this.invalidate();
    };
    this.image.src = new URL("../../css/art/mochi-atlas.webp", import.meta.url).href;
    host.replaceChildren(renderer.domElement);
    renderer.domElement.setAttribute("aria-hidden", "true");
    this.bindInputs();
    this.resize = new ResizeObserver(() => this.invalidate());
    this.resize.observe(host);
    document.addEventListener("visibilitychange", () => this.invalidate(), { signal: this.handlers.signal });
    this.reset();
    if (!options.calm()) this.transition = { kind: "intro", start: performance.now(), duration: 1700, from: 0, to: 1 };
    else this.fade();
    this.invalidate();
  }

  sprite(map, size, opacity = 1) {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map, opacity, transparent: true, depthWrite: false }));
    sprite.scale.set(size, size, 1);
    this.root.add(sprite);
    return sprite;
  }

  reset() {
    this.yaw = .21;
    this.pitch = .55;
    this.distance = 6.8;
    this.invalidate();
  }

  orbit(dx, dy) {
    this.yaw += dx;
    this.pitch = clamp(this.pitch + dy, -1.27, 1.27);
    this.invalidate();
  }

  zoom(multiplier) {
    this.distance = clamp(this.distance * multiplier, 3.7, 11);
    this.invalidate();
  }

  bindInputs() {
    const canvas = this.renderer.domElement;
    const signal = this.handlers.signal;
    const pointers = new Map();
    const pairDistance = () => {
      const [a, b] = pointers.values();
      return Math.hypot(a.x - b.x, a.y - b.y);
    };
    canvas.addEventListener("pointerdown", event => {
      canvas.setPointerCapture(event.pointerId);
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      this.skip();
    }, { signal });
    canvas.addEventListener("pointermove", event => {
      const previous = pointers.get(event.pointerId);
      if (!previous) return;
      const oldDistance = pointers.size === 2 ? pairDistance() : 0;
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (pointers.size === 2 && oldDistance > 0) this.zoom(oldDistance / Math.max(pairDistance(), 1));
      else if (pointers.size === 1) this.orbit((previous.x - event.clientX) * .012, (event.clientY - previous.y) * .012);
    }, { signal });
    for (const name of ["pointerup", "pointercancel", "lostpointercapture"]) {
      canvas.addEventListener(name, event => pointers.delete(event.pointerId), { signal });
    }
    canvas.addEventListener("wheel", event => {
      event.preventDefault();
      this.zoom(Math.exp(clamp(event.deltaY, -300, 300) * .002));
    }, { signal, passive: false });
    canvas.addEventListener("webglcontextlost", event => {
      event.preventDefault();
      this.cancelFrame();
      this.options.onFailure("The surface view was interrupted. You can keep playing on the paper map.");
    }, { signal });
  }

  toggleFlatten() {
    this.flattened = !this.flattened;
    const to = this.flattened ? 0 : 1;
    this.movement = null;
    if (this.options.calm()) {
      this.fold = to;
      this.transition = null;
      this.fade();
    } else {
      this.transition = { kind: "flatten", start: performance.now(), duration: 480, from: this.fold, to };
    }
    this.invalidate();
    return this.flattened;
  }

  fade() {
    this.host.animate?.([{ opacity: .45 }, { opacity: 1 }], { duration: 150 });
  }

  skip(onlyIntro = false) {
    if (this.transition && (!onlyIntro || this.transition.kind === "intro")) {
      this.fold = this.transition.to;
      this.transition = null;
    }
    if (!onlyIntro && this.movement) {
      if (this.movement.crossed?.flip) this.roll += Math.PI;
      this.movement = null;
    }
    this.invalidate();
  }

  set(state, move = null) {
    if (this.state === state && !move) return;
    const changedSurface = this.state.topology !== state.topology;
    if (changedSurface) {
      const spec = surfaceSpec(state.topology);
      if (spec) this.spec = spec;
      this.rebake();
      this.geometryFold = -1;
      this.flattened = false;
      if (!this.options.calm() && move?.duration !== 0) {
        this.fold = .15;
        this.transition = { kind: "flatten", start: performance.now(), duration: move?.duration ?? 360, from: .15, to: 1 };
      } else {
        this.transition = null;
        this.fold = 1;
        this.fade();
      }
    }
    if (changedSurface || this.state.items.join(",") !== state.items.join(",")) {
      this.sheet.material.map.dispose();
      this.sheet.material.map = paperMap(state, this.palette, this.tone);
    }
    this.state = state;
    if (this.movement?.crossed?.flip) this.roll += Math.PI;
    this.movement = move?.from && move.duration !== 0 && !this.options.calm() ? {
      ...move, start: performance.now(), duration: move.duration ?? (move.crossed ? 430 : 100)
    } : null;
    this.rebuildTrail();
    if (this.state.board.beam) this.rebuildRay();
    this.invalidate();
  }

  rebake() {
    this.meshMode = this.options.quality();
    this.sheet.geometry.dispose();
    this.sheet.geometry = bakedSheet(this.spec, this.meshMode === "low");
    this.sheet.updateMorphTargets();
    this.geometryFold = -1;
  }

  recolor() {
    this.sheet.material.map.dispose();
    this.tone = this.palette[chapterPapers[this.state.board.chapter - 1]] ?? this.tone;
    this.sheet.material.map = paperMap(this.state, this.palette, this.tone);
    this.trail.material.color.set(this.palette.green);
    this.ray.material.color.set(this.palette.gold);
    this.player.material.map.dispose();
    this.player.material.map = this.echo.material.map = travellerMap(this.image, this.palette);
    this.invalidate();
  }

  rebuildRay() {
    const board = this.state.board;
    if (!board.beam) return;
    const { points } = traceBeam(this.state, board.goal, board.beam.direction);
    this.rayPositions = [];
    for (let index = 1; index < points.length; index++) {
      const { position: to, crossed } = points[index];
      const move = { from: points[index - 1].position, to, crossed };
      for (let sample = 0; sample < 4; sample++) {
        const end = sample === 1 ? .5 - Number.EPSILON : (sample + 1) / 4;
        this.rayPositions.push(alongMove(board, move, sample / 4), alongMove(board, move, end));
      }
    }
    this.ray.geometry.dispose();
    this.ray.geometry = new THREE.BufferGeometry().setAttribute("position",
      new THREE.Float32BufferAttribute(new Float32Array(this.rayPositions.length * 3), 3));
    this.ray.frustumCulled = false;
    this.rayDirty = true;
  }

  rebuildTrail() {
    const segments = [];
    for (let current = this.state, i = 0; current.previous && i < 10; current = current.previous, i++) {
      const move = { from: current.previous.position, to: current.position, crossed: current.crossed };
      for (let sample = 0; sample < 8; sample++) {
        const end = sample === 3 ? .5 - Number.EPSILON : (sample + 1) / 8;
        segments.push(alongMove(this.state.board, move, sample / 8), alongMove(this.state.board, move, end));
      }
    }
    this.positions = segments;
    this.trail.geometry.dispose();
    this.trail.geometry = new THREE.BufferGeometry().setAttribute("position",
      new THREE.Float32BufferAttribute(new Float32Array(segments.length * 3), 3));
    this.trail.frustumCulled = false;
    this.trailDirty = true;
  }

  setVisible(visible) {
    if (this.visible === visible) return;
    this.visible = visible;
    if (visible) this.invalidate();
    else this.cancelFrame();
  }

  cancelFrame() {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.lastFrame = undefined;
    this.governor.reset();
  }

  invalidate() {
    if (this.disposed || !this.visible || document.hidden || !this.host.clientWidth) {
      this.cancelFrame();
      return;
    }
    if (!this.frame) this.frame = requestAnimationFrame(now => {
      try { this.render(now); }
      catch (error) { this.options.onFailure("The curved view stopped. Your board is still available.", error); }
    });
  }

  project(uv, fold) {
    return surfacePoint(this.spec, ...uv, fold);
  }

  place(sprite, uv, fold, offset, face = false) {
    const vector = sprite.position.fromArray(this.project(uv, fold));
    if (offset) vector.addScaledVector(this.camera.position.clone().normalize(), offset);
    if (face) vector.y += .13;
  }

  render(now) {
    this.frame = 0;
    if (!this.visible || this.disposed || document.hidden) return;
    const w = this.host.clientWidth;
    const h = this.host.clientHeight;
    if (!w || !h) return;
    const elapsed = this.lastFrame === undefined ? 0 : now - this.lastFrame;
    this.frameMs = elapsed ? this.frameMs * .86 + Math.min(70, elapsed) * .14 : this.frameMs;
    this.lastFrame = now;
    const mode = this.options.quality();
    if (mode !== this.meshMode) this.rebake();
    this.quality = this.governor.frame(elapsed, mode);
    const high = this.quality === "high";
    const dpr = Math.min(devicePixelRatio || 1, high ? 1.65 : this.spec.kind === "Klein bottle" ? .72 : .85);
    if (this.width !== w || this.height !== h || this.dpr !== dpr) {
      this.width = w;
      this.height = h;
      this.dpr = dpr;
      this.renderer.setPixelRatio(dpr);
      this.renderer.setSize(w, h, false);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
    }
    if (this.transition) {
      const { start, duration, from, to } = this.transition;
      const time = clamp((now - start) / duration, 0, 1);
      this.fold = from + (to - from) * ease(time);
      if (time === 1) this.transition = null;
    }
    const move = this.movement;
    const phase = move ? clamp((now - move.start) / move.duration, 0, 1) : 1;
    // The curved sheet opens slightly, then meets at the moment of crossing.
    const pulse = high && move?.crossed && !this.flattened ? Math.sin(Math.PI * phase) ** 2 * .065 : 0;
    const fold = clamp(this.fold - pulse, 0, 1);
    const fit = (1.06 - fold * .29) / this.camera.aspect;
    const distance = this.distance * Math.max(1, fit);
    const horizontal = Math.cos(this.pitch) * distance;
    this.camera.position.set(Math.sin(this.yaw) * horizontal, Math.sin(this.pitch) * distance, Math.cos(this.yaw) * horizontal);
    this.camera.lookAt(0, 0, 0);
    this.root.rotation.z = this.roll + (move?.crossed?.flip ? Math.PI * ease(phase) : 0);
    const foldChanged = fold !== this.geometryFold;
    if (foldChanged) {
      const weights = this.sheet.morphTargetInfluences;
      const stage = fold * weights.length;
      const index = Math.floor(stage);
      weights.fill(0);
      if (index > 0) weights[index - 1] = 1 - (stage - index);
      if (index < weights.length) weights[index] = stage - index;
      this.geometryFold = fold;
    }
    const trailPositions = this.trail.geometry.getAttribute("position");
    if (trailPositions && (foldChanged || this.trailDirty)) {
      this.positions.forEach((uv, index) => {
        const [x, y, z] = this.project(uv, fold);
        trailPositions.setXYZ(index, x, y, z + .018);
      });
      trailPositions.needsUpdate = true;
      this.trailDirty = false;
    }
    const ray = this.ray.geometry.getAttribute("position");
    if (ray && (foldChanged || this.rayDirty)) {
      this.rayPositions.forEach((uv, index) => {
        const [x, y, z] = this.project(uv, fold);
        ray.setXYZ(index, x, y, z + .022);
      });
      ray.needsUpdate = true;
      this.rayDirty = false;
    }
    const { board, orientation, position } = this.state;
    const uv = move ? alongMove(board, move, phase) : cellUV(board, position);
    this.place(this.player, uv, fold, .16, true);
    this.player.scale.x = .64 * (move?.crossed?.flip && phase < .5 ? -orientation : orientation);
    this.shadow.visible = high;
    if (high) this.place(this.shadow, uv, fold, .035);
    this.goal.visible = high;
    if (high) {
      const calm = this.options.calm();
      const size = calm ? .38 : .30;
      this.goal.scale.set(size, size, 1);
      this.goal.material.opacity = calm ? .6 : .42;
      this.place(this.goal, cellUV(board, board.goal), fold, .03);
    }
    const echo = echoPosition(this.state);
    this.echo.visible = Boolean(echo);
    if (echo) {
      this.place(this.echo, cellUV(board, echo), fold, .12, true);
      let source = this.state;
      for (let steps = 0; source.previous && steps < 3;) {
        if (source.topology === source.previous.topology) steps++;
        source = source.previous;
      }
      this.echo.scale.x = .58 * source.orientation;
    }
    this.sparks.visible = high && Boolean(move?.crossed) && phase > .24 && phase < .78;
    if (this.sparks.visible) {
      const particles = this.sparks.geometry.getAttribute("position");
      const anchor = this.project(alongMove(board, move, .5), fold);
      for (let i = 0; i < particles.count; i++) {
        particles.setXYZ(i, anchor[0] + (i - 2.5) * phase * .08,
          anchor[1] + Math.sin(i * 3.1) * phase * .18, anchor[2] + .06 + phase * .09);
      }
      particles.needsUpdate = true;
      this.sparks.material.opacity = .62 * (1 - phase);
    }
    this.renderer.render(this.scene, this.camera);
    this.options.metrics?.({ frameMs: this.frameMs, tier: this.quality, calls: this.renderer.info.render.calls,
      simplified: !high && this.spec.kind === "Klein bottle" });
    if (move && phase === 1) {
      if (move.crossed?.flip) this.roll += Math.PI;
      this.movement = null;
    }
    if (this.transition || this.movement) this.invalidate();
    else this.lastFrame = undefined;
  }

  dispose() {
    this.disposed = true;
    this.cancelFrame();
    this.handlers.abort();
    this.resize.disconnect();
    this.image.onload = null;
    const textures = new Set();
    this.scene.traverse(object => {
      object.geometry?.dispose();
      if (object.material?.map) textures.add(object.material.map);
      object.material?.dispose();
    });
    for (const texture of textures) texture.dispose();
    if (!this.renderer.getContext().isContextLost()) this.renderer.forceContextLoss();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
