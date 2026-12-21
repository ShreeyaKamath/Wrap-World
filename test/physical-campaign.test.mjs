import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { DIRS, initialState, parse, step, topologyFor } from "../src/engine.js";
import { applyHypothesis, applyMove, advancePatrols } from "../src/simulation.js";
import { LEVELS } from "../src/levels.js";
import { EXPANSION_LEVELS } from "../src/expansion.js";
import { CAMPAIGN_CHAPTERS } from "../src/campaign.js";
import { accessoriesFor, progressFor, ROOM_OPTIONS } from "../src/observatory-state.js";
import { prepareDemo, solveDemo, demoSession } from "../src/advanced.js";
import { PhysicalWorld, supportsPhysicalBoard } from "../src/physical-world.js";
import { Vector3 } from "../src/vendor/three-r180/three.module.min.js";

const host = {
  clientWidth: 1000, clientHeight: 620,
  append(node) { node.parentNode = this; },
};
const surface = {
  addEventListener() {}, setAttribute() {},
  getBoundingClientRect() { return { left: 0, top: 0, width: host.clientWidth, height: host.clientHeight }; },
  remove() { this.parentNode = null; },
};
const view = {
  domElement: surface, setClearColor() {}, setPixelRatio() {}, setSize() {},
  render(scene) { scene.updateMatrixWorld(true); }, dispose() {},
};
const renderer = new PhysicalWorld(() => assert.fail("context lost"), view);
const quality = { density: 1 };
function assertPick(board, index) {
  const tile = renderer.tiles.find(node => node.userData.cell.board === index &&
    node.userData.cell.x === board.start.x && node.userData.cell.y === board.start.y);
  const point = tile.getWorldPosition(new Vector3());
  point.y = .02;
  point.project(renderer.camera);
  const cell = renderer.pick((point.x + 1) * host.clientWidth / 2, (1 - point.y) * host.clientHeight / 2);
  assert.deepEqual(cell, { x: board.start.x, y: board.start.y, board: index }, "projected pick resolves the correct board and tile");
}
const render = (state, time, calm = false) => {
  const before = JSON.stringify(state);
  renderer.frame(time, state, 400, calm, quality);
  assert.equal(JSON.stringify(state), before, "renderer must not mutate simulation");
};
const legacy = spawnSync(process.execPath, [fileURLToPath(new URL("../scripts/validate-legacy.mjs", import.meta.url))],
  { encoding: "utf8", timeout: 90000 });
assert.equal(legacy.status, 0, legacy.error?.message ?? legacy.stderr);
const paths = new Map(JSON.parse(legacy.stdout).map(row => [row.id, row.path]));

for (const spec of LEVELS) {
  const world = parse(spec);
  assert.ok(supportsPhysicalBoard(world));
  renderer.mount(host, "board", world);
  assert.equal(renderer.landscape.name, "Chapter scenery " + world.chapter);
  let state = initialState(world), enemies = (world.enemies ?? []).map(enemy => ({ ...enemy, routeIndex: 0 }));
  let time = 1000;
  render({ ...state, enemies, revealed: !spec.hidden }, time);
  if (spec.hidden) assert.ok(renderer.boardViews[0].rails.every(side => !side.rail.visible && side.knots.every(knot => !knot.visible)));
  renderer.orbit(.35);
  render({ ...state, enemies, revealed: !spec.hidden }, time);
  assertPick(world, 0);
  renderer.overhead();
  render({ ...state, enemies, revealed: !spec.hidden }, time);
  assertPick(world, 0);
  if (spec.detective) state = applyHypothesis(world, state, spec.answer).next;
  let won = false;
  for (const action of paths.get(spec.id)) {
    const direction = DIRS[action], [dx, dy] = direction;
    const landing = step(world, state.pos.x, state.pos.y, ...direction, state);
    const outcome = applyMove(world, state, direction, world.predict && landing?.wrapped ? landing : undefined);
    assert.equal(outcome.status, "moved", spec.id);
    const start = state.pos;
    state = outcome.next;
    won = outcome.won;
    if (!won && enemies.length) {
      const patrol = advancePatrols(world, state, enemies);
      assert.equal(patrol.caught, false);
      enemies = patrol.enemies;
    }
    time += 500;
    render({ ...state, enemies, revealed: true, won, anim: {
      fx: start.x, fy: start.y, tx: state.pos.x, ty: state.pos.y, dx, dy, wrapped: landing.wrapped, flipped: landing.flipped, t: time,
    } }, time + 180);
  }
  assert.equal(won, true, spec.id);
  render({ ...state, enemies, revealed: true, won }, time + 500, true);
  const board = renderer.boardViews[0];
  assert.equal(board.actor.position.x, state.pos.x);
  assert.equal(board.actor.position.z, state.pos.y);
  assert.equal(board.rails.filter(side => side.rail.visible).length,
    2 * (Number(Boolean(topologyFor(world, state).x)) + Number(Boolean(topologyFor(world, state).y))));
}

