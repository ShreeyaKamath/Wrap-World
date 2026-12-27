export const companionDefaults = Object.freeze({
  follow: true, mode: "follow", size: "medium", effects: false, motion: "normal", sound: true
});
const preferenceKey = "wrapworld.companion.v1";
const choices = { mode: ["follow", "ambient", "hidden"], size: ["small", "medium", "large"], motion: ["gentle", "normal"] };

export function companionSettings(storage, wasVisible = true) {
  const settings = { ...companionDefaults };
  try {
    const saved = JSON.parse(storage().getItem(preferenceKey)) || {};
    for (const [key, value] of Object.entries(settings)) {
      if (choices[key]?.includes(saved[key]) || typeof value === "boolean" && typeof saved[key] === "boolean") settings[key] = saved[key];
    }
    if (!choices.mode.includes(saved.mode) && !wasVisible) settings.mode = "hidden";
  } catch { if (!wasVisible) settings.mode = "hidden"; }
  return {
    settings,
    write() { try { storage().setItem(preferenceKey, JSON.stringify(settings)); } catch {} }
  };
}

const obstacles = ".topbar,.home-copy,.home-actions,.home-destinations,#homeTools,.mini-world,.sky-controls,#worldMap .map-node,.map-region h2,.map-region p,#homeMagic button";
const bound = (value, low, high) => Math.max(low, Math.min(high, value));
const length = (x, y) => Math.hypot(x, y);
export const companionTiming = Object.freeze({ groom: 15000, sleep: 30000, sniff: 700 });

