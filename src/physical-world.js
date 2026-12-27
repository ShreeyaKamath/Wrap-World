import * as T from "./vendor/three-r180/three.module.min.js";
import { DIRS, goalSatisfied, ruleSatisfied, step, topologyFor } from "./engine.js";
import { LEVELS } from "./levels.js";
import { chapterWorld } from "./chapter-world.js";
import { biomeFor } from "./diorama-biomes.js";
import { atlasScene, roomScene, spiritWardrobe } from "./spatial-scenes.js";
import { makeCelestialSpirit, mochiGait, MOCHI_PATH, SPIRIT_STATES, steerMochi } from "./mochi-3d.js";
export const mochiClipNames = SPIRIT_STATES;

const boards = new Set(LEVELS.map(level => level.id));
export const supportsPhysicalBoard = world => boards.has(world?.id);
const clamp = (n, low, high) => Math.max(low, Math.min(high, n));
const lerp = (a, b, t) => a + (b - a) * t;
const boardAzimuth = .095;

export function islandExplorerPose(elapsed) {
  const t = ((elapsed % 8000) + 8000) % 8000;
  if (t < 1400) return { x: 2, z: 2, lift: 0, scale: 1 };
  if (t < 3100) {
    const p = (t - 1400) / 1700;
    return { x: lerp(2, -.52, p), z: 2, lift: Math.sin(p * 7 * Math.PI) ** 2 * .045, scale: 1 - clamp((p - .78) / .22, 0, 1) };
  }
  const p = clamp((t - 3100) / 4100, 0, 1);
  return { x: lerp(6.52, 2, p), z: 2, lift: Math.sin(p * 13 * Math.PI) ** 2 * .045, scale: clamp(p * 7, 0, 1) };
}

export function explorerPose(state, now, duration, calm = false) {
  const a = state.anim;
  if (!a || calm) return { x: state.pos.x, z: state.pos.y, lift: 0, scale: 1 };
  const t = clamp((now - a.t) / duration, 0, 1), eased = t * t * (3 - 2 * t);
  if (!a.wrapped) {
    return { x: lerp(a.fx, a.tx, eased), z: lerp(a.fy, a.ty, eased),
      lift: Math.sin(t * Math.PI) * .17, scale: 1 - .08 * Math.sin(2 * Math.PI * t) };
  }
  const leaving = t < .5, distance = leaving ? 2 * t : 2 * (1 - t);
  return {
    x: leaving ? a.fx + a.dx * .52 * distance : a.tx - a.dx * .52 * distance,
    z: leaving ? a.fy + a.dy * .52 * distance : a.ty - a.dy * .52 * distance,
    lift: .16 * distance, scale: Math.max(.025, 1 - distance),
  };
}

export function expeditionPose(state, motion, now, calm) {
  if (!motion || calm || now - motion.start >= motion.duration) return explorerPose(state, now, 1, true);
  const animation = { fx: motion.from.x, fy: motion.from.y, tx: motion.to.x, ty: motion.to.y,
    dx: motion.dx, dy: motion.dy, wrapped: motion.wrapped, t: motion.start };
  if (!motion.chain.length) return explorerPose({ ...state, anim: animation }, now, motion.duration);
  const progress = clamp((now - motion.start) / motion.duration, 0, 1) * motion.chain.length;
  if (progress < 1) {
    animation.tx = motion.chain[0].x;
    animation.ty = motion.chain[0].y;
    return explorerPose({ ...state, anim: animation }, now, motion.duration / motion.chain.length);
  }
  const i = Math.floor(progress), t = progress - i;
  const cell = motion.chain[t < .5 ? i - 1 : i];
  return { x: cell.x, z: cell.y, lift: .2 * Math.sin(Math.PI * t), scale: Math.max(.025, Math.abs(2 * t - 1)) };
}

export class PhysicalWorld {
  constructor(onLoss, renderer) {
    this.view = renderer ?? new T.WebGLRenderer({ alpha: true, antialias: true });
    const context = this.view.getContext?.();
    const rendererInfo = context?.getExtension("WEBGL_debug_renderer_info");
    const rendererName = rendererInfo ? context.getParameter(rendererInfo.UNMASKED_RENDERER_WEBGL) : "";
    // Software rasterizers otherwise spend most of the frame filling a desktop-sized canvas.
    this.pixelBudget = /swiftshader|llvmpipe|basic render|software/i.test(rendererName) ? 240000 : Infinity;
    this.canvas = this.view.domElement;
    this.canvas.className = "physical-world";
    this.canvas.addEventListener("webglcontextlost", event => { event.preventDefault(); onLoss(); });
    this.view.setClearColor(0x000000, 0);
    this.camera = new T.OrthographicCamera(-1, 1, 1, -1, .1, 80);
    this.ray = new T.Raycaster();
    this.cursor = new T.Vector2();
    this.companionGround = new T.Plane(new T.Vector3(0, 1, 0), 0);
    this.companionHit = new T.Vector3();
    this.framePoint = new T.Vector3();
    this.menuParallax = 0;
    this.canvas.addEventListener("pointerdown", event => {
      this.didOrbit = false;
      if (!["menu", "mochi", "atlas", "room", "board"].includes(this.mode) || event.button !== 0 || this.cameraLocked) return;
      this.drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
    });
    this.canvas.addEventListener("pointermove", event => {
      if (this.drag?.id === event.pointerId) {
        if (!this.didOrbit) {
          if (Math.hypot(event.clientX - this.drag.x, event.clientY - this.drag.y) < 7) return;
          this.didOrbit = true;
          this.canvas.setPointerCapture(event.pointerId);
        }
        this.orbit((event.clientX - this.drag.x) * -.012);
        this.drag.x = event.clientX;
      } else if (this.mode === "menu" && event.pointerType === "mouse") {
        const rect = this.canvas.getBoundingClientRect();
        if (rect.width) this.menuParallax = ((event.clientX - rect.left) / rect.width - .5) * .16;
        this.mochiActivityAt = performance.now();
        this.mochiPointer = { x: event.clientX, y: event.clientY };
      }
    });
    this.canvas.addEventListener("pointerleave", () => { this.menuParallax = 0; this.mochiPointer = null; if (!this.didOrbit) this.drag = null; });
    const endDrag = () => { this.drag = null; };
    this.canvas.addEventListener("pointerup", endDrag);
    this.canvas.addEventListener("pointercancel", endDrag);
    this.canvas.addEventListener("lostpointercapture", () => { this.drag = null; });
    this.canvas.addEventListener("wheel", event => {
      if (this.mode !== "board" || this.cameraLocked || event.ctrlKey) return;
      event.preventDefault();
      this.zoomBoard(Math.exp(-event.deltaY * .0018));
    }, { passive: false });
  }