for (const spec of EXPANSION_LEVELS) {
  const demo = prepareDemo(spec), session = demoSession(demo);
  const solution = solveDemo(demo, { budget: 100000, timeoutMs: 4500 });
  assert.equal(solution.status, "SOLVABLE", demo.id);
  const stateView = (motion = []) => {
    const state = session.state;
    return state.players.map((player, i) => ({ ...player, revealed: true, blocks: state.boards[i].blocks, won: state.won, motion: motion[i] }));
  };
  renderer.mount(host, "advanced", demo.boards, demo.chapter);
  assert.equal(renderer.landscape.name, "Chapter scenery " + demo.chapter);
  renderer.orbit(.3);
  render(stateView(), 1000);
  demo.boards.forEach(assertPick);
  renderer.overhead();
  render(stateView(), 1000);
  demo.boards.forEach(assertPick);
  let time = 1000;
  for (const action of solution.trace) {
    const previous = session.state, result = session.move(action, { oracle: true });
    assert.equal(result.status, "moved", demo.id);
    time += 500;
    const motion = result.transitions.map((transition, i) => {
      if (!transition) return null;
      const [dx, dy] = DIRS[result.state.players[i].facing];
      return { from: previous.players[i].pos, to: result.state.players[i].pos, dx, dy,
        wrapped: transition.wrapped, flipped: result.flipped, start: time, duration: 360,
        chain: result.exits[i].length ? [transition, ...result.exits[i]] : [] };
    });
    render(stateView(motion), time + 207);
  }
  assert.ok(session.state.won, demo.id);
  render(stateView(), time + 500, true);
  renderer.boardViews.forEach((board, i) => {
    assert.equal(board.actor.position.x, session.state.players[i].pos.x);
    assert.equal(board.actor.position.z, session.state.players[i].pos.y);
    board.crates.forEach((crate, j) => assert.equal(crate.position.x, session.state.boards[i].blocks[j].x));
  });
}
renderer.dispose();
assert.equal(surface.parentNode, null);
assert.equal(renderer.boardViews, null);
console.log("PASS 48 physical Three.js scene integrations, solver replays, rotated/top-down picking, and disposal");

renderer.mount(host, "atlas", CAMPAIGN_CHAPTERS);
renderer.frame(1000, { progress: CAMPAIGN_CHAPTERS.map(c => ({ unlocked: c.id <= 6, restored: c.id === 2 })), selected: "2" }, 1, true, quality);
assert.equal(renderer.atlas.islands.length, 10);
assert.ok(renderer.atlas.ring.visible && renderer.atlas.islands[1].star.visible);
assert.equal(renderer.atlas.islands[6].star.visible, false);
function sceneryTarget(mesh) {
  const point = mesh.getWorldPosition(new Vector3()).project(renderer.camera);
  return renderer.pickScenery((point.x + 1) * host.clientWidth / 2, (1 - point.y) * host.clientHeight / 2);
}
assert.equal(sceneryTarget(renderer.atlas.islands[1].star)?.chapter, 2);
renderer.mount(host, "room");
assert.deepEqual([...renderer.room.wardrobe.keys()].sort(), accessoriesFor(progressFor({}), {}).map(row => row[0]).sort());
assert.deepEqual([...renderer.room.ornaments.keys()].sort(), ROOM_OPTIONS.decoration.map(row => row[0]).sort());
renderer.frame(1200, { options: { walls: "teal", rug: "moss", lantern: "moon", decoration: "portal" },
  accessory: "crown", restored: [2, 6], pose: "SLEEP" },
  1, true, quality, { mode: "show" });
