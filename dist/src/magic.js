const states = {
  IDLE: [0, 0], WALK: [0, 0], RUN: [0, 0], TURN: [1, 260],
  SNIFF: [1, 850], BLINK: [1, 420], SIT: [1, 1400], SLEEP: [0, 0],
  WAKE: [2, 540], CURIOUS: [2, 900], SURPRISED: [3, 600],
  CONFUSED: [5, 1250], HAPPY: [5, 900], CELEBRATE: [4, 1550],
  PORTAL_ENTER: [6, 230], PORTAL_EXIT: [6, 470]
};

const mouse = `<svg viewBox="0 0 112 72" aria-hidden="true">
  <path class="mochi-tail" d="M39 49C21 61 8 55 10 45C11 40 17 40 19 44" fill="none" stroke="#f4aabd" stroke-width="4" stroke-linecap="round"/>
  <ellipse cx="55" cy="63" rx="34" ry="5" fill="#aca1ff" opacity=".22"/>
  <ellipse cx="55" cy="46" rx="27" ry="16" fill="#fff2df"/>
  <path class="mochi-feet" d="M41 55q-9 0-9 6h18q2-6-9-6m25 0q-9 0-9 6h18q2-6-9-6" fill="#e5bedb"/>
  <g class="mochi-head">
    <g class="mochi-ears"><ellipse cx="60" cy="23" rx="15" ry="17" fill="#fff2df"/><ellipse cx="60" cy="23" rx="10" ry="12" fill="#f2adbd"/><ellipse cx="83" cy="23" rx="12" ry="14" fill="#fff2df"/><ellipse cx="83" cy="23" rx="8" ry="9" fill="#f2adbd"/></g>
    <path d="M52 41C52 25 78 22 90 37L102 45C107 50 92 56 75 56C59 56 51 50 52 41Z" fill="#fff2df"/>
    <path d="M85 48l15 3m-14-1 13 6" stroke="#a888ab" stroke-linecap="round"/>
    <ellipse cx="102" cy="45" rx="4" ry="3" fill="#ed9ab3"/>
    <g class="mochi-eyes" fill="#28233f"><ellipse cx="74" cy="40" rx="4" ry="5"/><ellipse cx="88" cy="40" rx="3" ry="4"/><circle cx="75" cy="38" r="1.4" fill="white"/></g>
    <path d="M52 49q9 7 16 1" fill="none" stroke="#54dacd" stroke-width="3"/>
    <path class="mochi-crown" d="M61 20l-3-11 8 4 6-8 5 9 8-4-4 11Z" fill="#ffd478"/>
    <path class="mochi-boss" d="M60 18l10-16 13 16Z" fill="#b9a7ff" stroke="#eee5ff"/><circle class="mochi-boss" cx="70" cy="3" r="3" fill="#68f2df"/>
  </g></svg>`;

const badges = {
  cheese: "Curious Explorer · Hidden cheese",
  dance: "Mochi’s Best Friend · Mouse constellation",
  circles: "Hidden Constellation Finder · Spiral",
  tail: "Whisker Whisperer · Tail surprise",
  star: "Star Chaser · Shooting star",
  portal: "Portal Peeker · Pocket portal",
  crown: "Golden crown · Perfect clear",
  hat: "Stargazer hat · Boss clear"
};