  mount(host, mode, world, chapter) {
    if (this.mode === mode && this.world === world && this.canvas.parentNode === host) return;
    this.releaseScene();
    this.mode = mode;
    this.world = world;
    this.reset();
    this.cameraLocked = false;
    this.menuBounds = null;
    this.sceneStart = null;
    this.cameraParallax = this.menuParallax = 0;
    this.mochiPointer = null;
    this.mochiActivityAt = null;
    this.mochiLast = null;
    this.mochiCelebrateUntil = 0;
    this.mochiWakeUntil = 0;
    this.mochiBehavior = "rest";
    this.scene = new T.Scene();
    this.biome = biomeFor(chapter ?? world?.chapter);
    this.skyLight = new T.HemisphereLight(0xd4e8ff, this.biome.wall, 1.48);
    this.scene.add(this.skyLight);
    const moon = new T.DirectionalLight(0xffe2b7, 2.08);
    moon.position.set(-7, 11, 4);
    this.scene.add(moon);
    const rim = new T.DirectionalLight(0xafccf5, .65);
    rim.position.set(8, 5, -8);
    this.scene.add(rim);
    this.objects = new T.Group();
    this.scene.add(this.objects);
    this.tiles = [];
    this.rails = [];
    this.materials = new Map();
    this.block = new T.BoxGeometry(1, 1, 1);
    this.orb = new T.SphereGeometry(1, 18, 12);
    const outline = new T.Shape().moveTo(-.42, -.42).lineTo(.42, -.42).lineTo(.42, .42).lineTo(-.42, .42).closePath();
    this.stone = new T.ExtrudeGeometry(outline, { depth: .20, bevelThickness: .045, bevelSize: .04, bevelSegments: 2, steps: 1 });
    this.stone.rotateX(-Math.PI / 2);
    if (mode === "menu") this.makeIsland();
    else if (mode === "mochi") this.makeMochiLab();
    else if (mode === "advanced") this.makeBoardSet(world);
    else if (mode === "atlas") {
      this.sizeX = 11.15; this.sizeZ = 5.4;
      this.atlas = atlasScene(this.objects, this.mesh.bind(this), world);
      this.atlasCenter = (this.sizeX - 1) / 2;
    } else if (mode === "room") {
      this.sizeX = 7.8; this.sizeZ = 5.4;
      this.room = roomScene(this.objects, this.mesh.bind(this));
      this.mochi = makeCelestialSpirit();
      this.mochi.root.scale.setScalar(.63);
      this.mochi.root.position.set(3.1,.017,2.58);
      this.objects.add(this.mochi.root);
      this.room.wardrobe = spiritWardrobe(this.mochi.core, this.mesh.bind(this));
      this.room.targetX = 3.1;
      this.room.targetZ = 2.58;
    }
    else {
      this.boardViews = [this.makeBoard(world, 0)];
      this.makePerch(world);
    }
    const chapterId = chapter ?? world?.chapter;
    if (chapterId) this.landscape = chapterWorld(chapterId, this.sizeX, this.sizeZ, this.objects,
      this.mesh.bind(this));
    if (mode === "menu") {
      this.menuBounds = new T.Box3().setFromObject(this.objects).expandByScalar(.16);
      this.menuCenter = this.menuBounds.getCenter(new T.Vector3());
    }
    this.canvas.setAttribute("aria-hidden", "true");
    host.append(this.canvas);
    if (!globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches && globalThis.document?.body.dataset.calm !== "true") {
      this.appearance?.cancel();
      this.appearance = this.canvas.animate?.([{ opacity: .14 }, { opacity: 1 }], { duration: 230, easing: "ease-out" });
    }
    this.width = this.height = 0;
  }

  mesh(parent, geometry, color, x, y, z, sx = 1, sy = 1, sz = 1, luminous = false) {
    const key = `${color}:${luminous}`;
    if (!this.materials.has(key)) {
      this.materials.set(key, luminous ? new T.MeshBasicMaterial({ color }) : new T.MeshStandardMaterial({ color, roughness: .87 }));
    }
    const mesh = new T.Mesh(geometry, this.materials.get(key));
    mesh.position.set(x, y, z);
    mesh.scale.set(sx, sy, sz);
    parent.add(mesh);
    return mesh;
  }

  makeExplorer() {
    const actor = new T.Group();
    const eyes = [];
    const body = new T.CapsuleGeometry(.23, .13, 7, 20);
    this.mesh(actor, body, 0xe1cfb3, 0, .37, 0, 1, 1, .84);
    this.mesh(actor, this.orb, 0xaf7f57, 0, .425, .153, .205, .132, .083);
    this.mesh(actor, this.orb, 0x26394a, 0, .429, .184, .176, .101, .059);
    const collar = this.mesh(actor, new T.TorusGeometry(.145,.017,8,24), 0xbb9463, 0,.22,0,1,.96,1);
    collar.rotation.x = Math.PI / 2;
    this.mesh(actor, this.orb, 0xa3e4df, 0,.124,0,.105,.044,.095,true);
    this.mesh(actor, this.orb, 0xbf9364, 0,.681,-.045,.037,.044,.037);
    this.mesh(actor, this.orb, 0xf5d686, 0,.714,-.045,.034,.031,.034,true);
    for (const x of [-.068, .068]) {
      eyes.push(this.mesh(actor, this.orb, 0xc2fbef, x, .433, .24, .027, .031, .015, true));
      this.mesh(actor, this.orb, 0xaf7f57, x * 3.27, .335, .002, .042, .105, .093);
      this.mesh(actor, this.orb, 0xe1cfb3, x * 3.55, .313, .025, .037, .079, .066);
    }
    actor.userData.eyes = eyes;
    this.objects.add(actor);
    return actor;
  }

  makeBeacon(x, z) {
    this.beacon = this.mesh(this.objects, new T.OctahedronGeometry(1), 0xffd38a, x, .86, z, .22, .37, .22, true);
    this.lockedBeacon = this.mesh(this.objects, this.block, 0x8f9cab, x, .43, z, .29, .34, .29);
    this.beaconLight = new T.PointLight(0xffba78, 2.5, 2.45, 2);
    this.beaconLight.position.set(x, .73, z);
    this.objects.add(this.beaconLight);
  }

  makeBoardSet(worlds) {
    const sceneObjects = this.objects;
    this.boardViews = [];
    let offset = 0, maxDepth = 0;
    for (const [index, world] of worlds.entries()) {
      const group = new T.Group();
      group.position.x = offset;
      sceneObjects.add(group);
      this.objects = group;
      this.boardViews.push(this.makeBoard(world, index));
      offset += world.W + 1.45;
      maxDepth = Math.max(maxDepth, world.H);
    }
    this.objects = sceneObjects;
    this.sizeX = offset - 1.45;
    this.sizeZ = maxDepth;
  }

  makePerch(world) {
    this.mochi = makeCelestialSpirit();
    this.mochi.root.position.set(world.W + .57, .015, 0);
    this.mochi.root.rotation.y = Math.PI;
    this.mochi.root.scale.setScalar(.49);
    this.objects.add(this.mochi.root);
    this.mochiPerch = this.mesh(this.objects, this.stone, 0x586b8b, world.W + .62, -.20, 0, 1.18, .92, .87);
    this.mochiPerch.add(this.mochi.root);
    this.mochi.root.position.set(-.03,.225,0);
    this.mochiPerch.visible = false;
  }

  batchStaticTiles(tiles) {
    const groups = new Map();
    for (const tile of tiles) {
      const key = `${tile.geometry.id}:${tile.material.id}`;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(tile);
    }
    for (const group of groups.values()) {
      if (group.length < 2) continue;
      const { geometry, material } = group[0];
      const batch = new T.InstancedMesh(geometry, material, group.length);
      for (const [index, tile] of group.entries()) {
        tile.updateMatrix();
        batch.setMatrixAt(index, tile.matrix);
        tile.visible = false;
      }
      batch.instanceMatrix.needsUpdate = true;
      this.objects.add(batch);
    }
  }

