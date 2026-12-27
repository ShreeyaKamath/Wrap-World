import { installMochiArt, mascot, perchPoint } from "./mochi.js";
import { companionSettings, companionTiming, createCompanion } from "./companion.js";

const states = {
  IDLE: [0, 0], WALK: [0, 0], TROT: [0, 0], RUN: [0, 0], CLIMB: [0, 0], TURN: [1, 260],
  SNIFF: [1, 850], BLINK: [1, 420], SIT: [1, 1400], SLEEP: [0, 0],
  GROOM: [1, 1700], RETURN_HOME: [0, 0],
  WAKE: [2, 540], CURIOUS: [2, 900], SURPRISED: [3, 600],
  CONFUSED: [5, 1250], HAPPY: [5, 900], PETTED: [4, 1100], CELEBRATE: [4, 1550],
  PORTAL_ENTER: [6, 230], PORTAL_EXIT: [6, 470],
  JUMP: [3, 650], WAVE: [2, 880], PEEK: [1, 1050], SNEEZE: [1, 720], STRETCH: [2, 1040]
};

const badges = {
  cheese: "Curious Explorer · Hidden cheese",
  dance: "Mochi’s Best Friend · Mouse constellation",
  circles: "Hidden Constellation Finder · Spiral",
  tail: "Whisker Whisperer · Tail surprise",
  star: "Star Chaser · Shooting star",
  portal: "Portal Peeker · Pocket portal",
  crown: "Golden crown · Perfect clear",
  hat: "Stargazer hat · Boss clear",
  firefly: "Starlight Keeper · Mochi caught a glow"
};