export function createCompanion(pet, pose, calm, settings) {
  const pointer = { x: 0, y: 0, dx: 1, dy: 0, speed: 0, time: 0, present: false, ready: 0 };
  let x, y, vx = 0, vy = 0, rectangles = [], measured = -Infinity, face = 1;
  let gait = "", turnUntil = 0, active = false, parked, detour, wasBlocked = false;
  let width = 96, height = 62;

  function reset() {
    x = y = undefined;
    vx = vy = 0;
    pointer.present = false;
    gait = "";
    measured = -Infinity;
    parked = undefined;
    detour = undefined;
    wasBlocked = false;
  }

  function move(event, now) {
    if (!active || event.pointerType !== "mouse" || !event.isPrimary) return;
    const elapsed = now - pointer.time;
    const distance = length(event.clientX - pointer.x, event.clientY - pointer.y);
    if (!pointer.present || elapsed > 190) {
      pointer.ready = now + 45 + Math.random() * 70;
      pointer.speed = 0;
    } else pointer.speed += (Math.min(1500, distance * 1000 / Math.max(elapsed, 8)) - pointer.speed) * .25;
    if (pointer.present && distance > 1) {
      pointer.dx = (event.clientX - pointer.x) / distance;
      pointer.dy = (event.clientY - pointer.y) / distance;
    }
    Object.assign(pointer, { x: event.clientX, y: event.clientY, present: true, time: now });
  }

  function frame(now, dt, lane, blocked, locked) {
    pet.toggleAttribute("data-companion-wait", blocked);
    if (blocked) { leave(); vx = vy = 0; wasBlocked = true; return; }
    if (wasBlocked) { measured = -Infinity; wasBlocked = false; }
    if (now - measured >= 180) {
      measured = now;
      width = pet.offsetWidth || width;
      height = pet.offsetHeight || height;
      rectangles = [...document.querySelectorAll(obstacles)].map(el => el.getBoundingClientRect()).filter(r => r.width && r.height);
    }
    const fits = (a, b) => a >= 4 && b >= 4 && a + width <= innerWidth - 4 && b + height <= innerHeight - 4 &&
      rectangles.every(r => a + width + 5 <= r.left || a - 5 >= r.right || b + height + 5 <= r.top || b - 5 >= r.bottom);
    const clampX = a => bound(a, 4, innerWidth - width - 4);
    const clampY = b => bound(b, 4, innerHeight - height - 4);
    if (x === undefined || !fits(x, y)) {
      const home = lane.getBoundingClientRect();
      parked = [[clampX(home.left), clampY(home.top)], [clampX(home.left - width - 24), clampY(home.top)],
        [8, clampY(home.top)], [clampX(innerWidth - width - 8), clampY(home.top)],
        [8, clampY(innerHeight - height - 12)], [clampX(innerWidth - width - 8), clampY(innerHeight - height - 12)]].find(([a, b]) => fits(a, b));
      if (!parked) { pet.setAttribute("data-companion-wait", ""); return; }
      [x, y] = parked;
      vx = vy = 0;
    }
    let destination = pointer.present ? [x, y] : parked;
    const overControl = rectangles.some(r => pointer.x >= r.left && pointer.x <= r.right && pointer.y >= r.top && pointer.y <= r.bottom);
    const nearPet = length(pointer.x - x - width / 2, pointer.y - y - height / 2) < Math.min(48, width * .45);
    if (pointer.present && now >= pointer.ready && !overControl && !nearPet && !calm()) {
      const radius = bound(width * .62, 42, 70);
      const direction = Math.atan2(pointer.dy, pointer.dx) + Math.PI;
      destination = [0, .8, -.8, 1.6, -1.6, Math.PI].map(offset => {
        const angle = direction + offset;
        return [clampX(pointer.x + radius * Math.cos(angle) - width / 2), clampY(pointer.y + radius * Math.sin(angle) - height / 2)];
      }).find(([a, b]) => fits(a, b) && length(pointer.x - a - width / 2, pointer.y - b - height / 2) >= 40) || destination;
    }
    const [goalX, goalY] = destination || [x, y];
    const previousVx = vx;
    const goalDistance = length(goalX - x, goalY - y);
    if (overControl || nearPet || goalDistance < 6 || detour && length(detour[0] - x, detour[1] - y) < 9) detour = undefined;
    if (!detour && goalDistance > 25 && !fits(x + (goalX - x) * 14 / goalDistance, y + (goalY - y) * 14 / goalDistance)) {
      const directX = (goalX - x) / goalDistance, directY = (goalY - y) / goalDistance;
      // Probe around a boundary only when the direct approach is blocked.
      for (const side of [1, -1]) {
        const a = x - directY * side * 55, b = y + directX * side * 55;
        if (fits(a, b) && fits((x + a) / 2, (y + b) / 2)) { detour = [a, b]; break; }
      }
    }
    const [aimX, aimY] = detour || [goalX, goalY];
    const distance = length(aimX - x, aimY - y);
    const hurried = now - pointer.time < 300 && pointer.speed > 210 || goalDistance > 92;
    const limit = hurried ? (settings.motion === "gentle" ? 155 : 255) : 110;
    const desiredSpeed = calm() ? 0 : Math.min(limit, distance * 5);
    const blend = 1 - Math.exp(-dt * 8);
    vx += ((distance ? (aimX - x) / distance * desiredSpeed : 0) - vx) * blend;
    vy += ((distance ? (aimY - y) / distance * desiredSpeed : 0) - vy) * blend;
    if (fits(x + vx * dt, y)) x += vx * dt; else vx = 0;
    if (fits(x, y + vy * dt)) y += vy * dt; else vy = 0;
    const speed = length(vx, vy);
    if (Math.abs(vx) > 24 && Math.sign(vx) !== face && now >= turnUntil) {
      face = Math.sign(vx);
      turnUntil = now + 220;
    }
    pet.style.setProperty("--face", face);
    pet.style.setProperty("--lean", `${bound((vx - previousVx) * face * .32, -6, 6)}deg`);
    const transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`;
    if (transform !== pet.style.transform) pet.style.transform = transform;
    if (locked) return;
    let next = "IDLE";
    if (!pointer.present && speed > 15) next = "RETURN_HOME";
    else if (now < turnUntil && speed > 18) next = "TURN";
    else if (speed > (gait === "RUN" ? 113 : 145)) next = "RUN";
    else if (speed > (gait === "TROT" ? 56 : 76)) next = "TROT";
    else if (speed > (gait === "WALK" ? 10 : 18)) next = "WALK";
    else if (pointer.present && nearPet) next = "CURIOUS";
    else if (pointer.present && !overControl && now - pointer.time < companionTiming.sniff && now - pointer.time > 170) next = "SNIFF";
    if (next !== gait) { gait = next; if (next !== "IDLE") pose(next); }
    return next;
  }

  function leave() { pointer.present = false; }
  return {
    reset, move, frame, leave,
    center() { return { x: x + width / 2, y: y + height / 2 }; },
    invalidate() { measured = -Infinity; },
    enable(value) { active = value; }
  };
}