  makeBoard(world, index) {
    this.sizeX = world.W;
    this.sizeZ = world.H;
    const inlay = new T.RingGeometry(.075,.09,4);
    const clay = new T.Color(this.biome.clay);
    const floor = [.88, .98, 1.07].map(shade => clay.clone().multiplyScalar(shade).getHex());
    const staticTiles = [];
    let usedInlay = false;
    for (let z = 0; z < world.H; z++) for (let x = 0; x < world.W; x++) {
      const wall = world.grid[z][x] === "#";
      const tile = this.mesh(this.objects, this.stone, wall ? this.biome.wall : floor[(x * 2 + z * 7) % floor.length],
        x, -.23, z, 1, wall ? 2.8 : 1, 1);
      tile.userData.cell = { x, y: z, board: index };
      this.tiles.push(tile);
      staticTiles.push(tile);
      if (wall) {
        const facet = this.mesh(this.objects, this.block, floor[0], x, .34, z, .45, .035, .45);
        facet.rotation.y = Math.PI / 4;
        staticTiles.push(facet);
      }
      else if ((x * 5 + z * 3) % 7 === 1) {
        const trace = this.mesh(this.objects, inlay, this.biome.wall, x, .02, z);
        trace.rotation.x = -Math.PI / 2;
        staticTiles.push(trace);
        usedInlay = true;
      }
    }
    if (!usedInlay) inlay.dispose();
    this.batchStaticTiles(staticTiles);
    const blade = new T.OctahedronGeometry(1), ring = new T.TorusGeometry(.32, .042, 8, 24);
    const horizontalRing = (x, y, z, color) => {
      const marker = this.mesh(this.objects, ring, color, x, y, z, 1, 1, 1, true);
      marker.rotation.x = -Math.PI / 2;
      return marker;
    };
    this.mesh(this.objects, this.block, this.biome.wall, (world.W - 1) / 2, -.38, (world.H - 1) / 2,
      world.W - .18, .22, world.H - .18);
    this.mesh(this.objects, this.block, floor[0], (world.W - 1) / 2, -.51, (world.H - 1) / 2,
      world.W - .37, .075, world.H - .37);
    const rails = [];
    for (const axis of ["x", "y"]) {
      const across = axis === "x";
      for (const edge of [-.6, (across ? world.W : world.H) - .4]) {
        const rail = this.mesh(this.objects, this.block, across ? new T.Color(this.biome.sun).getHex() : 0xe8f3dd,
          across ? edge : (world.W - 1) / 2, .04, across ? (world.H - 1) / 2 : edge,
          across ? .07 : world.W, .075, across ? world.H : .07, true);
        const knots = [];
        for (let n = 0; n < (across ? world.H : world.W); n++) {
          const knot = this.mesh(this.objects, blade, 0xdac4ff, across ? edge : n, .13,
            across ? n : edge, .09, .10, .09, true);
          knots.push(knot);
        }
        const echoes = knots.map((_, lane) => {
          const tile = new T.Mesh(this.block, new T.MeshBasicMaterial({
            transparent: true, opacity: .35, depthWrite: false
          }));
          const fringe = edge < 0 ? -.83 : edge + .23;
          tile.position.set(across ? fringe : lane, .12, across ? lane : fringe);
          tile.scale.set(across ? .27 : .78, .045, across ? .78 : .27);
          tile.visible = false;
          this.objects.add(tile);
          return tile;
        });
        rails.push({ axis, rail, knots, echoes, first: edge < 0 });
      }
    }
    this.makeBeacon(world.goal.x, world.goal.y);
    this.actor = this.makeExplorer();
    const footprint = new T.CircleGeometry(1, 24);
    const gradient = Array.from({ length: footprint.attributes.position.count }, (_, i) => [1, 1, 1, !i ? 1 : 0]);
    footprint.setAttribute("color", new T.Float32BufferAttribute(gradient.flat(), 4));
    this.shadow = new T.Mesh(footprint,
      new T.MeshBasicMaterial({ color: 0x30263d, vertexColors: true, transparent: true, opacity: .53, depthWrite: false }));
    this.shadow.rotation.x = -Math.PI / 2;
    this.objects.add(this.shadow);
    this.selection = this.mesh(this.objects, new T.TorusGeometry(.36, .028, 7, 32), 0xffffaa, 0, .09, 0, 1, 1, 1, true);
    this.selection.rotation.x = -Math.PI / 2;
    const items = world.items.map(item => ({ item, mesh: this.mesh(this.objects, blade,
      item.kind === "key" ? 0xffcf7f : 0xa6dafa, item.x, .35, item.y, .14, .23, .14, true) }));
    const doors = world.doors.map(door => ({ door, mesh: this.mesh(this.objects, this.block,
      door.rule.orientation === -1 ? 0xba8dd2 : 0xd7ab73, door.x, .26, door.y, .72, .56, .21) }));
    const switches = [...world.switches, ...(world.seamSwitches ?? [])].map(plate =>
      horizontalRing(plate.x, .061, plate.y, 0xbda3ef));
    const portals = [...new Set([...Object.keys(world.portals ?? {}), ...Object.keys(world.portalMarkers ?? {})])].map((key, i) => {
      const [x, z] = key.split(",").map(Number);
      const portal = this.mesh(this.objects, ring, [0x9befff, 0xc3adff, 0xefb0e1][i % 3], x, .36, z, .82, .89, .82, true);
      return portal;
    });
    for (const [key, direction] of Object.entries(world.gravityTriggers ?? {})) {
      const [x, z] = key.split(",").map(Number), [dx, dz] = DIRS[direction];
      const arrow = this.mesh(this.objects, new T.ConeGeometry(.14,.34,3), 0x86d4bc, x + dx * .1, .07, z + dz * .1);
      arrow.quaternion.setFromUnitVectors(new T.Vector3(0,1,0), new T.Vector3(dx,0,dz));
    }
    const crates = (world.blocks ?? []).map(() => {
      const block = this.mesh(this.objects, this.stone, 0xb48965, 0, .045, 0,.65,2.35,.65);
      this.mesh(block, this.block, 0xf2cf9c, 0,.215,0,.62,.025,.12).rotation.y = Math.PI / 4;
      return block;
    });
    const enemies = (world.enemies ?? []).map(() => this.mesh(this.objects, blade, 0xff7c91, 0,.38,0,.27,.37,.27));
    const ghost = this.mesh(this.objects, blade, 0xb49be8, 0,.38,0,.19,.24,.19, true);
    const missed = horizontalRing(0,.095,0,0xff9b91);
    const scans = Array.from({ length: 4 }, () => horizontalRing(0,.088,0,0xc6b0ff));
    const energy = horizontalRing(0,.12,0,0x8cf6f8);
    energy.material = energy.material.clone();
    const seamRipples = [0, 1].map(() => {
      const ripple = horizontalRing(0,.085,0,0x8cf6f8);
      ripple.material = ripple.material.clone();
      ripple.material.transparent = true;
      ripple.material.depthWrite = false;
      return ripple;
    });
    const preview = horizontalRing(0, .11, 0, new T.Color(this.biome.sun).getHex());
    preview.visible = false;
    const scraps = new T.InstancedMesh(this.block,
      new T.MeshBasicMaterial({ color: this.biome.sun, transparent: true, depthWrite: false }), 16);
    scraps.visible = false;
    scraps.frustumCulled = false;
    this.objects.add(scraps);
    const start = horizontalRing(world.start.x,.035,world.start.y,0x80a7ba);
    start.scale.setScalar(.62);
    return { world, actor: this.actor, shadow: this.shadow, beacon: this.beacon, lockedBeacon: this.lockedBeacon,
      beaconLight: this.beaconLight, selection: this.selection, items, doors, switches, scans, missed, energy,
      portals, crates, enemies, ghost, rails, seamRipples, preview, scraps, scrapTransform: new T.Object3D() };
  }

