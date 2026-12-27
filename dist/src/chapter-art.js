const atmospheres = [
  ["Moonlit Sanctuary", "#9cdee9", "#345473"],
  ["Amethyst Dreamscape", "#c8b2f4", "#50416f"],
  ["Celestial Clockwork", "#e7bf82", "#60482e"],
  ["Cosmic Ocean", "#91e5dd", "#204d72"],
  ["Aurora Observatory", "#a8ebbf", "#29574f"],
  ["Crimson Anomaly", "#ffaeaa", "#66364b"],
  ["Interstellar Gateways", "#b9afff", "#3c3975"],
  ["Floating Garden", "#e5dfb2", "#435847"],
  ["Crystal Realm", "#a8dbff", "#425575"],
  ["Cosmic Genesis", "#f4b7ca", "#593a68"],
];

const silhouettes = [
  '<path fill="currentColor" opacity=".23" d="M0 239V174l43-29 25 14 53-77 54 83 38-33 63 107zm640 0V162l-37-25-23 17-60-54-38 68-38-20-67 91z"/><path d="m77 151 44-69 41 65m316 21 42-68 35 32"/><circle cx="122" cy="65" r="36"/>',
  '<path stroke-width="7" d="M0 180C118 10 167 249 287 132S440 5 640 170M0 202C126 69 144 225 287 132S430 60 640 193"/><path d="M0 218C105 152 182 242 304 141S506 105 640 212"/>',
  '<g transform="rotate(-14 320 120)"><ellipse cx="320" cy="120" rx="265" ry="57"/><ellipse cx="320" cy="120" rx="233" ry="43"/><ellipse cx="320" cy="120" rx="197" ry="34" stroke-dasharray="3 9"/></g><circle cx="110" cy="154" r="12" fill="currentColor"/><circle cx="537" cy="67" r="7" fill="currentColor"/>',
  '<path fill="currentColor" opacity=".22" d="m8 240 27-115 35-22 40 44 17 93zm92 0 16-73 25-26 40 99zm405 0 29-109 27-36 42 53 31 92z"/><path d="m35 125 28 34 7-56m-7 56 15 81m456-109 25 38 2-74m-2 74 24 71M0 207q128-20 260 0t380 0"/>',
  '<path d="M12 225V100h32v125M65 183V68h70v115m14 42V122h50v103m243 0V117h43v108m18-50V65h75v110m17 50V96h30v129M44 120l21-28m70 25 64 46m243-13 61-57m75 16 17 21"/><path d="M68 74h62m377-3h67" stroke-width="5"/>',
  '<circle cx="443" cy="101" r="69" stroke-width="7"/><circle cx="424" cy="95" r="81" opacity=".32"/><path fill="currentColor" opacity=".35" d="m0 219 108-49 26 19 60-17-11 21 26 12-63 29H0zm640-50-77 20-24-12-80 45 107 1 74-23z"/><path d="m62 213 94-30-14 29 39-8m342 5 67-16"/>',
  '<g transform="rotate(-17 126 132)"><ellipse cx="126" cy="132" rx="56" ry="91" stroke-width="4"/><ellipse cx="126" cy="132" rx="44" ry="77" stroke-dasharray="4 6"/><ellipse cx="126" cy="132" rx="34" ry="65"/></g><g transform="rotate(17 525 132)"><ellipse cx="525" cy="132" rx="48" ry="80"/><ellipse cx="525" cy="132" rx="37" ry="66" stroke-width="4"/></g><path d="M170 128q150-96 308 4" stroke-dasharray="2 9"/>',
  '<path fill="currentColor" opacity=".28" d="m17 178 135-22 44 27-90 32zm446-7 135-19 42 23-107 43z"/><path d="M83 174q23-87-28-91 1 56 34 64 8-31 47-37-7 40-45 49m444 7q-5-72 38-96 8 47-29 75-18-31-44-24 10 29 35 33m-394 50v22m398-12-6 23"/>',
  '<g id="tower"><path fill="currentColor" opacity=".25" d="M35 228V119l44-53 44 53v109z"/><path d="m35 119 44 25 44-25m-44-53v162m47-18v-65l41-32 25 32v65m-157 12 89-23 76 19"/></g><use href="#tower" transform="translate(640) scale(-1 1)"/><path d="M0 230h640" stroke-dasharray="3 9"/>',
  '<circle cx="320" cy="123" r="51" stroke-width="4"/><circle cx="320" cy="123" r="62" stroke-dasharray="2 6"/><ellipse cx="320" cy="123" rx="229" ry="47" transform="rotate(-16 320 123)"/><ellipse cx="320" cy="123" rx="208" ry="42" transform="rotate(14 320 123)"/><path fill="currentColor" opacity=".35" d="m81 183 34-18-11 31zm450-122 51 24-41 10zM202 63l14-19 17 21z"/>',
];

const scenery = atmospheres.map(([, light], i) => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 240"><g color="${light}" stroke="currentColor" fill="none" stroke-width="1.5" opacity=".34">${silhouettes[i]}</g></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
});

export function applyChapterArt(element, chapterId) {
  const atmosphere = atmospheres[chapterId - 1];
  if (!atmosphere) {
    element.style.removeProperty("--chapter-light");
    element.style.removeProperty("--chapter-cloud");
    element.style.removeProperty("--chapter-scenery");
    return "";
  }
  const [name, light, cloud] = atmosphere;
  element.style.setProperty("--chapter-light", light);
  element.style.setProperty("--chapter-cloud", cloud);
  element.style.setProperty("--chapter-scenery", scenery[chapterId - 1]);
  return name;
}
