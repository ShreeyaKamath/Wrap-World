export const mascot = `<svg viewBox="0 0 120 90" aria-hidden="true">
  <defs>
    <radialGradient id="mochi-coat" cx=".65" cy=".20" r=".88"><stop stop-color="#f7e9d7"/><stop offset=".59" stop-color="#e3cbb4"/><stop offset="1" stop-color="#a88b86"/></radialGradient>
    <radialGradient id="mochi-pink" cx=".48" cy=".22" r=".77"><stop stop-color="#eeb0a4"/><stop offset=".8" stop-color="#c07f7d"/><stop offset="1" stop-color="#8c555e"/></radialGradient>
    <radialGradient id="mochi-cheek"><stop stop-color="#fff2df"/><stop offset="1" stop-color="#f8e7d2" stop-opacity="0"/></radialGradient>
    <pattern id="mochi-fur" width="8" height="7" patternUnits="userSpaceOnUse"><path d="m1 4 2-1m2 4 2-2M4 1l2-1" fill="none" stroke="#6e4b42" stroke-opacity=".14" stroke-width=".46" stroke-linecap="round"/><path d="m-.5 6 2-1m4-2 2-1" stroke="#fff6df" stroke-opacity=".37" stroke-width=".55"/></pattern>
  </defs>
  <ellipse class="mochi-shadow" cx="60" cy="78" rx="33" ry="5" fill="#9a86cc" opacity=".3"/>
  <g class="mochi-rig">
    <path class="mochi-tail" d="M40 65C29 74 14 76 8 69 3 64 6 56 13 56c4 0 7 3 5 7 0-4-3-6-6-5-5 1-6 7-2 10 6 6 17 2 27-6Z" fill="#c88d88" stroke="#9c6267" stroke-width=".7"/>
    <path class="mochi-wear cape" d="M53 47q-12 10-34 15l7 8 19 4 24-18Z" fill="#7656a6" stroke="#bba5e5"/>
    <path class="mochi-foot far" d="M45 65q5 3 5 8l9 1q3 3-3 4H43q-3-4 2-13Z" fill="#a67572"/>
    <path class="mochi-foot fore-far" d="M82 64q5 2 4 9l7 2q1 3-5 3H78l-1-4Z" fill="#ac7978"/>
    <g class="mochi-body">
      <path d="M27 60c-1-14 9-28 26-29 10-1 18 5 23 11l10 14-8 13q-11 10-34 7-14-2-17-16Z" fill="url(#mochi-coat)" stroke="#a88980" stroke-width=".75"/>
      <path d="M27 60c-1-14 9-28 26-29 10-1 18 5 23 11l10 14-8 13q-11 10-34 7-14-2-17-16Z" fill="url(#mochi-fur)"/>
      <path d="M31 55q1-8 9-12m-5 8q3-6 10-7m-2-5 8-4m-2 35q10 3 20-1" fill="none" stroke="#fff1d9" stroke-linecap="round" opacity=".68"/>
    </g>
    <path class="mochi-foot rear" d="M42 55q9-2 13 6 2 5-3 11l9 3q5 4-5 4H43q-8-3-9-10 1-9 8-14Z" fill="url(#mochi-coat)" stroke="#ad8d86" stroke-width=".7"/>
    <g class="mochi-wear backpack"><rect x="31" y="45" width="20" height="24" rx="7" fill="#8b73b1" stroke="#d9c4ee"/><path d="m41 49 2 5 5 1-4 3 1 5-4-3-4 3 1-5-4-3 5-1Z" fill="#ffe2a7"/></g>
    <g class="mochi-head">
      <g class="mochi-ear far"><path d="M75 34C73 23 79 14 87 16c12 2 13 14 3 23Z" fill="#c4a193" stroke="#9f7c75"/><path d="M80 32c0-9 5-13 9-10 5 4 1 10-4 14Z" fill="url(#mochi-pink)"/></g>
      <g class="mochi-ear near"><path d="M61 43c-10-3-18-14-16-23 3-12 19-14 27-4 5 7 3 18-3 25Z" fill="url(#mochi-coat)" stroke="#b8998d"/><path d="M59 36c-8-5-12-16-6-20 8-5 18 1 17 10 0 4-3 10-6 12Z" fill="url(#mochi-pink)"/><path d="M55 19q-5 6 1 13m-6 4 4 3m2 2 4 2" fill="none" stroke="#f2cfbc" stroke-linecap="round"/></g>
      <path d="M54 50c-1-11 10-21 24-18 12 2 16 12 24 17l12 6q-1 5-10 6c-7 6-17 10-28 9-10-1-22-7-22-20Z" fill="url(#mochi-coat)" stroke="#aa8d85" stroke-width=".7"/>
      <path d="M54 50c-1-11 10-21 24-18 12 2 16 12 24 17l12 6q-1 5-10 6c-7 6-17 10-28 9-10-1-22-7-22-20Z" fill="url(#mochi-fur)"/>
      <ellipse cx="89" cy="59" rx="22" ry="12" fill="url(#mochi-cheek)"/>
      <g class="mochi-eyes" fill="#31272d"><path d="M73 47q4-8 9-1 1 7-5 8-4 0-4-7Z"/><circle cx="79" cy="46" r="1.12" fill="#f7ece0"/><path d="M93 46q2-4 4 0v4l-3-1Z" fill="#5d4146"/></g>
      <path class="mochi-lids" d="M73 49q4 3 8-1m12 1 3 1" fill="none" stroke="#674953" stroke-width="1.15" stroke-linecap="round"/>
      <g class="mochi-whiskers" fill="none" stroke="#b49a99" stroke-width=".67" stroke-linecap="round"><path d="M102 58q8-4 16-3m-17 4q8-1 17 2m-18-1q7 1 14 6m-15-4q5 4 7 7"/></g>
      <path d="M108 53q4-1 7 2-2 4-6 2Z" fill="#9b646d"/>
      <path class="mochi-smile" d="M107 59q-3 4-7 3" fill="none" stroke="#907070" stroke-width=".85" stroke-linecap="round"/>
      <path d="M51 60q8 6 18 3" fill="none" stroke="#60c7c1" stroke-width="3" stroke-linecap="round"/><circle cx="62" cy="65" r="2.5" fill="#c1ffec"/>
      <path class="mochi-wear scarf" d="M48 59q7 7 22 4l-3 5q-9 3-14-1l-7 8-5-3Z" fill="#79c7bd" stroke="#c5efe6"/>
      <g class="mochi-wear goggles" fill="#b6e9f2a0" stroke="#b18b75" stroke-width="2"><circle cx="77" cy="49" r="9"/><circle cx="94" cy="47" r="6.5"/><path d="M86 48h2m-20 2h-7"/></g>
      <ellipse class="mochi-wear collar" cx="61" cy="65" rx="8" ry="4" fill="none" stroke="#9ee8ed" stroke-width="2"/>
      <path class="mochi-wear ribbon" d="m58 63-8-4 1 8 7-1 5 5 3-8-8 1" fill="#ffc879" stroke="#fff2c4"/>
      <path class="mochi-wear challenge-scarf" d="M48 59q7 7 22 4l-3 5q-9 3-14-1l-7 8-5-3Z" fill="#f0a166" stroke="#ffe1ae"/>
      <path class="mochi-wear silver-comet" d="m52 39 11-7-3-3-11 7 4-8-9 12 12 1-4-2Zm10-13 4 2 4-2-1 4 3 3-4 1-2 4-2-4-4-1 3-3Z" fill="#cadffa" stroke="#f3f9ff"/>
      <path class="mochi-wear mastery-crown" d="m53 24-1-13 9 5 8-12 8 12 11-6-3 14Z" fill="#f6ae48" stroke="#fff1ae" stroke-width="2"/>
      <path class="mochi-crown" d="M58 23l-3-12 9 5 7-10 6 9 10-5-4 12Z" fill="#ffd078" stroke="#fff1ae" stroke-width="1.4"/>
      <path class="mochi-boss" d="M56 28L72 3l15 23-15 3Z" fill="#b6a2ee" stroke="#f1e1ff" stroke-width="1.4"/><circle class="mochi-boss" cx="72" cy="4" r="3" fill="#a8ffe9"/>
    </g>
    <path class="mochi-foot front" d="M71 61q6-3 9 3l1 9 8 3q2 3-4 3H73q-4-3-2-8Z" fill="#d5aa9b" stroke="#ac8680" stroke-width=".6"/>
  </g>
</svg>`;