  makeIsland() {
    this.sizeX = 7;
    this.sizeZ = 5;
    const rock = new T.DodecahedronGeometry(1, 0);
    const terrace = new T.CylinderGeometry(1, .88, .24, 12);
    this.mesh(this.objects, rock, 0x38486e, 3, -1.55, 2, 3.52, 1.22, 2.37);
    for (const [y, width, depth, color] of [
      [-.84,3.41,2.30,0x596489], [-.62,3.58,2.42,0x897d8a],
      [-.46,3.69,2.50,0xb7a18c], [-.34,3.77,2.55,0x75667a],
    ]) this.mesh(this.objects, terrace, color, 3, y, 2, width, 1, depth);
    this.scene.fog = new T.FogExp2(0x17223f, .028);
    this.menuTargets = [];
    this.menuClouds = [];
    this.focusedCrystal = null;
    const moon = this.mesh(this.objects, this.orb, 0xb1beda, .8, 1.48, -1.55, .84, .84, .84);
    const orbit = this.mesh(this.objects, new T.TorusGeometry(1.16,.018,7,52),
      0xc9c3ae, moon.position.x,moon.position.y,moon.position.z,1,1,1,true);
    orbit.rotation.set(-.94,.31,.14);
    const inlay = new T.RingGeometry(.27, .283, 24);
    for (let z = 0; z < 5; z++) for (let x = 0; x < 7; x++) {
      if ((x === 0 || x === 6) && (z === 0 || z === 4)) continue;
      const color = z === 2 ? 0x9eafb4 : [0xd4c6af, 0xbfb4a8, 0xc9bcb0][(x * 2 + z) % 3];
      this.mesh(this.objects, this.stone, color, x, -.22, z, 1.045, 1, 1.045);
      if (z === 2) this.mesh(this.objects, inlay, 0xc4ac82, x, .012, z).rotation.x = -Math.PI / 2;
    }
    const gate = new T.TorusGeometry(.95, .12, 10, 32, Math.PI);
    this.mesh(this.objects, gate, 0xd7bf9c, 3, .76, .95);
    this.mesh(this.objects, new T.TorusGeometry(.95, .033, 6, 28, Math.PI), 0xffd991, 3, .76, 1.064, 1, 1, 1, true);
    const column = new T.CylinderGeometry(.12, .16, .65, 12);
    for (const [x, z] of [[2.05,.95], [3.95,.95], [.53,.58], [5.47,.58]]) {
      this.mesh(this.objects, column, 0xd8c4a6, x, .38, z);
      for (const y of [.06,.69]) this.mesh(this.objects, this.block, 0x9a847b, x,y,z,.36,.1,.36);
      this.mesh(this.objects, this.block, 0xd6af72, x,.16,z,.27,.04,.27);
    }
    const arcade = new T.TorusGeometry(.53, .053, 8, 24, Math.PI);
    for (const x of [1.05,4.95]) {
      this.mesh(this.objects, arcade, 0xb7a18c, x,.69,.58);
      const post = x < 3 ? 1.58 : 4.42;
      this.mesh(this.objects, column, 0xc7b298, post,.37,.58,.74,1,.74);
    }
    const leaf = new T.SphereGeometry(1, 8, 6);
    for (const [x,z] of [[.60,3.19],[5.71,3.38],[.16,1.22],[5.88,.81],[2.08,.22],[3.88,.27]]) {
      this.mesh(this.objects, rock, 0x867880, x,.075,z,.27,.095,.17);
      for (let i = 0; i < 5; i++) {
        const angle = i * 2.4;
        const frond = this.mesh(this.objects, leaf, i % 2 ? 0x759b91 : 0x577e78,
          x + .075 * Math.cos(angle), .14 + i * .02, z + .075 * Math.sin(angle), .036,.135,.024);
        frond.rotation.set(.45 * Math.sin(angle), angle, .52 * Math.cos(angle));
      }
    }
    this.portalAura = this.mesh(this.objects, new T.TorusGeometry(.72, .022, 7, 48),
      0x9fc8ff, 3, .92, .905, 1, 1.2, 1, true);
    const haze = new T.MeshBasicMaterial({ color: 0xb5b7e5, transparent: true, opacity: .085, depthWrite: false });
    for (const [x,y,z,rx] of [[-2,-1.4,1,1.8],[7.8,-.92,-1,2.1],[2.3,-1.33,-2.8,2.8]]) {
      const cloud = new T.Mesh(this.orb, haze);
      cloud.position.set(x,y,z); cloud.scale.set(rx,.14,.58);
      this.objects.add(cloud);
      this.menuClouds.push({ cloud, x, z });
    }
    for (const [x,y,z,s] of [[-2,-1,1.8,.85],[8,-.7,-.4,.76],[.7,-.8,-1.6,.55],[6.7,-1.5,4.5,.46]]) {
      this.mesh(this.objects, rock, 0x4b548b, x,y,z,s,s*.4,s*.63);
    }
    const dust = new T.BufferGeometry();
    dust.setAttribute("position", new T.Float32BufferAttribute(Array.from({length: 28}, (_,i) => [
      ((i * 83) % 113) / 10 - 2, (i * 17 % 29) / 13 - .4, ((i * 61) % 83) / 10 - 1.7,
    ]).flat(), 3));
    this.islandDust = new T.Points(dust, new T.PointsMaterial({ color: 0xecd4ff, size: .038, transparent: true, opacity: .69 }));
    this.objects.add(this.islandDust);
    for (const x of [-.53, 6.53]) this.mesh(this.objects, this.block, 0x70f6ef, x, .015, 2, .07, .11, 1.5, true);
    const crystal = new T.OctahedronGeometry(1);
    for (const [x, z, h] of [[.7, .7, .6], [5.8, 1.4, .88], [4.9, 3.05, .52], [1.4, 3.10, .37]]) {
      const prism = this.mesh(this.objects, crystal, 0x75bbcf, x, h / 2, z, .22, h, .19);
      prism.material = prism.material.clone();
      prism.material.emissive.setHex(0x85d5ef);
      prism.material.emissiveIntensity = .075;
      prism.material.roughness = .34;
      prism.material.metalness = .12;
      prism.userData.action = "prism";
      prism.rotation.z = -.18;
      this.menuTargets.push(prism);
    }
    for (const [x, y, z, size] of [[-.9, -.7, 2, .45], [7.2, -.95, 1.4, .63], [2.8, -1.6, 5.1, .45], [-.4, -.28, 4.2, .28]]) {
      this.mesh(this.objects, rock, 0x687395, x, y, z, size, size * .6, size * .78);
    }
    this.makeBeacon(3, 1.28);
    this.lockedBeacon.visible = false;
    this.beacon.userData.action = "star";
    this.menuTargets.push(this.beacon);
    this.actor = this.makeExplorer();
    this.mochi = makeCelestialSpirit();
    this.mochiMotion = { x: MOCHI_PATH.rest, speed: 0, yaw: 0, face: 0 };
    this.objects.add(this.mochi.root);
    this.mochi.root.traverse(node => {
      if (node.isMesh && node !== this.mochi.shadow) {
        node.userData.action = "spirit";
        this.menuTargets.push(node);
      }
    });
  }

