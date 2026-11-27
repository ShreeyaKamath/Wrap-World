export const mascot = `<svg viewBox="0 0 120 90" aria-hidden="true">
  <defs>
    <radialGradient id="mochi-coat" cx=".65" cy=".28" r=".81"><stop stop-color="#fffdf5"/><stop offset=".62" stop-color="#fff1da"/><stop offset="1" stop-color="#cbb7d7"/></radialGradient>
    <radialGradient id="mochi-pink"><stop stop-color="#efacc6"/><stop offset="1" stop-color="#ffaec0"/></radialGradient>
  </defs>
  <ellipse class="mochi-shadow" cx="60" cy="78" rx="33" ry="5" fill="#9a86cc" opacity=".3"/>
  <g class="mochi-rig">
    <path class="mochi-tail" d="M44 63C29 72 16 74 9 66C4 60 9 52 15 54C19 55 20 59 17 61" fill="none" stroke="#eeb3cb" stroke-width="4.4" stroke-linecap="round"/>
    <path class="mochi-wear cape" d="M53 47q-12 10-34 15l7 8 19 4 24-18Z" fill="#7656a6" stroke="#bba5e5"/>
    <ellipse class="mochi-foot far" cx="59" cy="72" rx="10" ry="4" fill="#cfb2d0"/>
    <ellipse class="mochi-foot rear" cx="43" cy="73" rx="11" ry="4.5" fill="#f0cccf"/>
    <g class="mochi-body">
      <path d="M30 60C30 43 43 35 58 39C75 41 83 55 76 67C72 76 36 78 30 60Z" fill="url(#mochi-coat)" stroke="#f5dfe9" stroke-width=".8"/>
      <path d="M40 55q-5 5-1 12m5-16q-5 4-4 8" stroke="#fffdf3" stroke-width="1" opacity=".65" fill="none" stroke-linecap="round"/>
    </g>
    <g class="mochi-wear backpack"><rect x="31" y="45" width="20" height="24" rx="7" fill="#8b73b1" stroke="#d9c4ee"/><path d="m41 49 2 5 5 1-4 3 1 5-4-3-4 3 1-5-4-3 5-1Z" fill="#ffe2a7"/></g>
    <g class="mochi-head">
      <g class="mochi-ear far"><ellipse cx="86" cy="31" rx="14" ry="17" transform="rotate(17 86 31)" fill="#f6dfdb"/><ellipse cx="87" cy="31" rx="9" ry="11" fill="url(#mochi-pink)"/></g>
      <g class="mochi-ear near"><ellipse cx="60" cy="28" rx="17" ry="20" transform="rotate(-17 60 28)" fill="url(#mochi-coat)" stroke="#f6e4f0"/><ellipse cx="60" cy="28" rx="11" ry="14" transform="rotate(-17 60 28)" fill="url(#mochi-pink)"/><path d="M55 22q-3 5 0 11" fill="none" stroke="#ffd8de" stroke-linecap="round"/></g>
      <path d="M50 52C47 37 60 29 76 32C88 34 95 44 105 49C116 56 103 62 88 66C71 71 52 67 50 52Z" fill="url(#mochi-coat)" stroke="#fff2e3"/>
      <ellipse cx="87" cy="57" rx="9" ry="4" fill="#f0a8bc" opacity=".49"/>
      <g class="mochi-eyes" fill="#251f38"><ellipse cx="77" cy="49" rx="5.6" ry="7"/><ellipse cx="94" cy="47" rx="3.25" ry="5.5"/><circle cx="79" cy="46.8" r="1.8" fill="#fff"/><circle cx="95" cy="45" r="1.15" fill="#fff"/></g>
      <g class="mochi-whiskers" fill="none" stroke="#a891b1" stroke-width=".9" stroke-linecap="round"><path d="M91 56l17-1m-18 3 19 4m-21-2 13 7"/></g>
      <path d="M106 49q7-2 6 3q-3 5-6 1Z" fill="#ed8daf"/><circle cx="110" cy="50" r="1" fill="#ffeff3"/>
      <path class="mochi-smile" d="M102 57q1 5 6 1" fill="none" stroke="#927481" stroke-width="1.3" stroke-linecap="round"/>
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
    <ellipse class="mochi-foot front" cx="72" cy="72" rx="9" ry="4.5" fill="#f5c9cb"/>
  </g>
</svg>`;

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
