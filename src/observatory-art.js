// Room art is kept in layers so scenery, decorations, and lighting can change independently.
export const roomArt = `<svg class="obs-art" viewBox="0 0 980 570" preserveAspectRatio="none" aria-hidden="true">
<defs>
  <linearGradient id="obs-wall" x2="0" y2="1"><stop stop-color="#2b2851"/><stop offset="1" stop-color="#141d37"/></linearGradient>
  <linearGradient id="obs-floor" x2="0" y2="1"><stop stop-color="#40314a"/><stop offset="1" stop-color="#1c2039"/></linearGradient>
  <radialGradient id="obs-sky"><stop stop-color="var(--obs-sky, #344879)"/><stop offset="1" stop-color="#101a38"/></radialGradient>
  <radialGradient id="obs-light"><stop stop-color="#f9c97b" stop-opacity=".44"/><stop offset="1" stop-color="#f9c97b" stop-opacity="0"/></radialGradient>
  <linearGradient id="obs-wood" x2=".25" y2="1"><stop stop-color="#a46f7c"/><stop offset="1" stop-color="#4d3755"/></linearGradient>
  <linearGradient id="obs-brass" x2=".2" y2="1"><stop stop-color="#ffdc9b"/><stop offset=".55" stop-color="#b48669"/><stop offset="1" stop-color="#66576f"/></linearGradient>
  <linearGradient id="obs-cushion" x2="0" y2="1"><stop stop-color="#cb93c6"/><stop offset="1" stop-color="#66537f"/></linearGradient>
  <clipPath id="obs-window-clip"><circle cx="504" cy="208" r="139"/></clipPath>
  <pattern id="obs-floor-lines" width="139" height="34" patternUnits="userSpaceOnUse">
    <path d="M0 .5h139m32 33v-16" stroke="#ae8d9433" fill="none"/>
  </pattern>
</defs>
<rect width="980" height="570" rx="26" fill="url(#obs-wall)"/>
<path d="M61 408V142Q61 20 277 35h433q210-9 210 110v263" fill="none" stroke="var(--obs-wall-accent,#9c8ac9)" stroke-opacity=".35" stroke-width="3"/>
<path d="M108 400V173Q108 68 272 57m444 0q157 12 157 110v233" fill="none" stroke="#dec4e21f" stroke-width="2"/>
<path d="M0 388Q490 414 980 388v182H0Z" fill="url(#obs-floor)"/>
<path d="M0 402Q490 420 980 402v168H0Z" fill="url(#obs-floor-lines)" opacity=".9"/>
<path d="M0 400Q490 427 980 400" stroke="#bd8c8b" stroke-opacity=".42" stroke-width="4" fill="none"/>
<path d="M120 570 283 409m48 161 63-153m95 153V417m151 153-59-153m192 153L690 409m229 161L799 406" stroke="#dda8a733" fill="none"/>
<circle cx="504" cy="217" r="162" fill="#131e3a" opacity=".65"/>
<circle cx="504" cy="208" r="153" fill="#665a87" stroke="#ba9fae" stroke-width="5"/>
<circle cx="504" cy="208" r="142" fill="url(#obs-sky)" stroke="#272b53" stroke-width="8"/>
<g clip-path="url(#obs-window-clip)">
  <path class="obs-nebula" d="M336 324q96-143 306-117l69 115q-91-92-359 28Z" fill="#c29ce4" opacity=".17"/>
  <path d="M362 278q155 54 285-127" fill="none" stroke="#a6e7eb" stroke-opacity=".22" stroke-width="25"/>
  <g id="obsWindowStars"></g><g id="obsWindowConstellations"></g>
  <path d="M401 133q31-46 82-50m-112 72 55-50" stroke="#f0e1ff" stroke-opacity=".23" stroke-width="5" stroke-linecap="round" fill="none"/>
  <path class="obs-meteor" d="M404 137l56-30" fill="none" stroke="#ffe3ac" stroke-width="3" stroke-linecap="round"/>
</g>
<path d="M358 336h292l19 17H339Z" fill="url(#obs-wood)" stroke="#b893a5"/>
<path d="M376 354h257l-20 10H391Z" fill="#473b61"/>
<g opacity=".86"><path d="M255 33v76m510-67v49m-31-25v79" stroke="#beacc5" stroke-width="2"/>
<circle cx="255" cy="120" r="15" fill="#b0799f"/><path d="M232 126q24-24 49-12-10 17-49 12Z" fill="none" stroke="#f1c8ab" stroke-width="2"/>
<circle cx="765" cy="100" r="9" fill="#b2d1cc"/><circle cx="734" cy="157" r="13" fill="#d5938e"/></g>
<ellipse cx="469" cy="504" rx="335" ry="45" fill="#11182b" opacity=".43"/>
<ellipse cx="473" cy="484" rx="285" ry="43" fill="var(--obs-rug,#766387)" stroke="#d6afb4" stroke-opacity=".65" stroke-width="4"/>
<ellipse cx="473" cy="484" rx="258" ry="32" fill="none" stroke="#eacdb38a" stroke-dasharray="7 9" stroke-width="2"/>
<path class="obs-rug-pattern" d="M345 484l32-12 35 12-35 12Zm127 0 30-12 36 12-36 12Zm126 0 33-12 36 12-36 12Z" fill="#f5c99b" opacity=".22"/>
<g transform="translate(64 194)"><path d="M16 206V27q0-19 22-19h134q22 0 22 19v179Z" fill="url(#obs-wood)" stroke="#bd8b9a" stroke-width="3"/>
<rect x="28" y="42" width="154" height="135" rx="5" fill="#272744"/><path d="M27 102h157m-158 73h157" stroke="#c89496" stroke-width="6"/>
<path d="M41 97V55h13v42m5 0V48h19v49m5 0V60h16v37m9 0 7-38 15 3-7 36m13 0V52h18v45m6 0V64h13v33" fill="#a279a0" stroke="#b99bb9" stroke-width="2"/>
<path d="M42 166v-40h15v40m6 0v-51h22v51m7 0 8-44 15 2-6 43m28-8q21-22 34 2" fill="#658d95" stroke="#a4b7ae" stroke-width="2"/>
<rect x="24" y="179" width="162" height="18" rx="4" fill="#544261"/><circle cx="104" cy="189" r="3" fill="#f5ca96"/></g>
<g transform="translate(230 275)"><ellipse cx="75" cy="155" rx="70" ry="10" fill="#141b31" opacity=".55"/>
<path d="M76 62v50m0-27-39 68m39-68 36 68m-36-68 2 71" stroke="#c29478" stroke-width="7" stroke-linecap="round"/>
<g transform="rotate(-26 74 49)"><rect x="22" y="32" width="108" height="35" rx="15" fill="url(#obs-brass)" stroke="#e4b18c" stroke-width="2"/>
<rect x="12" y="39" width="23" height="20" rx="5" fill="#6e627f"/><rect x="118" y="28" width="22" height="44" rx="6" fill="#bf947c"/>
<ellipse cx="139" cy="50" rx="8" ry="20" fill="#6bbed0" stroke="#cce9ed" stroke-width="3"/></g><circle cx="76" cy="77" r="7" fill="#b5a3c7"/></g>
<g transform="translate(655 137)"><path d="M6 8h165v121H6Z" fill="#242a49" stroke="#a783a5" stroke-width="5"/>
<path id="obsWallPattern" d="M28 102 75 42l34 22 38-38m-38 38 41 31" fill="none" stroke="#d1aee4" stroke-width="2"/>
<circle cx="28" cy="102" r="3" fill="#f1d19a"/><circle cx="75" cy="42" r="4" fill="#aeddd3"/><circle cx="109" cy="64" r="3" fill="#f1d19a"/><circle cx="147" cy="26" r="3" fill="#f1d19a"/></g>
<g transform="translate(704 288)"><rect x="0" y="7" width="210" height="95" rx="10" fill="#3d3658" stroke="#9f7a96" stroke-width="3"/><rect x="12" y="17" width="187" height="66" rx="5" fill="#222741"/>
<path d="M0 82h210l-10 15H9Z" fill="url(#obs-wood)"/><g id="obsShelfStars"></g>
<path d="M24 96v25m162-25v25" stroke="#76556b" stroke-width="6"/></g>
<g transform="translate(550 390)"><ellipse cx="72" cy="70" rx="87" ry="15" fill="#242747" opacity=".7"/>
<path d="M0 50q0-31 64-35 80 0 87 41-32 20-121 13Q2 67 0 50Z" fill="url(#obs-cushion)" stroke="#e1afcc" stroke-width="2"/>
<path d="M20 48q44 15 104 1m-53-22 5-7m-44 27 3-7m81 4 5 7" fill="none" stroke="#f6c9df" stroke-opacity=".65" stroke-width="2"/>
<circle cx="72" cy="43" r="5" fill="#f2c4df" opacity=".6"/></g>
<g transform="translate(854 385)"><ellipse cx="37" cy="80" rx="35" ry="9" fill="#16203a"/>
<path d="M17 40h40l-9 35H27Z" fill="#a8798d" stroke="#d0a6a5" stroke-width="2"/>
<path d="M38 43Q27 27 9 23q13-7 24 9-4-18 13-29 8 18-4 32 9-15 25-12-8 15-27 18Z" fill="#84b0a6" stroke="#578e8c"/></g>
<circle class="obs-lantern-glow" cx="917" cy="198" r="123" fill="url(#obs-light)"/>
<g class="obs-lantern" transform="translate(888 143)"><path d="M30-18V3m-8 9V2h16v10" stroke="#d2b296" stroke-width="3" fill="none"/>
<path d="M13 14h34l9 9-8 49H13L5 23Z" fill="var(--obs-lantern,#e7af70)" stroke="#b68d79" stroke-width="3"/>
<path d="M18 23v42m25-42v42M5 23h51m-43 49h35" stroke="#6d5365" stroke-width="4"/>
<path d="M26 63q-5-10 6-20 10 14 3 20Z" fill="#fff0be"/></g>
<g class="obs-dust" fill="#f8dfba" opacity=".51"><circle cx="644" cy="374" r="2"/><circle cx="762" cy="232" r="2"/><circle cx="831" cy="289" r="1.5"/><circle cx="149" cy="157" r="1.8"/><circle cx="383" cy="375" r="1.5"/></g>
</svg>`;