  makeMochiLab() {
    this.sizeX = this.sizeZ = 2;
    this.mochi = makeCelestialSpirit();
    this.mochi.root.position.set(.5, .023, .5);
    this.objects.add(this.mochi.root);
    this.mesh(this.objects, new T.CylinderGeometry(1.17, 1.08, .13, 48),
      0x8494a8, .5, -.065, .5);
    this.mochiBones = new T.SkeletonHelper(this.mochi.root);
    this.mochiBones.visible = false;
    this.scene.add(this.mochiBones);
    this.azimuth = 1.02;
  }

  updateMochi(now, calm, preferences, labOptions) {
    const delta = this.mochiLast === null ? 0 : (now - this.mochiLast) / 1000;
    const dt = Math.min(.05, delta);
    this.mochiLast = now;
    if (this.mode === "mochi") {
      this.mochi.play(labOptions.clip, labOptions.speed);
      this.mochiBones.visible = labOptions.bones;
      this.skyLight.intensity = labOptions.light;
      this.mochi.root.traverse(object => {
        if (object.isMesh && object !== this.mochi.shadow && object.material.wireframe !== labOptions.wireframe) {
          object.material.wireframe = labOptions.wireframe;
          object.material.needsUpdate = true;
        }
      });
      this.mochi.frame(dt, now / 1000, calm, labOptions.paused);
      return;
    }
    this.mochi.root.visible = preferences.mode !== "hidden";
    if (!this.mochi.root.visible) return;
    let target = null, look = null;
    const focusAge = now - (this.mochiActivityAt ?? this.sceneStart);
    if (preferences.follow && preferences.mode === "follow" && this.mochiPointer && focusAge < 8500 && !this.drag && !calm) {
      const rect = this.canvas.getBoundingClientRect();
      this.cursor.set((this.mochiPointer.x - rect.left) / rect.width * 2 - 1,
        1 - (this.mochiPointer.y - rect.top) / rect.height * 2);
      this.ray.setFromCamera(this.cursor, this.camera);
      const hit = this.ray.ray.intersectPlane(this.companionGround, this.companionHit);
      if (hit && hit.x >= -.5 && hit.x <= 6.5 && Math.abs(hit.z - MOCHI_PATH.z) < 1.8) {
        const gap = hit.x - this.mochiMotion.x;
        target = this.mochiMotion.x + Math.sign(gap) * Math.max(0, Math.abs(gap) - .68);
        look = hit;
      }
    }
    const pointerActive = target !== null;
    const cycle = (now - this.sceneStart) % 27000;
    if (pointerActive && this.mochi.state === "Sleep") this.mochiWakeUntil = now + 620;
    if (!pointerActive && !calm && focusAge < 11000 && cycle > 3600 && cycle < 8100) target = 4.12;
    this.mochiBehavior = pointerActive ? "follow" : target !== null ? "explore" :
      Math.abs(this.mochiMotion.x - MOCHI_PATH.rest) > .22 ? "return" : "rest";
    this.mochiMotion = steerMochi(this.mochiMotion, target, dt, calm);
    const { x, speed, yaw } = this.mochiMotion;
    const scale = { small: .61, medium: .74, large: .86 }[preferences.size] ?? .74;
    this.mochi.root.position.set(x, .02, MOCHI_PATH.z);
    this.mochi.root.rotation.y = yaw;
    const angle = look ? Math.atan2(MOCHI_PATH.z - look.z, look.x - x) - yaw : 0;
    this.mochi.look(Math.atan2(Math.sin(angle), Math.cos(angle)));
    this.mochi.root.scale.setScalar(scale);
    const gait = mochiGait(speed);
    const idle = pointerActive && focusAge > 1000 && focusAge < 3300 ? "Sniff"
      : this.mochiBehavior === "explore" ? "Curious"
      : focusAge > 18000 ? "Sleep" : focusAge > 12000 ? "Sit" : focusAge > 9000 ? "Groom" : "Idle";
    this.mochi.play(calm ? "Idle" : now < this.mochiCelebrateUntil ? "Celebrate" :
      now < this.mochiWakeUntil ? "Wake" : gait === "Idle" ? idle : gait,
      gait === "Idle" ? 1 : clamp(Math.abs(speed) / .82, .55, 1.65), Math.abs(speed) / scale);
    this.mochi.frame(dt, now / 1000, calm || preferences.motion === "gentle" && gait === "Idle", false);
  }

  orbit(amount) {
    this.azimuth += amount;
    if (this.mode === "room") this.azimuth = clamp(this.azimuth,-.42,.58);
    this.top = false;
  }
  overhead() { this.top = true; this.boardZoom = this.targetZoom = 1; }
  zoomBoard(factor) {
    if (this.mode === "board" && !this.cameraLocked) this.targetZoom = clamp(this.targetZoom * factor, .72, 1);
  }
  reset() { this.azimuth = this.mode === "board" ? boardAzimuth : .32; this.top = false; this.boardZoom = this.targetZoom = 1; }

  pick(clientX, clientY) {
    if (this.mode !== "board" && this.mode !== "advanced") return null;
    const rect = this.canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    this.cursor.set((clientX - rect.left) / rect.width * 2 - 1, 1 - (clientY - rect.top) / rect.height * 2);
    this.ray.setFromCamera(this.cursor, this.camera);
    return this.ray.intersectObjects(this.tiles, false)[0]?.object.userData.cell ?? null;
  }

  projectMenuPath(x) {
    const rect = this.canvas.getBoundingClientRect();
    const point = this.framePoint.set(x, 0, MOCHI_PATH.z).project(this.camera);
    return { x: rect.left + (point.x + 1) * rect.width / 2, y: rect.top + (1 - point.y) * rect.height / 2 };
  }

  pickScenery(clientX, clientY, hover = false) {
    if (hover ? Boolean(this.drag) : this.didOrbit) return null;
    const targets = this.mode === "atlas" ? this.atlas.targets : this.mode === "room" ? this.room.targets :
      this.mode === "menu" ? this.menuTargets : null;
    if (!targets) return null;
    const r = this.canvas.getBoundingClientRect();
    this.cursor.set((clientX - r.left) / r.width * 2 - 1, 1 - (clientY - r.top) / r.height * 2);
    this.ray.setFromCamera(this.cursor, this.camera);
    const matches = this.ray.intersectObjects(targets, false);
    const hit = matches.find(({ object }) => object.visible &&
      (object.userData.action !== "spirit" || this.mochi.root.visible));
    return hit ? { ...hit.object.userData, object: hit.object } : null;
  }