export function createMagic({ save, persist, renderer, systemMotion, finePointer }) {
  const get = id => document.getElementById(id);
  save.magic ??= {};
  save.magic.preferences = { companion: true, ambient: true, calm: false, intensity: "full", ...save.magic.preferences };
  save.magic.discoveries ??= {};
  const { preferences, discoveries } = save.magic;
  const pet = document.createElement("div");
  pet.className = "mochi";
  pet.innerHTML = mouse;
  const petButton = document.createElement("button");
  petButton.className = "pet-hit";
  petButton.setAttribute("aria-label", "Pet Mochi");
  const tailButton = document.createElement("button");
  tailButton.className = "tail-hit";
  tailButton.setAttribute("aria-label", "Touch Mochi’s tail");
  pet.append(petButton, tailButton);
  const cheese = document.createElement("button");
  cheese.className = "hidden-cheese";
  cheese.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12 15 5l6 7v6H3Z" fill="#ffd478"/><path d="M3 12h18" stroke="#b87c45"/><circle cx="9" cy="15" r="1.4" fill="#b87c45"/><circle cx="16" cy="10" r="1" fill="#b87c45"/></svg>';
  cheese.setAttribute("aria-label", "Collect hidden cheese");
  get("homeMagic").append(cheese);
  let lane, state = "IDLE", expires = 0, time = 0, lastActivity = performance.now();
  let x = 24, velocity = 0, facing = 1, width = 100, target = 24, nextIdle = 5500;
  let taps = 0, lastTap = 0, angle, turn = 0, lastCircle = 0;
  let portalCooldown = 0, starAt = 0, starUntil = 0, screen = "home", victory = false;
  const calm = () => preferences.calm || systemMotion.matches;
  function pose(next) {
    state = next;
    expires = time + states[next][1];
    pet.dataset.pose = next;
  }
  function react(next, accessory) {
    time = performance.now();
    if (time < expires && states[next][0] < states[state][0]) return;
    pet.dataset.accessory = accessory || "";
    pose(next);
  }
  function discover(id) {
    if (!discoveries[id]) {
      discoveries[id] = true;
      persist();
    }
  }
  function applySettings() {
    pet.hidden = !preferences.companion;
    document.body.dataset.calm = String(calm());
    document.body.dataset.ambient = String(preferences.ambient);
    renderer.reducedMotion = calm();
    renderer.portalIntensity = preferences.intensity;
    if (!preferences.ambient || calm()) get("shootingStar").hidden = true;
  }
  const observer = new ResizeObserver(() => {
    width = lane?.clientWidth || 100;
    if (lane) lane.style.setProperty("--lane-width", `${width}px`);
  });
  function mount(next, isVictory = false) {
    screen = next;
    victory = isVictory;
    observer.disconnect();
    lane = get(isVictory ? "victoryMagic" : `${screen}Magic`);
    lane.append(pet);
    angle = undefined; turn = 0; taps = 0;
    observer.observe(lane);
    width = lane.clientWidth || 100;
    x = target = Math.min(32, Math.max(0, width - 96));
    velocity = 0;
    pet.style.transform = `translateX(${x}px)`;
    pose("IDLE"); pet.dataset.accessory = "";
    starAt = performance.now() + 16000 + Math.random() * 22000;
    get("shootingStar").hidden = true;
  }
  const coarseSafe = () => screen !== "game" && !victory;
  document.addEventListener("pointermove", event => {
    if (!lane || !finePointer.matches || !event.isPrimary || pet.hidden) return;
    if (state === "SLEEP") react("WAKE");
    lastActivity = performance.now();
    if (!calm() && !victory && !document.querySelector("dialog[open]")) {
      const bounds = lane.getBoundingClientRect();
      const localX = event.clientX - bounds.left;
      target = Math.max(0, Math.min(width - 96, localX - (localX > x + 47 ? 116 : 12)));
      const dx = localX - x - 48, dy = event.clientY - bounds.top - 32;
      const radius = Math.hypot(dx, dy);
      if (!coarseSafe() || radius < 20 || radius > 95 || lastActivity - lastCircle < 2600) { angle = undefined; turn = 0; return; }
      const current = Math.atan2(dy, dx);
      if (angle !== undefined) turn += Math.atan2(Math.sin(current - angle), Math.cos(current - angle));
      angle = current;
      if (Math.abs(turn) > 5.4) { discover("circles"); react("CONFUSED"); lastCircle = lastActivity; turn = 0; }
    }
  }, { passive: true });
  petButton.onclick = () => {
    if (!coarseSafe()) return;
    const now = performance.now();
    taps = now - lastTap < 520 ? taps + 1 : 1;
    lastTap = now;
    if (taps >= 3) { taps = 0; discover("dance"); react("CELEBRATE"); }
    else react("CURIOUS");
  };
  tailButton.onclick = () => {
    if (!coarseSafe()) return;
    facing *= -1; discover("tail"); react("SURPRISED");
  };
  cheese.hidden = Boolean(discoveries.cheese);
  cheese.onclick = () => {
    target = Math.max(0, width - 136);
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
    get("discoveriesDialog").showModal();
  };
  get("closeDiscoveries").onclick = () => get("discoveriesDialog").close();
  for (const [id, key] of Object.entries({ showMochi: "companion", ambientMagic: "ambient", calmMotion: "calm", portalIntensity: "intensity" })) {
    const control = get(id);
    const property = control.type === "checkbox" ? "checked" : "value";
    control[property] = preferences[key];
    control.onchange = () => { preferences[key] = control[property]; persist(); applySettings(); };
  }
  systemMotion.addEventListener("change", applySettings);
  applySettings();
  mount("home");
  function frame(now, { blocked, focused }) {
    const dt = Math.min(.034, Math.max(0, (now - time) / 1000));
    time = now;
    if (screen === "map" && preferences.ambient && !calm() && !blocked) {
      if (now >= starAt) {
        get("shootingStar").hidden = false; starUntil = now + 5200; starAt = now + 48000 + Math.random() * 22000;
      }
      if (now >= starUntil) get("shootingStar").hidden = true;
    }
    if (pet.hidden || (blocked && !victory)) return;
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
    const goal = Math.max(0, Math.min(width - 96, target));
    velocity += ((goal - x) * 32 - velocity * 9) * dt;
    x = Math.max(0, Math.min(Math.max(0, width - 96), x + velocity * dt));
    if (Math.abs(velocity) > 23 && Math.sign(velocity) !== facing && now >= expires) {
      facing = Math.sign(velocity);
      pose("TURN");
    }
    pet.style.transform = `translateX(${x.toFixed(1)}px)`;
    pet.style.setProperty("--face", facing);
    pet.toggleAttribute("data-passive", !coarseSafe());
    if (now < expires) return;
    const speed = Math.abs(velocity);
    if (speed > 100) { if (state !== "RUN") pose("RUN"); }
    else if (speed > 12) { if (state !== "WALK") pose("WALK"); }
    else if (preferences.ambient && now - lastActivity > 18000) { if (state !== "SLEEP") pose("SLEEP"); }
    else if (preferences.ambient && now > nextIdle) {
      const idle = ["BLINK", "SNIFF", "SIT"];
      pose(idle[Math.floor(Math.random() * idle.length)]);
      nextIdle = now + 3800 + Math.random() * 5500;
    } else if (state !== "IDLE") pose("IDLE");
  }
  return {
    mount, frame, react, discover, calm,
    portalSurprise(eligible) {
      if (!eligible || !preferences.ambient || preferences.intensity === "off" || calm() || time < portalCooldown || Math.random() > .045) return false;
      portalCooldown = time + 45000;
      discover("portal");
      return true;
    },
    lookAt(fraction) { target = width * fraction - 48; react("CURIOUS"); }
  };
}
