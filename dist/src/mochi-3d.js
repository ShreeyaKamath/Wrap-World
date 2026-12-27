import * as T from "./vendor/three-r180/three.module.min.js";

const TAU = Math.PI * 2;
export const MOCHI_PATH = Object.freeze({ left: .95, right: 5.05, rest: 1.4, z: 4 });
export const MOCHI_CLIPS = Object.freeze(["Idle", "Slow walk", "Walk", "Trot", "Run", "Turn left", "Turn right",
  "Turn around", "Sniff", "Sit", "Groom", "Look up", "Rear", "Sleep", "Wake", "Celebrate"]);
export const SPIRIT_STATES = Object.freeze([...MOCHI_CLIPS, "Blink", "Curious", "Float", "Accelerate",
  "Decelerate", "Playful spin", "Excited bounce", "Surprise", "Stretch", "Lie down", "Jump", "Paw", "Land"]);

export function springMotion(axis, target, dt, stiffness = 43, damping = 9) {
  const step = Math.min(dt, 1 / 30);
  axis.velocity += (stiffness * (target - axis.position) - damping * axis.velocity) * step;
  axis.position += axis.velocity * step;
  return axis.position;
}

export function steerMochi(state, target, dt, calm = false) {
  const destination = T.MathUtils.clamp(target ?? MOCHI_PATH.rest, MOCHI_PATH.left, MOCHI_PATH.right);
  const gap = destination - state.x;
  const desired = calm || Math.abs(gap) < .14 ? 0 : Math.sign(gap) * Math.min(2.25, (Math.abs(gap) - .10) * 2.9);
  const nextSpeed = T.MathUtils.damp(state.speed, desired, 8, dt);
  const speed = desired === 0 && Math.abs(nextSpeed) < .025 ? 0 : nextSpeed;
  const x = T.MathUtils.clamp(state.x + speed * dt, MOCHI_PATH.left, MOCHI_PATH.right);
  const face = Math.abs(desired) > .2 ? (desired > 0 ? 0 : Math.PI) : state.face;
  const yaw = Math.abs(face - state.yaw) < .01 ? face : T.MathUtils.damp(state.yaw, face, 9, dt);
  return { x, speed, yaw, face };
}

export function mochiGait(speed) {
  const pace = Math.abs(speed);
  return pace < .08 ? "Idle" : pace < .36 ? "Slow walk" : pace < .76 ? "Walk" : pace < 1.45 ? "Trot" : "Run";
}