  interactIsland(hit, now) {
    if (this.mode !== "menu" || !hit) return false;
    if (hit.action === "prism" || hit.action === "star") {
      this.focusedCrystal = hit.object;
      this.crystalUntil = now + 1850;
    } else if (hit.action === "spirit") this.mochiCelebrateUntil = now + 1150;
    else return false;
    return true;
  }

  updateAtlas(state, time) {
    let selection;
    for (const [i, node] of this.atlas.islands.entries()) {
      const progress = state.progress[i];
      node.star.visible = progress?.unlocked ?? false;
      node.star.position.y = .49 + Math.sin(time / 950 + i) * .079;
      node.star.rotation.y = time / 1700 + i * .15;
      node.star.scale.setScalar(progress?.mastered ? .33 : progress?.restored ? .25 : .15);
      node.star.material.color.setHex(progress?.mastered ? 0xffe2a3 : progress?.restored ? 0xc8f8df : 0xc8d9f4);
      node.land.material.emissiveIntensity = progress?.restored ? .27 : .05;
      node.land.material.emissive.setHex(progress?.unlocked ? 0x333448 : 0x151827);
      if (node.id === +state.selected) selection = node;
    }
    this.atlas.ring.visible = Boolean(selection);
    if (selection) this.atlas.ring.position.set(selection.group.position.x,.024,selection.group.position.z);
  }

  updateRoom(state, now, calm, preferences) {
    const { options, accessory, restored, pose, fraction } = state;
    const room = this.room, delta = this.mochiLast === null ? 0 : Math.min(.05, (now - this.mochiLast) / 1000);
    this.mochiLast = now;
    room.wall.material.color.setHex({ lavender: 0x655c85, teal: 0x3e6874, coral: 0x8e606d }[options.walls] ?? 0x655c85);
    room.rug.material.color.setHex({ dusk: 0x746194, moss: 0x577f73, rose: 0x9c648b }[options.rug] ?? 0x746194);
    const glow = { gold: 0xffca8f, moon: 0xc1dbff, ember: 0xffa687 }[options.lantern] ?? 0xffca8f;
    room.light.color.setHex(glow); room.lantern.material.color.setHex(glow);
    room.glass.material.color.setHex({ night: 0x313f67, nebula: 0x5b477d, dawn: 0x506a99 }[options.window] ?? 0x313f67);
    for (const [key, mesh] of room.ornaments) mesh.visible = key === (options.decoration ?? "chart");
    for (const [key, group] of room.wardrobe) group.visible = key === accessory;
    room.rewards.forEach((star, i) => { star.visible = restored.includes(i + 1); star.rotation.y = calm ? 0 : now / 1600 + i * .3; });
    const mouse = this.mochi, sleeping = pose === "SLEEP";
    room.targetX = sleeping ? 1.25 : Number.isFinite(fraction) ? clamp(fraction * 6,.8,5.75) : room.targetX;
    room.targetZ = sleeping ? 2.67 : 2.58;
    const pos = mouse.root.position;
    const previousX = pos.x, previousZ = pos.z;
    const deltaX = room.targetX - pos.x;
    pos.x = calm ? room.targetX : T.MathUtils.damp(pos.x, room.targetX, 2.6, delta);
    pos.z = calm ? room.targetZ : T.MathUtils.damp(pos.z, room.targetZ, 2.6, delta);
    pos.y = T.MathUtils.damp(pos.y, sleeping && Math.abs(deltaX) < .2 ? .24 : .017, 5, delta);
    mouse.root.visible = preferences?.mode !== "hidden";
    if (Math.abs(deltaX) > .1) mouse.root.rotation.y = T.MathUtils.damp(mouse.root.rotation.y, deltaX > 0 ? 0 : Math.PI, 7, delta);
    const resting = { SLEEP: "Sleep", SIT: "Sit", PEEK: "Look up", CELEBRATE: "Celebrate", PETTED: "Curious", WAVE: "Excited bounce" };
    const speed = delta > 0 ? Math.hypot(pos.x - previousX, pos.z - previousZ) / delta : 0;
    const gait = mochiGait(speed);
    mouse.play(calm ? "Idle" : gait === "Idle" ? resting[pose] ?? "Idle" : gait,
      gait === "Idle" ? 1 : clamp(speed / .82, .55, 1.5), speed / .63);
    mouse.frame(delta, now / 1000, calm, false);
  }