export function createMagic({ save, persist, renderer, systemMotion, finePointer, onReaction }) {
  const get = id => document.getElementById(id);
  save.magic ??= {};
  save.magic.preferences = { companion: true, ambient: true, calm: false, intensity: "full", ...save.magic.preferences };
  save.magic.discoveries ??= {};
  const { preferences, discoveries } = save.magic;
  const stored = companionSettings(() => localStorage, preferences.companion);
  const options = stored.settings;
  const pet = document.createElement("div");
  pet.className = "mochi";
  pet.innerHTML = mascot;
  const animateArt = installMochiArt(pet);
  const expression = document.createElement("span");
  expression.className = "mochi-expression";
  expression.setAttribute("aria-hidden", "true");
  pet.append(expression);
  const petButton = document.createElement("button");
  petButton.className = "pet-hit";
  petButton.setAttribute("aria-label", "Pet Mochi");
  const tailButton = document.createElement("button");
  tailButton.className = "tail-hit";
  tailButton.setAttribute("aria-label", "Touch Mochi’s tail");
  pet.append(petButton, tailButton);
  const gameLane = get("gameMagic");
  const firefly = document.createElement("i");
  firefly.className = "frame-firefly";
  firefly.hidden = true;
  gameLane.append(firefly);
  const cheese = document.createElement("button");
  cheese.className = "hidden-cheese";
  cheese.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12 15 5l6 7v6H3Z" fill="#ffd478"/><path d="M3 12h18" stroke="#b87c45"/><circle cx="9" cy="15" r="1.4" fill="#b87c45"/><circle cx="16" cy="10" r="1" fill="#b87c45"/></svg>';
  cheese.setAttribute("aria-label", "Collect hidden cheese");
  get("homeMagic").append(cheese);
  let lane, state = "IDLE", expires = 0, time = 0, lastActivity = performance.now();
  let x = 24, velocity = 0, facing = 1, width = 100, target = 24, nextIdle = 5500;
  let taps = 0, lastTap = 0, angle, turn = 0, lastCircle = 0;
  let portalCooldown = 0, starAt = 0, starUntil = 0, screen = "home", victory = false;
  let geometry = { width: 100, height: 0, rim: 0, foot: 0, petWidth: 72, petHeight: 42 };
  let vertical = 0, horizontal = 0, fireflyAt = Infinity, chaseUntil = 0, caughtFirefly = false;
  let roamAt = Infinity, followedAt = 0;
  let roomPose, roomAccessory;
  let groomed = false, idleSequence = 0;
  const calm = () => preferences.calm || systemMotion.matches;
  const companion = createCompanion(pet, pose, calm, options);
  const follows = () => (screen === "home" || screen === "map") && !victory && finePointer.matches &&
    !(navigator.maxTouchPoints > 0 && innerWidth <= 600) && options.mode === "follow" && options.follow && !calm();
  function placeCompanion() {
    if (!lane) return;
    const follow = follows();
    pet.toggleAttribute("data-follow", follow);
    pet.toggleAttribute("data-passive", screen === "game" || victory);
    document.body.toggleAttribute("data-mochi-roaming", follow && screen === "home");
    pet.removeAttribute("data-companion-wait");
    companion.reset();
    companion.enable(follow);
    if (follow) document.body.append(pet);
    else lane.append(pet);
    measure();
  }
  function pose(next) {
    state = next;
    expires = time + states[next][1];
    pet.dataset.pose = next;
    expression.textContent = ({ SLEEP: "z z", CONFUSED: "?", SNEEZE: "✧", RUN: "· ·", CELEBRATE: "✦ ✧" })[next] || "";
  }
  function react(next, accessory, important = false) {
    time = performance.now();
    if (!important && time < expires && states[next][0] < states[state][0]) return;
    pet.dataset.accessory = accessory || "";
    pose(next);
    if (!pet.hidden && options.sound) onReaction?.(next);
  }
  function discover(id) {
    if (!discoveries[id]) {
      discoveries[id] = true;
      persist();
    }
  }
  function applySettings() {
    pet.hidden = options.mode === "hidden";
    pet.dataset.size = options.size;
    pet.dataset.motion = options.motion;
    document.body.dataset.cursorEffects = String(options.effects && !calm());
    document.body.dataset.calm = String(calm());
    document.body.dataset.ambient = String(preferences.ambient);
    renderer.reducedMotion = calm();
    renderer.portalIntensity = preferences.intensity;
    if (!preferences.ambient || calm()) get("shootingStar").hidden = true;
    placeCompanion();
  }
  function measure() {
    if (!lane) return;
    const priorWidth = width;
    const style = getComputedStyle(lane.parentElement);
    geometry = {
      width: lane.clientWidth || 100, height: lane.clientHeight,
      rim: lane === gameLane ? parseFloat(style.paddingLeft) : 0,
      foot: lane === gameLane ? parseFloat(style.paddingBottom) : 0,
      petWidth: pet.offsetWidth || (lane === gameLane ? 64 : 96),
      petHeight: pet.offsetHeight || 44
    };
    const stride = perchPoint(Infinity, geometry);
    vertical = stride.vertical;
    horizontal = stride.horizontal;
    width = lane === gameLane ? vertical * 2 + horizontal : Math.max(0, geometry.width - geometry.petWidth);
    if (priorWidth > 0 && lane === gameLane) {
      x = x / priorWidth * width;
      target = target / priorWidth * width;
    }
    x = Math.min(x, width);
    positionPet();
    lane.style.setProperty("--lane-width", `${geometry.width}px`);
  }
  const observer = typeof ResizeObserver === "function" ? new ResizeObserver(measure) : { observe() {}, disconnect() {} };
  function positionPet() {
    if (follows()) return;
    const { x: px, y: py } = lane === gameLane ? perchPoint(x, geometry) : { x, y: 0 };
    const transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0px)`;
    if (pet.style.transform !== transform) pet.style.transform = transform;
  }
  function mount(next, isVictory = false) {
    screen = next;
    victory = isVictory;
    observer.disconnect();
    lane = get(isVictory ? "victoryMagic" : `${screen}Magic`);
    placeCompanion();
    roomPose = undefined; roomAccessory = undefined;
    pet.toggleAttribute("data-room", next === "observatory");
    angle = undefined; turn = 0; taps = 0;
    observer.observe(lane);
    measure();
    x = target = lane === gameLane ? width / 2 : Math.min(32, width);
    velocity = 0;
    positionPet();
    pose("IDLE"); pet.dataset.accessory = "";
    starAt = performance.now() + 16000 + Math.random() * 22000;
    get("shootingStar").hidden = true;
    firefly.hidden = true;
    fireflyAt = performance.now() + 11500 + Math.random() * 14000;
    chaseUntil = 0;
    roamAt = performance.now() + 4400 + Math.random() * 3000;
    lastActivity = performance.now();
    nextIdle = lastActivity + 3800 + Math.random() * 1600;
    groomed = false;
  }
  const coarseSafe = () => screen !== "game" && !victory;
  document.addEventListener("pointermove", event => {
    if (!lane || screen === "observatory" || !finePointer.matches || !event.isPrimary || event.pointerType !== "mouse" || pet.hidden) return;
    if (document.querySelector("dialog[open]")) return;
    if (state === "SLEEP") react("WAKE");
    lastActivity = performance.now();
    groomed = false;
    companion.move(event, lastActivity);
    if (follows()) {
      const center = companion.center();
      trackCircle(event.clientX - center.x, event.clientY - center.y);
      return;
    }
    if (!calm() && !victory && !document.querySelector("dialog[open]")) {
      const bounds = lane.getBoundingClientRect();
      const localX = event.clientX - bounds.left;
      if (lane === gameLane) {
        if (event.target.closest?.(".stage")) {
          target = x;
          facing = localX < geometry.petWidth / 2 ? -1 : 1;
          if (state === "IDLE" && lastActivity - followedAt > 2000) {
            followedAt = lastActivity;
            react("CURIOUS");
          }
          return;
        }
        if (lastActivity > chaseUntil && event.clientY >= bounds.top && event.clientY <= bounds.bottom) {
          const height = Math.max(0, Math.min(vertical, event.clientY - bounds.top));
          const { rim, width: laneWidth, petWidth } = geometry;
          target = rim && localX < rim ? height : rim && localX > laneWidth - rim
            ? width - height
            : vertical + localX - petWidth / 2;
          followedAt = lastActivity;
        }
        return;
      }
      if (options.mode !== "follow" || !options.follow) return;
      trackCircle(localX - x - 48, event.clientY - bounds.top - 32);
    }
  }, { passive: true });
  function trackCircle(dx, dy) {
      const radius = Math.hypot(dx, dy);
      if (!coarseSafe() || !Number.isFinite(radius) || radius < 20 || radius > 95 || lastActivity - lastCircle < 2600) { angle = undefined; turn = 0; return; }
      const current = Math.atan2(dy, dx);
      if (angle !== undefined) turn += Math.atan2(Math.sin(current - angle), Math.cos(current - angle));
      angle = current;
      if (Math.abs(turn) > 5.4) { discover("circles"); react("CONFUSED"); lastCircle = lastActivity; turn = 0; }
  }
  window.addEventListener("blur", companion.leave);
  document.documentElement.addEventListener("pointerleave", companion.leave);
  window.addEventListener("resize", companion.invalidate);
  window.addEventListener("scroll", companion.invalidate, { capture: true, passive: true });
  petButton.onclick = () => {
    if (screen === "observatory") { pet.dispatchEvent(new CustomEvent("room-pet", { bubbles: true })); return; }
    if (!coarseSafe()) return;
    const now = performance.now();
    taps = now - lastTap < 520 ? taps + 1 : 1;
    lastTap = now;
    if (taps >= 3) { taps = 0; discover("dance"); react("CELEBRATE"); }
    else react("PETTED");
  };
  tailButton.onclick = () => {
    if (screen === "observatory") { pet.dispatchEvent(new CustomEvent("room-pet", { bubbles: true, detail: "wave" })); return; }
    if (!coarseSafe()) return;
    facing *= -1; discover("tail"); react("SURPRISED");
  };
  cheese.hidden = Boolean(discoveries.cheese);
  cheese.onclick = () => {
    target = Math.max(0, width - 40);
    cheese.hidden = true; discover("cheese"); react("HAPPY");
  };
  get("shootingStar").onclick = () => {
    get("shootingStar").hidden = true;
    discover("star"); target = width * .72; react("CURIOUS");
  };
  get("discoveriesBtn").onclick = () => {
    get("discoverySummary").textContent = `Cheese found: ${Number(Boolean(discoveries.cheese))} · ${Object.keys(discoveries).length} discoveries`;
    get("discoveryList").replaceChildren(...Object.entries(badges).filter(([key]) => discoveries[key]).map(([key, label]) => {
      const entry = document.createElement("li");
      entry.textContent = label;
      if (["dance", "circles", "portal"].includes(key)) {
        const figure = document.createElementNS("http://www.w3.org/2000/svg", "svg");
        figure.setAttribute("viewBox", "0 0 60 40");
        figure.setAttribute("aria-hidden", "true");
        const points = {
          dance: [[12,17],[12,5],[23,4],[28,12],[36,10],[42,20],[52,25],[39,31],[22,32],[12,17]],
          circles: [[54,19],[42,5],[23,5],[9,15],[11,29],[27,35],[42,27],[39,16],[26,15],[22,23],[30,25]],
          portal: [[30,4],[44,10],[48,20],[42,32],[30,37],[16,31],[12,20],[18,9],[30,4]]
        }[key];
        const path = document.createElementNS(figure.namespaceURI, "polyline");
        path.setAttribute("points", points.map(pair => pair.join(",")).join(" "));
        figure.append(path);
        for (const [x, y] of points) {
          const star = document.createElementNS(figure.namespaceURI, "circle");
          star.setAttribute("cx", x); star.setAttribute("cy", y); star.setAttribute("r", 1.6);
          figure.append(star);
        }
        entry.prepend(figure);
      }
      return entry;
    }));
    showGameDialog(get("discoveriesDialog"), get("discoveriesBtn"));
  };
  get("closeDiscoveries").onclick = () => get("discoveriesDialog").close();
  for (const [id, key] of Object.entries({ ambientMagic: "ambient", calmMotion: "calm", portalIntensity: "intensity" })) {
    const control = get(id);
    const property = control.type === "checkbox" ? "checked" : "value";
    control[property] = preferences[key];
    control.onchange = () => { preferences[key] = control[property]; persist(); applySettings(); };
  }
  for (const [id, key] of Object.entries({ companionFollow: "follow", companionMode: "mode", companionSize: "size",
    companionEffects: "effects", companionMotion: "motion", companionSound: "sound" })) {
    const control = get(id);
    const property = control.type === "checkbox" ? "checked" : "value";
    control[property] = options[key];
    control.onchange = () => { options[key] = control[property]; stored.write(); applySettings(); };
  }
  systemMotion.addEventListener("change", applySettings);
  finePointer.addEventListener("change", applySettings);
  applySettings();
  mount("home");
  function frame(now, { blocked, focused }) {
    const dt = Math.min(.034, Math.max(0, (now - time) / 1000));
    time = now;
    if (!pet.hidden && (!blocked || victory)) animateArt(now, state, calm(), options.motion === "gentle");
    const follow = follows();
    if (follow !== pet.hasAttribute("data-follow")) placeCompanion();
    if (follow) {
      if (pet.hidden) return;
      const idle = now - lastActivity;
      const locked = now < expires || state === "SLEEP";
      const gait = companion.frame(now, dt, lane, blocked, locked);
      if (blocked || locked || gait !== "IDLE") return;
      if (idle >= companionTiming.sleep) pose("SLEEP");
      else if (!groomed && idle >= companionTiming.groom) { groomed = true; pose(idleSequence++ % 2 ? "SIT" : "GROOM"); }
      else if (idle < companionTiming.groom && now >= nextIdle) { pose("BLINK"); nextIdle = now + 3800 + Math.random() * 5500; }
      else if (state !== "IDLE") pose("IDLE");
      return;
    }
    if (lane === gameLane) {
      if (!blocked && !focused && !pet.hidden && preferences.ambient && !calm() && now >= fireflyAt && now - lastActivity < 16500) {
        target = vertical + horizontal * (.2 + Math.random() * .6);
        fireflyAt = now + 28000 + Math.random() * 16000;
        chaseUntil = now + 2300;
        caughtFirefly = false;
        react("CURIOUS");
      }
      firefly.hidden = blocked || focused || calm() || !preferences.ambient || pet.hidden || now >= chaseUntil;
      if (!firefly.hidden) {
        const point = perchPoint(target, geometry);
        firefly.style.transform = `translate3d(${point.x + 28 + Math.sin(now / 190) * 9}px,${point.y + 7}px,0)`;
        if (!caughtFirefly && Math.abs(target - x) < 12) {
          caughtFirefly = true;
          if (!discoveries.firefly) discover("firefly");
          chaseUntil = now + 120; react("JUMP");
        }
      }
    }
    if (screen === "map" && preferences.ambient && !calm() && !blocked) {
      if (now >= starAt) {
        get("shootingStar").hidden = false; starUntil = now + 5200; starAt = now + 48000 + Math.random() * 22000;
        react("PEEK");
      }
      if (now >= starUntil) get("shootingStar").hidden = true;
    }
    if (pet.hidden || (blocked && !victory)) return;
    if (screen === "observatory") {
      if (calm()) { x = target; velocity = 0; }
      else {
        velocity += ((target - x) * 22 - velocity * 9) * dt;
        x = Math.max(0, Math.min(width, x + velocity * dt));
      }
      positionPet();
      const speed = Math.abs(velocity);
      if (speed > 14) {
        facing = Math.sign(velocity); pet.style.setProperty("--face", facing);
        const gait = speed > 150 ? "RUN" : "WALK";
        if (state !== gait) pose(gait);
      } else if (roomPose && (Math.abs(target - x) < 6 || calm())) {
        const next = roomPose;
        roomPose = undefined;
        react(next, roomAccessory, true);
      } else if (state !== "SLEEP" && state !== "SIT" && state !== "IDLE" && now >= expires && !roomPose) pose("IDLE");
      return;
    }
    if (calm()) {
      if (now >= expires && state !== "IDLE") pose("IDLE");
      return;
    }
    if (victory) {
      if (now >= expires && state !== "IDLE") pose("IDLE");
      return;
    }
    if (focused) {
      if (now >= expires && state !== "IDLE") pose("IDLE");
      return;
    }
    if ((lane === gameLane || screen === "home" || screen === "map") && preferences.ambient &&
        now > roamAt && now - lastActivity < companionTiming.groom && now - followedAt > 1900 && now >= expires) {
      target = vertical + horizontal * (.11 + Math.random() * .78);
      if (vertical && Math.random() < .31) target = Math.random() < .5 ? vertical * .67 : horizontal + vertical * 1.33;
      roamAt = now + 5000 + Math.random() * 5700;
      if (lane !== gameLane) target = Math.random() * width;
    }
    const goal = Math.max(0, Math.min(width, target));
    velocity += ((goal - x) * 32 - velocity * 9) * dt;
    x = Math.max(0, Math.min(width, x + velocity * dt));
    if (Math.abs(velocity) > 23 && Math.sign(velocity) !== facing && now >= expires) {
      facing = Math.sign(velocity);
      pose("TURN");
    }
    positionPet();
    pet.style.setProperty("--face", facing);
    pet.toggleAttribute("data-passive", !coarseSafe());
    if (now < expires) return;
    const speed = Math.abs(velocity);
    const climbing = lane === gameLane && perchPoint(x, geometry).climbing;
    if (climbing && speed > 13) { if (state !== "CLIMB") pose("CLIMB"); }
    else if (speed > 100) { if (state !== "RUN") pose("RUN"); }
    else if (speed > 12) { if (state !== "WALK") pose("WALK"); }
    else if (preferences.ambient && now - lastActivity > companionTiming.sleep) { if (state !== "SLEEP") pose("SLEEP"); }
    else if (preferences.ambient && !groomed && now - lastActivity > companionTiming.groom) { groomed = true; pose("GROOM"); }
    else if (preferences.ambient && now > nextIdle) {
      const idle = ["BLINK", "BLINK", "SNIFF", "SIT", "SIT", "PEEK", "SNEEZE"];
      pose(idle[Math.floor(Math.random() * idle.length)]);
      nextIdle = now + 3800 + Math.random() * 5500;
    } else if (state !== "IDLE") pose("IDLE");
  }
  return {
    mount, frame, react, discover, calm,
    companionVisual: () => options,
    companionAction(tail = false) {
      if (options.mode !== "hidden") (tail ? tailButton : petButton).click();
    },
    roomAction(fraction, next, accessory) {
      if (screen !== "observatory") return;
      if (Number.isFinite(fraction)) target = Math.max(0, Math.min(width, width * fraction));
      else target = x;
      roomAccessory = accessory;
      pet.dataset.accessory = accessory || "";
      roomPose = next;
    },
    onGame(event, { fraction = .5, direction = 0, reaction, accessory } = {}) {
      if (event === "star") { target = width * fraction; react("PEEK"); return; }
      if (event === "result") { react(accessory ? "CELEBRATE" : "HAPPY", accessory); return; }
      if (lane !== gameLane) return;
      lastActivity = performance.now();
      if (state === "SLEEP") react("WAKE");
      if (event === "entry") {
        if (direction) facing = Math.sign(direction);
        react("PORTAL_ENTER");
      } else if (event === "exit") {
        react(reaction || "PORTAL_EXIT");
      } else if (event === "pulse") {
        react("PEEK");
      } else if (event === "goal" || (event === "move" && Math.random() < .32)) {
        target = vertical + horizontal * fraction;
        if (event === "goal") react("HAPPY", undefined, true);
        else if (time >= expires) react("CURIOUS");
      }
    },
    previewPoses: Object.keys(states),
    previewPose(next) {
      if (!Object.hasOwn(states, next)) return;
      react(next, undefined, true);
      expires = time + Math.max(2500, states[next][1]);
    },
    portalSurprise(eligible) {
      if (!eligible || !preferences.ambient || preferences.intensity === "off" || calm() || time < portalCooldown || Math.random() > .045) return false;
      portalCooldown = time + 45000;
      discover("portal");
      return true;
    },
  };
}
import { showGameDialog } from "./dialogs.js";