function loft(rings, segments, colorAt) {
  const positions = [], colors = [], indices = [];
  rings.forEach(([x, y, ry, rz], row) => {
    for (let j = 0; j < segments; j++) {
      const a = j * TAU / segments;
      positions.push(x, y + Math.cos(a) * ry, Math.sin(a) * rz);
      if (colorAt) colors.push(...colorAt(row, a));
      if (row < rings.length - 1) {
        const here = row * segments + j, next = row * segments + (j + 1) % segments;
        indices.push(here, next, here + segments, next, next + segments, here + segments);
      }
    }
  });
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  if (colorAt) geometry.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function bodyGeometry() {
  const back = new T.Color(0xbba989), belly = new T.Color(0xffefd3);
  const color = new T.Color();
  const outline = [[-.55,.27,.002,.002],[-.5,.29,.13,.13],[-.41,.32,.22,.22],[-.26,.34,.255,.248],
    [-.10,.33,.245,.23],[.05,.32,.21,.198],[.19,.34,.178,.155],[.31,.375,.184,.157],
    [.43,.36,.146,.129],[.54,.332,.097,.092],[.64,.309,.049,.045],[.685,.297,.012,.013],
    [.69,.297,.001,.001]];
  const rings = outline.flatMap((ring, i) => {
    const next = outline[i + 1];
    if (!next) return [ring];
    const previous = outline[i - 1] ?? ring, after = outline[i + 2] ?? next;
    const middle = ring.map((p, axis) => {
      const n = next[axis];
      const value = (9 * (p + n) - previous[axis] - after[axis]) / 16;
      return T.MathUtils.clamp(value, Math.min(p, n), Math.max(p, n));
    });
    return [ring, middle];
  });
  return loft(rings, 28, (row, a) => {
    color.copy(belly).lerp(back, (.5 + .5 * Math.cos(a)) * .77);
    color.multiplyScalar(.98 + .02 * Math.sin(a * 7 + row * 1.8));
    return color.toArray();
  });
}

function createBody(material) {
  const geometry = bodyGeometry(), joints = [-.34, .04, .24, .43];
  const names = ["MochiPelvis", "MochiSpine", "MochiNeck", "MochiHead"];
  const bones = joints.map((x, i) => {
    const bone = new T.Bone();
    bone.name = names[i];
    bone.position.x = x - (joints[i - 1] ?? 0);
    return bone;
  });
  for (let i = 1; i < bones.length; i++) bones[i - 1].add(bones[i]);
  const indices = [], weights = [], vertices = geometry.getAttribute("position");
  for (let i = 0; i < vertices.count; i++) {
    const x = vertices.getX(i);
    const lower = x < joints[1] ? 0 : x < joints[2] ? 1 : 2;
    const blend = T.MathUtils.smoothstep(x, joints[lower], joints[lower + 1]);
    indices.push(lower, lower + 1, 0, 0);
    weights.push(1 - blend, blend, 0, 0);
  }
  geometry.setAttribute("skinIndex", new T.Uint16BufferAttribute(indices, 4));
  geometry.setAttribute("skinWeight", new T.Float32BufferAttribute(weights, 4));
  const body = new T.SkinnedMesh(geometry, material);
  body.add(bones[0]);
  body.bind(new T.Skeleton(bones));
  const face = new T.Group();
  face.position.x = -joints.at(-1);
  bones.at(-1).add(face);
  body.frustumCulled = false;
  return { body, face };
}

function createTail(material, plume = false) {
  const rings = Array.from({ length: 17 }, (_, i) => {
    const t = i / 16, radius = .046 * (1 - t) + .005;
    if (plume) {
      const volume = Math.sin(Math.PI * t ** 1.35) ** 1.1;
      return [-t * .89, .18 * t + .075 * Math.sin(t * Math.PI), .043 * (1 - t) + .152 * volume + .003,
        .039 * (1 - t) + .108 * volume + .003];
    }
    return [-t * .89, .017 * Math.sin(t * Math.PI), radius, radius];
  });
  // The loft normally faces +X. Reverse the tail rings to keep outward winding.
  const segments = plume ? 28 : 10;
  const dusk = new T.Color(0xb7a5cc), cream = new T.Color(0xffeddc);
  const shade = new T.Color();
  const geometry = loft(rings.toReversed(), segments, plume ? (row, angle) => {
    const tip = 1 - T.MathUtils.smoothstep(row, 2, 8);
    return shade.copy(cream).lerp(dusk, Math.min(1, tip * .76 + .22 * (.5 + .5 * Math.cos(angle)))).toArray();
  } : undefined);
  const indices = [], weights = [];
  for (let row = 0; row < rings.length; row++) {
    const part = (16 - row) / 4, lower = Math.floor(part), blend = part - lower;
    for (let j = 0; j < segments; j++) {
      indices.push(lower, Math.min(4, lower + 1), 0, 0);
      weights.push(1 - blend, blend, 0, 0);
    }
  }
  geometry.setAttribute("skinIndex", new T.Uint16BufferAttribute(indices, 4));
  geometry.setAttribute("skinWeight", new T.Float32BufferAttribute(weights, 4));
  const tail = new T.SkinnedMesh(geometry, material);
  const bones = Array.from({ length: 5 }, (_, i) => {
    const bone = new T.Bone();
    bone.name = `MochiTail${i}`;
    bone.position.x = i ? -.89 / 4 : 0;
    return bone;
  });
  for (let i = 1; i < bones.length; i++) bones[i - 1].add(bones[i]);
  tail.add(bones[0]);
  tail.bind(new T.Skeleton(bones));
  tail.position.set(-.49, .13, 0);
  // The skinned bounds change as the segmented tail bends.
  tail.frustumCulled = false;
  return { tail, bones };
}

function earGeometry() {
  const shape = new T.Shape().moveTo(-.087, 0).bezierCurveTo(-.18,.13,-.095,.26,.015,.245)
    .bezierCurveTo(.14,.23,.148,.098,.075,.009).quadraticCurveTo(0,-.04,-.087,0);
  return new T.ExtrudeGeometry(shape, { steps: 1, depth: .014, bevelEnabled: true, bevelThickness: .009, bevelSize: .009, bevelSegments: 2, curveSegments: 9 });
}

const gaitPatterns = {
  "Slow walk": { cycle: .95, angle: .25, lift: .32, phase: [0,.5,.27,.77] },
  Walk: { cycle: .68, angle: .39, lift: .53, phase: [0,.5,.25,.75] },
  Trot: { cycle: .43, angle: .61, lift: .69, phase: [0,.5,.5,0] },
  Run: { cycle: .32, angle: .78, lift: .93, phase: [0,.12,.48,.62] },
};
const rounded = n => Math.round(n * 1e5) / 1e5;

function makeClips() {
  return MOCHI_CLIPS.map(name => {
    const gait = gaitPatterns[name], duration = gait?.cycle ?? (name === "Idle" || name === "Sleep" ? 3.4 : 1.4);
    const times = Array.from({ length: 17 }, (_, i) => rounded(duration * i / 16));
    const track = (path, sample) => new T.NumberKeyframeTrack(path, times, times.map((_, i) => sample(i / 16)));
    const tracks = [];
    const cycle = p => Math.sin(TAU * p);
    for (let i = 0; i < 4; i++) {
      tracks.push(track(`MochiLeg${i}.rotation[z]`, p => {
        if (gait) return gait.angle * cycle(p + gait.phase[i]);
        if (name === "Groom" && i < 2) return .72 + .31 * cycle(p * 3 + i * .5);
        if (name === "Rear" && i < 2) return .68;
        if (name.startsWith("Turn")) return .2 * cycle(p * 2 + i * .25);
        return name === "Sleep" ? .2 : 0;
      }));
      tracks.push(track(`MochiAnkle${i}.rotation[z]`, p => gait ? -gait.lift * Math.max(0, cycle(p + gait.phase[i] - .21)) : 0));
    }
    tracks.push(track("MochiTorso.position[y]", p => gait ? .018 + .029 * Math.abs(cycle(p * 2)) :
      name === "Celebrate" ? .23 * Math.sin(Math.PI * p) ** 2 :
      name === "Sleep" ? -.055 : name === "Wake" ? -.055 * (1 - p) : .012 * cycle(p)));
    tracks.push(track("MochiTorso.rotation[z]", p => name === "Sniff" ? -.12 + cycle(p * 4) * .033 :
      name === "Rear" ? .55 : name === "Sit" || name === "Look up" ? .19 :
      name === "Groom" ? .14 + .045 * cycle(p * 3) :
      name === "Sleep" ? -.12 : name === "Wake" ? -.12 * (1 - p) : gait ? .036 * cycle(p) : 0));
    return new T.AnimationClip(name, duration, tracks);
  });
}

export function makeMochi() {
  const root = new T.Group(), torso = new T.Group();
  torso.name = "MochiTorso";
  root.add(torso);
  const fur = new T.MeshStandardMaterial({ vertexColors: true, roughness: .99 });
  const cream = new T.MeshStandardMaterial({ color: 0xe6d3b5, roughness: .96 });
  const pink = new T.MeshStandardMaterial({ color: 0xd69891, roughness: .88 });
  const dark = new T.MeshStandardMaterial({ color: 0x17121a, roughness: .51 });
  const light = new T.MeshBasicMaterial({ color: 0xffeee0 });
  const sphere = new T.SphereGeometry(1, 14, 10);
  function mesh(parent, geometry, material, x, y, z, sx = 1, sy = 1, sz = 1) {
    const part = new T.Mesh(geometry, material);
    part.position.set(x, y, z);
    part.scale.set(sx, sy, sz);
    parent.add(part);
    return part;
  }
  const { body, face } = createBody(fur);
  torso.add(body);
  const ears = [], ear = earGeometry();
  for (const side of [-1, 1]) {
    const mount = new T.Group();
    mount.position.set(.247, .497, side * .105);
    mount.rotation.set(side * .27, side * -.25, -.16);
    face.add(mount);
    ears.push(mount);
    mesh(mount, ear, cream, 0, 0, 0);
    mesh(mount, ear, pink, .009, .014, side * .023, .76, .79, .44);
    mesh(face, sphere, dark, .47, .408, side * .103, .034, .037, .022);
    mesh(face, sphere, light, .479, .425, side * .121, .010, .010, .008);
  }
  mesh(face, sphere, pink, .69, .299, 0, .032, .024, .038);
  const whiskers = new T.Group();
  const whiskerMat = new T.LineBasicMaterial({ color: 0xe5cebd, transparent: true, opacity: .71 });
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const points = [[.594,.292 + i * .007,side * .038],[.678,.279 + i * .016,side * .115],[.735,.269+i*.025,side*(.167+i*.016)]];
      whiskers.add(new T.Line(new T.BufferGeometry().setFromPoints(points.map(p => new T.Vector3(...p))), whiskerMat));
    }
  }
  face.add(whiskers);
  const { tail, bones } = createTail(pink);
  torso.add(tail);
  const legs = [];
  for (let i = 0; i < 4; i++) {
    const front = i < 2, side = i % 2 ? -1 : 1, length = front ? .17 : .19;
    const leg = new T.Group(), ankle = new T.Group();
    leg.name = `MochiLeg${i}`;
    leg.position.set(front ? .23 : -.34, length + .046, side * (front ? .122 : .173));
    mesh(leg, sphere, cream, front ? -.014 : -.02, -.069, 0, front ? .065 : .102, length * .64, .052);
    ankle.name = `MochiAnkle${i}`;
    ankle.position.y = -length + .025;
    mesh(ankle, sphere, pink, .039, -.032, 0, .08, .027, .04);
    leg.add(ankle);
    torso.add(leg);
    legs.push(leg);
  }
  const shadow = mesh(root, new T.CircleGeometry(1, 24), new T.MeshBasicMaterial({
    color: 0x26263a, transparent: true, opacity: .36, depthWrite: false,
  }), 0, .016, 0, .57, .25, 1);
  shadow.rotation.x = -Math.PI / 2;
  const clips = makeClips(), mixer = new T.AnimationMixer(root);
  const actions = new Map(clips.map(clip => [clip.name, mixer.clipAction(clip)]));
  let active, state, interval = 0, previous = null;
  function play(next, speed = 1) {
    const action = actions.get(next);
    if (!action) return;
    if (action !== active) {
      active?.fadeOut(.17);
      action.reset().fadeIn(.17).play();
      active = action;
      state = next;
    }
    action.setEffectiveTimeScale(speed);
  }
  play("Idle");
  function frame(dt, elapsed, calm, paused) {
    if (!paused) mixer.update(calm ? 0 : dt);
    else return;
    const t = calm ? 0 : elapsed;
    interval = previous === null ? 0 : .88 * interval + .12 * dt * 1000;
    previous = t;
    if (calm) mixer.setTime(0);
    for (let i = 0; i < bones.length; i++) {
      bones[i].rotation.y = Math.sin(t * 4 - i * .42) * .20 + .16;
      bones[i].rotation.z = -.085 + .055 * Math.sin(t * 3 - i * .5);
    }
    const head = body.skeleton.bones[3];
    head.rotation.y = .065 * Math.sin(t * 1.9);
    head.rotation.z = state === "Sniff" ? -.057 : .018 * Math.sin(t * 2.5);
    ears.forEach((ear, i) => { ear.rotation.z = -.16 + .055 * Math.sin(t * 2.05 + i); });
    whiskers.rotation.z = .023 * Math.sin(t * 13.4);
  }
  let triangles = 0;
  root.traverse(item => {
    if (item.isMesh) triangles += (item.geometry.index?.count ?? item.geometry.attributes.position.count) / 3;
  });
  return { root, shadow, tail, body, play, frame, get state() { return state; }, get interval() { return interval; },
    clips, triangles, bones: bones.length + body.skeleton.bones.length, joints: legs.length * 2 + ears.length + 1, mixer };
}