  drawBoard(board, state, now, duration, calm) {
    const { world, actor, shadow, beacon, beaconLight, lockedBeacon } = board;
    const time = calm ? 0 : now;
    const pose = state.motion ? expeditionPose(state, state.motion, now, calm) : explorerPose(state, now, duration, calm);
    const facing = { right: Math.PI / 2, left: -Math.PI / 2, up: Math.PI, down: 0 }[state.viewFacing ?? state.facing] ?? 0;
    const twisting = state.anim?.flipped || state.motion?.flipped && now - state.motion.start < state.motion.duration;
    const idle = !state.anim && !(state.motion && now - state.motion.start < state.motion.duration);
    const bounce = idle && state.won && !calm ? .11 * Math.abs(Math.sin(now / 171)) : 0;
    actor.position.set(pose.x, .04 + pose.lift + bounce, pose.z);
    const impact = !calm && now >= state.landedAt && now - state.landedAt < 155
      ? .105 * Math.sin(Math.PI * (now - state.landedAt) / 155) : 0;
    actor.scale.set(pose.scale * (1 + impact * .48),
      pose.scale * (idle && !calm ? 1 + .041 * Math.sin(now / 480) - impact : 1), pose.scale * (1 + impact * .48));
    for (const eye of actor.userData.eyes) eye.scale.y = idle && !calm && now % 4400 > 4250 ? .006 : .031;
    actor.rotation.y = facing + (twisting && !calm ? (1 - pose.scale) * Math.PI : 0);
    actor.rotation.z = state.orientation < 0 ? -.14 : .06;
    shadow.position.set(pose.x, .025, pose.z);
    shadow.scale.set(.36 * pose.scale, .31 * pose.scale, 1);
    beacon.visible = goalSatisfied(world, state);
    beacon.position.y = .79 + Math.sin(time / 540) * .1;
    beacon.rotation.y = time / 1400;
    lockedBeacon.visible = !beacon.visible;
    beaconLight.visible = beacon.visible;
    beaconLight.intensity = state.won ? 4.6 : 2.5;
    const topology = state.revealed ? topologyFor(world, state) : null;
    for (const { axis, rail, knots, echoes, first } of board.rails) {
      rail.visible = Boolean(topology?.[axis]);
      rail.scale.y = !calm && state.pulseUntil > now ? .12 + .024 * Math.sin(now / 110) : .075;
      for (const knot of knots) knot.visible = topology?.[axis] === 2;
      const key = `${topology?.x}:${topology?.y}:${state.phase ?? 0}`;
      for (const [lane, tile] of echoes.entries()) {
        tile.visible = rail.visible;
        if (!tile.visible || tile.userData.mapping === key) continue;
        const across = axis === "x";
        const edge = first ? 0 : (across ? world.W : world.H) - 1;
        const delta = first ? -1 : 1;
        const target = step(world, across ? edge : lane, across ? lane : edge,
          across ? delta : 0, across ? 0 : delta, state);
        tile.material.color.set(target?.x === world.goal.x && target?.y === world.goal.y
          ? 0xe85d3f : !target ? 0x18212a : 0x1746a2);
        tile.userData.mapping = key;
      }
    }
    const cell = state.predictionDraft || state.prediction;
    board.selection.visible = Boolean(cell);
    if (cell) board.selection.position.set(cell.x, .085, cell.y);
    board.missed.visible = state.missedLanding?.until > now;
    if (board.missed.visible) board.missed.position.set(state.missedLanding.x,.087,state.missedLanding.y);
    board.items.forEach(({ item, mesh }) => {
      mesh.visible = !state.collected.includes(item.id);
      mesh.rotation.y = time / 700;
    });
    board.doors.forEach(({ door, mesh }) => { mesh.visible = !ruleSatisfied(door.rule, state) ||
      Boolean(door.rule.facing && state.facing !== door.rule.facing); });
    if (board.lastPhase !== undefined && board.lastPhase !== (state.phase ?? 0)) board.switchedAt = now;
    board.lastPhase = state.phase ?? 0;
    const switchAge = now - board.switchedAt;
    const switchPulse = !calm && !state.predicting && switchAge >= 0 && switchAge < 290
      ? .33 * Math.sin(Math.PI * switchAge / 290) : 0;
    board.switches.forEach(mesh => { mesh.scale.setScalar(1 + board.lastPhase * .12 + switchPulse); });
    board.portals.forEach((portal, i) => { portal.rotation.y = time / 1300 + i * .21; });
    const moveMarkers = (meshes, positions, smooth) => {
      for (let i = 0; i < meshes.length; i++) {
        const mesh = meshes[i], pos = positions?.[i];
        mesh.visible = Boolean(pos);
        if (!pos) continue;
        if (mesh.userData.target !== pos && (mesh.userData.x !== pos.x || mesh.userData.z !== pos.y)) {
          Object.assign(mesh.userData, { target: pos, x: pos.x, z: pos.y, fx: mesh.position.x,
            fz: mesh.position.z, at: mesh.userData.at === undefined ? now - 220 : now });
        }
        const t = calm || !smooth ? 1 : clamp((now - mesh.userData.at) / 210, 0, 1);
        const glide = t * t * (3 - 2 * t);
        mesh.position.x = lerp(mesh.userData.fx, pos.x, glide);
        mesh.position.z = lerp(mesh.userData.fz, pos.y, glide);
      }
    };
    moveMarkers(board.crates, state.blocks, true);
    moveMarkers(board.enemies, state.enemies, true);
    moveMarkers(board.scans, state.scanTargets, false);
    const ghost = state.ghostPos ?? state.fold?.echo;
    board.ghost.visible = Boolean(ghost);
    if (ghost) board.ghost.position.set(ghost.x,.38,ghost.y);
    const seamEnergy = pose.scale < .97 && Boolean(state.anim?.wrapped || state.motion?.wrapped || state.motion?.chain?.length);
    const motion = state.motion;
    const from = motion?.from ?? (state.anim?.wrapped ? { x: state.anim.fx, y: state.anim.fy } : null);
    const to = motion?.to ?? (state.anim?.wrapped ? { x: state.anim.tx, y: state.anim.ty } : null);
    const phase = (now - (motion?.start ?? state.anim?.t)) / (motion?.duration ?? duration);
    board.preview.visible = false;
    if (state.revealed && !state.predicting && !motion && !state.anim && !state.won) {
      for (const [dx, dy] of Object.values(DIRS)) {
        const landing = step(world, state.pos.x, state.pos.y, dx, dy, state);
        if (!landing?.wrapped) continue;
        board.preview.position.set(landing.x, .11, landing.y);
        board.preview.visible = true;
        break;
      }
    }
    board.scraps.visible = !calm && !state.predicting && Boolean(from && to)
      && Boolean(state.anim?.wrapped || motion?.wrapped) && phase >= 0 && phase < 1;
    if (board.scraps.visible) {
      const fragment = board.scrapTransform;
      for (let i = 0; i < board.scraps.count; i++) {
        const landing = i >= 8;
        const point = landing ? to : from;
        const age = Math.min(1, Math.max(0, landing ? (phase - .35) / .65 : phase / .65));
        const angle = i * Math.PI / 4;
        const radius = landing ? (1 - age) * .55 : age * .55;
        fragment.position.set(point.x + Math.cos(angle) * radius, .14 + Math.sin(age * Math.PI) * .55,
          point.y + Math.sin(angle) * radius);
        fragment.rotation.set(angle + age, age * 4, angle);
        const size = Math.sin(age * Math.PI) * .095;
        fragment.scale.set(size, size * .24, size);
        fragment.updateMatrix();
        board.scraps.setMatrixAt(i, fragment.matrix);
      }
      board.scraps.instanceMatrix.needsUpdate = true;
    }
    const color = state.anim?.reaction === "HAPPY" || state.predictionResult === "correct" ? 0xf6dca0 :
      state.anim?.reaction === "CONFUSED" || state.predictionResult === "missed" ? 0xffafa4 :
      motion?.flipped || state.anim?.flipped ? 0xd5aff9 : 0x8cf6f8;
    for (const [index, ripple] of board.seamRipples.entries()) {
      const point = index ? to : from;
      const age = index ? (phase - .3) / .7 : phase / .83;
      ripple.visible = !calm && !state.predicting && Boolean(point) &&
        Boolean(state.anim?.wrapped || motion?.wrapped || motion?.chain?.length) && age >= 0 && age < 1;
      if (!ripple.visible) continue;
      ripple.position.set(point.x, .085, point.y);
      ripple.scale.setScalar(.5 + age * 1.1);
      ripple.material.color.setHex(color);
      ripple.material.opacity = Math.sin(Math.PI * age) * .64;
    }
    const landingAge = now - state.landedAt;
    const landed = landingAge >= 0 && landingAge < 210;
    board.energy.visible = !calm && !state.predicting && (seamEnergy || landed);
    if (board.energy.visible) {
      board.energy.position.set(pose.x,.12,pose.z);
      board.energy.scale.setScalar(seamEnergy ? 1 + (1 - pose.scale) * .8 : .65 + landingAge / 330);
      board.energy.material.color.setHex(color);
    }
  }