assert.deepEqual(renderer.room.rewards.map((star, i) => star.visible ? i + 1 : null).filter(Boolean), [2, 6]);
assert.equal(renderer.room.wall.material.color.getHex(), 0x3e6874);
assert.deepEqual([...renderer.room.wardrobe].filter(([, object]) => object.visible).map(([key]) => key), ["crown"]);
assert.equal(renderer.room.ornaments.get("portal").visible, true);
assert.equal(sceneryTarget(renderer.room.lantern)?.action, "lantern");
renderer.dispose();
console.log("PASS atlas landmark picking and spatial Observatory reward visibility, customization, and picking");

renderer.mount(host, "menu");
const preferences = { mode: "ambient", size: "medium", follow: false };
const low = { density: 1, particles: 20 };
renderer.frame(1320, null, 0, true, low, preferences);
assert.equal(renderer.islandDust.visible, false);
const prism = renderer.menuTargets.find(object => object.userData.action === "prism");
const target = sceneryTarget(prism);
assert.equal(target?.action, "prism");
assert.ok(renderer.interactIsland(target, 1390));
renderer.frame(1450, null, 0, false, low, preferences);
assert.ok(prism.material.emissiveIntensity > .8);
renderer.frame(3400, null, 0, false, low, preferences);
assert.ok(prism.material.emissiveIntensity < .1);
renderer.dispose();
console.log("PASS title-scene pickable crystals, effect expiry, and Low quality scenery");

renderer.mount(host, "menu");
const following = { mode: "follow", size: "medium", follow: true };
let clock = 1000;
const tick = () => renderer.frame(clock += 25, null, 0, false, low, following);
const originalViewport = [host.clientWidth, host.clientHeight];
for (const [width, height] of [[1230,1010], [620,650], [280,190], [238,160]]) {
  [host.clientWidth, host.clientHeight] = [width, height];
  renderer.frame(clock, null, 0, true, low, following);
  const { min, max } = renderer.menuBounds;
  for (const x of [min.x, max.x]) for (const y of [min.y, max.y]) for (const z of [min.z, max.z]) {
    const point = new Vector3(x, y, z).project(renderer.camera);
    assert.ok(Math.abs(point.x) < 1 && Math.abs(point.y) < 1, "title composition fits the viewport");
  }
}
[host.clientWidth, host.clientHeight] = originalViewport;
tick();
for (const [target, min, max, yaw] of [[5.55, 4.3, 5.05, 0], [1.1, .95, 2.2, Math.PI]]) {
  for (let i = 0; i < 220; i++) {
    renderer.mochiPointer = renderer.projectMenuPath(target);
    renderer.mochiActivityAt = clock;
    tick();
    assert.equal(renderer.mochiBehavior, "follow");
  }
  const pose = renderer.mochiMotion;
  assert.ok(pose.x >= min && pose.x <= max, `world-space target ${target} settled at ${pose.x}`);
  assert.ok(Math.abs(pose.yaw - yaw) < .05);
  assert.equal(pose.speed, 0);
}
renderer.mochiPointer = null;
for (let i = 0; i < 760; i++) tick();
assert.equal(renderer.mochi.state, "Sleep");
assert.equal(renderer.mochiMotion.speed, 0);
renderer.dispose();
console.log("PASS companion ray projection, safe travel, turning, braking, and sleep");