// Original fox-like spirit. The continuous loft, facial volumes and skinned
// tail are visible from every angle and require no texture or sprite.
export function makeCelestialSpirit() {
  const root = new T.Group(), core = new T.Group(), face = new T.Group();
  root.add(core);
  const ivory = new T.MeshStandardMaterial({ color: 0xffeddf, roughness: .98 });
  const fur = new T.MeshStandardMaterial({ vertexColors: true, roughness: .98 });
  const pink = new T.MeshStandardMaterial({ color: 0xc4869d, roughness: .93 });
  const cyan = new T.MeshStandardMaterial({ color: 0xe9d8ab, roughness: .85, emissive: 0xa7854b, emissiveIntensity: .24 });
  const black = new T.MeshStandardMaterial({ color: 0x1e182e, roughness: .48 });
  const shine = new T.MeshBasicMaterial({ color: 0xf7faff });
  const sphere = new T.SphereGeometry(1, 18, 12);
  function mesh(parent, shape, material, x, y, z, sx = 1, sy = 1, sz = 1) {
    const part = new T.Mesh(shape, material);
    part.position.set(x, y, z);
    part.scale.set(sx, sy, sz);
    parent.add(part);
    return part;
  }
  const outline = [[-.58,.35,.004,.008],[-.49,.35,.108,.126],[-.36,.36,.186,.199],
    [-.17,.36,.191,.204],[.02,.365,.171,.173],[.16,.40,.153,.145],
    [.29,.453,.186,.194],[.38,.462,.207,.219],[.46,.450,.188,.204],
    [.52,.428,.137,.148],[.58,.406,.087,.106],[.65,.393,.048,.067],[.69,.389,.005,.01]];
  const coatPath = new T.CatmullRomCurve3(outline.map(([x,y,ry]) => new T.Vector3(x,y,ry)));
  const widthPath = new T.CatmullRomCurve3(outline.map(([x,, ,rz]) => new T.Vector3(x,rz,0)));
  const coat = new T.Color(), snow = new T.Color(0xfff0df), lavender = new T.Color(0xb9a6c9);
  const coatRings = coatPath.getPoints(48).map(({x,y,z}, i) =>
    [x, y, Math.max(.002,z), Math.max(.002,widthPath.getPoint(i / 48).y)]);
  const coatGeometry = loft(coatRings, 40, (row, angle) => {
    const back = .5 + .5 * Math.cos(angle);
    const grain = .018 * Math.sin(angle * 13 + row * .86) * Math.sin(row * 1.1);
    return coat.copy(snow).lerp(lavender, back * .45).multiplyScalar(1 + grain).toArray();
  });
  const spine = new T.Bone(), head = new T.Bone();
  head.position.set(.29, .43, 0);
  spine.add(head);
  const skinIndices = [], skinWeights = [];
  const positions = coatGeometry.getAttribute("position");
  for (let vertex = 0; vertex < positions.count; vertex++) {
    const weight = T.MathUtils.smoothstep(positions.getX(vertex), .12, .39);
    skinIndices.push(0, 1, 0, 0);
    skinWeights.push(1 - weight, weight, 0, 0);
  }
  coatGeometry.setAttribute("skinIndex", new T.Uint16BufferAttribute(skinIndices, 4));
  coatGeometry.setAttribute("skinWeight", new T.Float32BufferAttribute(skinWeights, 4));
  const body = new T.SkinnedMesh(coatGeometry, fur);
  body.add(spine);
  body.bind(new T.Skeleton([spine, head]));
  body.frustumCulled = false;
  core.add(body);
  face.position.copy(head.position).negate();
  head.add(face);
  const earProfile = new T.Shape().moveTo(-.114,0).bezierCurveTo(-.126,.081,-.069,.234,-.026,.293)
    .quadraticCurveTo(-.011,.31,.008,.287).bezierCurveTo(.052,.226,.117,.086,.102,.006)
    .quadraticCurveTo(0,-.029,-.114,0);
  const earShape = new T.ExtrudeGeometry(earProfile, {depth: .032, bevelThickness: .016,
    bevelSize: .014, bevelSegments: 3, curveSegments: 12});
  const ears = [], eyes = [];
  for (const sign of [-1, 1]) {
    const ear = new T.Group();
    ear.position.set(.32,.587,sign * .146);
    ear.rotation.x = sign * .22;
    ear.rotation.y = Math.PI / 2 - sign * .29;
    ear.rotation.z = .07;
    face.add(ear);
    ears.push(ear);
    mesh(ear, earShape, ivory, 0,0,0);
    mesh(ear, earShape, pink, -.004,.034,.044,.71,.76,.26);
    const eye = mesh(face, sphere, black, .486,.487,sign * .167,.049,.061,.026);
    eye.rotation.y = sign * .55;
    eyes.push(eye);
    mesh(eye, sphere, shine, .28,.29,sign * .85,.24,.21,.24);
  }
  mesh(face, sphere, black, .681,.39,0,.027,.019,.034);
  const brow = mesh(face, new T.OctahedronGeometry(1), cyan, .525,.555,0,.012,.033,.022);
  brow.rotation.z = -.65;
  const { tail, bones } = createTail(fur, true);
  tail.position.set(-.50,.34,0);
  tail.scale.set(1.19,1,1.14);
  core.add(tail);
  const lowerLeg = loft([[-.124,.031,.004,.006],[-.111,.029,.040,.040],[-.095,.021,.055,.043],
    [-.074,.009,.051,.037],[-.046,0,.035,.032],[-.013,0,.034,.034],[.019,0,.031,.029],[.035,0,.003,.006]], 24);
  const legs = Array.from({length: 4}, (_, i) => {
    const front = i < 2, sign = i % 2 ? -1 : 1;
    const hip = new T.Group(), ankle = new T.Group();
    hip.position.set(front ? .17 : -.34, .265, sign * (front ? .118 : .147));
    ankle.position.y = -.129;
    mesh(hip, sphere, ivory, -.012,-.032,0,front ? .052 : .074,.125,.052);
    mesh(ankle, lowerLeg, ivory, 0,0,0).rotation.z = Math.PI / 2;
    hip.add(ankle);
    core.add(hip);
    return {hip, ankle};
  });
  const shadowGeometry = new T.CircleGeometry(1, 32);
  const shadowColors = Array.from({ length: shadowGeometry.attributes.position.count }, (_, index) =>
    [1, 1, 1, index === 0 ? 1 : 0]);
  shadowGeometry.setAttribute("color", new T.Float32BufferAttribute(shadowColors.flat(), 4));
  const shadowMat = new T.MeshBasicMaterial({
    color: 0x29233c, vertexColors: true, transparent: true, opacity: .38, depthWrite: false,
  });
  const shadow = mesh(root, shadowGeometry, shadowMat, 0,.019,0,.59,.29,1);
  shadow.rotation.x = -Math.PI / 2;
  const clips = SPIRIT_STATES.map(name => ({ name }));
  const spring = () => ({ position: 0, velocity: 0 });
  const tailSprings = bones.map(() => ({ yaw: spring(), roll: spring() }));
  const earSprings = ears.map(spring);
  let state = "Idle", interval = 0, lift = 0, lean = 0, pace = 1, aim = 0, glance = 0, age = 0, stride = 0, groundSpeed;
  const play = (next, speed = 1, travelSpeed) => {
    if (!SPIRIT_STATES.includes(next)) return;
    if (state !== next) { state = next; age = 0; }
    pace = speed;
    groundSpeed = travelSpeed;
  };
  function frame(dt, elapsed, calm, paused) {
    if (paused) return;
    interval = .85 * interval + .15 * dt * 1000;
    age += calm ? 0 : dt;
    const t = calm ? 0 : elapsed;
    const rest = ["Sleep","Lie down","Sit","Groom"].includes(state);
    const energy = ["Walk","Slow walk","Trot","Run","Float","Accelerate","Decelerate"].includes(state) ? pace : 0;
    const bounce = ["Celebrate","Excited bounce","Surprise","Jump"].includes(state);
    const gait = gaitPatterns[state];
    const strideRate = gait ? Math.max(.55, pace) / gait.cycle : 0;
    stride += calm ? 0 : dt * strideRate;
    const target = bounce ? .23 * Math.sin(Math.PI * Math.min(1, age / .85)) :
      state === "Float" ? .14 + .04 * Math.sin(t * 3) : rest ? -.079 :
      state === "Land" ? -.072 * Math.sin(Math.PI * Math.min(1, age / .32)) :
      gait ? .022 * Math.abs(Math.sin(stride * TAU * 2)) : 0;
    lift = calm ? 0 : T.MathUtils.damp(lift, target, 13, dt);
    const leanTarget = state === "Sniff" ? -.25 : state === "Look up" ? .22 :
      state === "Groom" ? -.17 + .08 * Math.sin(t * 6) : -.09 * energy;
    lean = T.MathUtils.damp(lean, gait ? leanTarget * .36 : leanTarget, 7, dt);
    core.position.y = lift;
    core.rotation.z = lean;
    const breath = Math.sin(t * 2.2) * .033 + (!calm && state === "Stretch" ? .07 * Math.sin(Math.PI * Math.min(1, age)) : 0);
    core.scale.set(1 + breath, 1 - breath * .7, 1 + breath * .5);
    glance = calm ? 0 : T.MathUtils.damp(glance, aim, 8, dt);
    head.rotation.y = glance + .08 * Math.sin(t * 1.22);
    const tilt = state === "Curious" && !calm ? .14 * Math.sin(Math.min(1, age) * Math.PI) : state === "Sniff" ? -.06 : 0;
    head.rotation.z = T.MathUtils.damp(head.rotation.z, tilt, 10, dt);
    const turn = state === "Turn left" ? 1 : state === "Turn right" ? -1 : 0;
    core.rotation.y = calm ? 0 : state === "Playful spin" ? TAU * Math.min(1, age / 1.15) :
      state === "Turn around" ? .32 * Math.sin(t * 3) : turn * .42 * Math.sin(Math.PI * Math.min(1, age));
    const blink = state === "Sleep" || !calm && (t % 4.9 > 4.74 || state === "Blink" && age < .19);
    eyes.forEach(eye => { eye.scale.y = T.MathUtils.damp(eye.scale.y, blink ? .009 : .061, 34, dt); });
    legs.forEach(({hip, ankle}, i) => {
      const step = (stride + (gait?.phase[i] ?? 0)) % 1;
      const paw = !calm && i === 0 && (state === "Paw" || state === "Groom");
      let hipAngle = paw ? .78 : rest ? (i < 2 ? -.38 : .49) : 0;
      let kneeAngle = paw ? -.55 : rest ? -.64 : 0;
      if (gait && !calm) {
        const planted = .58, swing = Math.max(0, (step - planted) / (1 - planted));
        const reach = Math.min(.112, (groundSpeed ?? gait.angle * 2) * planted / (2 * strideRate));
        const x = step < planted ? reach * (1 - 2 * step / planted) : -reach * Math.cos(Math.PI * swing);
        const y = .233 + lift + hip.position.x * lean - Math.sin(Math.PI * swing) * gait.lift * .105;
        const thigh = .129, shin = .123;
        const bend = Math.acos(T.MathUtils.clamp((x*x + y*y - thigh*thigh - shin*shin) / (2*thigh*shin), -.96, 1));
        kneeAngle = i < 2 ? -bend : bend;
        hipAngle = Math.atan2(x, y) - Math.atan2(shin * Math.sin(kneeAngle), thigh + shin * Math.cos(kneeAngle));
      }
      hip.rotation.z = T.MathUtils.damp(hip.rotation.z, hipAngle, 27, dt);
      ankle.rotation.z = T.MathUtils.damp(ankle.rotation.z, kneeAngle, 30, dt);
    });
    ears.forEach((ear, i) => {
      ear.rotation.z = .07 + (calm ? 0 : springMotion(earSprings[i], .11 * Math.sin(t * 2.8 + i * .9) + lean * .23, dt, 39 + i * 9));
    });
    bones.forEach((bone, i) => {
      const joint = tailSprings[i];
      const yaw = .16 * Math.sin(t * 3.3 - i * .57) - glance * (.35 + i * .07);
      const roll = .14 * Math.sin(t * 2.8 - i * .66) - lean * .29;
      bone.rotation.y = calm ? 0 : springMotion(joint.yaw, yaw, dt, 48 - i * 5, 9);
      bone.rotation.z = -.075 + (calm ? 0 : springMotion(joint.roll, roll, dt, 48 - i * 5, 9));
    });
    shadowMat.opacity = .42 - Math.max(0, lift) * .64;
  }
  let triangles = 0;
  root.traverse(part => {
    if (part.isMesh) triangles += (part.geometry.index?.count ?? part.geometry.attributes.position.count) / 3;
  });
  return { root, core, body, tail, shadow, play, frame, clips, triangles, bones: bones.length + 2, joints: legs.length * 2 + ears.length + 2,
    look(angle) { aim = T.MathUtils.clamp(angle, -.33, .33); },
    get state() { return state; }, get interval() { return interval; } };
}