  frame(now, state, duration, calm, quality, preferences, labOptions) {
    const width = this.canvas.parentNode?.clientWidth, height = this.canvas.parentNode?.clientHeight;
    if (!width || !height) return;
    const density = Math.min(globalThis.devicePixelRatio || 1, quality.density, Math.sqrt(this.pixelBudget / (width * height)));
    if (width !== this.width || height !== this.height || density !== this.density) {
      this.width = width; this.height = height; this.density = density;
      this.view.setPixelRatio(density);
      this.view.setSize(width, height, false);
    }
    const menu = this.mode === "menu", lab = this.mode === "mochi", room = this.mode === "room", atlas = this.mode === "atlas";
    this.cameraLocked = Boolean(state?.predicting);
    if (this.cameraLocked) this.targetZoom = this.boardZoom;
    else if (calm) this.boardZoom = this.targetZoom;
    else this.boardZoom = lerp(this.boardZoom, this.targetZoom, .25);
    this.sceneStart ??= now;
    this.cameraParallax = menu && !calm ? lerp(this.cameraParallax, this.menuParallax, .075) : 0;
    const angle = this.top ? 0 : this.azimuth + this.cameraParallax;
    const elevation = this.top ? Math.PI / 2 : lab ? labOptions.elevation : room ? .72 : menu ? .78 : 1.22;
    const perch = this.mode === "board" && width >= 650 && !this.top && Math.abs(angle - boardAzimuth) < .0001 &&
      !state.predicting && preferences?.mode !== "hidden" && Boolean(preferences);
    const widthInWorld = this.sizeX + (perch ? 1.45 : 0);
    const middle = (widthInWorld - 1) / 2, cz = (this.sizeZ - 1) / 2;
    if (atlas) {
      const selection = this.atlas.islands.find(node => node.id === +state.selected);
      const destination = selection && !calm ? middle + clamp((selection.group.position.x - middle) * .19,-.72,.72) : middle;
      this.atlasCenter = calm ? destination : lerp(this.atlasCenter, destination, .085);
    }
    const cx = menu ? this.menuCenter.x : atlas ? this.atlasCenter : middle;
    const targetZ = menu ? this.menuCenter.z : cz;
    const targetY = menu ? this.menuCenter.y : room ? .71 : .04;
    const padding = menu ? 2.3 : room ? 1.65 : this.mode === "board" ? .73 : 1;
    const projectedWidth = Math.abs(Math.cos(angle)) * widthInWorld + Math.abs(Math.sin(angle)) * this.sizeZ;
    const projectedDepth = Math.abs(Math.sin(angle)) * this.sizeX + Math.abs(Math.cos(angle)) * this.sizeZ;
    const aspect = width / height;
    const zoom = room ? this.roomZoom ?? 1 : this.mode === "board" ? this.boardZoom : 1;
    let span = lab ? 2.65 / labOptions.zoom : Math.max((projectedWidth + padding) / aspect, projectedDepth * Math.sin(elevation) + padding) / zoom;
    this.camera.up.set(0, this.top ? 0 : 1, this.top ? -1 : 0);
    this.camera.position.set(cx + 20 * Math.cos(elevation) * Math.sin(angle), targetY + 20 * Math.sin(elevation), targetZ + 20 * Math.cos(elevation) * Math.cos(angle));
    this.camera.lookAt(cx, targetY, targetZ);
    this.camera.updateMatrixWorld();
    if (menu) {
      const { min, max } = this.menuBounds;
      span = 0;
      for (const x of [min.x, max.x]) for (const y of [min.y, max.y]) for (const z of [min.z, max.z]) {
        const point = this.framePoint.set(x, y, z).applyMatrix4(this.camera.matrixWorldInverse);
        span = Math.max(span, 2 * Math.abs(point.x) / aspect, 2 * Math.abs(point.y));
      }
      span *= 1.06;
    }
    this.camera.left = -span * aspect / 2; this.camera.right = -this.camera.left;
    this.camera.bottom = -span / 2; this.camera.top = -this.camera.bottom;
    this.camera.updateProjectionMatrix();
    const time = calm ? 0 : now;
    if (lab) {
      this.updateMochi(now, calm, preferences, labOptions);
      this.view.render(this.scene, this.camera);
      return;
    }
    if (atlas || room) {
      if (atlas) this.updateAtlas(state, time);
      else this.updateRoom(state, now, calm, preferences);
      this.view.render(this.scene, this.camera);
      return;
    }
    if (menu) {
      this.beacon.position.y = .79 + Math.sin(time / 540) * .1;
      this.beacon.rotation.y = time / 1400;
      this.portalAura.rotation.z = time / 2400;
      this.portalAura.scale.x = 1 + Math.sin(time / 490) * .071;
      this.islandDust.position.y = Math.sin(time / 2300) * .17;
      this.islandDust.visible = quality.particles >= 45;
      for (const [i, { cloud, x, z }] of this.menuClouds.entries()) {
        cloud.position.x = x + .44 * Math.sin(time / 6300 + i);
        cloud.position.z = z + .12 * Math.sin(time / 5000 + i);
        cloud.visible = quality.particles >= 45;
      }
      const activeCrystal = now < this.crystalUntil ? this.focusedCrystal : null;
      for (const object of this.menuTargets) if (object.userData.action === "prism") {
        object.material.emissiveIntensity = object === activeCrystal ? .91 : object === this.menuHover ? .37 : .075;
      }
      this.beaconLight.intensity = activeCrystal === this.beacon ? 5.2 : 2.5;
      const pose = islandExplorerPose(calm ? 0 : now - this.sceneStart);
      this.actor.position.set(pose.x, .04 + pose.lift, pose.z);
      this.actor.scale.setScalar(Math.max(.001, pose.scale));
      this.actor.rotation.y = -.68;
      this.updateMochi(now, calm, preferences, labOptions);
    } else if (this.mode === "advanced") this.boardViews.forEach((board, i) => this.drawBoard(board, state[i], now, duration, calm));
    else {
      this.drawBoard(this.boardViews[0], state, now, duration, calm);
      this.mochiPerch.visible = Boolean(perch);
      if (perch) {
        const dt = this.mochiLast === null ? 0 : Math.min(.05, (now - this.mochiLast) / 1000);
        this.mochiLast = now;
        this.mochi.play(state.won && !calm ? "Celebrate" : state.anim ? "Curious" : "Idle");
        this.mochi.look(.2 * Math.sign(state.pos.y));
        this.mochi.frame(dt, now / 1000, calm, false);
      }
    }
    this.view.render(this.scene, this.camera);
  }

  releaseScene() {
    if (!this.scene) return;
    const resources = new Set([this.block, this.orb, this.stone, ...this.materials.values()]);
    this.scene.traverse(object => {
      if (object.geometry) resources.add(object.geometry);
      if (object.material) resources.add(object.material);
      if (object.isInstancedMesh) resources.add(object);
    });
    for (const resource of resources) resource.dispose();
    this.mochi?.mixer?.stopAllAction();
    if (this.mochi) {
      this.mochi.mixer?.uncacheRoot(this.mochi.root);
      this.mochi.tail.skeleton.dispose();
      this.mochi.body?.skeleton.dispose();
    }
    this.scene = this.mode = this.world = null;
    this.appearance?.cancel();
    this.appearance = null;
    this.objects = this.tiles = this.rails = this.materials = null;
    this.block = this.orb = this.stone = null;
    this.actor = this.beacon = this.lockedBeacon = this.beaconLight = this.selection = this.shadow = null;
    this.mochi = this.mochiBones = this.skyLight = null;
    this.mochiPerch = null;
    this.portalAura = this.islandDust = null;
    this.boardViews = null;
    this.landscape = null;
    this.menuTargets = this.menuClouds = this.menuHover = this.focusedCrystal = null;
    this.atlas = this.room = null;
    this.canvas.remove();
  }

  dispose() { this.releaseScene(); this.view.dispose(); }
}