const poseFrames = {
  WALK: [1, 0, 2, 0], TROT: [1, 4, 2, 4], RETURN_HOME: [1, 0, 2, 0], CLIMB: [1, 2], RUN: [3, 4],
  SNIFF: [5], CURIOUS: [8], GROOM: [6], SIT: [8], SLEEP: [7], WAKE: [7, 8, 0],
  HAPPY: [8], SURPRISED: [8], PETTED: [5], CELEBRATE: [8, 4, 8],
  TURN: [8, 0], PEEK: [8], STRETCH: [8]
};

export function installMochiArt(pet) {
  const picture = document.createElement("div");
  picture.className = "mochi-picture";
  picture.setAttribute("aria-hidden", "true");
  picture.innerHTML = '<svg class="mochi-live-tail" viewBox="0 0 120 80"><path/><path/><path/></svg><span class="mochi-sprite"></span>';
  pet.append(picture);
  const tail = [...picture.querySelectorAll("path")];
  const sprite = picture.querySelector(".mochi-sprite");
  const asset = new Image();
  asset.onload = () => {
    sprite.style.backgroundImage = `url("${asset.src}")`;
    pet.setAttribute("data-illustrated", "");
  };
  let nextVisibilityCheck = 0;
  let state, started = 0, painted = -Infinity, curl = 0, swing = 0, lastFrame = -1, tailSignature = "";
  return function animate(now, pose, calm, gentle) {
    if (!asset.hasAttribute("src") && now >= nextVisibilityCheck) {
      nextVisibilityCheck = now + 500;
      if (pet.getClientRects().length && getComputedStyle(pet).visibility === "visible") {
        asset.src = new URL("../css/art/mochi-poses-v3.webp", import.meta.url).href;
      }
    }
    if (state !== pose) { state = pose; started = now; painted = -Infinity; }
    const elapsed = now - painted;
    if (elapsed < 42 || !pet.hasAttribute("data-illustrated")) return;
    const dt = Math.min(.09, elapsed / 1000);
    painted = now;
    const step = state === "RUN" ? 85 : state === "TROT" ? 100 : state === "WAKE" ? 175 : state === "WALK" || state === "RETURN_HOME" ? 120 : 230;
    const frames = poseFrames[state] || [0];
    const index = state === "WAKE" || state === "TURN" ? Math.min(frames.length - 1, Math.floor((now - started) / step)) :
      Math.floor((now - started) / step) % frames.length;
    const frame = calm ? (state === "SLEEP" ? 7 : 0) : frames[index];
    if (frame !== lastFrame) {
      sprite.style.backgroundPosition = `${frame % 3 * 50}% ${Math.floor(frame / 3) * 50}%`;
      lastFrame = frame;
    }
    const running = state === "RUN";
    const moving = running || ["WALK","TROT","RETURN_HOME","TURN"].includes(state);
    const rate = 1 - Math.exp(-dt * 8);
    const motion = calm ? 0 : gentle ? .55 : 1;
    const shift = moving ? Math.sin(now / (running ? 58 : 105)) * (running ? 6 : 3) * motion : 0;
    swing += (shift - swing) * rate;
    curl += ((state === "SLEEP" ? 1 : 0) - curl) * rate;
    const root = frame === 3 ? 29 : frame === 5 ? 34 : 38;
    const mid = 53 + curl * 7 + swing;
    const end = 45 + curl * 23 + swing * 1.5;
    const signature = [root, mid.toFixed(1), end.toFixed(1), curl.toFixed(2)].join("/");
    if (signature === tailSignature) return;
    tailSignature = signature;
    tail[0].setAttribute("d", `M${root} 61 Q30 64 22 ${mid + 11}`);
    tail[1].setAttribute("d", `M22 ${mid + 11} Q10 ${mid + 12} 8 ${mid + 3}`);
    tail[2].setAttribute("d", `M8 ${mid + 3} Q5 ${mid - 4} ${14 + curl * 7} ${end}`);
  };
}

// A continuous U-shaped path around the stage, with a horizontal perch on mobile.
export function perchPoint(distance, { width, height, rim, foot, petWidth, petHeight }) {
  const platform = Math.max(0, height - foot);
  const bottom = Math.min(height - petHeight, platform + 14);
  const vertical = rim ? Math.max(0, bottom) : 0;
  const horizontal = Math.max(0, width - petWidth);
  const length = vertical * 2 + horizontal;
  const d = Math.max(0, Math.min(length, distance));
  if (d < vertical) return { x: 0, y: d, climbing: true, vertical, horizontal };
  if (d > vertical + horizontal) return { x: horizontal, y: bottom - (d - vertical - horizontal), climbing: true, vertical, horizontal };
  return { x: d - vertical, y: bottom, climbing: false, vertical, horizontal };
}
